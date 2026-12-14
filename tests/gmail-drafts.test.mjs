import test from 'node:test';
import assert from 'node:assert/strict';
import {authorizeDraftAccount,createGmailDraft,gmailDraftSettings} from '../lib/gmail-drafts.mjs';

const env={GMAIL_DRAFTS_ENABLED:'true',GMAIL_TEST_EMAIL:'demo@gmail.com',GMAIL_CLIENT_ID:'client',GMAIL_CLIENT_SECRET:'fake-secret',GMAIL_REFRESH_TOKEN:'fake-token'};

test('Gmail queda inactivo sin activación explícita o sin un buzón válido',()=>{
 assert.equal(gmailDraftSettings({...env,GMAIL_DRAFTS_ENABLED:'false'}),null);
 assert.equal(gmailDraftSettings({...env,GMAIL_TEST_EMAIL:'demo@example.test'}),null);
 assert.equal(gmailDraftSettings(env).mailbox,'demo@gmail.com');
});

test('Google Workspace de UTEC permite solo la dirección institucional configurada',async()=>{
 const settings=gmailDraftSettings({...env,GMAIL_TEST_EMAIL:'prueba.ficticia@utec.edu.pe'});
 const authorize=email=>authorizeDraftAccount(settings,async url=>url.endsWith('/token')
  ?Response.json({access_token:'fake-access-token'})
  :Response.json({email,email_verified:true}));
 assert.equal(await authorize('prueba.ficticia@utec.edu.pe'),'fake-access-token');
 await assert.rejects(authorize('otra.ficticia@utec.edu.pe'),/no coincide/);
});

test('OAuth comprueba que la cuenta autorizada sea exactamente la de prueba',async()=>{
 const settings=gmailDraftSettings(env);
 for(const email of ['demo@gmail.com','otra@gmail.com']){
  const calls=[];
  const mocked=async(url,options)=>{
   calls.push(url);
   if(url.endsWith('/token')){
    assert.equal(options.body.get('grant_type'),'refresh_token');
    return Response.json({access_token:'fake-access-token'});
   }
   return Response.json({email,email_verified:true});
  };
  const request=authorizeDraftAccount(settings,mocked);
  if(email===settings.mailbox)assert.equal(await request,'fake-access-token');
  else await assert.rejects(request,/no coincide/);
  assert.deepEqual(calls,['https://oauth2.googleapis.com/token','https://openidconnect.googleapis.com/v1/userinfo']);
 }
});

test('el anuncio se exporta a borradores de Gmail y carece de destinatario',async()=>{
 const subject='Turno de panadería\r\nTo: otro@example.test';
 const message='Aviso ñ ficticio.\nSegunda línea.';
 const draft=await createGmailDraft('demo@gmail.com','fake-token',{subject,message},async(url,options)=>{
  assert.equal(url,'https://gmail.googleapis.com/gmail/v1/users/me/drafts');
  assert.equal(options.method,'POST');
  const raw=Buffer.from(JSON.parse(options.body).message.raw,'base64url').toString('utf8');
  const [headers,body]=raw.split('\r\n\r\n');
  assert.doesNotMatch(headers,/^(To|Cc|Bcc):/im);
  assert.match(headers,/^From: demo@gmail.com/m);
  const words=[...headers.matchAll(/=\?UTF-8\?B\?([^?]+)\?=/g)];
  assert.equal(words.map(([,word])=>Buffer.from(word,'base64').toString('utf8')).join(''),'[Prueba] '+subject);
  assert.equal(Buffer.from(body,'base64').toString('utf8'),message.replace('\n','\r\n'));
  return Response.json({id:'fake-draft-id'});
 });
 assert.equal(draft,'fake-draft-id');
});

test('un fallo de red en Gmail marca la creación como incierta',async()=>{
 await assert.rejects(createGmailDraft('demo@gmail.com','fake-token',{subject:'Prueba',message:'Ficticio'},async()=>{throw Error('offline');}),{uncertain:true});
});
