import test from 'node:test';import assert from 'node:assert/strict';
import {lineTotal,nextStock,lowStock,localDate} from '../lib/rules.mjs';
test('precio exacto en céntimos',()=>assert.equal(lineTotal(50,3),150));
test('cantidades inválidas',()=>assert.throws(()=>lineTotal(50,1.5)));
test('insumo agotado',()=>assert.deepEqual(nextStock('ingredient','depletion',5,-1),{quantity:4,confidence:'recorded'}));
test('mercadería sin saldo se rechaza',()=>assert.throws(()=>nextStock('merchandise','sale',1,-2)));
test('elaborado con déficit documental',()=>assert.deepEqual(nextStock('finished','sale',0,-2),{quantity:-2,confidence:'uncertain'}));
test('producción no prueba saldo físico',()=>assert.deepEqual(nextStock('finished','production',-2,5),{quantity:3,confidence:'uncertain'}));
test('umbral incluye igualdad y no afirma faltante de elaborado incierto',()=>{assert.equal(lowStock('ingredient',3,3),true);assert.equal(lowStock('finished',0,3),false);});
test('fecha Lima antes de medianoche local',()=>assert.equal(localDate(new Date('2026-12-02T02:00:00Z')),'2026-12-01'));

test('producción parcial reduce déficit sin inventar saldo',()=>assert.deepEqual(nextStock('finished','production',-120,50),{quantity:-70,confidence:'uncertain'}));
