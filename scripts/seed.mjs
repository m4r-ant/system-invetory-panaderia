import pg from 'pg';
import {randomBytes,scryptSync} from 'node:crypto';
import {migrate} from './migrate.mjs';
import {adminUrl,refreshAppGrants} from './app-role.mjs';
import {canSeedDemo} from '../lib/demo-seed.mjs';
import {isDemoPasswordConfigured} from '../lib/password.mjs';
const password=process.env.DEMO_PASSWORD;
if(!isDemoPasswordConfigured(password))throw Error('Configura DEMO_PASSWORD con al menos 5 caracteres (máximo 200) en .env.local.');
if(!canSeedDemo(process.env))throw Error('El seed requiere un entorno local o la base de demostración aislada de Render.');
const connectionString=adminUrl(process.env);
if(!connectionString)throw Error('Configura DATABASE_URL antes de crear los datos de demostración.');
const pool=new pg.Pool({connectionString});
let db;
try {
 await migrate(pool);
 await refreshAppGrants(pool,process.env);
 db=await pool.connect();
 await db.query('BEGIN');
 const users=[['dueno','Dueño demo','owner',['bakery','pastry','sales']],['panadero','Panadero demo','baker',['bakery']],['pastelero','Pastelero demo','pastry',['pastry']],['ayudante','Ayudante demo','helper',['bakery']],['ayudante2','Ayudante pastelería demo','helper',['pastry']],['vendedora','Vendedora demo','seller',['sales']]];
 let owner;
 for(const [username,name,role,areas] of users){
  const salt=randomBytes(16).toString('hex'); const hash=salt+':'+scryptSync(password,salt,64).toString('hex');
  await db.query('INSERT INTO users(username,display_name,role,areas,password_hash) VALUES($1,$2,$3,$4,$5) ON CONFLICT(username) DO NOTHING',[username,name,role,areas,hash]);
  if(role==='owner') owner=(await db.query('SELECT id FROM users WHERE username=$1',[username])).rows[0].id;
 }
 const products=[
 ['INS-001','Harina de trigo','ingredient','saco',['bakery','pastry'],3,10,null],
 ['INS-002','Manteca','ingredient','caja',['bakery','pastry'],2,6,null],
 ['INS-003','Azúcar','ingredient','saco',['bakery','pastry'],2,7,null],
 ['INS-004','Levadura','ingredient','paquete',['bakery'],3,12,null],
 ['INS-005','Chocolate','ingredient','paquete',['pastry'],2,6,null],
 ['PAN-001','Pan francés','finished','unidad',['bakery','sales'],0,0,50],
 ['PAN-002','Pan dulce','finished','unidad',['bakery','sales'],0,0,80],
 ['PAS-001','Empanada','finished','unidad',['pastry','sales'],0,0,350],
 ['BOD-001','Agua mineral','merchandise','botella',['sales'],5,48,150],
 ['BOD-002','Gaseosa','merchandise','botella',['sales'],5,24,300]
 ];
 for(const [sku,name,kind,unit,areas,min,qty,price] of products){
  const p=await db.query('INSERT INTO products(sku,name,kind,unit,areas,min_stock,sellable) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(sku) DO NOTHING RETURNING id',[sku,name,kind,unit,areas,min,price!==null]);
  if(!p.rowCount) continue;
  const id=p.rows[0].id;
  const category={PAN:'Panes',PAS:'Pasteles',BOD:'Bebidas'}[sku.slice(0,3)];
  if(category)await db.query('UPDATE products SET category_id=(SELECT id FROM product_categories WHERE name=$2) WHERE id=$1',[id,category]);
  await db.query('INSERT INTO stock_balances(product_id,quantity,confidence) VALUES($1,$2,$3)',[id,qty,kind==='finished'?'uncertain':'recorded']);
  if(qty){const m=(await db.query("INSERT INTO inventory_movements(type,actor_id,reason) VALUES('initial',$1,'Datos ficticios de desarrollo') RETURNING id",[owner])).rows[0].id;await db.query('INSERT INTO movement_lines VALUES($1,$2,$3)',[m,id,qty]);}
  if(price!==null) await db.query('INSERT INTO product_prices(product_id,cents) VALUES($1,$2)',[id,price]);
 }
 await db.query('COMMIT'); console.log('Demo creada. Usuarios: dueno, panadero, pastelero, ayudante, ayudante2, vendedora. Contraseña local configurada.');
} catch(e){if(db)await db.query('ROLLBACK');throw e;} finally{db?.release();await pool.end();}
