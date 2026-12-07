import test from 'node:test';
import assert from 'node:assert/strict';
import {inventorySection,productsInSection} from '../lib/inventory-sections.mjs';
const products=[{sku:'AZ-V',kind:'merchandise',unit:'paquete'},{sku:'AZ-T',kind:'ingredient',unit:'saco'},{sku:'PAN',kind:'finished',unit:'unidad'},{sku:'HAR',kind:'ingredient',unit:'saco'}];
test('bodega contiene elaborados y mercadería',()=>assert.deepEqual(productsInSection(products,'bodega').map(p=>p.sku),['AZ-V','PAN']));
test('taller contiene insumos',()=>assert.deepEqual(productsInSection(products,'taller').map(p=>p.sku),['AZ-T','HAR']));
test('cada SKU aparece exactamente una vez',()=>{const all=[...productsInSection(products,'bodega'),...productsInSection(products,'taller')];assert.equal(all.length,products.length);assert.equal(new Set(all.map(p=>p.sku)).size,products.length);});
test('tipo desconocido no se asigna silenciosamente',()=>assert.throws(()=>inventorySection('unknown')));
