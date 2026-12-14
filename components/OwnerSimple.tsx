'use client';
import {useEffect,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {AlertCircle,ArrowRight,CheckCircle,ChevronRight,ClipboardList,History,House,Menu,Package,Plus,Search,Settings,ShoppingCart,Truck,Users,Wheat,type LucideIcon} from 'lucide-react';
import {productsInSection,type InventorySection} from '@/lib/inventory-sections.mjs';
import {purchases,stockState} from '@/lib/owner-view.mjs';

type Product={id:string;sku:string;name:string;kind:string;unit:string;quantity:string;confidence:string;version:string;min_stock:number;sellable:boolean;cents:number|null};
type Plan={id:string;name:string;target:number;shift:string;actual:string|null};
type Summary={cents:string;sales:number;discrepancies:number};
type PaymentMethod='cash'|'yape'|null;
type PaymentChange={id:string;previous:PaymentMethod;next:PaymentMethod;reason:string;changed_at:string;actor:string};
type ReturnedProduct={productId:string;quantity:number};
type SaleReversal={reason:string;returned:ReturnedProduct[];reversed_at:string;actor:string};
type Sale={id:string;total_cents:string;payment_method:PaymentMethod;created_at:string;status:string;seller:string;lines:{product_id:string;name:string;quantity:number;unit_price_cents:number}[]|null;payment_changes:PaymentChange[];reversal:SaleReversal|null};
type SendSaleAction=(path:string,body:unknown)=>Promise<void>;
type PaymentTotal={sales:number;cents:string};
type DailySales={date:string;total:PaymentTotal;cash:PaymentTotal;yape:PaymentTotal;unspecified:PaymentTotal};
const dailySalesLabels=[['total','Total registrado'],['cash','Efectivo'],['yape','Yape'],['unspecified','Sin especificar']] as const;
const money=(c:number|string)=>new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'}).format(Number(c)/100);
const saleDate=(value:string)=>new Date(value).toLocaleString('es-PE',{timeZone:'America/Lima',dateStyle:'short',timeStyle:'short'});
const paymentLabels={cash:'Efectivo',yape:'Yape',unspecified:'Sin especificar'};
const paymentLabel=(method:PaymentMethod)=>paymentLabels[method??'unspecified'];
const units=(p:Product)=>p.quantity+' '+p.unit;
const label=(p:Product)=>stockState(p)==='check'?'Falta verificar':stockState(p)==='buy'?'Comprar pronto':'Cantidad registrada';
const productHref=(p:Product)=>'/admin/inventario/'+(p.kind==='ingredient'?'taller':'bodega')+'?producto='+encodeURIComponent(p.id);

function Action({href,title,description,icon:Icon}:{href:string;title:string;description:string;icon:LucideIcon}){
 return <Link href={href} className="simple-action"><span className="simple-icon"><Icon size={23}/></span><span><strong>{title}</strong><small>{description}</small></span><ChevronRight size={18} aria-hidden="true"/></Link>;
}
function SaleHero({summary}:{summary:Summary|null}){
 return <Link href="/admin/ventas" className="simple-sales-hero"><span>Ventas de hoy</span><strong>{summary?money(summary.cents):'Sin información'}</strong><span>{summary?summary.sales+' ventas registradas':'Actualiza para consultar las ventas'}</span><small>Ver ventas <ArrowRight size={16}/></small></Link>;
}
export function OwnerHome({summary,products,plans}:{summary:Summary|null;products:Product[];plans:Plan[]}){
 const buy=purchases(products),check=products.filter(p=>stockState(p)==='check');
 return <div className="simple-page">
  <div className="simple-heading"><div><h2>Así va tu negocio hoy</h2><p>Lo importante, en un solo lugar.</p></div></div>
  <div className="simple-overview"><SaleHero summary={summary}/>
   <Link href="/admin/alertas" className="simple-stat"><span className="simple-icon warn"><Package size={24}/></span><strong>{buy.length}</strong><span>Productos para comprar</span><small>Ver lista de compras</small></Link>
   <Link href="/admin/produccion" className="simple-stat"><span className="simple-icon"><Wheat size={24}/></span><strong>{plans.length}</strong><span>Pedidos de producción hoy</span><small>Ver qué preparar</small></Link>
  </div>
  <section className="panel simple-panel"><div className="simple-section-head"><h2>Necesitan tu atención</h2><Link href="/admin/alertas" className="simple-text-link">Lista de compras <ArrowRight size={16}/></Link></div>
   {buy.length===0?<p className="simple-good"><CheckCircle size={20}/> No hay productos registrados bajo el mínimo.</p>:<div className="simple-list">{buy.slice(0,5).map(p=><Link key={p.id} href={productHref(p)} className="simple-list-row"><span className="simple-icon warn"><AlertCircle size={21}/></span><span><strong>{p.name}</strong><small>Quedan {units(p)}</small></span><span className="simple-state buy">Comprar pronto</span><ChevronRight size={17}/></Link>)}</div>}
   {check.length>0&&<Link className="simple-check" href="/admin/conciliacion"><AlertCircle size={20}/><span><strong>{check.length} productos por verificar</strong><small>Cuenta lo que realmente hay antes de confirmar cantidades.</small></span><ChevronRight size={18}/></Link>}
  </section>
  <section><h2 className="simple-section-title">Acciones rápidas</h2><div className="simple-actions"><Action href="/admin/recepcion" title="Registrar productos recibidos" description="Cuando llega mercadería o insumos" icon={Truck}/><Action href="/admin/inventario" title="Ver inventario" description="Bodega y Taller" icon={Package}/><Action href="/admin/produccion" title="Pedir producción" description="Qué preparar en cada turno" icon={ClipboardList}/><Action href="/admin/ventas" title="Ver ventas" description="Consulta lo registrado" icon={ShoppingCart}/></div></section>
 </div>;
}
export function OwnerPurchases({products}:{products:Product[]}){
 const buy=purchases(products);
 return <div className="simple-page"><div className="simple-heading"><div><h2>¿Qué hay que comprar?</h2><p>Productos que llegaron a la cantidad mínima configurada.</p></div><Link href="/admin/recepcion" className="primary"><Truck size={19}/> Registrar llegada</Link></div><section className="panel simple-panel"><h2>Lista de compras pendientes ({buy.length})</h2>{buy.length===0&&<p className="empty">No hay productos registrados bajo el mínimo.</p>}{buy.map(p=><Link key={p.id} href={productHref(p)} className="simple-list-row"><span className="simple-icon warn"><Package size={22}/></span><span><strong>{p.name}</strong><small>Quedan {units(p)} · mínimo {p.min_stock}</small></span><span className="simple-state buy">Comprar pronto</span><ChevronRight size={17}/></Link>)}<p className="muted small">La lista no estima cantidades faltantes de productos sin verificar ni genera pedidos a proveedores.</p></section></div>;
}
const stockForms={
 receipt:{title:'¿Cuánto llegó?',help:'Confirma únicamente los productos que ya llegaron.',reasonLabel:''},
 count:{title:'¿Cuánto hay realmente?',help:'Esta cantidad reemplazará el saldo registrado. Si hubo otro movimiento, tendrás que contar nuevamente.',reasonLabel:'Motivo de la revisión'},
 waste:{title:'Registrar merma',help:'Esta cantidad se descontará del saldo registrado.',reasonLabel:'Motivo de la merma'}
};
type StockMode=keyof typeof stockForms;
export function OwnerInventory({products,area,busy,send}:{products:Product[];area:InventorySection;busy:boolean;send:(path:string,body:unknown)=>Promise<void>}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[selected,setSelected]=useState<string|null>(null),[mode,setMode]=useState<StockMode|null>(null),[amount,setAmount]=useState(''),[version,setVersion]=useState(''),[reason,setReason]=useState('');
 const list=productsInSection(products,area);
 useEffect(()=>{const id=new URLSearchParams(window.location.search).get('producto');if(id)setSelected(id);},[]);
 const norm=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const visible=list.filter(p=>norm(p.name+' '+p.sku).includes(norm(query.trim()))&&(filter==='all'||stockState(p)===filter));
 const product=list.find(p=>p.id===selected);
 function select(p:Product){setSelected(selected===p.id?null:p.id);setMode(null);setAmount('');setReason('');setVersion(p.version);}
 function start(next:StockMode){if(!product)return;setMode(next);setAmount('');setReason('');setVersion(product.version);}
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!product||!mode||busy||amount==='')return;
  const quantity=Number(amount),recordReason=reason.trim();
  if(!Number.isSafeInteger(quantity)||quantity<(mode==='count'?0:1)||quantity>100000)return;
  if(mode!=='receipt'&&!recordReason)return;
  if(mode==='count'){
   void send('stock-counts',{productId:product.id,version,counted:quantity,reason:recordReason});
   return;
  }
  const lines=[{productId:product.id,quantity}];
  if(mode==='waste')void send('inventory/waste',{lines,reason:recordReason});
  else void send('inventory/receipts',{lines});
 }
 return <div className="simple-page">
  <div className="simple-heading"><div><h2>Mi inventario</h2><p>Consulta qué tienes y qué necesitas comprar.</p></div><Link className="primary" href={area==='bodega'?'/admin/catalogo?origen=bodega':'/admin/catalogo'}><Plus size={19}/> Añadir producto</Link></div>
  <div className="simple-tabs" aria-label="Elegir inventario"><Link href="/admin/inventario/bodega" className={area==='bodega'?'active':''} aria-current={area==='bodega'?'page':undefined}><ShoppingCart size={23}/><span><strong>Bodega</strong><small>Productos para vender</small></span></Link><Link href="/admin/inventario/taller" className={area==='taller'?'active':''} aria-current={area==='taller'?'page':undefined}><Wheat size={23}/><span><strong>Taller</strong><small>Insumos para preparar</small></span></Link></div>
  <p className="simple-help">{area==='taller'?'Los sacos, cajas y paquetes se descuentan al terminarse por completo. No indica los kilos restantes.':'Si no se anotó toda la producción de pan y pasteles, hay que verificar la cantidad con un conteo.'}</p>
  <div className="simple-controls"><label className="search"><Search size={20}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar un producto" aria-label="Buscar un producto"/></label><div className="simple-filter" aria-label="Filtrar productos">{[['all','Todos'],['buy','Por comprar'],['check','Por verificar']].map(([id,name])=><button key={id} type="button" className={filter===id?'active':''} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{name}</button>)}</div></div>
  <div className="panel simple-panel simple-product-list">
   {visible.length===0&&<p className="empty">No hay productos que coincidan.</p>}
   {visible.map(p=><div key={p.id} className="simple-product-item"><button type="button" className="simple-list-row simple-product-button" aria-expanded={selected===p.id} onClick={()=>select(p)}><span className="simple-icon">{p.kind==='ingredient'?<Wheat size={23}/>:<Package size={23}/>}</span><span><strong>{p.name}</strong><small>{stockState(p)==='check'?'Cantidad por verificar':units(p)}</small></span><span className={'simple-state '+stockState(p)}>{label(p)}</span><ChevronRight size={18}/></button>
   {selected===p.id&&<div className="simple-product-detail"><div className="simple-detail-grid"><span>Código <b>{p.sku}</b></span><span>Presentación <b>{p.unit}</b></span><span>Avisar cuando queden <b>{p.min_stock}</b></span>{p.cents!==null&&<span>Precio de venta <b>{money(p.cents)}</b></span>}</div><div className="simple-inline-actions"><button type="button" className="primary" disabled={busy} onClick={()=>start('receipt')}><Plus size={17}/> Registrar entrada</button><button type="button" className="secondary" disabled={busy} onClick={()=>start('count')}>Contar productos</button><button type="button" className="secondary" disabled={busy} onClick={()=>start('waste')}>Registrar merma</button></div>
    {mode&&<form className="simple-stock-form" onSubmit={save}>
     <h3>{stockForms[mode].title}</h3>
     <label>Cantidad ({p.unit})<input required type="number" min={mode==='count'?0:1} max="100000" step="1" inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value)} disabled={busy}/></label>
     {stockForms[mode].reasonLabel&&<label>{stockForms[mode].reasonLabel}<input required maxLength={300} value={reason} onChange={e=>setReason(e.target.value)} disabled={busy}/></label>}
     <p className="muted small">{stockForms[mode].help}</p>
     <div className="simple-inline-actions">
      <button className="primary" disabled={busy||amount===''||(mode!=='receipt'&&!reason.trim())}>{mode==='waste'?'Guardar merma':'Guardar'}</button>
      <button type="button" className="secondary" disabled={busy} onClick={()=>setMode(null)}>Cancelar</button>
     </div>
    </form>}
   </div>}</div>)}
  </div>
  <div className="simple-actions"><Action href="/admin/recepcion" title="Registrar varios productos recibidos" description="Anota toda una entrega a la vez" icon={Truck}/><Action href="/admin/alertas" title="Lista de compras" description="Productos de Bodega y Taller que faltan" icon={Package}/><Action href="/admin/historial" title="Entradas y salidas" description="Consulta quién hizo cada registro" icon={History}/><Action href={'/admin/inventario/detalle/'+area} title="Vista detallada" description="Tabla completa y códigos" icon={ClipboardList}/></div>
 </div>;
}
function SalePaymentEditor({sale,busy,send}:{sale:Sale;busy:boolean;send:SendSaleAction}){
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy)return;
  const data=new FormData(e.currentTarget);
  const next=data.get('payment');
  const reason=String(data.get('reason')??'').trim();
  if(!reason||(next!=='cash'&&next!=='yape'&&next!=='unspecified'))return;
  void send('sales/'+sale.id+'/payment-method',{
   paymentMethod:next==='unspecified'?null:next,expectedPaymentMethod:sale.payment_method,reason
  });
 }
 return <details className="sale-payment-editor">
  <summary>Corregir medio de pago</summary>
  <form onSubmit={save}>
   <label>Nuevo medio de pago<select name="payment" required defaultValue="" disabled={busy}>
    <option value="">Seleccionar</option>
    {Object.entries(paymentLabels).filter(([key])=>key!==(sale.payment_method??'unspecified')).map(([key,label])=><option key={key} value={key}>{label}</option>)}
   </select></label>
   <label>Motivo de la corrección<input name="reason" required maxLength={300} disabled={busy}/></label>
   <button className="primary" disabled={busy}>Guardar corrección</button>
  </form>
 </details>;
}
function SaleReversalForm({sale,busy,send}:{sale:Sale;busy:boolean;send:SendSaleAction}){
 const [returnMode,setReturnMode]=useState(''),[error,setError]=useState('');
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(busy||!returnMode)return;
  setError('');
  const data=new FormData(e.currentTarget);
  const reason=String(data.get('reason')??'').trim();
  if(!reason){setError('Indica el motivo de la anulación.');return;}
  const returned=returnMode==='stock'?(sale.lines??[]).map(line=>({
   productId:line.product_id,quantity:Number(data.get('return-'+line.product_id))
  })).filter(line=>line.quantity>0):[];
  if(returnMode==='stock'&&!returned.length){setError('Indica al menos una unidad apta que regresó al inventario.');return;}
  void send('sales/'+sale.id+'/reverse',{reason,returned});
 }
 return <details className="sale-reversal-editor">
  <summary>Anular venta</summary>
  <form onSubmit={save}>
   <label>Motivo de la anulación<input name="reason" required maxLength={300} disabled={busy}/></label>
   <label>Productos que regresaron al inventario
    <select required disabled={busy} value={returnMode} onChange={e=>{setReturnMode(e.target.value);setError('');}}>
     <option value="">Seleccionar</option>
     <option value="none">Ninguno</option>
     <option value="stock">Regresaron productos aptos</option>
    </select>
   </label>
   {returnMode==='stock'&&sale.lines?.map(line=><label key={line.product_id}>
    Unidades aptas de {line.name} (hasta {line.quantity})
    <input name={'return-'+line.product_id} type="number" inputMode="numeric" min="0" max={line.quantity} step="1" defaultValue="0" disabled={busy}/>
   </label>)}
   <p className="muted small">La venta saldrá del resumen diario. Registra cualquier devolución de dinero por separado.</p>
   {error&&<p role="alert" className="notice error">{error}</p>}
   <button disabled={busy||!returnMode}>Confirmar anulación</button>
  </form>
 </details>;
}
export function SalesHistory({own=false,busy=false,send}:{own?:boolean;busy?:boolean;send?:SendSaleAction}){
 const [sales,setSales]=useState<Sale[]|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  async function load(){
   try{
    const r=await fetch(own?'/api/v1/sales/mine':'/api/v1/sales',{cache:'no-store',signal:controller.signal});
    if(r.status===401){window.location.assign('/login');return;}
    if(!r.ok)throw Error('No se pudieron cargar las ventas.');
    setSales(await r.json());
   }catch(e){
    if(!controller.signal.aborted)setError(e instanceof Error?e.message:'No se pudieron cargar las ventas.');
   }
  }
  void load();
  return ()=>controller.abort();
 },[own]);
 return <section className="panel simple-panel">
  <h2>{own?'Mis últimas ventas':'Últimas ventas'}</h2>
  <p className="muted small">{own?'Hasta 50 ventas que registraste.':'Hasta 50 registros recientes, de todos los trabajadores.'}</p>
  {error&&<p role="alert" className="notice error">{error}</p>}
  {sales===null&&!error&&<p className="empty">Cargando ventas…</p>}
  {sales?.length===0&&<p className="empty">Todavía no hay ventas registradas.</p>}
  {sales?.map(s=>{
   const date=saleDate(s.created_at);
   return <details className="simple-sale" key={s.id}>
    <summary>
     <span><strong>{money(s.total_cents)}</strong><small>{own?date:s.seller+' · '+date}</small></span>
     <span>{s.status==='reversed'?'Anulada':paymentLabel(s.payment_method)}<ChevronRight size={17} aria-hidden="true"/></span>
    </summary>
    <div>{s.lines?.map(line=><p key={line.product_id}>{line.quantity} × {line.name} · {money(line.quantity*line.unit_price_cents)}</p>)}</div>
    {!own&&s.payment_changes.length>0&&<div className="sale-payment-history">
     <h3>Historial del medio de pago</h3>
     <ul>{s.payment_changes.map(change=><li key={change.id}>
      <strong>{paymentLabel(change.previous)} → {paymentLabel(change.next)}</strong>
      <p>{change.reason}</p>
      <small>{change.actor} · {saleDate(change.changed_at)}</small>
     </li>)}</ul>
    </div>}
    {!own&&s.reversal&&<div className="sale-payment-history">
     <h3>Anulación</h3>
     <p>{s.reversal.reason}</p>
     <small>{s.reversal.actor} · {saleDate(s.reversal.reversed_at)}</small>
     {s.reversal.returned.length>0?<ul aria-label="Productos devueltos al inventario">{s.reversal.returned.map(line=><li key={line.productId}>
      {line.quantity} × {s.lines?.find(sold=>sold.product_id===line.productId)?.name??line.productId}
     </li>)}</ul>:<p>Sin devolución al inventario</p>}
    </div>}
    {!own&&s.status==='confirmed'&&send&&<>
     <SalePaymentEditor sale={s} busy={busy} send={send}/>
     <SaleReversalForm sale={s} busy={busy} send={send}/>
    </>}
   </details>;
  })}
 </section>;
}
function DailySalesPanel({date,onDateChange}:{date:string;onDateChange:(date:string)=>void}){
 const [response,setResponse]=useState<{date:string;totals:DailySales}|{date:string;error:string}|null>(null);
 useEffect(()=>{
  if(!date)return;
  const controller=new AbortController();
  async function load(){
   try{
    const r=await fetch('/api/v1/reports/sales-by-payment?date='+encodeURIComponent(date),{cache:'no-store',signal:controller.signal});
    if(controller.signal.aborted)return;
    if(r.status===401){window.location.assign('/login');return;}
    if(!r.ok)throw Error('No se pudo cargar el resumen de ventas.');
    const totals:DailySales=await r.json();
    if(!controller.signal.aborted)setResponse({date,totals});
   }catch(e){
    if(!controller.signal.aborted)setResponse({date,error:e instanceof Error?e.message:'No se pudo cargar el resumen de ventas.'});
   }
  }
  void load();
  return ()=>controller.abort();
 },[date]);
 const current=response?.date===date?response:null;
 return <section className="panel simple-panel">
  <div className="simple-section-head sales-daily-heading">
   <div><h2>Resumen diario</h2><p className="muted small">Ventas confirmadas por medio de pago declarado. Fecha de Lima.</p></div>
   <label>Fecha de ventas<input type="date" value={date} onChange={e=>onDateChange(e.target.value)}/></label>
  </div>
  {!date&&<p className="empty">Selecciona una fecha para ver el resumen.</p>}
  {date&&!current&&<p className="empty" role="status">Cargando resumen de ventas…</p>}
  {current&&'error' in current&&<p className="notice error" role="alert">{current.error}</p>}
  {current&&'totals' in current&&<dl className="sales-daily-grid" aria-label="Totales por medio de pago" aria-live="polite">
   {dailySalesLabels.map(([key,label])=>{
    const {cents,sales}=current.totals[key];
    return <div key={key} className={key==='total'?'sales-daily-total':undefined}>
     <dt>{label}</dt>
     <dd><strong>{money(cents)}</strong><small>{sales===1?'1 venta':sales+' ventas'}</small></dd>
    </div>;
   })}
  </dl>}
 </section>;
}
export function OwnerSales({date,onDateChange,busy,send}:{date:string;onDateChange:(date:string)=>void;busy:boolean;send:SendSaleAction}){
 return <div className="simple-page"><div className="simple-heading"><div><h2>Mis ventas</h2><p>Consulta lo que se ha registrado en la tienda.</p></div><Link href="/admin/ventas/nueva" className="primary"><Plus size={19}/> Registrar venta</Link></div><DailySalesPanel date={date} onDateChange={onDateChange}/>
 <SalesHistory busy={busy} send={send}/><Action href="/admin/reportes" title="Ver reportes" description="Tendencia de los últimos siete días" icon={History}/></div>;
}
export function OwnerSettings(){return <div className="simple-page"><div className="simple-heading"><div><h2>Configuración</h2><p>Opciones que no necesitas utilizar todos los días.</p></div></div><div className="simple-actions"><Action href="/admin/usuarios" title="Trabajadores" description="Crear y administrar accesos" icon={Users}/><Action href="/admin/catalogo" title="Productos y precios" description="Añadir artículos y actualizar precios" icon={Settings}/><Action href="/admin/conciliacion" title="Revisar cantidades" description="Registrar un conteo y corregir diferencias" icon={ClipboardList}/><Action href="/admin/historial" title="Entradas y salidas" description="Revisar el historial de cambios" icon={History}/></div></div>;}
const mobileItems:{id:string;name:string;href:string;icon:LucideIcon}[]=[{id:'inicio',name:'Inicio',href:'/admin',icon:House},{id:'inventario',name:'Inventario',href:'/admin/inventario',icon:Package},{id:'ventas',name:'Ventas',href:'/admin/ventas',icon:ShoppingCart},{id:'produccion',name:'Producción',href:'/admin/produccion',icon:Wheat}];
export function OwnerMobileNav({active,onMore}:{active:string;onMore:()=>void}){return <nav className="owner-bottom-nav" aria-label="Accesos rápidos">{mobileItems.map(({id,name,href,icon:Icon})=><Link key={id} href={href} className={active===id?'active':''} aria-current={active===id?'page':undefined}><Icon size={22}/><span>{name}</span></Link>)}<button type="button" onClick={onMore} className={active==='configuracion'||active==='reportes'?'active':''}><Menu size={22}/><span>Más</span></button></nav>;}
