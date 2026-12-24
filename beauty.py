"""Read public product structured data from Indian beauty retailers."""
import hashlib
import html
import json
import re
from urllib.parse import urlsplit, urljoin, quote_plus

ORIGINS = {'Purplle':'https://www.purplle.com', 'Nykaa':'https://www.nykaa.com'}
CATEGORIES = [
    ('shampoo','hair/shampoo'), ('conditioner','hair/conditioner'),
    ('sunscreen','skincare/sunscreen'),('moisturi[sz]er','skin/moisturizers'),
    ('cleanser|face wash','skincare/face-wash'), ('serum','skincare/serum'),
    ('toner','skincare/toner'),('lip ?balm|lip care','skincare/lip-care'),('lip','makeup/lips'),('mascara|kajal|eyeliner','makeup/eyes'),
    ('foundation|concealer|blush','makeup/face'),('makeup','makeup'),
]
def structured(page):
    for raw in re.findall(r'<script\b[^>]*type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',page,re.I|re.S):
        try:
            obj=json.loads(raw)
        except ValueError:
            continue
        yield from products(obj)

def products(obj):
    if isinstance(obj,list):
        for v in obj:
            yield from products(v)
    elif isinstance(obj,dict):
        if obj.get('@type')=='Product':
            yield obj
        else:
            for key in ('@graph','mainEntity','itemListElement','item'):
                if key in obj:
                    yield from products(obj[key])

def listing(store,obj):
    origin=ORIGINS[store]
    url=urlsplit(urljoin(origin+'/',obj.get('url') or obj.get('@id') or ''))
    if url.hostname not in (origin[8:],origin[12:]) or len(url.path)<2:
        return
    path=url.path
    if store=='Purplle' and not path.startswith('/product/'):
        path='/product'+path
    offers=obj.get('offers') or {}
    if isinstance(offers,list):
        offers=offers[0]
    if offers.get('priceCurrency')!='INR' or 'OutOfStock' in offers.get('availability',''):
        return
    price=float(offers.get('price') or offers.get('lowPrice') or 0)
    name=html.unescape(obj.get('name','')).strip()
    if not name or not 0<price<1000000:
        return
    brand=obj.get('brand')
    if isinstance(brand,dict):
        brand=brand.get('name')
    if not brand:
        brand=next((b for b in ['Alps Goodness','Bare Anatomy','Love Beauty Planet',"L'Oreal Paris",'Dot & Key','The Derma Co','Good Vibes','NY Bae','Swiss Beauty'] if name.lower().startswith(b.lower())),name.split()[0])
    image=obj.get('image') or ''
    if isinstance(image,list):
        image=image[0]
    if isinstance(image,dict):
        image=image.get('url','')
    if not image.startswith('https://'):
        image=''
    return dict(id=store[0]+hashlib.sha256(path.encode()).hexdigest()[:18],store=store,url=origin+path,
                price=price,name=name,image=image,brand=brand,inci='')

def search(store,q,get):
    if store=='Nykaa':
        routes=['search/result/?q='+quote_plus(q)]
    else:
        # Try the brand's marketplace shelf as well as the matching department.
        text=re.sub(r'[^a-z0-9]+','-',q.lower()).strip('-')
        category=next(((m,path) for term,path in CATEGORIES if
                       (m:=re.search(term,q,re.I))),None)
        routes=[]
        if category:
            match,path=category
            routes.append(path)
            text=re.sub(r'[^a-z0-9]+','-',q[:match.start()].lower()).strip('-')
        if text and len(text)<65:
            routes.append('brand/'+text)
            if '-' in text:
                routes.append('brand/'+text.replace('-',''))
    results={}
    success=False
    for route in routes:
        try:
            source=get(ORIGINS[store]+'/'+route)
            success=True
        except OSError:
            continue
        for obj in structured(source):
            try:
                p=listing(store,obj)
                if p:
                    results[p['id']]=p
            except (KeyError,ValueError,TypeError,AttributeError,IndexError):
                continue
    if not success:
        raise OSError('Marketplace unavailable')
    words=set(re.findall('[a-z0-9]+',q.lower().rstrip('s')))
    def score(p):
        text=re.sub('[^a-z0-9]','',p['name'].lower())
        return sum(w in text for w in words)
    return sorted(results.values(),key=score,reverse=True)

def details(p,s,formula):
    for obj in structured(s):
        row=listing(p['store'],obj)
        if not row or row['id']!=p['id']:
            continue
        p.update(row)
        raw=obj.get('ingredients','')
        if p['store']=='Purplle':
            match=re.search(r'key:"Ingredients",type:"simple_string",[^{}]{0,100}?value:"([^"]+)"',s)
            if match:
                raw=match[1].replace(r'\x3C','<')
        if isinstance(raw,str):
            p['inci']=formula(raw)
        return
