"""Screen product names against public Indian consumer commission case excerpts."""
import html
import unicodedata
import re
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from threading import Lock
from time import time
from urllib.parse import quote
from urllib.request import Request, urlopen

SOURCE = 'https://www.casemine.com/search/in/'
retry_primary = 0
workers = ThreadPoolExecutor(4)
locks = [Lock() for _ in range(64)]
TYPES = {
    'sunscreen': r'sun ?screen|sun ?block|sun cream|sun lotion',
    'mascara': 'mascara', 'lip balm': 'lip balm', 'lipstick': 'lip ?stick',
    'lip gloss': 'lip gloss', 'lip tint': 'lip tint', 'face wash': 'face ?wash',
    'cleanser': 'cleanser|cleansing', 'moisturizer': 'moisturi[sz]er',
    'serum': 'serum', 'foundation': 'foundation', 'toner': 'toner',
    'cream': 'cream', 'shampoo': 'shampoo', 'eyeliner': 'eye ?liner',
    'kajal': 'kajal', 'blush': 'blush', 'concealer': 'concealer',
    'lotion': 'lotion', 'powder': 'powder', 'perfume': 'perfume',
}
# Retain only complaints that actually identify a product. The Derma Co
# excerpt names no variant and must never exclude the entire SPF range.
KNOWN = {
    '6ac665c6fa15245e96825eba': ('mamaearth', 'ultra light indian sunscreen'),
    '6998e3d960cb4f502f3bcefc': ('wishcare', 'niacinamide oil balance sunscreen'),
}

def norm(s):
    s = ''.join(c for c in unicodedata.normalize('NFKD',s) if not unicodedata.combining(c))
    return ' '.join(re.findall('[a-z0-9]+', s.lower()))

def canonical(text):
    text = norm(text)
    for pattern, replacement in (
        (r'\blipbalm\b', 'lip balm'), (r'\bmama earth\b', 'mamaearth'), (r'\bwish care\b', 'wishcare'),
        (r'\b(?:the )?derma ?co\b', 'dermaco'), (r'\bsun screen\b', 'sunscreen'),
        (r'\bultra ?li(?:ght|te)\b', 'ultra light'), (r'\bniachinamide\b', 'niacinamide'),
        (r'\bmoisturiser\b', 'moisturizer'), (r'\bspf *(\d+)', r'spf \1'),
    ):
        text = re.sub(pattern, replacement, text)
    return text

def identity(product):
    name = canonical(product['name'])
    brand = canonical(product['brand'])
    # Some marketplace feeds supply only the first word of a multiword brand.
    first = name.split(' ', 1)[0]
    if first in ('mamaearth','wishcare','dermaco') and name != brand:
        if brand in ('mama','wish','the','derma',first):
            brand = first
    if brand and name.startswith(brand+' '):
        name = name[len(brand)+1:]
    return brand, name

def model(text):
    # Package size alone doesn't identify a variant. Retain shades, strengths,
    # SPF levels and model numbers to distinguish neighbouring products.
    return ' '.join(re.sub(r'\b\d+ *(?:ml|g|gm|grams|litres|oz)\b',' ',text).split())

def previous_match(brand, name):
    value = model(name)
    spf = re.search(r'\bspf (\d+)\b',value)
    if spf and spf[1]!='50':
        return False
    value = re.sub(r'\b(?:spf 50|pa)\b',' ',value)
    value = ' '.join(value.split())
    if brand=='wishcare':
        # Stores also append claims, package sizes and repeat the category.
        # Require the named formula, excluding other tinted or different SPF variants.
        # In a bundle, "tinted" may describe the lip balm, not the sunscreen.
        sunscreen = value.split('lip balm')[-1] if 'lip balm' in value and 'oil balance' in value.split('lip balm')[-1] else value
        if (re.search(r'\b(?:niacinamide )?oil balance (?:fluid )?sunscreen\b',sunscreen)
                and not re.search(r'\b(?:tinted|stick|spray|body|lotion)\b',sunscreen)):
            return True
        value = re.sub(r' light (?:and )?matte?$', '', value)
        if value in ('oil balance sunscreen','sunscreen niacinamide oil balance',
                     'sunscreen niacinamide oil balance sunscreen'):
            value = 'niacinamide oil balance sunscreen'
    return (brand,value) in KNOWN.values()

def same_product(brand, name, record):
    # Require a contiguous name in the excerpt. A category, or a single
    # shared word from a longer model name, is insufficient.
    name = model(name)
    identifying = re.sub(r'\b(?:'+ '|'.join(TYPES.values()) +r')\b',' ',name)
    identifying = re.sub(r'\b(?:spf *\d+|pa|the|and|for|with|skin|all|face|men|women|hair|body|daily|new|of|gel|liquid|waterproof|hydrating|gentle|moisturizing)\b',' ',identifying)
    if not re.search(r'[a-z]{3,}|[a-z]+\d',identifying):
        return False
    record = model(canonical(record))
    phrase = re.escape(brand+' '+name)
    # A longer named variant must not suppress the shorter base product.
    suffix = r'(?! (?:spf|shade|tinted|waterproof|matte|plus|extra|intense|gel|cream|spray|stick|serum|balm)\b)'
    return bool(re.search(r'\b'+phrase+r'\b'+suffix,record))

def plain(s):
    return ' '.join(html.unescape(re.sub('<[^>]+>', ' ', s)).split())

def parse(page):
    # The search shell, a CAPTCHA and a truncated response are not negative results.
    if 'No results found. Please modify your query' in page and re.search(
            r'Judgments\s+0\b', plain(page)):
        return ()
    blocks = page.split('class="jdlink"')[1:]
    if not blocks:
        raise ValueError('Unrecognised results page')
    cases = []
    for block in blocks:
        court = re.search(r'class="jd-court"[^>]*>(.*?)</span>',block,re.S)
        case = re.search(r'/judgement/in/([a-z0-9]+)', block)
        if not court or not case:
            raise ValueError('Incomplete result')
        if not re.search(r'consumer (?:disputes|forum|commission)',plain(court[1]),re.I):
            continue
        snippet = re.search(r'class="text-snippet[^"]*"[^>]*>(.*?)</p>',block,re.S)
        title = re.search(r'class="jd-title[^"]*"[^>]*>(.*?)</div>',block,re.S)
        if not snippet or not title:
            raise ValueError('Missing consumer case details')
        cases.append((case[1], norm(plain(title[1]+' '+snippet[1]))))
    return tuple(cases)

def secondary_results(page):
    if 'CourtKutchehry' not in page or 'JUDGMENT DATABASE' not in page.upper():
        raise ValueError('Unrecognised court index')
    if 'No judgments match your filters' in page:
        return ()
    cards=re.findall(r'<article\b[^>]*>(.*?)</article>',page,re.S)
    if not cards or 'judgment' not in page.lower():
        raise ValueError('Missing judgments')
    return tuple(('secondary',norm(plain(card))) for card in cards
                 if re.search(r'consumer (disputes|forum|commission)|NCDRC|SCDRC|DCDRC',plain(card),re.I))

def read(url):
    req = Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; Skinwise/1.0)'})
    with urlopen(req,timeout=8) as response:
        return response.read(3000000).decode('utf8','replace')

@lru_cache(maxsize=384)
def lookup(query, period):
    global retry_primary
    if time() >= retry_primary:
        try:
            return parse(read(SOURCE+quote(query)))
        except (ValueError, OSError):
            retry_primary = time()+120
    return (('fallback',''),)+secondary_results(read('https://www.courtkutchehry.com/judgments?q='+quote(query)))

def check(product):
    brand, name = identity(product)
    if not name or len(brand)<2:
        return 'unknown'
    kind = next((k for k,v in TYPES.items() if re.search(r'\b(?:'+v+r')\b',name)),None)
    if not kind:
        kind = ' '.join(w for w in name.split() if w not in brand.split() and len(w)>2 and w.isalpha())
        kind = ' '.join(kind.split()[:2])
    if not kind:
        return 'unknown'
    if previous_match(brand,name):
        return 'hidden'
    query = ('derma co' if brand=='dermaco' else brand)+' '+kind
    try:
        with locks[hash(query)%len(locks)]:
            records = lookup(query, int(time()//900))
    except Exception:
        return 'unknown'
    for case, record in records:
        if case not in KNOWN and case!='fallback' and same_product(brand,name,record):
            return 'hidden'
    return 'limited' if ('fallback','') in records else 'show'

def screen(products):
    return list(workers.map(check, products))
