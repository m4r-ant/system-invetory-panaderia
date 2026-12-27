import test from 'node:test';
import assert from 'node:assert/strict';
import {productionAreas,areaLabel,groupOrders,orderProgress,visibleOrders} from '../lib/production-view.mjs';
import {localDate} from '../lib/rules.mjs';
test('sales is not a production destination',()=>{assert.deepEqual(productionAreas(['sales','bakery']),['bakery']);assert.equal(areaLabel(['sales']),'Sin área de producción');});
test('both production areas remain explicit',()=>assert.equal(areaLabel(['bakery','pastry','sales']),'Panadería y Pastelería'));
test('orders are grouped by date and shift',()=>{const p=[{date:'2026-12-14',shift:'night',id:'2'},{date:'2026-12-13',shift:'night',id:'1'},{date:'2026-12-14',shift:'night',id:'3'}];assert.deepEqual(groupOrders(p).map(g=>g.orders.map(x=>x.id)),[['1'],['2','3']]);});
test('unknown production is not zero',()=>assert.deepEqual(orderProgress({target:500,actual:null}),{state:'unknown',remaining:null}));
test('registered partial and completed quantities are different',()=>{assert.deepEqual(orderProgress({target:500,actual:'200'}),{state:'partial',remaining:300});assert.deepEqual(orderProgress({target:500,actual:'510'}),{state:'met',remaining:0});});
test('Lima date uses calendar date, not browser locale formatting',()=>assert.equal(localDate(new Date('2026-12-14T00:04:24Z')),'2026-12-13'));
test('yesterday stays visible only while something is missing',()=>{
 const p=(id,date,shift,actual)=>({id,date,shift,target:10,actual});
 const plans=[p('old','2026-12-24','night',null),p('forgotten','2026-12-26','day',null),p('day','2026-12-26','day','4'),p('night','2026-12-26','night','4'),p('met','2026-12-26','night','10'),p('today','2026-12-27','day','10')];
 assert.deepEqual(visibleOrders(plans,'2026-12-27','2026-12-26').map(x=>x.id),['forgotten','night','today']);
});
