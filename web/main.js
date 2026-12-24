const $=s=>document.querySelector(s)
const paths={
 heart:'M20.8 4.9a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.3a5.5 5.5 0 0 0 0-7.8Z',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0',
 spark:'M10 4Q11 13 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 4ZM19 1v6m-3-3h6M4 3v4M2 5h4',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
 filter:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
 sort:'M7 20V4L3 8m4-4 4 4m6-4v16l-4-4m4 4 4-4',
 close:'M5 5l14 14M19 5 5 19',
 all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 wash:'M6 10Q6 8 8 8h7q2 0 2 2v11H6zM9 8V5h5v3M11.5 5V2h7l2 2M9 13h5m-5 3h4',
 jar:'M3 10h18v8q0 2-2 2H5q-2 0-2-2ZM4 10V6h16v4M9 15h6',
 serum:'M10 6V4a2 2 0 0 1 4 0v2M8 6h8v4H8zM9 10v2l-3 2v7h12v-7l-3-2v-2M9 17h6',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
 lip:'M7 13h10v9H7zM8 13V9h8v4M9 9V5l6-3v7M7 17h10',
 drop:'M12 2S4 11 4 15a8 7 0 0 0 16 0c0-4-8-13-8-13ZM8 15q0 3 3 3',
 brush:'M8 12 5 5q7-5 14 0l-3 7ZM9 12l1 4h4l1-4M10 16v6h4v-6',
 shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
 alert:'M12 3 1 21h22ZM12 9v5m0 3v.2'
}
const icon=k=>'<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg></i>'
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i))
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=x=>'₹'+Number(x).toLocaleString('en-IN')
const read=(key,fallback)=>JSON.parse(localStorage.getItem(key)||'null')||fallback
const refreshed=new Map()
let profile=read('profile',{}), saved=read('saved',[]),filters={},base=[],extra=[],hair=[],live=[],cat=0,q='',favorites=false,run=0,status={},view=[]
const categories=[
 ['All products','all','',/.*/],['Cleansers','wash','cleanser',/cleanser|face ?wash|cleansing/i],
 ['Moisturizers','jar','moisturizer',/moisturi[sz]|day cream|night cream|water gel/i],
 ['Serums','serum','face serum',/serum|essence/i],['Sunscreens','sun','sunscreen',/sunscreen|sun ?block/i],
 ['Toners','drop','toner',/toner/i],['Lip care','lip','lip balm',/lip balm|lip mask|lip care/i],
 ['Makeup','brush','makeup',/makeup|lipstick|foundation|blush|mascara|kajal|lip tint|water tint|lip gloss|concealer|eye ?liner|compact|lip colour/i]]
const rules=[
 [/\bbenzene\b/i,'Benzene','Benzene is a known carcinogen. Do not use a product that lists it. A label cannot rule out contamination.',true],
 [/\b(?:ptfe|polytetrafluoroethylene|perfluoro[a-z0-9-]*|polyperfluoro[a-z0-9-]*|pfos|pfoa|pfas)\b/i,'Possible PFAS','This name may indicate a fluorinated substance. Properties and evidence vary. A name alone cannot establish cancer risk.'],
 [/\b(mercury|calomel|mercurous chloride|mercuric chloride|ammoniated mercury)\b/i,'Mercury compound','Potentially toxic. Avoid use and ask a healthcare professional for advice.',true],
 [/\b(clobetasol|betamethasone|mometasone|tretinoin|hydroquinone)\b/i,'Medicinal active','Use only under medical guidance. This app cannot assess treatment products.',true],
 [/\b(retinol|retinal(?:dehyde)?|retinyl \w+|adapalene|tretinoin|retinoate)\b/i,'Retinoid','Can cause dryness or peeling. Avoid during pregnancy or when planning pregnancy.'],
 [/\b(fragrance|parfume?|perfume|aroma|flavou?r)\b/i,'Fragrance or flavour','May trigger contact allergy, particularly on sensitive skin or lips.'],
 [/\b(limonene|linalool|citral|geraniol|eugenol|citronellol|cinnamal|coumarin)\b/i,'Fragrance allergen','May cause allergic contact dermatitis in sensitised people.'],
 [/\b(methylisothiazolinone|methylchloroisothiazolinone|benzisothiazolinone)\b/i,'Isothiazolinone','A known contact allergen. Avoid if sensitised.'],
 [/\b(formaldehyde|dmdm hydantoin|quaternium-15|diazolidinyl urea|imidazolidinyl urea|imidurea|bronopol)\b/i,'Formaldehyde or a releaser','Can trigger reactions in people with formaldehyde allergy.'],
 [/\b(alcohol denat|denatured alcohol|ethanol|sd alcohol|ethyl alcohol)\b/i,'Drying alcohol','May sting or dry compromised skin at higher concentrations.'],
 [/\b(glycolic acid|lactic acid|mandelic acid|salicylic acid)\b/i,'Acid','Can irritate at exfoliating levels. Low amounts may only adjust pH. Use sun protection.'],
 [/\b(sodium lauryl sulfate|sodium lauryl sulphate|menthol|peppermint oil|tea tree oil|tea tree essential oil|melaleuca alternifolia (?:\(tea tree\) )?leaf oil|mentha piperita oil|essential oil)\b/i,'Potential irritant','May sting or irritate sensitive or damaged skin.'],
 [/\b(lanolin|propolis|carmine|ci 75470|cocamidopropyl betaine|capb|cocoamido propyl betaine|coco amide propyl betaine|octocrylene|benzophenone[- ]3|oxybenzone)\b/i,'Possible contact allergen','Can trigger a reaction if you have a specific sensitivity.']
]
const shampooBenefits=[
 [/isethionate|sarcosinate|cocamidopropyl betaine|taurate|decyl glucoside|laureth sul(?:f|ph)ate/i,'Cleansers','These surfactants help lift oil and buildup. How drying a wash feels depends on the whole formula.'],
 [/polyquaternium[- ]?\d+|dimethicon(?:e|ol)|amodimethicone|cationic guar/i,'Conditioning agents','Can reduce friction and make hair easier to detangle.'],
 [/\bglycerin|panthenol|hyaluron/i,'Humectants','Bind water. Their effect may be short-lived in a rinse-off product.'],
 [/piroctone olamine|zinc pyrithione|climbazole/i,'Dandruff control','Targets yeast associated with dandruff. Follow the label for contact time.']]
const hairQuery=()=>/\bshampoos?\b/i.test(q)
const benefits=[
 [/niacinamide/i,'Niacinamide','Supports the skin barrier and may help manage excess oil.'],
 [/\bglycerin|glycerol|hyaluron|panthenol|propanediol|\bbetaine\b/i,'Humectants','Help attract and retain moisture.'],
 [/ceramide|squalane|shea butter|marula/i,'Emollients','Help soften skin and limit moisture loss.'],
 [/centella|allantoin|oat kernel/i,'Soothing ingredients','May help calm dry or irritated skin.'],
 [/ascorbic acid|ascorbyl|tocopher/i,'Antioxidants','Help protect against oxidative stress.'],
 [/dimethicone/i,'Dimethicone','Helps smooth the surface and reduce water loss.']]
function analyse(raw,shampoo=false){
 const flags=[],good=[]
 const s=(raw||'').replace(/fragrance[- ]free|free of fragrance/gi,'')
 for(const [re,label,note,stop] of rules){
   const hits=[...new Set(s.match(new RegExp(re,'gi'))||[])]
   if(hits.length)flags.push({label,note,hit:hits.map(x=>/^capb$/i.test(x)?'Cocamidopropyl betaine (CAPB)':x).join(', '),stop:stop||(label==='Retinoid'&&profile.pregnant)})
 }
 for(const word of (profile.avoid||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean)){
   const aliases=/\b(?:capb|cocoamido propyl betaine|coco amide propyl betaine|cocamidopropyl betaine)\b/i
   if((/^(fragrance|perfume|parfum)$/.test(word)&&flags.some(f=>f.label.startsWith('Fragrance')))||s.toLowerCase().includes(word)||(['capb','cocamidopropyl betaine'].includes(word)&&aliases.test(s)))flags.push({label:'On your avoid list',hit:word,note:'Excluded from your recommendations.',stop:true})
 }
 for(const [re,label,note] of (shampoo?shampooBenefits:benefits))if(re.test(s))good.push({label,note,hit:s.match(new RegExp('(?:'+re.source+')[a-z]*','i'))[0]})
 return {flags,good,block:flags.some(f=>f.stop)}
}
const badge=p=>!p.inci?'<div class="badge unknown">List unavailable</div>':p.a.flags.length?'<div class="badge warn">'+icon('alert')+(p.a.block?'Avoid':p.a.flags.length+' potential concern'+(p.a.flags.length>1?'s':''))+'</div>':'<div class="badge">'+icon('shield')+'No flags found</div>'
const shops=['Myntra','Purplle','Nykaa','Flipkart','Amazon']
function directId(term){
 return term.match(/^\d{5,12}$/)?.[0]||term.match(/^https:\/\/(?:www\.)?myntra\.com\/(?:[^?#]+\/)?(\d{5,12})(?:\/buy)?\/?(?:[?#].*)?$/i)?.[1]
}
const storesFor=term=>directId(term)?['Myntra']:shops
function shopURL(store,term){
 if(store==='Myntra'&&directId(term))return 'https://www.myntra.com/'+directId(term)
 let x=encodeURIComponent(term)
 if(store==='Nykaa')return 'https://www.nykaa.com/search/result/?q='+x
 if(store==='Purplle')return 'https://www.purplle.com/search?q='+x
 return store==='Myntra'?'https://www.myntra.com/'+encodeURIComponent(term.toLowerCase().replace(/[^a-z0-9]+/g,'-')):store==='Flipkart'?'https://www.flipkart.com/search?q='+x:'https://www.amazon.in/s?k='+x
}
if(innerWidth<540)$('#query').placeholder='Product or Myntra link…'
const norm=s=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/lipbalm/g,'lip balm').replace(/moisturiser/g,'moisturizer').replace(/[^a-z0-9]+/g,' ').trim()
function match(p){
 if(directId(q))return p.id==='m'+directId(q)
 const text=norm(p.name+' '+p.brand+' '+(p.category||'')+' '+(p.inci||''))
 if(cat&&!categories[cat][3].test(p.name+' '+p.category))return false
 if(/^shampoos?$/i.test(q))return productKind(p)?.[0]==='shampoo'&& !/dry shampoo/i.test(p.name)
 if(!q)return true
 if(/\btinted\b/i.test(q)&&(!/\btinted\b/i.test(p.name)||/\b(?:non[- ]?|no )tinted\b/i.test(p.name)))return false
 if(/vitamin c/i.test(q)&&!/(?:vitamin c\b|ascorb)/i.test(text))return false
 if(!directId(q)&&kindOf(q)&&productKind(p)?.[0]!==kindOf(q)[0])return false
 const compact=text.replaceAll(' ','')
 const brand=norm(p.brand).replaceAll(' ','')
 if(brand===norm(q).replaceAll(' ',''))return true
 return norm(q).split(' ').every(t=>compact.includes(t)||(t.length>3&&t.endsWith('s')&&compact.includes(t.slice(0,-1))))
}
function title(p){
 const names={m27955570:'Niacinamide 10% Face Serum · 10 ml',m19953114:'Barrier Repair Moisturizer · 100 g',m27464204:'Super Stay Lumi-Matte Foundation · 115',m20289510:'Gel Sunscreen SPF 50 PA++++'}
 if(names[p.id])return names[p.id]
 return p.name.toLowerCase().startsWith(p.brand.toLowerCase()+' ')?p.name.slice(p.brand.length+1):p.name
}
function price(p){return '<strong>'+money(p.price)+'</strong>'+(p.mrp>p.price?'<s>'+money(p.mrp)+'</s>':'')}
// Only an explicit, recent "show" decision can put a product on screen.
const evidence=new Map()
const noticeURL='https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts/unilever-issues-voluntary-us-recall-select-dry-shampoos-due-potential-presence-benzene'
const lotPDF='https://cdn.sanity.io/files/92ui5egz/production/37c6fa84b8f3c825ef1d86bb3ba90d54417e795a.pdf'
function sourceLink(url,name){
 return '<a target="_blank" rel="noopener" href="'+esc(url)+'">'+esc(name)+' ↗</a>'
}
let currentEvidence=[]
function coverageSummary(rows){
 const hasUS=rows.filter(r=>typeof r.us==='boolean')
 const status=field=>!hasUS.length?'No live result':hasUS.every(r=>r[field])?'Checked':hasUS.some(r=>r[field])?'Partial':'Unavailable'
 const domestic=rows.some(r=>r.status==='unknown')?'Incomplete':rows.some(r=>r.status==='limited')?'Limited coverage':rows.some(r=>r.status==='show'||r.reason==='india')?'Checked':'No live result'
 return '<ul class="coverageList">'+[['Indian consumer cases',domestic],['US case summaries',status('us')],['FDA recall notices',status('fda')],['Saved US cases and recall lots','Included']].map(([a,b])=>'<li>'+a+'<b>'+b+'</b></li>').join('')+'</ul>'
}
function showCoverage(){
 const reasons=new Set(currentEvidence.map(r=>r.reason))
 const texts={
   india:'An Indian consumer case matched a specific product.',
   hicks:'A waterproof mascara matched a product named in a US complaint about PFAS. This does not establish that the product caused cancer.',
   castillo:'A shampoo matched the Keratin Smooth line named in US complaints about DMDM hydantoin. A matching name cannot establish that a local formula is identical.',
   case:'A product name matched a US case summary describing a consumer claim.',
   notice:'A product matched the FDA notice index. The affected lots and local applicability need verification.',
   variant:'A dry shampoo matched a variant in the 2022 US recall. Its batch could not be verified.',
   lot:'A barcode and lot matched the 2022 US recall.'
 }
 modal('<h2>Safety checks</h2><p>Coverage for this view includes India and the United States. We hide product matches across stores. Allegations do not establish harm, and a US notice may concern a different formula or batch.</p>'+
 coverageSummary(currentEvidence)+[...reasons].filter(k=>texts[k]).map(k=>'<p>'+texts[k]+'</p>').join('')+
 '<button class="primary" id="checkLot">Check a dry shampoo batch</button><details open><summary>Sources and limits</summary><p>We search public summaries on '+sourceLink('https://www.casemine.com/','CaseMine')+' and use '+sourceLink('https://www.courtkutchehry.com/judgments','CourtKutchehry')+' as a limited Indian fallback. The first results page can omit cases. If both Indian checks fail, listings stay hidden. US lookups supplement the Indian screen. If unavailable, saved US exclusions still apply.</p>'+
 '<p>'+sourceLink('https://www.fda.gov/safety/recalls-market-withdrawals-safety-alerts','FDA recall index')+' covers recent public notices. Saved records include the '+sourceLink(noticeURL,'2022 US aerosol recall')+', '+sourceLink('https://www.casemine.com/judgement/us/66ef9d54db992e04c842f0d8','Hicks v. L’Oréal')+' and '+sourceLink('https://www.casemine.com/judgement/us/63ae6b6dae26300cb1d6dacc','Castillo v. Unilever')+'. We screen by product name and variant. Listings can be missed or incorrectly matched. No result guarantees safety.</p></details>')
 $('#checkLot').onclick=checkLot
}
function checkLot(){
 modal('<h2>Dry shampoo batch check</h2><p>Use this for the October 2022 US Unilever aerosol recall. It covers selected lots made before October 2021 due to possible benzene contamination.</p>'+
 '<form id="lotForm"><label>12-digit UPC barcode<input name="upc" inputmode="numeric" required maxlength="18" placeholder="Include leading zeros"></label><label>Lot code on the can<input name="lot" required maxlength="18" placeholder="Five digits, KK, then two digits" autocapitalize="characters"></label>'+
 '<button class="primary">Check this batch</button></form><div id="lotAnswer" role="status"></div>'+
 '<p><small>The codes stay in this browser. Check the '+sourceLink(lotPDF,'manufacturer’s lot list')+' and '+sourceLink(noticeURL,'FDA notice')+'. A different market or batch may have different guidance.</small></p>')
 const form=$('#lotForm'),out=$('#lotAnswer')
 let version=0
 form.oninput=()=>{version++;out.textContent=''}
 form.onsubmit=async e=>{
   e.preventDefault()
   const key=++version
   const upc=form.elements.upc.value.replace(/[ -]/g,'').replace(/^0(?=\d{12}$)/,'')
   const lot=form.elements.lot.value.toUpperCase().replace(/[ -]/g,'')
   out.className=''
   if(!/^\d{12}$/.test(upc)||!/^\d{5}KK\d{2}$/.test(lot)){
     out.textContent='Check the format. The US list uses 12 barcode digits and a lot code such as 12345KK67. Other formats cannot be verified here.'
     return
   }
   try{
     const data=await (await fetch('lots.json')).json()
     if(key!==version)return
     const row=data[upc]
     const hit=row?.lots.includes(lot)
     out.className=hit?'stop':''
     out.innerHTML='<h3>'+(hit?'Recall match · Stop using this can':'No match in this US notice')+'</h3>'+
      (row?'<p>'+esc(row.product)+' · '+esc(row.size)+'</p>':'')+
      '<p>'+(hit?'Follow the FDA notice and contact Unilever for instructions.':'This result only covers the 2022 US notice. Verify the codes on the actual can and check local recalls.')+'</p>'
   }catch{if(key===version)out.textContent='Could not load the lot list. Check the manufacturer’s PDF below.'}
 }
}
$('#coverage').onclick=showCoverage
$('#batch').onclick=checkLot

const decisions=new Map()
const screeningKey=p=>JSON.stringify([p.brand,p.name])
const outcome=p=>decisions.get(screeningKey(p))==='limited'?'show':decisions.get(screeningKey(p))
let checksInFlight=0
function screenProducts(candidates){
 const pending=candidates.filter(p=>!outcome(p))
 while(pending.length&&checksInFlight<2){
   const batch=[]
   while(pending.length&&batch.length<4){
     const p=pending.shift()
     if(outcome(p))continue
     decisions.set(screeningKey(p),'checking')
     batch.push({brand:p.brand,name:p.name})
   }
   if(batch.length)checkBatch(batch)
 }
 const waiting=candidates.some(p=>!outcome(p)||outcome(p)==='checking')
 const unavailable=candidates.some(p=>outcome(p)==='unknown')
 const hidden=candidates.some(p=>outcome(p)==='hidden')
 currentEvidence=candidates.map(p=>evidence.get(screeningKey(p))).filter(Boolean)
 const messages=[]
 const limited=currentEvidence.some(r=>r.status==='limited'||r.us===false||r.fda===false)
 if(waiting)messages.push('Checking consumer cases and recalls…')
 else if(limited)messages.push('Limited coverage · See sources above.')
 else if(currentEvidence.some(r=>r.status==='show'))messages.push('India and US · Cases and recall notices checked.')
 if(hidden)messages.push('Product matches hidden.')
 if(unavailable)messages.push('Some checks failed. Affected listings are hidden.')
 if(!messages.length)messages.push('India and US · Consumer cases and recalls')
 $('#screening').innerHTML=messages.join(' ')+(unavailable?' <button id="retry">Retry checks</button>':'')
 if(unavailable)$('#retry').onclick=()=>{
   for(const [key,value] of decisions)if(value==='unknown')decisions.delete(key)
   render()
 }
 return waiting
}
async function checkBatch(batch){
 checksInFlight++
 let results=[]
 try{
   const r=await fetch('/screen',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify(batch),signal:AbortSignal.timeout(40000)})
   if(r.ok){
     const data=await r.json()
     if(Array.isArray(data)&&data.length===batch.length)results=data
   }
 }catch{}
 batch.forEach((p,i)=>{
   const result=results[i]
   const key=screeningKey(p)
   evidence.set(key,result||{status:'unknown'})
   decisions.set(key,['show','hidden','limited'].includes(result?.status)?result.status:'unknown')
 })
 checksInFlight--
 render()
}
setInterval(()=>{
 decisions.clear();evidence.clear()
 if($('dialog').open&&$('#content img'))$('dialog').close()
 render()
},900000)

function render(){
 $('#count').textContent=saved.filter(p=>outcome(p)==='show').length||''
 $('#saved').classList.toggle('active',favorites)
 $('#discover').classList.toggle('active',!favorites)
 $('#cats').innerHTML=categories.map(([label,i],n)=>'<button class="'+(cat===n?'on':'')+'" data-cat="'+n+'">'+icon(i)+label+'</button>').join('')
 $('#title').textContent=favorites?'Saved products':q?'Results for “'+(directId(q)?'Myntra '+directId(q):q)+'”':cat?categories[cat][0]:'Recommended for you'
 $('#filters span').textContent=filters.max||filters.clear||filters.fresh||shops.includes(filters.shop)?' •':''
 const term=q||categories[cat][2]
 $('#sources').innerHTML=favorites?'Saved prices may have changed.':term?storesFor(term).map(k=>'<a target="_blank" rel="noopener" href="'+shopURL(k,term)+'">'+k+' ↗</a> '+esc(status[k]||'Checking…')).join(' · '):''
 $('#hairNote').hidden=!hairQuery()
 const collection=q?[...base,...extra,...hair]:cat?[...base,...extra]:base
 const all=new Map((favorites?saved:collection).map(p=>[p.id,{...p,current:false}]))
 for(const p of [...live,...refreshed.values()]){
   if(favorites&&!all.has(p.id))continue
   const old=all.get(p.id)
   all.set(p.id,{...p,current:true,variants:p.variants||old?.variants,key:p.key||old?.key,local:old?.local,inci:p.inci||old?.inci||'',archived:!p.inci&&!!old?.inci})
 }
 const matched=[...all.values()].filter(match)
 const fits=p=>(!filters.max||p.price<=+filters.max)&&(!filters.clear||!p.a.flags.length)&&(!filters.fresh||p.current)&&(!shops.includes(filters.shop)||filters.shop===p.store)
 const candidates=matched.map(assess).filter(Boolean)
 const eligible=candidates.filter(fits)
 const filtered=candidates.length-eligible.length
 const kinds=new Set(matched.map(p=>productKind(p)?.[0]).filter(Boolean))
 const kind=(!directId(q)&&kindOf(q)?.[0])||(kinds.size===1?[...kinds][0]:null)
 const sort=$('#sort').selectedIndex
 const pendingStores=term&&!favorites&&(storesFor(term).some(k=>!status[k]||status[k]==='Checking labels…')||broadPending)
 const missing=matched.filter(p=>!p.inci).length
 const direct=eligible.filter(p=>outcome(p)==='show')
 let alternatives=[]
 if(!favorites&&q&&kind&&!direct.length){
   const ids=new Set(matched.map(p=>p.id))
   alternatives=[...all.values()].filter(p=>!ids.has(p.id)&&productKind(p)?.[0]===kind)
      .map(assess).filter(p=>p&&fits(p))
 }
 const pool=[...eligible,...alternatives]
 const checking=screenProducts(pool)
 if(!checking&&!pendingStores&&!favorites&&q&&kind&&!direct.length&&!broadened&&norm(q)!==kind){
   broadened=true
   broadPending=true
   const id=run
   Promise.all(shops.map(store=>request(store,kind,id,0,true))).finally(()=>{
     if(id===run){broadPending=false;render()}
   })
 }
 const failed=pool.some(p=>outcome(p)==='unknown')
 const blocked=pool.some(p=>outcome(p)==='hidden')
 const fallback=!direct.length&&alternatives.length>0
 const options=fallback?alternatives.filter(p=>outcome(p)==='show'):direct
 view=favorites?options:shortlist(options,sort)
 const best=options[0]
 const empty=checking?'Checking consumer cases and recalls before recommending…':pendingStores?'Reading ingredient lists across stores…':
    favorites&&!saved.length?'Tap a heart to save a product here.':
    failed?'Complaint checks unavailable. Retry to see eligible products.':
    filtered?'No picks fit these filters.':
    blocked?'Matching products were withheld by the safety checks. Open Safety checks for details.':
    missing?'I couldn’t find a detailed ingredient list for a suitable match. Try a product category or paste the pack label in Ingredient checker.':
    matched.length?'No formula met the recommendation criteria for this search. Try another product in the same category.':
    'No matching products found. Try a category or a Myntra link.'
 $('#filterNotice').innerHTML=filtered?filtered+' outside your filters. <button id="clearCurrent">Clear filters</button>':''
 if(filtered)$('#clearCurrent').onclick=()=>{filters={};render()}
 const note=$('#choiceNote')
 note.textContent=''
 if(view.length&&!favorites){
   const intro=fallback?'Other '+kind+' options · '+(pendingStores||checking?'Still checking your search.':missing&&!eligible.length?'No suitable exact match had a detailed ingredient list.':'No exact match passed all checks and filters.'):
     (view.length===1?'One pick':view.length+' distinct picks')+' from '+matched.length+' matching '+(matched.length===1?'listing':'listings')+(pendingStores||checking?' · Still checking…':'')
   const shadeNote=view.some(p=>p.variants?.length>1||/\btinted\b/i.test(p.name))?' One listing per product. Check your shade before buying.':''
   note.textContent=intro+shadeNote+(fallback?' Alternatives may differ in shade, SPF or other features.':'')
 }
 $('#grid').innerHTML=view.map((p,n)=>{
  const section=''
  const label=favorites?'Saved pick':p===best?(view.length===1?'Our pick':'Top pick'):p.price<best.price?'Lower price':'Also worth considering'
  const other=view.filter(x=>x.id!==p.id).sort((a,b)=>b.score-a.score)[0]
  const comparison=p===best&&other&&p.a.flags.length<other.a.flags.length?'Fewer flagged groups than the next match.':p===best&&other&&p.score===other.score&&p.price<other.price?'Lower listed price at the same ingredient score.':''
  const summary='<div class="why"><b>'+label+'</b><p>'+esc(p.why)+'</p>'+(comparison?'<p>'+comparison+'</p>':'')+'</div>'+
   badge(p)+(p.caution?'<small class="flagList">'+esc(p.caution.hit)+' · '+esc(p.caution.note)+'</small>':'')+
   (!p.current||p.archived?'<small class="savedLabel">Saved formula · Check the pack</small>':'')
  const liked=saved.some(x=>x.id===p.id)
  return section+'<article tabindex="0" data-n="'+n+'"><div class="photo" style="--bg:'+(['#f4f2ef','#eaf5fb','#faf2eb','#fff6e7','#f2f6ed'][n%5])+'"><img loading="lazy" class="'+(/staze|minimalist|deconstruct|mars|foxtale|joseon|mamaearth|etude|maybelline/i.test(p.brand)?'plain':'')+'" alt="'+esc(p.brand)+'" src="'+esc(p.local||p.image)+'"></div><button class="save '+(liked?'liked':'')+'" aria-label="'+(liked?'Unsave':'Save')+' '+esc(p.name)+'">'+icon('heart')+'</button><div class="info"><div class="brandname">'+esc(p.brand)+'</div><h3>'+esc(title(p))+'</h3><div class="row"><div>'+price(p)+'</div><span class="meta">'+p.store+(p.current?' · Fetched':' · Saved price')+'</span></div>'+summary+'</div></article>'
 }).join('')||'<div class="empty">'+empty+'</div>'
}
let broadened=false,broadPending=false
async function request(store,term,id,details=0,broad=false){
 const update=value=>{if(!broad)status[store]=value}
 const key='/api?store='+store+'&q='+encodeURIComponent(term)
 try{
  const r=await fetch(key+(details?'&details='+details:''),{signal:AbortSignal.timeout(32000)})
  if(!r.ok)throw Error()
  const data=await r.json()
  if(id!==run)return
  if(!data.length){update('No listings returned');render();return}
  for(const item of data){
    let old=live.find(p=>p.id===item.id)
    if(old)Object.assign(old,{...item,inci:item.inci||old.inci})
    else live.push(item)
  }
  update(directId(term)?'Prices fetched':'Checking labels…')
  render()
  if(!details&&!directId(term)){
    const limit=18
    for(let start=1;start<=Math.min(limit,data.length)&&id===run;start+=6){
      await request(store,term,id,start,broad)
      if(!broad&&view.length===pickLimit&&view.every(match))break
    }
    if(!broad&&id===run&&status[store]==='Checking labels…'){status[store]='Prices fetched';render()}
  }
 }catch{if(id===run){update(details?'Labels unavailable':'Unavailable');render()}}
}
async function refreshHair(id){
 const selection=hair.filter(match).slice(0,6)
 for(const p of selection){
   if(id!==run)return
   try{
     const next=await (await fetch('/api?refresh='+p.id,{signal:AbortSignal.timeout(12000)})).json()
     if(id===run&&next?.id===p.id){
       refreshed.set(p.id,next)
       render()
     }
   }catch{}
 }
}
function start(index=0,term='',fav=false){
 ++run;broadened=false;broadPending=false;refreshed.clear();status={};live=[];q=term;cat=index;favorites=fav
 $('#query').value=q
 render()
 const target=q||categories[cat][2]
 if(hairQuery())refreshHair(run)
 if(target&&!fav)storesFor(target).forEach(k=>request(k,target,run))
}
function modal(s){$('#content').innerHTML=s;$('dialog').showModal();$('dialog').scrollTop=0}
$('#close').onclick=()=>$('dialog').close()
$('dialog').onclick=e=>{if(e.target===$('dialog')&&e.clientX<$('dialog').getBoundingClientRect().left||e.clientX>$('dialog').getBoundingClientRect().right)$('dialog').close()}
const disclaimer='<p><small>This screen covers selected ingredients only. It cannot detect unlisted contaminants such as benzene or PFAS. A flag indicates a possible concern, not proof of harm. Risk depends on dose, formulation, exposure and personal allergies. Confirm the current pack and consult a dermatologist for persistent reactions.</small></p>'
function report(a){
 const list=items=>items.map(f=>'<p><b>'+esc(f.label)+' · '+esc(f.hit)+'</b><br>'+esc(f.note)+'</p>').join('')
 return '<h3>Potential concerns</h3>'+(list(a.flags)||'<p>No matches in our watchlist. Other sensitivities are possible.</p>')+(a.good.length?'<h3>Ingredient benefits</h3>'+list(a.good):'')+disclaimer
}
function show(p){
 if(!p||outcome(p)!=='show')return
 const canRefresh=p.store==='Myntra'&&(!p.current||!p.inci)&&!directId(q)
 const links=shops.filter(k=>k!==p.store).map(k=>'<a target="_blank" rel="noopener" href="'+shopURL(k,p.brand+' '+title(p).split(' · ')[0].split(' ').slice(0,5).join(' '))+'">Search '+k+' ↗</a>').join(' &nbsp; ')
 modal('<div class="row"><img src="'+esc(p.local||p.image)+'" alt=""><div><h3>'+esc(p.name)+'</h3>'+price(p)+' '+badge(p)+'</div></div><p>'+p.store+' · '+(p.current?'Price fetched recently (up to 15 min cache)':'Saved price — check the listing for updates')+'</p>'+(canRefresh?'<button id="refresh">Check current price & ingredients ↗</button>':'')+(p.inci?((p.archived?'<p>Using a saved ingredient list for this listing.</p>':'')+report(p.a)+'<details><summary>Listed ingredients</summary><p>'+esc(p.inci)+'</p></details>'):(p.key?'<p><b>Selected ingredients only</b><br>'+esc(p.key)+'</p>':'')+'<p>No detailed list available. We cannot recommend this product. Check the label using the ingredient checker.</p>')+'<a class="primary" target="_blank" rel="noopener" href="'+esc(p.url)+'">View on '+p.store+' ↗</a><p class="more">'+links+'</p>')
 if(p.why)$('#content .row').insertAdjacentHTML('afterend','<h3>Why this pick</h3><p>'+esc(p.why)+'</p>')
 const record=evidence.get(screeningKey(p))
 if(record)$('#content').insertAdjacentHTML('beforeend','<details><summary>Safety check coverage</summary>'+coverageSummary([record])+'<p>Labels cannot reveal unlisted contaminants. Confirm local recalls and lot codes on the pack.</p></details>')
 const button=$('#refresh')
 if(button)button.onclick=async()=>{
   button.disabled=true;button.textContent='Checking…'
   try{
     const [next]=await (await fetch('/api?store=Myntra&q='+encodeURIComponent(p.url))).json()
     if(next&&next.id!==p.id)throw Error()
     if(!next)throw Error()
     refreshed.set(p.id,next);live=live.filter(x=>x.id!==p.id)
     saved=saved.map(x=>x.id===p.id?{...next,inci:next.inci||x.inci}:x)
     localStorage.setItem('saved',JSON.stringify(saved))
     render()
     if(button.isConnected&&$('dialog').open){
       $('dialog').close()
       show(view.find(x=>x.id===p.id))
     }
   }catch{button.textContent='Price unavailable. Check the store link below.'}
 }
}
$('#grid').onclick=e=>{
 const el=e.target.closest('article')
 if(!el)return
 const p=view[el.dataset.n]
 if(!e.target.closest('button'))return show(p)
 const {a,current,score,why,caution,kind,...item}=p
 saved=saved.some(x=>x.id===p.id)?saved.filter(x=>x.id!==p.id):[item,...saved]
 localStorage.setItem('saved',JSON.stringify(saved));render()
}
$('#grid').onkeydown=e=>{if(e.key==='Enter'&&e.target.matches('article'))e.target.click()}
$('#search').onsubmit=e=>{e.preventDefault();start(0,$('#query').value.trim())}
$('#cats').onclick=e=>{const b=e.target.closest('button');if(b)start(+b.dataset.cat,'',favorites)}
$('.trends').onclick=e=>{if(e.target.matches('button'))start(0,e.target.textContent)}
$('#home').onclick=$('#discover').onclick=()=>{filters={};$('#sort').selectedIndex=0;start()}
$('#saved').onclick=()=>{filters={};start(0,'',true)}
$('#sort').onchange=render
function prefs(type,obj){
 modal($('#'+type+'Form').innerHTML)
 const form=$('dialog form')
 for(const el of form.elements)if(el.name&&obj[el.name])el[el.type==='checkbox'?'checked':'value']=obj[el.name]
 form.onsubmit=e=>{
   e.preventDefault()
   let opts=Object.fromEntries(new FormData(form))
   if(type==='profile'){profile=opts;localStorage.setItem('profile',JSON.stringify(profile))}
   else filters=opts
   $('dialog').close();render()
 }
 if(type==='filter')$('dialog #reset').onclick=()=>{filters={};$('dialog').close();render()}
}
$('#filters').onclick=()=>prefs('filter',filters)
$('#profile').onclick=()=>prefs('profile',profile)
$('#checker').onclick=()=>{
 modal('<h2>Ingredient checker</h2><p>Paste the ingredients from your product label. The check runs locally.</p><form><textarea required rows="5" maxlength="10000" aria-label="Ingredient list" placeholder="Aqua, glycerin, parfum…"></textarea><button class="primary">Analyse ingredients</button></form><div id="result" aria-live="polite"></div>')
 $('dialog form').onsubmit=e=>{e.preventDefault();$('#result').innerHTML=report(analyse($('textarea').value))}
}
$('#method').onclick=()=>modal('<h2>How we analyse</h2><h3>Consumer complaints and recalls</h3><p>Open Safety checks to see Indian and US coverage, including FDA recall notices. Listings matching a saved US case or affected dry shampoo variant are withheld as a precaution, even when the local formula or lot is unknown.</p><p>Before showing a product, we search <a href="https://www.casemine.com/search/in/" target="_blank" rel="noopener">CaseMine</a> for public Indian consumer commission records using its brand and product type. When CaseMine is unavailable we use <a target="_blank" rel="noopener" href="https://www.courtkutchehry.com/judgments">CourtKutchehry</a> instead. Its summaries often omit product names. We hide products identified by name in a complaint, including seller disputes and dismissed complaints. A brand or category mention alone leaves products eligible. If the lookup fails, listings stay hidden until the check succeeds. A complaint does not establish harm.</p><p>Only the first public results page is screened. Unpublished cases, missing details and spelling differences can lead to missed or incorrect matches. Checks are cached for up to 15 minutes. Specific exclusions also apply to previously identified cases.</p><h3>Marketplace listings</h3><p>The starter collection uses saved Myntra listings. When an exact search yields no pick, we may search the same category across marketplaces for alternatives. Search checks up to 50 Myntra results and up to twelve per other marketplace. It checks up to 18 product pages per store in batches of six. Shampoo searches also include saved Myntra options. Purplle uses selected category pages and Nykaa requires readable public product data. Paste a Myntra link or product ID to check a specific listing. Prices can vary by seller, shade, size and location. A missing result may mean the store blocked access.</p><p>We look for a detailed list rather than a few featured ingredients. Store lists may still be incomplete. We check names against a limited watchlist and prioritise fewer concerns and ingredients suited to your profile. We require at least eight listed entries and a recognised ingredient role for the category. We omit formulas with three or more watchlist groups as a conservative preference. A count cannot measure toxicity. We skip possible PFAS, formaldehyde releasers and isothiazolinones as a precaution. Sensitive profiles also skip fragrance, drying alcohol and potential irritant flags. Profile fit, ingredient roles, flag count and recent labels determine up to five picks. We group shades, sizes and repeat listings using available colour links, product names and ingredient lists. Sorting rearranges these picks. A shortlist cannot establish efficacy or safety.</p>'+disclaimer+'<a href="https://www.fda.gov/cosmetics/cosmetic-ingredients/allergens-cosmetics" target="_blank" rel="noopener">FDA guide to cosmetic allergens ↗</a>')
async function loadCatalogue(){
 const readList=async path=>{
   const response=await fetch(path)
   if(!response.ok)throw Error('Catalogue unavailable')
   return response.json()
 }
 const lists=await Promise.allSettled(['products.json','extra.json','shampoos.json'].map(readList))
 base=lists[0].value||[]
 extra=lists[1].value||[]
 hair=lists[2].value||[]
 const requested=(new URLSearchParams(location.search).get('q')||'').trim().slice(0,1000)
 if(!run&&requested)start(0,requested)
 else render()
 if(lists.some(x=>x.status==='rejected')){
   $('#connection').hidden=false
 }
}
loadCatalogue()
