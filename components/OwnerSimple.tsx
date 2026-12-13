'use client';
import {useEffect,useState,type FormEvent} from 'react';
import Link from 'next/link';
import {AlertCircle,ArrowRight,CheckCircle,ChevronRight,ClipboardList,History,House,Menu,Package,Plus,Search,Settings,ShoppingCart,Truck,Users,Wheat,type LucideIcon} from 'lucide-react';
import {productsInSection,type InventorySection} from '@/lib/inventory-sections.mjs';
import {purchases,stockState} from '@/lib/owner-view.mjs';

type Product={id:string;sku:string;name:string;kind:string;unit:string;quantity:string;confidence:string;version:string;min_stock:number;sellable:boolean;cents:number|null};
type Plan={id:string;name:string;target:number;shift:string;actual:string|null};
type Summary={cents:string;sales:number;discrepancies:number};
type Sale={id:string;total_cents:string;payment_method:string|null;created_at:string;status:string;seller:string;lines:{name:string;quantity:number;unit_price_cents:number}[]|null};
const money=(c:number|string)=>new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'}).format(Number(c)/100);
const units=(p:Product)=>p.quantity+' '+p.unit;
const label=(p:Product)=>stockState(p)==='check'?'Falta verificar':stockState(p)==='buy'?'Comprar pronto':'Cantidad registrada';
const productHref=(p:Product)=>'/admin/inventario/'+(p.kind==='ingredient'?'taller':'bodega')+'?producto='+encodeURIComponent(p.id);

function Action({href,title,description,icon:Icon}:{href:string;title:string;description:string;icon:LucideIcon}){
 return <Link href={href} className="simple-action"><span className="simple-icon"><Icon size={23}/></span><span><strong>{title}</strong><small>{description}</small></span><ChevronRight size={18} aria-hidden="true"/></Link>;
}
function SaleHero({summary,link=false}:{summary:Summary|null;link?:boolean}){
 const content=<><span>Ventas de hoy</span><strong>{summary?money(summary.cents):'Sin información'}</strong><span>{summary?summary.sales+' ventas registradas':'Actualiza para consultar las ventas'}</span><small>{link?<>Ver ventas <ArrowRight size={16}/></>:'Importes registrados, no cobros bancarios verificados.'}</small></>;
 return link?<Link href="/admin/ventas" className="simple-sales-hero">{content}</Link>:<div className="simple-sales-hero">{content}</div>;
}
export function OwnerHome({summary,products,plans}:{summary:Summary|null;products:Product[];plans:Plan[]}){
 const buy=purchases(products),check=products.filter(p=>stockState(p)==='check');
 return <div className="simple-page">
  <div className="simple-heading"><div><h2>Así va tu negocio hoy</h2><p>Lo importante, en un solo lugar.</p></div></div>
  <div className="simple-overview"><SaleHero summary={summary} link/>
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
export function OwnerInventory({products,area,busy,send}:{products:Product[];area:InventorySection;busy:boolean;send:(path:string,body:unknown)=>Promise<void>}){
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[selected,setSelected]=useState<string|null>(null),[mode,setMode]=useState<'receipt'|'count'|null>(null),[amount,setAmount]=useState(''),[version,setVersion]=useState(''),[reason,setReason]=useState('');
 const list=productsInSection(products,area);
 useEffect(()=>{const id=new URLSearchParams(window.location.search).get('producto');if(id)setSelected(id);},[]);
 const norm=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const visible=list.filter(p=>norm(p.name+' '+p.sku).includes(norm(query.trim()))&&(filter==='all'||stockState(p)===filter));
 const product=list.find(p=>p.id===selected);
 function select(p:Product){setSelected(selected===p.id?null:p.id);setMode(null);setAmount('');setReason('');setVersion(p.version);}
 function start(next:'receipt'|'count'){if(!product)return;setMode(next);setAmount('');setReason('');setVersion(product.version);}
 function save(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!product||!mode||busy||amount==='')return;const quantity=Number(amount);if(!Number.isSafeInteger(quantity)||quantity<(mode==='count'?0:1)||quantity>100000)return;
  if(mode==='receipt')void send('inventory/receipts',{lines:[{productId:product.id,quantity}]});
  else if(reason.trim())void send('stock-counts',{productId:product.id,version,counted:quantity,reason:reason.trim()});
 }
 return <div className="simple-page">
  <div className="simple-heading"><div><h2>Mi inventario</h2><p>Consulta qué tienes y qué necesitas comprar.</p></div><Link className="primary" href="/admin/catalogo"><Plus size={19}/> Añadir producto</Link></div>
  <div className="simple-tabs" aria-label="Elegir inventario"><Link href="/admin/inventario/bodega" className={area==='bodega'?'active':''} aria-current={area==='bodega'?'page':undefined}><ShoppingCart size={23}/><span><strong>Bodega</strong><small>Productos para vender</small></span></Link><Link href="/admin/inventario/taller" className={area==='taller'?'active':''} aria-current={area==='taller'?'page':undefined}><Wheat size={23}/><span><strong>Taller</strong><small>Insumos para preparar</small></span></Link></div>
  <p className="simple-help">{area==='taller'?'Los sacos, cajas y paquetes se descuentan al terminarse por completo. No indica los kilos restantes.':'Si no se anotó toda la producción de pan y pasteles, hay que verificar la cantidad con un conteo.'}</p>
  <div className="simple-controls"><label className="search"><Search size={20}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar un producto" aria-label="Buscar un producto"/></label><div className="simple-filter" aria-label="Filtrar productos">{[['all','Todos'],['buy','Por comprar'],['check','Por verificar']].map(([id,name])=><button key={id} type="button" className={filter===id?'active':''} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{name}</button>)}</div></div>
  <div className="panel simple-panel simple-product-list">
   {visible.length===0&&<p className="empty">No hay productos que coincidan.</p>}
   {visible.map(p=><div key={p.id} className="simple-product-item"><button type="button" className="simple-list-row simple-product-button" aria-expanded={selected===p.id} onClick={()=>select(p)}><span className="simple-icon">{p.kind==='ingredient'?<Wheat size={23}/>:<Package size={23}/>}</span><span><strong>{p.name}</strong><small>{stockState(p)==='check'?'Cantidad por verificar':units(p)}</small></span><span className={'simple-state '+stockState(p)}>{label(p)}</span><ChevronRight size={18}/></button>
   {selected===p.id&&<div className="simple-product-detail"><div className="simple-detail-grid"><span>Código <b>{p.sku}</b></span><span>Presentación <b>{p.unit}</b></span><span>Avisar cuando queden <b>{p.min_stock}</b></span>{p.cents!==null&&<span>Precio de venta <b>{money(p.cents)}</b></span>}</div><div className="simple-inline-actions"><button type="button" className="primary" disabled={busy} onClick={()=>start('receipt')}><Plus size={17}/> Registrar entrada</button><button type="button" className="secondary" disabled={busy} onClick={()=>start('count')}>Contar productos</button></div>
    {mode&&<form className="simple-stock-form" onSubmit={save}><h3>{mode==='receipt'?'¿Cuánto llegó?':'¿Cuánto hay realmente?'}</h3><label>Cantidad ({p.unit})<input required type="number" min={mode==='receipt'?1:0} max="100000" step="1" inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value)} disabled={busy}/></label>{mode==='count'&&<label>Motivo de la revisión<input required maxLength={300} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Por ejemplo: conteo del día" disabled={busy}/></label>}<p className="muted small">{mode==='receipt'?'Confirma únicamente los productos que ya llegaron.':'Esta cantidad reemplazará el saldo registrado. Si hubo otro movimiento, tendrás que contar nuevamente.'}</p><div className="simple-inline-actions"><button className="primary" disabled={busy||amount===''||(mode==='count'&&!reason.trim())}>Guardar</button><button type="button" className="secondary" disabled={busy} onClick={()=>setMode(null)}>Cancelar</button></div></form>}
   </div>}</div>)}
  </div>
  <div className="simple-actions"><Action href="/admin/recepcion" title="Registrar varios productos recibidos" description="Anota toda una entrega a la vez" icon={Truck}/><Action href="/admin/alertas" title="Lista de compras" description="Productos de Bodega y Taller que faltan" icon={Package}/><Action href="/admin/historial" title="Entradas y salidas" description="Consulta quién hizo cada registro" icon={History}/><Action href={'/admin/inventario/detalle/'+area} title="Vista detallada" description="Tabla completa y códigos" icon={ClipboardList}/></div>
 </div>;
}
export function OwnerSales({summary}:{summary:Summary|null}){
 const [sales,setSales]=useState<Sale[]|null>(null),[error,setError]=useState('');
 useEffect(()=>{const controller=new AbortController();async function load(){try{const r=await fetch('/api/v1/sales',{cache:'no-store',signal:controller.signal});if(r.status===401){window.location.assign('/login');return;}if(!r.ok)throw Error('No se pudieron cargar las ventas.');setSales(await r.json());}catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'No se pudieron cargar las ventas.');}}void load();return ()=>controller.abort();},[]);
 return <div className="simple-page"><div className="simple-heading"><div><h2>Mis ventas</h2><p>Consulta lo que se ha registrado en la tienda.</p></div><Link href="/admin/ventas/nueva" className="primary"><Plus size={19}/> Registrar venta</Link></div><SaleHero summary={summary}/>
 <section className="panel simple-panel"><h2>Últimas ventas</h2><p className="muted small">Hasta 50 registros recientes, de todos los trabajadores.</p>{error&&<p role="alert" className="notice error">{error}</p>}{sales===null&&!error&&<p className="empty">Cargando ventas…</p>}{sales?.length===0&&<p className="empty">Todavía no hay ventas registradas.</p>}{sales?.map(s=><details className="simple-sale" key={s.id}><summary><span><strong>{money(s.total_cents)}</strong><small>{s.seller} · {new Date(s.created_at).toLocaleString('es-PE',{timeZone:'America/Lima',dateStyle:'short',timeStyle:'short'})}</small></span><span>{s.status==='reversed'?'Anulada':s.payment_method==='cash'?'Efectivo':s.payment_method==='yape'?'Yape':'Sin especificar'} <ChevronRight size={17}/></span></summary><div>{(s.lines??[]).map((l,i)=><p key={i}>{l.quantity} × {l.name} · {money(l.quantity*l.unit_price_cents)}</p>)}</div></details>)}</section><Action href="/admin/reportes" title="Ver reportes" description="Tendencia de los últimos siete días" icon={History}/></div>;
}
export function OwnerSettings(){return <div className="simple-page"><div className="simple-heading"><div><h2>Configuración</h2><p>Opciones que no necesitas utilizar todos los días.</p></div></div><div className="simple-actions"><Action href="/admin/usuarios" title="Trabajadores" description="Crear y administrar accesos" icon={Users}/><Action href="/admin/catalogo" title="Productos y precios" description="Añadir artículos y actualizar precios" icon={Settings}/><Action href="/admin/conciliacion" title="Revisar cantidades" description="Registrar un conteo y corregir diferencias" icon={ClipboardList}/><Action href="/admin/historial" title="Entradas y salidas" description="Revisar el historial de cambios" icon={History}/></div></div>;}
const mobileItems:{id:string;name:string;href:string;icon:LucideIcon}[]=[{id:'inicio',name:'Inicio',href:'/admin',icon:House},{id:'inventario',name:'Inventario',href:'/admin/inventario',icon:Package},{id:'ventas',name:'Ventas',href:'/admin/ventas',icon:ShoppingCart},{id:'produccion',name:'Producción',href:'/admin/produccion',icon:Wheat}];
export function OwnerMobileNav({active,onMore}:{active:string;onMore:()=>void}){return <nav className="owner-bottom-nav" aria-label="Accesos rápidos">{mobileItems.map(({id,name,href,icon:Icon})=><Link key={id} href={href} className={active===id?'active':''} aria-current={active===id?'page':undefined}><Icon size={22}/><span>{name}</span></Link>)}<button type="button" onClick={onMore} className={active==='configuracion'||active==='reportes'?'active':''}><Menu size={22}/><span>Más</span></button></nav>;}
