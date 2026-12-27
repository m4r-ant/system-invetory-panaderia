import test from 'node:test';
import assert from 'node:assert/strict';
import {findScannedProduct,normalizeCode} from '../lib/scan-code.mjs';
const products=[{sku:'PAN-001'},{sku:'7750182000123'},{sku:'012345678905'},{sku:'0987654321098'}];
test('busca el código exacto, sin importar espacios ni minúsculas',()=>{
 assert.equal(findScannedProduct(products,' pan-001\n'),products[0]);
 assert.equal(findScannedProduct(products,'7750182000123'),products[1]);
});
test('reconoce el mismo UPC-A con o sin cero inicial',()=>{
 assert.equal(findScannedProduct(products,'0012345678905'),products[2]);
 assert.equal(findScannedProduct(products,'987654321098'),products[3]);
});
test('no acepta códigos parciales ni desconocidos',()=>{
 for(const code of ['PAN','PAN-0011','','https://ejemplo.test/PAN-001'])assert.equal(findScannedProduct(products,code),undefined);
});
test('solo acepta como código de producto textos sin espacios ni enlaces',()=>{
 assert.equal(normalizeCode(' 7750182000123 '),'7750182000123');
 for(const code of ['','https://ejemplo.test/x','dos palabras','x'.repeat(41)])assert.equal(normalizeCode(code),null);
});
