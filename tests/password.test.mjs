import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {isValidPassword,isDemoPasswordConfigured} from '../lib/password.mjs';
test('acepta cualquier contraseña desde 5 caracteres',()=>{
 for(const value of ['12345','aaaaa','     ','ñandú','pan 1','replace-1','x'.repeat(200)])assert.equal(isValidPassword(value),true,value);
});
test('rechaza menos de 5 caracteres, más de 200 y valores que no son texto',()=>{
 for(const value of ['','1234','x'.repeat(201),12345,null,undefined])assert.equal(isValidPassword(value),false);
});
test('la demo solo rechaza el texto de ejemplo sin editar',()=>{
 assert.equal(isDemoPasswordConfigured('replace-with-local-demo-password'),false);
 assert.equal(isDemoPasswordConfigured('replace-1'),true);
 assert.equal(isDemoPasswordConfigured('1234'),false);
});
test('los comandos de la demo validan DEMO_PASSWORD antes de tocar la base',()=>{
 for(const args of [['scripts/seed.mjs'],['scripts/reset-demo-passwords.mjs','--confirm-demo']]){
  const env={...process.env,NODE_ENV:'development',DEMO_PASSWORD:'1234',DATABASE_URL:''};
  const result=spawnSync(process.execPath,args,{cwd:fileURLToPath(new URL('../',import.meta.url)),env,encoding:'utf8'});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/Configura DEMO_PASSWORD con al menos 5 caracteres/);
 }
});
