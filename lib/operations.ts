import type {PoolClient} from 'pg';
import {db} from './db';
import {digest,type User} from './auth';
import {lineTotal,nextStock,lowStock,localDate,addDays} from './rules.mjs';
import {productionAreas} from './production-view.mjs';
export class DomainError extends Error{constructor(public status:number,public code:string,message:string){super(message);}}
export const fail=(status:number,code:string,message:string):never=>{throw new DomainError(status,code,message);};
export const assert=(ok:unknown,message:string)=>{if(!ok)fail(400,'INVALID',message);};
export const production=(u:User)=>['owner','baker','pastry','helper'].includes(u.role);
export const isOwner=(u:User)=>{if(u.role!=='owner')fail(403,'FORBIDDEN','No tienes permiso.');};
export const inArea=(u:User,p:{areas:string[]})=>u.role==='owner'||p.areas.some(a=>u.areas.includes(a));
export const uuid=(x:unknown):x is string=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export const quantity=(x:unknown,zero=false)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=(zero?0:1)&&x<=100000;
export const reasonText=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=300;
export const isPaymentMethod=(x:unknown):x is 'cash'|'yape'|null=>x===null||x==='cash'||x==='yape';
export const isSalePayment=(x:unknown):x is 'cash'|'yape'=>x==='cash'||x==='yape';
export const validDate=(x:unknown)=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
export const validShift=(x:unknown)=>x==='day'||x==='night';
export type Line={productId:string;quantity:number;expectedUnitPriceCents?:number};
export function linesOf(value:unknown):Line[]{
 if(!Array.isArray(value)||value.length===0||value.length>100)fail(400,'INVALID','Selecciona entre 1 y 100 productos.');
 const lines=(value as any[]).map(x=>{
  assert(x&&uuid(x.productId)&&quantity(x.quantity),'Producto o cantidad inválida');
  return {productId:x.productId,quantity:x.quantity,expectedUnitPriceCents:x.expectedUnitPriceCents} as Line;
 });
 assert(new Set(lines.map(l=>l.productId)).size===lines.length,'No repitas productos en el mismo registro.');
 return lines.sort((a,b)=>a.productId.localeCompare(b.productId));
}
export async function atomic<T>(u:User,key:string|null,payload:unknown,work:(c:PoolClient)=>Promise<T>):Promise<T>{
 if(!key||key.length<16||key.length>100)fail(400,'IDEMPOTENCY_REQUIRED','Falta una clave de operación válida.');
 const c=await db.connect();
 try{
  await c.query('BEGIN');
  const h=digest(JSON.stringify(payload));
  const inserted=await c.query('INSERT INTO idempotency_keys(actor_id,key,request_hash) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING key',[u.id,key,h]);
  if(!inserted.rowCount){
   const old=(await c.query('SELECT request_hash,result FROM idempotency_keys WHERE actor_id=$1 AND key=$2',[u.id,key])).rows[0];
   if(old.request_hash!==h)fail(409,'KEY_CONFLICT','La clave corresponde a otra operación.');
   await c.query('COMMIT');return old.result as T;
  }
  const result=await work(c);
  await c.query('UPDATE idempotency_keys SET result=$3 WHERE actor_id=$1 AND key=$2',[u.id,key,JSON.stringify(result)]);
  await c.query('COMMIT');return result;
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
}
export async function audit(c:PoolClient,u:User,action:string,id:string,metadata:object={}){
 await c.query('INSERT INTO audit_events(actor_id,action,entity_id,metadata) VALUES($1,$2,$3,$4)',[u.id,action,id,JSON.stringify(metadata)]);
}
type Product={id:string;name:string;kind:string;areas:string[];sellable:boolean;active:boolean;min_stock:number;quantity:string;confidence:string;cents:number|null};
export async function lockProducts(c:PoolClient,lines:Line[]){
 const r=await c.query('SELECT p.*,b.quantity,b.confidence FROM products p JOIN stock_balances b ON b.product_id=p.id WHERE p.id=ANY($1::uuid[]) ORDER BY p.id FOR UPDATE OF p,b',[lines.map(l=>l.productId)]);
 const prices=await c.query('SELECT product_id,cents FROM product_prices WHERE product_id=ANY($1::uuid[]) AND effective_to IS NULL',[lines.map(l=>l.productId)]);
 const priceMap=new Map(prices.rows.map(p=>[p.product_id,p.cents])); for(const p of r.rows)p.cents=priceMap.get(p.id)??null;
 if(r.rows.length!==lines.length)fail(404,'PRODUCT_NOT_FOUND','Producto no encontrado.');
 return new Map<string,Product>(r.rows.map(p=>[p.id,p]));
}
export async function move(c:PoolClient,u:User,type:string,lines:Line[],products:Map<string,Product>,direction:1|-1,date=localDate(),reference?:{reason:string;reversalOfId?:string}){
 const m=(await c.query('INSERT INTO inventory_movements(type,actor_id,operational_date,reason,reversal_of_id) VALUES($1,$2,$3,$4,$5) RETURNING id',
  [type,u.id,date,reference?.reason??null,reference?.reversalOfId??null])).rows[0].id as string;
 const warnings:string[]=[];
 for(const l of lines){
  const p=products.get(l.productId)!;
  if(!p.active||!inArea(u,p))fail(403,'FORBIDDEN','Artículo no autorizado.');
  const delta=direction*l.quantity;
  let next:{quantity:number;confidence:string};
  try{next=nextStock(p.kind,type,Number(p.quantity),delta);}catch{fail(409,'STOCK_CONFLICT','Stock insuficiente: '+p.name);}
  await c.query('INSERT INTO movement_lines(movement_id,product_id,delta) VALUES($1,$2,$3)',[m,p.id,delta]);
  await c.query('UPDATE stock_balances SET quantity=$2,confidence=$3,version=version+1,updated_at=now() WHERE product_id=$1',[p.id,next!.quantity,next!.confidence]);
  if(p.kind==='finished'){
   await c.query("INSERT INTO reconciliation_cases(product_id,reason) VALUES($1,'Cobertura de producción no verificada') ON CONFLICT DO NOTHING",[p.id]);
   warnings.push(p.name+': saldo pendiente de conciliación');
  }
  if(lowStock(p.kind,next!.quantity,p.min_stock)) await c.query('INSERT INTO alerts(product_id) VALUES($1) ON CONFLICT DO NOTHING',[p.id]);
  else if(p.kind!=='finished')await c.query('UPDATE alerts SET resolved_at=now() WHERE product_id=$1 AND resolved_at IS NULL',[p.id]);
 }
 return {movementId:m,warnings};
}
export async function inventory(c:PoolClient,u:User,type:'receipt'|'depletion'|'waste',body:{lines?:unknown;reason?:unknown}){
 if(type!=='depletion')isOwner(u);else if(!production(u))fail(403,'FORBIDDEN','No tienes permiso.');
 const reason=type==='waste'?body.reason:null;
 if(type==='waste'&&!reasonText(reason))return fail(400,'INVALID','Indica el motivo de la merma.');
 const lines=linesOf(body.lines),products=await lockProducts(c,lines);
 if(type==='depletion')for(const p of products.values())assert(p.kind==='ingredient','Solo se registran envases de insumos agotados.');
 const reference=typeof reason==='string'?{reason:reason.trim()}:undefined;
 if(type==='receipt')await c.query('UPDATE low_notices SET resolved_at=now() WHERE product_id=ANY($1::uuid[]) AND resolved_at IS NULL',[lines.map(l=>l.productId)]);
 return move(c,u,type,lines,products,type==='receipt'?1:-1,localDate(),reference);
}
type CashSession={id:string;leader_id:string;closed_at:Date|null};
// Sales and corrections share the lock; closing the register takes it exclusively.
export async function openSession(c:PoolClient){
 const {rows:[session]}=await c.query<CashSession>('SELECT id,leader_id,closed_at FROM cash_sessions WHERE closed_at IS NULL FOR SHARE');
 if(!session)fail(409,'CASH_NOT_OPEN','La caja está cerrada. La vendedora que cobra debe abrirla primero.');
 return session;
}
export async function leadSession(c:PoolClient,u:User){
 const session=await openSession(c);
 if(session.leader_id!==u.id)fail(403,'NOT_CASH_LEADER','Solo la líder del turno puede cobrar. Envía el pedido a la caja.');
 return session;
}
export async function lockSaleSession(c:PoolClient,id:string|null){
 if(!id)return null;
 return (await c.query<CashSession>('SELECT id,leader_id,closed_at FROM cash_sessions WHERE id=$1 FOR SHARE',[id])).rows[0];
}
export async function sell(c:PoolClient,u:User,body:any){
 if(u.role!=='seller')fail(403,'FORBIDDEN','Solo los vendedores registran ventas.');
 const lines=linesOf(body.lines),session=await leadSession(c,u);
 return recordSale(c,u,session.id,lines,body.paymentMethod);
}
export async function recordSale(c:PoolClient,u:User,sessionId:string,lines:Line[],paymentMethod:unknown,attendedBy:string|null=null){
 assert(isSalePayment(paymentMethod),'Elige si pagan en efectivo o con Yape.');
 const products=await lockProducts(c,lines);
 let total=0;
 for(const l of lines){const p=products.get(l.productId)!;assert(p.sellable&&p.cents!==null,'Artículo no vendible.');
 if(l.expectedUnitPriceCents!==p.cents)fail(409,'PRICE_CHANGED','Cambió el precio de '+p.name+'. '+(attendedBy?'Cancela el pedido y pide que lo envíen otra vez.':'Actualiza el carrito.'));
 total+=lineTotal(p.cents!,l.quantity);}
 const m=await move(c,u,'sale',lines,products,-1);
 const sale=(await c.query('INSERT INTO sales(seller_id,movement_id,total_cents,payment_method,cash_session_id,attended_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',[u.id,m.movementId,total,paymentMethod,sessionId,attendedBy])).rows[0].id;
 const warnings:string[]=[];
 for(const l of lines){
  const p=products.get(l.productId)!;
  await c.query('INSERT INTO sale_lines VALUES($1,$2,$3,$4)',[sale,p.id,l.quantity,p.cents]);
  const missing=l.quantity-Math.max(0,Math.min(l.quantity,Number(p.quantity)));
  if(!missing)continue;
  await c.query('INSERT INTO stock_notices(sale_id,product_id,missing) VALUES($1,$2,$3)',[sale,p.id,missing]);
  warnings.push(p.name+': no había stock registrado, se avisó al dueño.');
 }
 return {id:sale,totalCents:total,movementId:m.movementId,warnings};
}
export async function reverseSale(c:PoolClient,u:User,id:string,body:{reason?:unknown;returned?:unknown}){
 if(u.role!=='owner'&&u.role!=='seller')fail(403,'FORBIDDEN','No tienes permiso.');
 if(!uuid(id)||!reasonText(body.reason)||!Array.isArray(body.returned))return fail(400,'INVALID','Indica el motivo y los productos aptos que regresaron.');
 const reason=body.reason.trim();
 const returned=body.returned.length?linesOf(body.returned).map(({productId,quantity})=>({productId,quantity})):[];
 const {rows:[sale]}=await c.query<{status:string;movement_id:string;cash_session_id:string|null}>('SELECT status,movement_id,cash_session_id FROM sales WHERE id=$1 FOR UPDATE',[id]);
 if(!sale)fail(404,'SALE_NOT_FOUND','Venta no encontrada.');
 const session=await lockSaleSession(c,sale.cash_session_id);
 if(u.role==='seller'&&(!session||session.closed_at||session.leader_id!==u.id))fail(403,'FORBIDDEN','Solo la líder puede anular ventas de su turno, mientras la caja está abierta.');
 if(sale.status!=='confirmed')fail(409,'SALE_NOT_CONFIRMED','La venta ya fue anulada.');
 let movement:{movementId:string;warnings:string[]}|null=null;
 if(returned.length){
  const sold=await c.query<{product_id:string;quantity:number}>('SELECT product_id,quantity FROM sale_lines WHERE sale_id=$1',[id]);
  const soldByProduct=new Map(sold.rows.map(line=>[line.product_id,line.quantity]));
  for(const line of returned){
   const soldQuantity=soldByProduct.get(line.productId);
   assert(soldQuantity!==undefined&&line.quantity<=soldQuantity,'La devolución debe corresponder a los productos y cantidades de la venta.');
  }
  const products=await lockProducts(c,returned);
  movement=await move(c,u,'reversal',returned,products,1,localDate(),{reason,reversalOfId:sale.movement_id});
 }
 await c.query("UPDATE sales SET status='reversed' WHERE id=$1",[id]);
 const reversalMovementId=movement?.movementId??null;
 await audit(c,u,'sale.reverse',id,{reason,returned,reversalMovementId});
 return {id,reversalMovementId,warnings:movement?.warnings??[]};
}
export async function plan(c:PoolClient,u:User,b:any){
 isOwner(u);assert(uuid(b.productId)&&quantity(b.target,true)&&validDate(b.date)&&validShift(b.shift),'Plan inválido.');
 const p=await lockProducts(c,[{productId:b.productId,quantity:1}]);assert(p.get(b.productId)?.kind==='finished'&&p.get(b.productId)?.active,'Producto elaborado requerido.');
 assert(b.date>=localDate(),'El pedido debe ser para hoy o una fecha futura.');
 assert(productionAreas(p.get(b.productId)!.areas).length>0,'Asigna el producto a Panadería o Pastelería en Productos y precios antes de enviar el pedido.');
 const prev=await c.query('UPDATE production_plans SET active=false WHERE product_id=$1 AND operational_date=$2 AND shift=$3 AND active RETURNING id',[b.productId,b.date,b.shift]);
 const r=await c.query('INSERT INTO production_plans(product_id,created_by,operational_date,shift,target,supersedes_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING id',[b.productId,u.id,b.date,b.shift,b.target,prev.rows[0]?.id??null]);
 return {id:r.rows[0].id as string,replaced:!!prev.rowCount};
}
export async function reportProduction(c:PoolClient,u:User,b:any){
 if(!production(u))fail(403,'FORBIDDEN','No tienes permiso.');
 // A null amount reports only burnt or spoiled units, which never reach the stock.
 const wasted=b.wasted??0,wasteReason=wasted?b.wasteReason:null;
 assert(uuid(b.productId)&&quantity(wasted,true)&&(quantity(b.actual,true)||(b.actual===null&&wasted>0))&&validDate(b.date)&&validShift(b.shift),'Registro inválido.');
 assert(!wasted||reasonText(wasteReason),'Indica por qué se quemó o malogró.');
 const lines=[{productId:b.productId,quantity:b.actual??0}],products=await lockProducts(c,lines),p=products.get(b.productId)!;
 assert(p.kind==='finished'&&p.active&&(u.role==='owner'||productionAreas(p.areas).some(a=>productionAreas(u.areas).includes(a))),'Producto elaborado autorizado requerido.');
 // Yesterday stays open because a night shift can end after midnight. There are no fixed hours.
 const today=localDate();
 if(b.date!==today&&b.date!==addDays(today,-1))fail(409,'LATE_RECORD','Solo se puede anotar lo preparado hoy o ayer.');
 // What is sold in the shop enters the stock when a seller confirms the delivery.
 const needsReceipt=b.actual>0&&p.sellable,direct=b.actual>0&&!p.sellable;
 if(direct&&b.afterCount!==true){
  const count=await c.query("SELECT 1 FROM stock_counts WHERE product_id=$1 AND (created_at AT TIME ZONE 'America/Lima')::date>=$2 LIMIT 1",[b.productId,b.date]);
  if(count.rowCount)fail(409,'COUNT_CUTOFF','Este producto se contó en esa fecha o después. Confirma únicamente lo elaborado después del conteo; si fue anterior, solicita revisión.');
 }
 if(b.planId!=null){assert(uuid(b.planId),'Plan inválido');const found=await c.query('SELECT id FROM production_plans WHERE id=$1 AND product_id=$2 AND operational_date=$3 AND shift=$4',[b.planId,b.productId,b.date,b.shift]);assert(found.rowCount,'El plan no coincide.');}
 const m=direct?await move(c,u,'production',lines,products,1,b.date):null;
 const r=await c.query('INSERT INTO production_records(product_id,actor_id,plan_id,actual,operational_date,shift,movement_id,wasted,waste_reason,needs_receipt) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id',
  [b.productId,u.id,b.planId??null,b.actual,b.date,b.shift,m?.movementId??null,wasted,wasteReason?.trim()??null,needsReceipt]);
 return {id:r.rows[0].id as string,needsReceipt,warnings:m?.warnings??[]};
}
