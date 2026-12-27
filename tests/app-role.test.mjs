import test from 'node:test';
import assert from 'node:assert/strict';
import {adminUrl} from '../scripts/app-role.mjs';

const app='postgresql://universal_app:a@127.0.0.1:5433/universal';
test('los scripts usan la conexión de administrador solo si apunta a la misma base',()=>{
 assert.equal(adminUrl({DATABASE_URL:app}),app);
 assert.equal(adminUrl({DATABASE_URL:app,DATABASE_ADMIN_URL:''}),app);
 const admin='postgresql://universal:b@127.0.0.1:5433/universal';
 assert.equal(adminUrl({DATABASE_URL:app,DATABASE_ADMIN_URL:admin}),admin);
 for(const other of [admin+'_e2e',admin.replace('5433','5432'),admin.replace('127.0.0.1','otro')]){
  assert.throws(()=>adminUrl({DATABASE_URL:app,DATABASE_ADMIN_URL:other}),/misma base/);
 }
});
