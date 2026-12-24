"""US consumer litigation and product-specific FDA recall signals."""
import io
import json
import re
import threading
import time
import unicodedata
import zipfile
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
from urllib.parse import quote
from urllib.request import Request, urlopen
from xml.etree import ElementTree

import complaints as india

FDA = ('https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts'
       '/datatables-data?order&page&_format=xlsx')
US = 'https://www.casemine.com/search/us/'
LOTS = json.loads((Path(__file__).parent/'web/lots.json').read_text(encoding='utf8'))
executor = ThreadPoolExecutor(4)
locks = [threading.Lock() for _ in range(32)]
feed_lock = threading.Lock()
retry_us = 0

def normalize(value):
    text=unicodedata.normalize('NFKD',value).encode('ascii','ignore').decode()
    return india.canonical(text.replace('&',' and '))

def words(text):
    return set(normalize(text).split())-{'and','the','professionals','new','york'}

# The historical notice includes variants and sizes, not whole brands.
VARIANTS = [words(row['product']) for row in LOTS.values()]

def recall_signal(product):
    text=normalize(product['brand']+' '+product['name'])
    upc=re.search(r'\b0?(\d{12})\b',text)
    if upc and upc[1] in LOTS:
        lot=re.search(r'\b\d{5}kk\d{2}\b',text)
        if lot:
            return 'lot' if lot[0].upper() in LOTS[upc[1]]['lots'] else None
        return 'variant'
    tokens=words(text)
    if 'shampoo' not in tokens or ('dry' not in tokens and 'inergy' not in tokens):
        return None
    if 'dry' in tokens and not re.search(r'\bdry shampoo\b',text) and 'inergy' not in tokens:
        return None
    if any(variant <= tokens for variant in VARIANTS):
        return 'variant'
    return None

def named_case(product):
    text=normalize(product['brand']+' '+product['name'])
    if re.search(r'\btresemme\b',text) and re.search(r'\bkeratin smooth\b',text):
        if 'shampoo' in text.split() and not re.search(r'\b(dry shampoo|color|colour|weightless)\b',text):
            return 'castillo'
    if not {'waterproof','mascara'} <= words(text) or 'non waterproof' in text:
        return None
    if 'maybelline' in words(text) and (
            re.search(r'\b(great lash|total temptation)\b',text)
            or ('falsies' in text.split() and not re.search(r'\b(lash lift|surreal|push up|flared)\b',text))):
        return 'hicks'
    if re.search(r'\bl ?oreal\b',text) and re.search(r'\bvoluminous (?:lash paradise )?waterproof mascara\b',text):
        return 'hicks'
    return None

def parse_fda(raw):
    # Read only the two required XLSX parts. No Excel installation required.
    with zipfile.ZipFile(io.BytesIO(raw)) as book:
        def xml(path):
            if book.getinfo(path).file_size>12000000:
                raise ValueError('Unexpectedly large FDA sheet')
            return ElementTree.fromstring(book.read(path))
        strings=[''.join(item.itertext()) for item in xml('xl/sharedStrings.xml')]
        rows=xml('xl/worksheets/sheet1.xml').findall('.//{*}row')
        def values(row):
            out={}
            for c in row.findall('{*}c'):
                v=c.findtext('{*}v','')
                out[c.get('r')[0]]=strings[int(v)] if c.get('t')=='s' else v
            return out
        headers=values(rows[0])
        if headers.get('B')!='Brand-Names' or headers.get('C')!='Product-Description' or len(rows)<2:
            raise ValueError('Unrecognised FDA format')
        result=[]
        for row in rows[1:]:
            fields=values(row)
            if re.search('cosmetic|hair product|skin care|sunscreen',fields.get('D',''),re.I):
                result.append((normalize(fields.get('B','')),normalize(fields.get('C',''))))
        return tuple(result)

@lru_cache(maxsize=2)
def fda(period):
    try:
        with urlopen(Request(FDA,headers={'User-Agent':'Mozilla/5.0 (compatible; Skinwise/1.0)'}),timeout=7) as r:
            return parse_fda(r.read(4000000))
    except Exception:
        return None

def parse_us(page):
    if 'No results found. Please modify your query' in page and re.search(r'Judgments\s+0\b',india.plain(page)):
        return ()
    blocks=page.split('class="jdlink"')[1:]
    if not blocks:
        raise ValueError('US index unavailable')
    result=[]
    for block in blocks:
        snippet=re.search(r'class="text-snippet[^"]*"[^>]*>(.*?)</p>',block,re.S)
        if not snippet or '/judgement/us/' not in block:
            raise ValueError('Incomplete US index')
        text=normalize(india.plain(snippet[1]))
        if (re.search(r'\b(consumer|purchased|purchaser|bought|used)\b',text)
                and re.search(r'\b(plaintiffs?|alleges?|alleged|complaint|class action)\b',text)):
            result.append(text)
    return tuple(result)

@lru_cache(maxsize=300)
def us_cases(query,period):
    global retry_us
    if time.time()<retry_us:
        return None
    try:
        return parse_us(india.read(US+quote(query)))
    except Exception:
        retry_us=time.time()+120
        return None

def matches_notice(brand,name,company,desc):
    if not brand or brand!=company:
        return False
    def strip_size(text):
        return ' '.join(re.sub(r'\b\d+(?: \d+)? *(?:fl )?(?:oz|ml|g|gm|grams|litres)\b',' ',text).split())
    record=desc if desc.startswith(company+' ') else company+' '+desc
    return india.same_product(brand,strip_size(name),strip_size(record))

def live(product):
    brand,name=india.identity({k:normalize(product[k]) for k in ('brand','name')})
    kind=next((k for k,v in india.TYPES.items() if re.search(r'\b(?:'+v+r')\b',name)),name[:70])
    query=brand+' '+kind
    period=int(time.time()//900)
    with feed_lock:
        recalls=fda(period)
    if recalls is not None:
        for company,desc in recalls:
            if matches_notice(brand,name,company,desc):
                return 'notice',False,True
    with locks[hash(query)%len(locks)]:
        records=us_cases(query,period)
    match=any(india.same_product(brand,name,r) for r in records or ())
    return 'case' if match else None,records is not None,recalls is not None

def screen(products):
    answers=[]
    active=[]
    for p in products:
        reason=named_case(p) or recall_signal(p)
        if reason:
            answers.append(dict(status='hidden',reason=reason))
        else:
            answers.append(None)
            active.append((len(answers)-1,executor.submit(live,p)))
    domestic=india.screen([products[i] for i,_ in active])
    for (i,future),verdict in zip(active,domestic):
        reason,us,feed=future.result()
        if verdict=='hidden':
            reason='india'
        answers[i]=dict(status='hidden' if reason else verdict,reason=reason,us=us,fda=feed)
    return answers
