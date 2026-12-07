import pg from 'pg';
import {randomBytes,scryptSync} from 'node:crypto';
if(process.env.NODE_ENV==='production'||!process.argv.includes('--confirm-demo'))throw Error('Solo se permite restablecer cuentas de demostración local.');
const password=process.env.DEMO_PASSWORD;
if(!password||password.length<12||password.length>200||password.startsWith('replace-'))throw Error('Configura DEMO_PASSWORD de 12 a 200 caracteres en .env.local.');
const url=new URL(process.env.DATABASE_URL??'');
if(!['postgres:','postgresql:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.search)throw Error('Se requiere una conexión PostgreSQL local sin parámetros adicionales.');
const users=[['dueno','Dueño demo','owner'],['panadero','Panadero demo','baker'],['pastelero','Pastelero demo','pastry'],['ayudante','Ayudante demo','helper'],['vendedora','Vendedora demo','seller']];
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
try{
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  for(const [username,name,role] of users){
   const salt=randomBytes(16).toString('hex');
   const hash=salt+':'+scryptSync(password,salt,64).toString('hex');
   const result=await db.query('UPDATE users SET password_hash=$1 WHERE username=$2 AND display_name=$3 AND role=$4 AND active RETURNING id',[hash,username,name,role]);
   if(result.rowCount!==1)throw Error('No se encontró una cuenta demo activa con identidad exacta: '+username+'. Ningún cambio aplicado.');
   await db.query('DELETE FROM sessions WHERE user_id=$1',[result.rows[0].id]);
   await db.query("DELETE FROM login_attempts WHERE username_key=encode(sha256(convert_to($1,'UTF8')),'hex')",[username]);
  }
  await db.query('COMMIT');
  console.log('Contraseñas de las 5 cuentas demo actualizadas. Inventario y ventas conservados.');
 }catch(e){await db.query('ROLLBACK');throw e;}finally{db.release();}
}finally{await pool.end();}
