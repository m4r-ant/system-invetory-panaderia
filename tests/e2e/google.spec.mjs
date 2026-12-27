import {createHash,createHmac,randomBytes,scryptSync} from 'node:crypto';
import {createServer} from 'node:http';
import {expect,test} from '@playwright/test';
import pg from 'pg';

const password=process.env.BAKERY_E2E_PASSWORD;
test.use({actionTimeout:15_000,viewport:{width:390,height:844}});
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const google=page=>page.getByRole('link',{name:'Ingresar con Google',exact:true});
const alert=page=>page.locator('p[role=alert]');

// Stands in for Google: approves at once as `person`, and checks the code exchange.
let person='',cancel=false,server;
const codes=new Map();
test.beforeAll(async()=>{
 server=createServer(async(req,res)=>{
  const url=new URL(req.url,process.env.GOOGLE_LOGIN_TEST_ORIGIN);
  if(url.pathname==='/authorize'){
   const back=new URL(url.searchParams.get('redirect_uri')),code=randomBytes(8).toString('hex');
   codes.set(code,{nonce:url.searchParams.get('nonce'),challenge:url.searchParams.get('code_challenge')});
   back.search=new URLSearchParams({state:url.searchParams.get('state'),...(cancel?{error:'access_denied'}:{code})}).toString();
   res.writeHead(302,{location:back.href}).end();return;
  }
  let raw='';for await(const part of req)raw+=part;
  const body=new URLSearchParams(raw),issued=codes.get(body.get('code'));codes.delete(body.get('code'));
  const ok=issued&&body.get('client_secret')===process.env.GOOGLE_LOGIN_CLIENT_SECRET&&createHash('sha256').update(body.get('code_verifier')).digest('base64url')===issued.challenge;
  if(!ok){res.writeHead(400).end('{}');return;}
  const claims={iss:'https://accounts.google.com',aud:process.env.GOOGLE_LOGIN_CLIENT_ID,exp:Math.floor(Date.now()/1000)+300,nonce:issued.nonce,email:person,email_verified:true};
  res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({id_token:'h.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.f'}));
 });
 await new Promise(resolve=>server.listen(Number(new URL(process.env.GOOGLE_LOGIN_TEST_ORIGIN).port),'127.0.0.1',resolve));
});
test.afterAll(()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);}));

async function query(sql,values){const db=new pg.Client({connectionString:process.env.DATABASE_URL});await db.connect();try{return await db.query(sql,values);}finally{await db.end();}}
function otp(secret){
 const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30_000)));
 const hash=createHmac('sha1',Buffer.from(secret)).update(counter).digest();
 return String((hash.readUInt32BE(hash.at(-1)&15)&0x7fffffff)%1_000_000).padStart(6,'0');
}

test('entra con usuario, con correo y con Google solo si el correo está confirmado',async({page,context})=>{
 const email='panadero.prueba@gmail.com';
 await query('UPDATE users SET email=$1,email_verified_at=NULL WHERE username=$2',[email,'panadero']);
 await page.goto('/login');
 await expect(button(page,'Ingresar')).toBeEnabled();
 await page.getByRole('textbox',{name:'Usuario o correo',exact:true}).fill(' Panadero.Prueba@Gmail.com ');
 await page.getByLabel('Contraseña',{exact:true}).fill('equivocada');
 await button(page,'Ingresar').click();
 await expect(alert(page)).toHaveText('El usuario, el correo o la contraseña no son correctos.');
 await page.getByLabel('Contraseña',{exact:true}).fill(password);
 await button(page,'Ingresar').click();
 await expect(page).toHaveURL(/\/panaderia$/);

 await context.clearCookies();person=email;
 await page.goto('/login');
 await google(page).click();
 await expect(alert(page)).toContainText('todavía no está confirmado');
 await query('UPDATE users SET email_verified_at=now() WHERE username=$1',['panadero']);
 await google(page).click();
 await expect(page).toHaveURL(/\/panaderia$/);

 await context.clearCookies();cancel=true;
 await page.goto('/login');
 await google(page).click();
 await expect(alert(page)).toContainText('No se completó');
 cancel=false;
 // A callback that this browser did not start is refused.
 await page.goto('/api/v1/auth/google/callback?state=x&code=y');
 await expect(alert(page)).toContainText('venció');
 await query('UPDATE users SET active=false WHERE username=$1',['panadero']);
 try{
  await google(page).click();
  await expect(alert(page)).toContainText('todavía no está confirmado');
 }finally{await query('UPDATE users SET active=true WHERE username=$1',['panadero']);}
});

test('Google no salta el segundo factor del dueño',async({page})=>{
 person='dueno.prueba@gmail.com';
 const salt=randomBytes(16).toString('hex');
 await query("INSERT INTO users(username,display_name,role,areas,password_hash,email,email_verified_at) VALUES('dueno2fa','Dueño con código','owner','{}',$1,$2,now())",[salt+':'+scryptSync(password,salt,64).toString('hex'),person]);
 await page.goto('/login');
 await google(page).click();
 await expect(page.getByRole('heading',{name:'Un paso más'})).toBeVisible();
 expect((await page.request.get('/api/v1/me')).status()).toBe(401);
 const field=page.getByLabel('Código de verificación',{exact:true});
 await expect(button(page,'Ingresar')).toBeEnabled();
 await field.fill('000000');
 await button(page,'Ingresar').click();
 await expect(alert(page)).toContainText('El código no es válido');
 await field.fill(otp('12345678901234567890'));
 await button(page,'Ingresar').click();
 await expect(page).toHaveURL(/\/admin$/);
});
