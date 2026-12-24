"""Local marketplace search. Run with Python 3.9+."""
import concurrent.futures as futures
import international
import beauty
from functools import lru_cache
import html, json, os, re, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit, quote_plus
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
MY = 'https://www.myntra.com/'
FK = 'https://www.flipkart.com'
AM = 'https://www.amazon.in'
pool = futures.ThreadPoolExecutor(5)

@lru_cache(maxsize=40)
def fetch(url, period):
    req = Request(url, headers={'User-Agent':'Mozilla/5.0 (compatible; Skinwise/1.0)'})
    with urlopen(req, timeout=8) as r:
        return r.read(6000000).decode('utf8','replace')

def page(url):
    return fetch(url, int(time.time()//900))

def clean(s):
    return ' '.join(html.unescape(re.sub('<[^>]*>', ' ', s)).split())

def formula(raw):
    # Ignore marketing copy and lists limited to named actives.
    raw = re.split(r'all ingredients\s*:|</ul>',raw,flags=re.I)[-1]
    s = clean(raw).strip(' :')
    if len(re.findall(r'\s[•*]\s',s))>=7:
        s=re.sub(r'\s+[•*]\s+',', ',s)
    if (s.count(',') >= 7 and len(s)<5000 and
        not re.search(r'\b(helps?|benefits|key ingredients|active ingredients|how to use|etc|and more|combo|directions|provides?|reduces?)\b|\.\.\.',s,re.I)):
        return s
    return ''

def mydata(s):
    return json.JSONDecoder().raw_decode(re.split(r'window\.__myx\s*=\s*',s,1)[1])[0]

def myntra(x):
    variants=['m'+str(v['styleId']) for v in (x.get('colourVariants') or []) if isinstance(v,dict) and v.get('styleId')]
    return dict(id='m'+str(x['productId']),store='Myntra',name=x['productName'],brand=x['brand'],variants=variants,
                url=MY+x['landingPageUrl'],price=x['price'],mrp=x['mrp'],
                image=x['searchImage'].replace('http:','https:'),category=x['articleType']['typeName'],inci='')

def mydetail(p,s):
    d=mydata(s)['pdpData']
    if 'm'+str(d['id'])!=p['id']:return
    p['inci']=formula(d['articleAttributes'].get('Ingredients') or '')
    p['key']=clean(d['articleAttributes'].get('Key Ingredients') or '')[:280]
    price=d.get('price') or {}
    p['price']=price.get('discounted') or p['price']

def capture(pattern,s):
    m=re.search(pattern,s,re.S|re.I)
    return html.unescape(m[1]) if m else ''

def flip(s):
    for part in s.split('data-id="')[1:]:
        pid=part.split('"')[0]
        url=capture(r'href="(/[^"?]+/p/[^"?]+\?pid=[^&"]+)',part)
        if not url or url.split('pid=')[-1]!=pid:continue
        name=capture(r'<img[^>]+alt="([^"]+)',part) or capture(r'title="([^"]+)',part)
        price=capture(r'₹([\d,]+)',part)
        if not price or not name:continue
        yield dict(id='f'+pid,name=name,brand=name.split()[0],store='Flipkart',
                   price=int(price.replace(',','')),url=FK+url,image=capture(r'<img[^>]+src="(https:[^"]+)',part),inci='')

def amazon(s):
    for part in re.split(r'data-component-type="s-search-result"',s)[1:]:
        code=capture(r'/dp/([A-Z0-9]{10})',part)
        name=clean(capture('<h2[^>]*>(.*?)</h2>',part))
        price=capture(r'class="a-price-whole">([\d,]+)',part)
        if code and name and price:
            yield dict(id='a'+code,name=name,brand=name.split()[0],store='Amazon',
                       price=int(price.replace(',','')),url=AM+'/dp/'+code,
                       image=capture(r'<img[^>]*src="(https:[^"]+)',part),inci='')

def detail(p):
    try:
        s=page(p['url'])
        if p['store']=='Myntra':mydetail(p,s)
        elif p['store'] in beauty.ORIGINS:beauty.details(p,s,formula)
        else:
            raw=capture(r'>\s*(?:all )?ingredients\s*:?\s*</(?:h[1-6]|td|span|b|div)>\s*(?:<[^>]+>\s*)*([^<]{30,4000})',s)
            p['inci']=formula(raw)
    except Exception:
        pass
    if re.search(r'\b(combo|set of|kit)\b', p['name'], re.I):
        p['inci']=''
    return p

def myntra_product(url, expected):
    s = page(url)
    d = mydata(s)['pdpData']
    if str(d['id']) != expected:
        raise ValueError('Different Myntra product')
    image = d['media']['albums'][0]['images'][0]
    src = image.get('secureSrc') or image['src'].replace('http:', 'https:')
    src = re.sub(r'/h_[^/]+/v1/assets/', '/assets/', src)
    p = dict(id='m'+expected, store='Myntra', name=d['name'], brand=d['brand']['name'],
             url=url, image=src, mrp=d['price']['mrp'], price=d['price']['mrp'],
             category=d['landingPageUrl'].split('/')[0], inci='')
    mydetail(p, s)
    if re.search(r'\b(combo|set of|kit)\b', p['name'], re.I):
        p['inci']=''
    return p

def myntra_search(q):
    # Build requests only against the fixed marketplace origin.
    if re.fullmatch(r'\d{5,12}', q):
        return [myntra_product(MY+q, q)]
    if '://' in q:
        u = urlsplit(q)
        match = re.fullmatch(r'/(?:[\w.+%&-]+/)*(\d{5,12})(?:/buy)?/?', u.path)
        if u.scheme!='https' or u.netloc.lower() not in ('www.myntra.com','myntra.com') or not match:
            raise ValueError('Invalid Myntra URL')
        return [myntra_product(MY+u.path.lstrip('/'), match[1])]
    slug=re.sub('[^a-z0-9]+','-',q.lower().replace('&',' and ')).strip('-')
    if not slug:
        return []
    slug=slug.replace('lipbalm','lip-balm')
    terms=set(slug.split('-'))-{'and','for','the'}
    def score(p):
        words=set(re.findall('[a-z0-9]+',p['name'].lower()))
        return len(terms & words)
    rows={}
    try:
        data=mydata(page(MY+slug))
        if 'pdpData' in data:
            return [myntra_product(MY+slug,str(data['pdpData']['id']))]
        for x in data['searchData']['results']['products']:
            if x.get('price') and x.get('searchImage'):
                try:
                    p=myntra(x)
                    rows[p['id']]=p
                except (KeyError,TypeError,AttributeError):
                    continue
    except Exception:
        if not any(score(p)==len(terms) for p in catalog.values()):
            raise
    # Search results can omit an active listing. Recheck matching known URLs.
    if len(terms)>=2:
        missing=[p for p in catalog.values() if p['id'] not in rows and score(p)==len(terms)]
        for p in missing[:3]:
            try:
                rows[p['id']]=myntra_product(p['url'],p['id'][1:])
            except Exception:
                continue
    # Within a relevance tier, read one label per brand before repeated shades.
    counts={}
    def priority(p):
        key=(score(p),p['brand'].casefold())
        counts[key]=counts.get(key,0)+1
        return -key[0],counts[key]
    return sorted(rows.values(),key=priority)

def search(store,q):
    if '://' not in q:
        q=re.sub('tres(e|é)mmé','tresemme',q,flags=re.I)
    term=quote_plus(q)
    if store=='Myntra':
        items=myntra_search(q)
    elif store in beauty.ORIGINS:items=beauty.search(store,q,page)
    elif store=='Flipkart':items=list(flip(page(FK+'/search?q='+term)))
    else:items=list(amazon(page(AM+'/s?k='+term)))
    items=list({x['id']:x for x in items}.values())[:50 if store=='Myntra' else 12]
    if re.search(r'\bshampoos?\b',q,re.I):
        items=[p for p in items if re.search(r'\bshampoos?\b',p['name'],re.I)
               and not re.search(r'\b(set of|combo|kit|duo|pack of|conditioner|[2-9]\s*pcs|baby|kids)\b',p['name'],re.I)
               and (store!='Myntra' or p.get('category')=='Shampoo')] if q.lower() in ('shampoo','shampoos') else items
        if store=='Myntra' and q.lower() in ('shampoo','shampoos'):
            items.sort(key=lambda p:p['id'] in hair)
    for x in items:x['checked']=int(time.time()//900)*900
    return items

catalog = {x['id']: x for x in json.loads((ROOT/'web/products.json').read_text(encoding='utf8'))}

hair = {x['id']:x for x in json.loads((ROOT/'web/shampoos.json').read_text(encoding='utf8'))}
catalog.update(hair)
catalog.update({p['id']:p for p in json.loads((ROOT/'web/extra.json').read_text(encoding='utf8'))})

def refresh(pid):
    p = catalog[pid].copy()
    p['price'] = None
    mydetail(p, page(p['url']))
    if not p['price']:
        raise ValueError('No current price')
    p['current'] = True
    return p

class Handler(SimpleHTTPRequestHandler):
    def handle(self):
        try:
            super().handle()
        except ConnectionError:
            pass  # A visitor left while the marketplace was responding.

    def log_message(self, format, *args):
        # BaseHTTPRequestHandler writes to stderr before sending headers.
        # A detached preview may have no reader, and searches are private.
        pass

    def end_headers(self):
        if self.path.startswith('/api') or self.command == 'POST':
            self.send_header('Cache-Control','no-store')
        elif not self.path.startswith('/img/'):
            self.send_header('Cache-Control','no-cache')
        super().end_headers()

    def __init__(self,*args,**kw):
        super().__init__(*args,directory=str(ROOT/'web'),**kw)
    def do_POST(self):
        if self.path != '/screen':
            return self.send_error(404)
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 24000 or self.headers.get_content_type() != 'application/json':
                raise ValueError()
            products = json.loads(self.rfile.read(size))
            if not isinstance(products, list) or len(products)>8:
                raise ValueError()
            if any(not isinstance(p,dict) or any(not isinstance(p.get(k),str) or len(p[k])>800
                   for k in ('brand','name')) for p in products):
                raise ValueError()
        except (TypeError, ValueError):
            return self.send_error(400)
        body=json.dumps(international.screen(products)).encode()
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u=urlsplit(self.path)
        if u.path!='/api':return super().do_GET()
        args=parse_qs(u.query)
        if 'refresh' in args:
            try:
                body=json.dumps(refresh(args['refresh'][0])).encode()
            except Exception:
                body=b'null'
            self.send_response(200)
            self.send_header('Content-Type','application/json')
            self.end_headers()
            return self.wfile.write(body)
        store=args.get('store',[''])[0]
        q=args.get('q',[''])[0].strip()[:1000]
        if store not in ('Amazon','Flipkart','Myntra',*beauty.ORIGINS) or not q:return self.send_error(400)
        try:
            rows=search(store,q)
            if 'details' in args:
                start=min(48,max(0,int(args['details'][0])-1))
                selected=rows[start:start+6]
                rows=list(pool.map(detail,selected))
            body=json.dumps(rows).encode()
        except Exception:
            return self.send_error(502,'Marketplace lookup failed')
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)

if __name__=='__main__':
    port=int(os.getenv('PORT','3000'))
    print(f'Open http://localhost:{port}',flush=True)
    server=ThreadingHTTPServer((os.getenv('SKINWISE_HOST','127.0.0.1'),port),Handler)
    import sys
    if '--open' in sys.argv:
        import webbrowser
        webbrowser.open(f'http://localhost:{port}')
    server.serve_forever()
