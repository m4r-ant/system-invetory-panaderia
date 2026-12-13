import test from 'node:test';
import assert from 'node:assert/strict';
import {stockState,purchases,ownerSection} from '../lib/owner-view.mjs';
const flour={name:'Harina',kind:'ingredient',quantity:'2',confidence:'recorded',min_stock:3};
test('known low stock appears in purchase list',()=>assert.equal(stockState(flour),'buy'));
test('unknown or invalid stock is never a purchase estimate',()=>{for(const p of [{...flour,confidence:'uncertain'},{...flour,confidence:'uninitialized'},{...flour,quantity:'-2'},{...flour,quantity:''}])assert.equal(stockState(p),'check');});
test('finished products are not purchases',()=>assert.equal(stockState({...flour,kind:'finished',quantity:'0'}),'recorded'));
test('purchase list excludes unknown, sufficient and finished',()=>assert.deepEqual(purchases([flour,{...flour,confidence:'uncertain'},{...flour,quantity:'5'},{...flour,kind:'finished'}]),[flour]));
test('navigation groups old and new routes',()=>{for(const s of ['inventario/taller','inventario/detalle/bodega','recepcion','conciliacion','historial','catalogo'])assert.equal(ownerSection(s),'inventario');assert.equal(ownerSection('ventas/nueva'),'ventas');assert.equal(ownerSection('usuarios'),'configuracion');assert.equal(ownerSection('reportes'),'reportes');});
