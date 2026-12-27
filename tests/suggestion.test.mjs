import test from 'node:test';
import assert from 'node:assert/strict';
import {suggestTarget,suggestionBasis} from '../lib/suggestion.mjs';
import {addDays} from '../lib/rules.mjs';
const today='2026-12-27',date='2026-12-28'; // Monday
const suggest=(sold,openDays=Object.keys(sold))=>suggestTarget({date,today,openDays,sold});
test('fechas cruzan mes y año',()=>{assert.equal(addDays('2026-12-31',1),'2027-01-01');assert.equal(addDays('2027-03-01',-1),'2027-02-28');});
test('sin ventas no inventa una cantidad',()=>assert.equal(suggest({}),null));
test('promedia el mismo día de la semana y redondea hacia arriba',()=>assert.deepEqual(suggest({'2026-12-21':100,'2026-12-14':121,'2026-12-26':900}),{target:111,basis:'weekday',days:2}));
test('con un solo lunes usa los días recientes',()=>assert.deepEqual(suggest({'2026-12-21':100,'2026-12-26':50}),{target:75,basis:'recent',days:2}));
test('un día abierto sin vender el producto cuenta como cero',()=>assert.deepEqual(suggest({'2026-12-24':60},['2026-12-24','2026-12-25','2026-12-26']),{target:20,basis:'recent',days:3}));
test('los días anteriores a la primera venta del producto no cuentan',()=>assert.equal(suggest({'2026-12-26':40},['2026-12-20','2026-12-26']).target,40));
test('hoy, incompleto, solo cuenta si no hay más datos',()=>{assert.deepEqual(suggest({[today]:12}),{target:12,basis:'today',days:1});assert.equal(suggest({[today]:12,'2026-12-26':40}).target,40);});
test('explica en qué se basa',()=>{assert.match(suggestionBasis({basis:'weekday',days:3},date),/últimos 3 lunes/);assert.match(suggestionBasis({basis:'recent',days:1},date),/1 día/);});
