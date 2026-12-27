import {randomBytes,scryptSync} from 'node:crypto';
import type {PoolClient} from 'pg';
import {db} from './db';
import type {User} from './auth';
import {assert,fail,isOwner,uuid,quantity,isPaymentMethod,isSalePayment,lockSaleSession,audit} from './operations';
import {lowStock} from './rules.mjs';
import {productionAreas} from './production-view.mjs';
import {isValidPassword} from './password.mjs';
import {normalizeCode} from './scan-code.mjs';
const areaSet=['bakery','pastry','sales'];
const roleSet=['owner','baker','pastry','helper','seller'];
const validAreas=(x:any)=>Array.isArray(x)&&x.length>0&&x.length<=3&&new Set(x).size===x.length&&x.every(a=>areaSet.includes(a));
const validPrice=(x:any)=>Number.isSafeInteger(x)&&x>0&&x<=10000000;
const str=(x:any,max:number)=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=max;
async function categoryOf(c:PoolClient,id:unknown){
 if(id===null)return null;
 assert(uuid(id),'Categoría inválida.');
 if(!(await c.query('SELECT 1 FROM product_categories WHERE id=$1',[id])).rowCount)fail(404,'CATEGORY_NOT_FOUND','Categoría no encontrada.');
 return id as string;
}
export async function saveCategory(c:PoolClient,u:User,id:string|null,b:any){
 isOwner(u);assert((id===null||uuid(id))&&str(b.name,40),'Escribe un nombre de hasta 40 letras.');
 const name=b.name.trim();
 try{
  const r=id===null?await c.query('INSERT INTO product_categories(name) VALUES($1) RETURNING id',[name])
   :await c.query('UPDATE product_categories SET name=$2 WHERE id=$1 RETURNING id',[id,name]);
  if(!r.rowCount)fail(404,'CATEGORY_NOT_FOUND','Categoría no encontrada.');
  await audit(c,u,id===null?'category.create':'category.rename',r.rows[0].id,{name});
  return {id:r.rows[0].id};
 }catch(e){if((e as {code?:string}).code==='23505')fail(409,'CATEGORY_EXISTS','Ya existe una categoría con ese nombre.');throw e;}
}
export async function changeCategory(c:PoolClient,u:User,id:string,b:any){
 isOwner(u);assert(uuid(id)&&b.categoryId!==undefined,'Categoría inválida.');
 const categoryId=await categoryOf(c,b.categoryId);
 const p=(await c.query('SELECT category_id FROM products WHERE id=$1 AND active AND sellable FOR UPDATE',[id])).rows[0];
 if(!p)fail(404,'PRODUCT_NOT_FOUND','Producto vendible no encontrado.');
 await c.query('UPDATE products SET category_id=$2 WHERE id=$1',[id,categoryId]);
 await audit(c,u,'product.category',id,{before:p.category_id,after:categoryId});return {id};
}
export async function createProduct(c:PoolClient,u:User,b:any){
 isOwner(u);assert(str(b.sku,40)&&/^[A-Z0-9_-]+$/.test(b.sku)&&str(b.name,120)&&str(b.unit,40)&&['ingredient','finished','merchandise'].includes(b.kind)&&validAreas(b.areas)&&quantity(b.minStock,true)&&typeof b.sellable==='boolean','Datos de producto inválidos.');
 assert(!(b.kind==='ingredient'&&b.sellable),'Los insumos del Taller no se venden directamente. Crea un SKU de mercadería para Bodega.');
 assert(b.sellable?validPrice(b.priceCents):b.priceCents==null,'Precio inválido.');assert(!b.sellable||b.areas.includes('sales'),'Producto vendible requiere área ventas.');
 if(b.kind==='finished')assert(productionAreas(b.areas).length>0,'Selecciona quién prepara el producto: Panadería o Pastelería.');
 assert(b.initialCount==null||quantity(b.initialCount,true),'El conteo inicial debe ser un número entero entre 0 y 100000.');
 const categoryId=await categoryOf(c,b.categoryId??null);
 const r=await c.query('INSERT INTO products(sku,name,kind,unit,areas,min_stock,sellable,category_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(sku) DO NOTHING RETURNING id',[b.sku,b.name.trim(),b.kind,b.unit.trim(),b.areas,b.minStock,b.sellable,categoryId]);
 if(!r.rowCount)fail(409,'SKU_EXISTS','El código ya existe.');
 const id=r.rows[0].id;
 const balance=await c.query('INSERT INTO stock_balances(product_id) VALUES($1) RETURNING version::text',[id]);
 if(b.sellable)await c.query('INSERT INTO product_prices(product_id,cents) VALUES($1,$2)',[id,b.priceCents]);
 await audit(c,u,'product.create',id,{sku:b.sku});
 if(b.initialCount!=null){
  await countStock(c,u,{productId:id,version:balance.rows[0].version,counted:b.initialCount,reason:'Conteo físico inicial'});
 }
 return {id};
}
export async function changeProductionAreas(c:PoolClient,u:User,id:string,b:any){
 isOwner(u);assert(uuid(id)&&Array.isArray(b.areas)&&b.areas.length>0&&b.areas.length<=2&&new Set(b.areas).size===b.areas.length&&b.areas.every((a:unknown)=>a==='bakery'||a==='pastry'),'Elige Panadería, Pastelería o ambas.');
 const p=(await c.query('SELECT kind,active,areas FROM products WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!p||!p.active||p.kind!=='finished')fail(404,'PRODUCT_NOT_FOUND','Producto elaborado no encontrado.');
 const next=[...p.areas.filter((a:string)=>a!=='bakery'&&a!=='pastry'),...b.areas];
 await c.query('UPDATE products SET areas=$2 WHERE id=$1',[id,next]);await audit(c,u,'product.production_areas',id,{before:p.areas,after:next});return {id};
}
export async function changeCode(c:PoolClient,u:User,id:string,b:any){
 isOwner(u);assert(uuid(id)&&typeof b.code==='string'&&normalizeCode(b.code)===b.code&&typeof b.expectedCode==='string','Código inválido.');
 const p=(await c.query('SELECT sku,sellable,active FROM products WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!p||!p.active||!p.sellable)fail(404,'PRODUCT_NOT_FOUND','Producto vendible no encontrado.');
 if(p.sku!==b.expectedCode)fail(409,'STALE_CODE','El código del producto cambió. Actualiza la página y vuelve a intentar.');
 try{await c.query('UPDATE products SET sku=$2 WHERE id=$1',[id,b.code]);}
 catch(e){if((e as {code?:string}).code==='23505')fail(409,'SKU_EXISTS','Otro producto ya usa ese código.');throw e;}
 await audit(c,u,'product.code_change',id,{before:p.sku,after:b.code});return {id};
}
export async function changePrice(c:PoolClient,u:User,id:string,b:any){
 isOwner(u);assert(uuid(id)&&validPrice(b.priceCents),'Precio inválido.');
 const p=(await c.query('SELECT sellable,active FROM products WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!p||!p.active||!p.sellable)fail(404,'PRODUCT_NOT_FOUND','Producto vendible no encontrado.');
 await c.query('UPDATE product_prices SET effective_to=clock_timestamp() WHERE product_id=$1 AND effective_to IS NULL',[id]);
 await c.query('INSERT INTO product_prices(product_id,cents,effective_from) VALUES($1,$2,clock_timestamp())',[id,b.priceCents]);
 await audit(c,u,'price.change',id,{cents:b.priceCents});return {id};
}
export async function correctSalePayment(c:PoolClient,u:User,id:string,b:{paymentMethod?:unknown;expectedPaymentMethod?:unknown;reason?:unknown}){
 isOwner(u);
 const {paymentMethod,expectedPaymentMethod,reason}=b;
 assert(uuid(id)&&isSalePayment(paymentMethod)&&isPaymentMethod(expectedPaymentMethod)&&str(reason,300),'Indica un medio de pago válido y el motivo de la corrección.');
 const {rows:[sale]}=await c.query('SELECT status,payment_method,cash_session_id FROM sales WHERE id=$1 FOR UPDATE',[id]);
 if(!sale)fail(404,'SALE_NOT_FOUND','Venta no encontrada.');
 await lockSaleSession(c,sale.cash_session_id);
 if(sale.status!=='confirmed')fail(409,'SALE_NOT_CONFIRMED','Solo se pueden corregir ventas confirmadas.');
 if(sale.payment_method!==expectedPaymentMethod)fail(409,'STALE_SALE_PAYMENT','El medio de pago cambió. Revisa el registro actualizado.');
 if(sale.payment_method===paymentMethod)fail(409,'PAYMENT_UNCHANGED','Elige un medio de pago distinto.');
 await c.query('UPDATE sales SET payment_method=$2 WHERE id=$1',[id,paymentMethod]);
 await audit(c,u,'sale.payment_method.change',id,{previous:sale.payment_method,next:paymentMethod,reason:String(reason).trim()});
 return {id,paymentMethod};
}
export async function countStock(c:PoolClient,u:User,b:any){
 isOwner(u);
 return applyCount(c,u,{productId:b.productId,version:b.version,counted:b.counted,reason:b.reason});
}
// waste and transformed are the counted units that leave the shop right after the count.
export async function applyCount(c:PoolClient,u:User,b:{productId:any;version:any;counted:any;reason:any;waste?:number;transformed?:number}){
 const waste=b.waste??0,transformed=b.transformed??0;
 assert(uuid(b.productId)&&quantity(b.counted,true)&&typeof b.version==='string'&&/^\d{1,18}$/.test(b.version)&&str(b.reason,300),'Conteo inválido.');
 const p=(await c.query('SELECT p.*,b.quantity,b.version,b.confidence FROM products p JOIN stock_balances b ON b.product_id=p.id WHERE p.id=$1 FOR UPDATE OF p,b',[b.productId])).rows[0];if(!p||!p.active)fail(404,'PRODUCT_NOT_FOUND','Artículo no encontrado.');
 if(String(p.version)!==b.version)fail(409,'STALE_COUNT','Hubo movimientos de '+p.name+' desde el inicio del conteo. Vuelve a contarlo.');
 const previous=Number(p.quantity),delta=b.counted-previous;
 assert(Number.isSafeInteger(delta)&&delta>=-2147483648&&delta<=2147483647,'Diferencia fuera de rango; requiere revisión.');
 let movementId=null;
 if(delta!==0){
  movementId=(await c.query("INSERT INTO inventory_movements(type,actor_id,reason) VALUES($1,$2,$3) RETURNING id",[p.confidence==='uninitialized'&&delta>0?'initial':'adjustment',u.id,b.reason.trim()])).rows[0].id;
  await c.query('INSERT INTO movement_lines(movement_id,product_id,delta) VALUES($1,$2,$3)',[movementId,p.id,delta]);
 }
 const id=(await c.query('INSERT INTO stock_counts(product_id,actor_id,counted,ledger_before,expected_version,reason,movement_id) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',[p.id,u.id,b.counted,p.quantity,b.version,b.reason.trim(),movementId])).rows[0].id;
 for(const [type,units] of [['waste',waste],['transformation',transformed]] as const){
  if(!units)continue;
  const exitId=(await c.query('INSERT INTO inventory_movements(type,actor_id,reason) VALUES($1,$2,$3) RETURNING id',[type,u.id,b.reason.trim()])).rows[0].id;
  await c.query('INSERT INTO movement_lines(movement_id,product_id,delta) VALUES($1,$2,$3)',[exitId,p.id,-units]);
 }
 const remaining=b.counted-waste-transformed;
 await c.query("UPDATE stock_balances SET quantity=$2,confidence='recorded',version=version+1,updated_at=now() WHERE product_id=$1",[p.id,remaining]);
 await c.query('UPDATE reconciliation_cases SET resolved_at=now() WHERE product_id=$1 AND resolved_at IS NULL',[p.id]);
 if(lowStock(p.kind,remaining,p.min_stock))await c.query('INSERT INTO alerts(product_id) VALUES($1) ON CONFLICT DO NOTHING',[p.id]);else await c.query('UPDATE alerts SET resolved_at=now() WHERE product_id=$1 AND resolved_at IS NULL',[p.id]);
 await audit(c,u,'count.approve',id,{productId:p.id,delta});return {id,movementId};
}
export async function createUser(u:User,b:any){
 isOwner(u);assert(str(b.username,60)&&/^[a-z0-9_.-]+$/.test(b.username)&&str(b.name,100)&&roleSet.includes(b.role)&&validAreas(b.areas)&&isValidPassword(b.password),'Datos inválidos; la contraseña debe tener al menos 5 caracteres (máximo 200).');
 assert(b.role!=='helper'||(b.areas.length===1&&productionAreas(b.areas).length===1),'Cada ayudante apoya a una sola área: Panadería o Pastelería.');
 const salt=randomBytes(16).toString('hex'),hash=salt+':'+scryptSync(b.password,salt,64).toString('hex');
 const c=await db.connect();try{await c.query('BEGIN');const r=await c.query('INSERT INTO users(username,display_name,role,areas,password_hash) VALUES($1,$2,$3,$4,$5) ON CONFLICT(username) DO NOTHING RETURNING id',[b.username,b.name.trim(),b.role,b.areas,hash]);if(!r.rowCount)fail(409,'USERNAME_EXISTS','Usuario existente.');const id=r.rows[0].id;await audit(c,u,'user.create',id,{role:b.role});await c.query('COMMIT');return {id};}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
export async function setUserStatus(u:User,id:string,b:any){
 isOwner(u);assert(uuid(id)&&typeof b.active==='boolean','Estado inválido.');if(id===u.id&&!b.active)fail(409,'SELF_DISABLE','No puedes desactivar tu propia cuenta.');
 const c=await db.connect();try{await c.query('BEGIN');await c.query("SELECT pg_advisory_xact_lock(71001)");const p=(await c.query('SELECT role FROM users WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!p)fail(404,'USER_NOT_FOUND','Usuario no encontrado.');
 if(p.role==='owner'&&!b.active){const r=await c.query("SELECT count(*)::int AS n FROM users WHERE role='owner' AND active AND id<>$1",[id]);if(r.rows[0].n===0)fail(409,'LAST_OWNER','Debe quedar un administrador activo.');}
 await c.query('UPDATE users SET active=$2 WHERE id=$1',[id,b.active]);if(!b.active)await c.query('DELETE FROM sessions WHERE user_id=$1',[id]);await audit(c,u,'user.status',id,{active:b.active});await c.query('COMMIT');return {id};}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
export async function setHelperArea(c:PoolClient,u:User,id:string,b:any){
 isOwner(u);assert(uuid(id)&&(b.area==='bakery'||b.area==='pastry'),'Elige Panadería o Pastelería.');
 const p=(await c.query('SELECT role,areas FROM users WHERE id=$1 FOR UPDATE',[id])).rows[0];
 if(!p||p.role!=='helper')fail(404,'USER_NOT_FOUND','Ayudante no encontrado.');
 await c.query('UPDATE users SET areas=$2 WHERE id=$1',[id,[b.area]]);await audit(c,u,'user.area',id,{before:p.areas,after:[b.area]});return {id};
}
