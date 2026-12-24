// Each match needs a useful role in this product type, beyond passing the watchlist.
const purposes=[
 ['lip balm',/lip ?balm|lip care|lip mask/,[
  [/petrolatum|shea butter|hydrogenated polyisobutene|castor (?:seed )?oil|ricinus communis seed oil|beeswax|cocoa butter/i,'helps soften lips and slow moisture loss']]],
 ['mascara',/mascara/,[
  [/trimethylsiloxysilicate|acrylates copolymer|polyvinyl alcohol/i,'forms a film that helps colour stay on lashes'],
  [/carnauba wax|beeswax|candelilla wax/i,'adds structure to the coating on each lash']]],
 ['hair serum',/\b(?:hair|scalp)\b.*\bserum\b|\bserum for (?:the )?(?:hair|scalp)\b/,[
  [/amodimethicone|dimethicone|cyclopentasiloxane/i,'adds slip to help hair detangle'],
  [/panthenol|glycerin|sodium hyaluronate/i,'binds moisture. This alone cannot establish hair growth']]],
 ['conditioner',/\bconditioner\b/,[
  [/behentrimonium chloride|behentrimonium methosulfate|cetrimonium chloride|amodimethicone|dimethicone/i,'helps smooth the hair surface and reduce tangling']]],
 ['dry shampoo',/dry shampoo/,[[/rice starch|oryza sativa starch|aluminum starch octenylsuccinate|tapioca starch|corn starch/i,'absorbs surface oil between washes']]],
 ['shampoo',/shampoo/,[
  [/sodium (?:cocoyl isethionate|lauroyl sarcosinate|methyl cocoyl taurate|laureth sul(?:f|ph)ate)|decyl glucoside|cocamidopropyl betaine|sodium lauryl sul(?:f|ph)ate|sodium lauryl ether sul(?:f|ph)ate/i,'helps lift scalp oil and buildup'],
  [/polyquaternium[- ]?\d+|amodimethicone|dimethicon(?:e|ol)|guar hydroxypropyltrimonium chloride|cationic guar gum/i,'can reduce tangling during washing'],
  [/piroctone olamine|climbazole|zinc pyrithione/i,'targets yeast associated with dandruff']]],
 ['cleanser',/cleanser|face ?wash|cleansing/,[
  [/sodium lauroyl sarcosinate|decyl glucoside|cocamidopropyl betaine|sodium laureth sul(?:f|ph)ate|sodium cocoyl isethionate|poloxamer \d+|coco glucoside/i,'helps remove oil and residue when rinsed off']]],
 ['sunscreen',/sunscreen|sun ?block|sun screen|\bspf\s?\d+/,[
  [/diethylamino hydroxybenzoyl hexyl benzoate|butyl methoxydibenzoylmethane|avobenzone|zinc oxide|bemotrizinol/i,'filters UVA rays. Check the pack for the tested protection rating']]],
 ['foundation',/foundation/],['lipstick',/lipstick|lip colour/],['lip tint',/lip tint|water tint/],['lip gloss',/lip gloss/],
 ['eyeliner',/eye ?liner|kajal/],['concealer',/concealer/],['blush',/blush/],
 ['moisturizer',/moisturi[sz]|day cream|night cream|water gel/],['serum',/serum|essence/],['toner',/toner/]
]
const makeupRoles=[
 [/trimethylsiloxysilicate|acrylates copolymer/i,'forms a film that helps hold pigment in place'],
 [/dimethicone|isododecane|castor oil|octyldodecanol/i,'helps the colour spread evenly'],
 [/silica|kaolin/i,'absorbs some surface oil for a less shiny finish']]
const skinRoles=[
 [/ceramide(?: np| ap| eop)?|squalane|shea butter|dimethicone|marula oil/i,'helps reduce moisture loss'],
 [/niacinamide/i,'supports the skin barrier and may help manage excess oil'],
 [/panthenol|glycerin|sodium hyaluronate|hyaluronic acid|propanediol|glycerol/i,'helps draw water into the outer layer of skin'],
 [/allantoin|centella asiatica|oat kernel/i,'may soothe irritated skin'],
 [/(?:3-o-)?ethyl ascorbic acid|ascorbic acid|sodium ascorbyl phosphate|ascorbyl glucoside|ascorbyl tetraisopalmitate/i,'provides antioxidant support']]
const kindOf=text=>purposes.find(([,pattern])=>pattern.test(norm(text)))
const productKind=p=>kindOf(p.name)||kindOf(p.category||'')
function assess(p){
 const kind=productKind(p),s=p.inci||''
 if(!kind||s.split(',').filter(x=>x.trim()).length<8||/\b(combo|kit|set of)\b/i.test(p.name))return
 const a=analyse(s,kind[0].includes('shampoo'))
 if(a.flags.length>=3||a.block||a.flags.some(f=>['Possible PFAS','Formaldehyde or a releaser','Isothiazolinone'].includes(f.label)))return
 if(profile.skin==='Sensitive'&&a.flags.some(f=>/fragrance|irritant|drying alcohol/i.test(f.label)))return
 const skin=['serum','moisturizer','toner'].includes(kind[0])
 const roles=kind[2]||(skin?skinRoles:makeupRoles)
 const reasons=roles.flatMap(([pattern,note])=>{
   const hit=s.match(pattern)?.[0]
   return hit?[{hit,note}]:[]
 })
 if(!reasons.length)return
 const pref=(skin||roles===makeupRoles)?{Dry:/ceramide|squalane|glycerin|panthenol|butter|hyaluron|dimethicone/i,Oily:/niacinamide|silica|kaolin/i,Combination:/niacinamide|hyaluron/i,Sensitive:/allantoin|centella|panthenol/i}[profile.skin]:null
 const suited=reasons.find(r=>pref?.test(r.hit))
 const intent=/vitamin c/i.test(q)?/ascorb/i:/niacinamide/i.test(q)?/niacinamide/i:/dandruff/i.test(q)?/piroctone|climbazole|pyrithione/i:/frizz|detangl/i.test(q)?/quaternium|guar|dimethicon/i:null
 const targeted=reasons.find(r=>intent?.test(r.hit))
 const reason=targeted||suited||reasons[0]
 const second=reasons.find(r=>r!==reason)
 const extra=second?' '+second.hit+' '+second.note+'.':''
 const caution=a.flags.find(f=>/fragrance|retinoid|irritant/i.test(f.label))||a.flags[0]
 const score=(targeted?4:0)+(suited?3:0)+Math.min(2,reasons.length)-a.flags.length*(profile.skin==='Sensitive'?4:2)+(p.current&&!p.archived?1:0)
 return {...p,a,kind:kind[0],score,why:(suited===reason?'For '+profile.skin.toLowerCase()+' skin, ':'')+reason.hit+' '+reason.note+'.'+extra,caution}
}
const pickLimit=5
function family(p){
 const clean=s=>norm(s).replace(/\band\b/g,'').replaceAll(' ','')
 const brand=clean(p.brand)
 const text=norm(p.name)
 const spf=text.match(/\bspf *(\d+)/)?.[1]
 const tinted=/\btint(?:ed)?\b/.test(text)&&!/(?:un|non ?|no )tinted/.test(text)
 let model=text.replace(/\bspf *(\d+) *(?:pa\b)?/g,'spf$1 ')
   .replace(/\b(?:in vivo tested|dermatologically tested|unisex|for men and women|for women|for men|pa|and|with)\b/g,' ')
   .replace(/\b(?:pack of \d+|\d+(?: \d+)? *(?:ml|g|gm|gms|grams|oz|litres?))\b/g,' ')
   .trim()
 // Keep product line, active strengths and finish. Strip trailing colour codes and names.
 if(['sunscreen','foundation','concealer','lipstick','lip balm','lip tint','lip gloss','blush','mascara','eyeliner'].includes(p.kind)){
   model=model.replace(/(?:\s+(?:shade|no|[a-z]?\d{1,3}[a-z]?|porcelain|ivory|sand|warm|cool|neutral|honey|peach|caramel|almond|beige|walnut|hazelnut|nude|cinnamon|fair|light|medium|tan|deep|dark|golden|vanilla|mocha|espresso|buff|rose|pink|red|brown|black|blackest|mauve|coral|berry|plum|seashell|natural))+$/,'')
 }
 const compact=clean(model)
 return {brand,spf,tinted,model:compact.startsWith(brand)?compact.slice(brand.length):compact,
         ingredients:clean(p.inci),ids:new Set([p.id,...(p.variants||[])].filter(Boolean))}
}
function sameFamily(a,b){
 if(a.brand!==b.brand||a.tinted!==b.tinted||(a.spf&&b.spf&&a.spf!==b.spf))return false
 if([...a.ids].some(id=>b.ids.has(id)))return true
 return (a.model&&a.model===b.model)||(a.ingredients&&a.ingredients===b.ingredients)
}
function shortlist(items,sort){
 const ranking=(a,b)=>b.score-a.score||Number(b.current)-Number(a.current)||a.price-b.price
 const picks=[],seen=[]
 for(const p of items.sort(ranking)){
   const key=family(p)
   const duplicate=seen.some(x=>x.kind===p.kind&&sameFamily(x.key,key))
   seen.push({kind:p.kind,key})
   if(!duplicate)picks.push(p)
   if(picks.length===pickLimit)break
 }
 if(sort)picks.sort([null,(a,b)=>a.price-b.price,(a,b)=>b.price-a.price,(a,b)=>a.a.flags.length-b.a.flags.length][sort])
 return picks
}
