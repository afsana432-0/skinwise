// Optional offline regression checks. Run with node test_picks.js.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const main=fs.readFileSync(__dirname+'/web/main.js','utf8')
const {shortlist}=require('node:vm').runInNewContext(
 main.match(/^const norm=.*$/m)[0]+'\n'+fs.readFileSync(__dirname+'/web/picks.js','utf8')+'\n;({shortlist})')
function make(name,id,score,brand='DOT & KEY'){
 return {name,id,brand,kind:'sunscreen',inci:'different pigment '+id,price:200+score,score}
}
const a=make('DOT & KEY Strawberry Dew Tinted Sunscreen In-Vivo Tested SPF 50+ PA++++ 50ml Warm Ivory 02','a',10)
const b=make('Dot and Key Strawberry Dew Tinted Sunscreen With SPF 50+ PA++++ - 30 ml - 04 Almond','b',9,'Dot and Key')
const c=make('WishCare Daily Fluid Tinted Sunscreen SPF50PA++++ - 50 ml - M201','c',8,'WishCare')
const d=make('WishCare Daily Fluid Tinted Sunscreen SPF 50PA++++ - 50 ml - L101','d',7,'WishCare')
const e=make('Tinted Sunscreen SPF50 Ocean Finish','e',6)
const f=make('Tinted Sunscreen SPF50 Glacier Finish','f',5)
const g=make('Strawberry Dew Tinted Sunscreen SPF 30','g',4)
const h=make('Clear Sunscreen SPF 50','h',3)
const ids=(items,sort=0)=>Array.from(shortlist(items,sort),p=>p.id)
assert.deepEqual(ids([b,d,e,c,f,g,a,h]),['a','c','e','f','g'])
assert.deepEqual(ids([a,b,c,d,e,f,g,h],1),['g','f','e','c','a'])
assert.deepEqual(ids([{...a,variants:['b']},{...b,name:'Dew SPF 50 Tinted Mystery Shade'}]),['a'])
assert.deepEqual(ids([a,b,c,d]),['a','c'])
assert.deepEqual(ids([a,{...g,inci:a.inci}]),['a','g'])
