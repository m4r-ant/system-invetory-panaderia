import test from 'node:test';
import assert from 'node:assert/strict';
import {authorizeUrl,googleSettings,identityEmail,openPending,sealPending} from '../lib/google-oidc.mjs';
const env={NODE_ENV:'development',APP_ORIGIN:'http://localhost:3000',GOOGLE_LOGIN_CLIENT_ID:'app',GOOGLE_LOGIN_CLIENT_SECRET:'secreto'};
const now=Date.parse('2026-12-27T12:00:00Z');
const claims={iss:'https://accounts.google.com',aud:'app',exp:now/1000+60,nonce:'n',email:'Ana@Gmail.com',email_verified:true};
const token=change=>'h.'+Buffer.from(JSON.stringify({...claims,...change})).toString('base64url')+'.f';
const email=change=>identityEmail(token(change),{clientId:'app',nonce:'n',now});
test('sin credenciales completas u origen válido no hay ingreso con Google',()=>{
 for(const change of [{GOOGLE_LOGIN_CLIENT_ID:''},{GOOGLE_LOGIN_CLIENT_SECRET:' '},{APP_ORIGIN:''},{NODE_ENV:'production'}])assert.equal(googleSettings({...env,...change}),null);
 assert.equal(googleSettings(env).redirectUri,'http://localhost:3000/api/v1/auth/google/callback');
});
test('el servidor de prueba solo se acepta en desarrollo y en este equipo',()=>{
 const test='http://127.0.0.1:4000';
 assert.equal(googleSettings({...env,GOOGLE_LOGIN_TEST_ORIGIN:test}).tokenUrl,test+'/token');
 for(const change of [{NODE_ENV:'production',APP_ORIGIN:'https://pan.example',GOOGLE_LOGIN_TEST_ORIGIN:test},{GOOGLE_LOGIN_TEST_ORIGIN:'http://127.0.0.1:4000@malo.example'},{GOOGLE_LOGIN_TEST_ORIGIN:'https://malo.example'}])
  assert.equal(googleSettings({...env,...change}).tokenUrl,'https://oauth2.googleapis.com/token');
});
test('la solicitud lleva estado, nonce y PKCE, nunca el secreto',()=>{
 const url=new URL(authorizeUrl(googleSettings(env),{state:'s',nonce:'n',verifier:'v'}));
 assert.equal(url.origin,'https://accounts.google.com');
 assert.equal(url.searchParams.get('state'),'s');assert.equal(url.searchParams.get('nonce'),'n');
 assert.equal(url.searchParams.get('code_challenge_method'),'S256');assert.notEqual(url.searchParams.get('code_challenge'),'v');
 assert.ok(!url.href.includes('secreto'));
});
test('acepta solo correos que Google garantiza para esta app y este intento',()=>{
 assert.equal(email({}),'ana@gmail.com');
 assert.equal(email({email:'ana@empresa.pe',hd:'empresa.pe'}),'ana@empresa.pe');
 for(const change of [{email:'ana@empresa.pe'},{email_verified:false},{email_verified:'true'},{aud:'otra'},{iss:'https://malo.example'},{nonce:'x'},{exp:now/1000},{exp:'9999999999'},{email:null}])assert.equal(email(change),null,JSON.stringify(change));
 assert.equal(identityEmail(token({nonce:undefined}),{clientId:'app',nonce:undefined,now}),null);
 for(const bad of [undefined,'','a.b.c','h.bnVsbA.f'])assert.equal(identityEmail(bad,{clientId:'app',nonce:'n',now}),null);
});
test('el paso pendiente vence y no se puede alterar',()=>{
 const value=sealPending('id-1','k',now);
 assert.equal(openPending(value,'k',now),'id-1');
 assert.equal(openPending(value,'k',now+5*60_000),null);
 assert.equal(openPending(value.replace('id-1','id-2'),'k',now),null);
 assert.equal(openPending(value,'otra',now),null);
 for(const bad of [undefined,'','a.b','a.b.c'])assert.equal(openPending(bad,'k',now),null);
});
