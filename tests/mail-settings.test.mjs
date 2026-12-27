import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import nodemailer from 'nodemailer';
import {mailSettings,normalizeEmail} from '../lib/mail-settings.mjs';
const real={NODE_ENV:'production',MAIL_ENABLED:'true',MAIL_USER:'Panaderia@gmail.com',MAIL_APP_PASSWORD:'abcd efgh ijkl mnop'};
test('sin activar, desarrollo usa el buzón de prueba y producción no envía',()=>{assert.deepEqual(mailSettings({NODE_ENV:'development'}),{mode:'test'});assert.deepEqual(mailSettings({NODE_ENV:'production'}),{mode:'off'});});
test('activado pero incompleto no finge un envío',()=>{for(const change of [{MAIL_USER:''},{MAIL_APP_PASSWORD:''},{MAIL_USER:'x'}])assert.deepEqual(mailSettings({...real,NODE_ENV:'development',...change}),{mode:'off'});});
test('Gmail usa TLS y acepta la contraseña con espacios',()=>{const s=mailSettings(real);assert.equal(s.from,'panaderia@gmail.com');assert.equal(s.transport.host,'smtp.gmail.com');assert.equal(s.transport.secure,true);assert.equal(s.transport.auth.pass,'abcdefghijklmnop');});
test('otro puerto exige STARTTLS en producción',()=>assert.equal(mailSettings({...real,MAIL_HOST:'127.0.0.1',MAIL_PORT:'587'}).transport.requireTLS,true));
test('normaliza correos y rechaza cabeceras inyectadas',()=>{assert.equal(normalizeEmail(' Ana@Gmail.com '),'ana@gmail.com');for(const bad of ['ana','ana@','a@b','a b@c.pe','a@b.pe\nBcc: x@y.pe','a@b.pe,c@d.pe',null,7])assert.equal(normalizeEmail(bad),null);});
test('entrega el mensaje a un servidor SMTP local',async()=>{
 let received='';
 const server=createServer(socket=>{
  let data=false;socket.write('220 local\r\n');
  socket.on('data',chunk=>{
   const text=chunk.toString();
   if(data){received+=text;if(received.endsWith('\r\n.\r\n')){data=false;socket.write('250 ok\r\n');}return;}
   for(const line of text.split('\r\n').filter(Boolean)){
    if(line.startsWith('EHLO'))socket.write('250-local\r\n250 AUTH PLAIN\r\n');
    else if(line.startsWith('AUTH'))socket.write('235 ok\r\n');
    else if(line==='DATA'){data=true;socket.write('354 go\r\n');}
    else if(line==='QUIT')socket.end('221 bye\r\n');
    else socket.write('250 ok\r\n');
   }
  });
  socket.on('error',()=>{});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const s=mailSettings({...real,NODE_ENV:'development',MAIL_HOST:'127.0.0.1',MAIL_PORT:String(server.address().port)});
  await nodemailer.createTransport(s.transport).sendMail({from:s.from,to:'ana@example.test',subject:'Prueba',text:'Tu código: 123456'});
  assert.match(received,/To: ana@example\.test/);assert.match(received,/123456/);
 }finally{server.close();}
});
