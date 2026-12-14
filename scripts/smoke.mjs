// Run only against a disposable local demo database while npm run dev is running.
// This suite intentionally creates fictional products, sales, movements and accounts' activity.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {localDate} from '../lib/rules.mjs';
const origin=process.env.APP_ORIGIN;
if(!process.argv.includes('--demo')||!origin||!['localhost','127.0.0.1'].includes(new URL(origin).hostname)||process.env.NODE_ENV==='production')throw Error('Only local demo allowed');
const password=process.env.DEMO_PASSWORD;if(!password)throw Error('DEMO_PASSWORD required');
async function login(username){
 const r=await fetch(origin+'/api/v1/auth/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({username,password})});assert.equal(r.status,200,await r.clone().text());const cookie=r.headers.get('set-cookie')?.split(';')[0];assert.ok(cookie);return cookie;
}
async function call(cookie,path,body,opts={}){
 const r=await fetch(origin+'/api/v1/'+path,{method:body===undefined?'GET':'POST',headers:{Cookie:cookie,Origin:origin,'Content-Type':'application/json','Idempotency-Key':opts.key??randomUUID()},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,data:await r.json()};
}
const owner=await login('dueno'),seller=await login('vendedora'),baker=await login('panadero'),pastry=await login('pastelero');
const suffix=randomUUID().slice(0,8).toUpperCase();
async function product(kind,name,areas,sellable,price){
 const r=await call(owner,'products',{sku:'QA-'+suffix+'-'+kind.toUpperCase(),name:'QA '+name,kind,unit:kind==='ingredient'?'saco':'unidad',areas,minStock:1,sellable,priceCents:price});assert.equal(r.status,201,JSON.stringify(r));return r.data.id;
}
async function get(cookie,id){const r=await call(cookie,'products');assert.equal(r.status,200);const p=r.data.find(p=>p.id===id);assert.ok(p);return p;}
const stock=await product('merchandise','Mercadería',['sales'],true,150);
const flour=await product('ingredient','Harina',['bakery','pastry'],false,null);
const bread=await product('finished','Pan',['bakery','sales'],true,50);
assert.equal((await call(seller,'products',{sku:'DENIED'})).status,403);
const init=await get(owner,stock);
assert.equal((await call(owner,'stock-counts',{productId:stock,version:init.version,counted:1,reason:'QA inicial'})).status,201);
const receipt={lines:[{productId:flour,quantity:3}]},key=randomUUID();
const r1=await call(owner,'inventory/receipts',receipt,{key}),r2=await call(owner,'inventory/receipts',receipt,{key});assert.equal(r1.status,201);assert.equal(r2.status,201);assert.deepEqual(r1.data,r2.data);assert.equal(Number((await get(owner,flour)).quantity),3);
assert.equal((await call(owner,'inventory/receipts',{lines:[{productId:flour,quantity:4}]},{key})).status,409);
assert.equal((await call(baker,'inventory/depletions',{lines:[{productId:flour,quantity:1}]})).status,201);assert.equal(Number((await get(owner,flour)).quantity),2);
const sale={lines:[{productId:stock,quantity:1,expectedUnitPriceCents:150}],paymentMethod:null};
const competing=await Promise.all([call(seller,'sales',sale),call(seller,'sales',sale)]);
assert.deepEqual(competing.map(x=>x.status).sort(),[201,409]);assert.equal(Number((await get(owner,stock)).quantity),0);
const oldPrice={lines:[{productId:bread,quantity:2,expectedUnitPriceCents:50}],paymentMethod:null};
assert.equal((await call(owner,'products/'+bread+'/prices',{priceCents:70})).status,201);
assert.equal((await call(seller,'sales',oldPrice)).status,409);
const newPrice={lines:[{productId:bread,quantity:2,expectedUnitPriceCents:70}],paymentMethod:null};
const s=await call(seller,'sales',newPrice);assert.equal(s.status,201);assert.equal(s.data.totalCents,140);assert.equal((await get(owner,bread)).confidence,'uncertain');assert.equal(Number((await get(owner,bread)).quantity),-2);
const p=await get(owner,bread);assert.equal((await call(owner,'stock-counts',{productId:bread,version:p.version,counted:5,reason:'QA conciliación'})).status,201);
assert.equal((await call(owner,'stock-counts',{productId:bread,version:p.version,counted:6,reason:'QA obsoleto'})).status,409);assert.equal(Number((await get(owner,bread)).quantity),5);
const date=localDate();
const plan=await call(owner,'production/plans',{productId:bread,target:500,date,shift:'day'});assert.equal(plan.status,201);assert.equal(Number((await get(owner,bread)).quantity),5);
const bakerPlans=await call(baker,'production/plans');assert.equal(bakerPlans.status,200);assert.ok(bakerPlans.data.some(p=>p.id===plan.data.id&&p.target===500));
const otherPlans=await call(pastry,'production/plans');assert.equal(otherPlans.status,200);assert.ok(!otherPlans.data.some(p=>p.id===plan.data.id));
assert.equal((await call(seller,'production/plans')).status,403);
const tomorrow=new Date(date+'T12:00:00Z');tomorrow.setUTCDate(tomorrow.getUTCDate()+1);const future=tomorrow.toISOString().slice(0,10);
const futurePlan=await call(owner,'production/plans',{productId:bread,target:100,date:future,shift:'night'});assert.equal(futurePlan.status,201);
assert.ok((await call(baker,'production/plans')).data.some(p=>p.id===futurePlan.data.id));
assert.ok((await call(baker,'production/plans?date='+future)).data.some(p=>p.id===futurePlan.data.id));
assert.equal((await call(baker,'production/plans?date=invalid')).status,400);
assert.equal((await call(baker,'products/'+bread+'/production-areas',{areas:['pastry']})).status,403);
assert.equal(Number((await get(owner,bread)).quantity),5);
const actual={productId:bread,date,shift:'day',actual:2,planId:plan.data.id,afterCount:false};
assert.equal((await call(baker,'production/records',actual)).status,409);
const a=await call(baker,'production/records',{...actual,afterCount:true});assert.equal(a.status,201);assert.equal(Number((await get(owner,bread)).quantity),7);
assert.equal((await call(seller,'reports/summary')).status,403);
console.log('Integration smoke passed: permissions, count/version, receipt idempotency, concurrent sale, pricing, uncertainty, production plan and cutoff. Data remains in demo DB.');
