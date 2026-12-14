'use client';
import {useEffect,useState,useMemo,useCallback,type ReactNode} from 'react';
import Link from 'next/link';
import {Package,LayoutDashboard,ShoppingCart,ClipboardList,Truck,History,Bell,ChartNoAxesCombined,LogOut,Menu,Search,Plus,Minus,AlertTriangle,CheckCircle,Users,Settings,ClipboardCheck} from 'lucide-react';
import type {User} from '@/lib/auth';
import AdminTools from './AdminTools';
import Announcements from './Announcements';
import type {AnnouncementInbox} from '@/lib/announcement-mail';
import InventoryTable from './InventoryTable';
import OwnerDashboard, {SalesTrend} from './OwnerDashboard';
import {OwnerInventory,OwnerSettings,OwnerSales,OwnerPurchases,OwnerMobileNav,SalesHistory} from './OwnerSimple';
import {ownerSection} from '@/lib/owner-view.mjs';
import {localDate} from '@/lib/rules.mjs';
import {productionAreas,areaLabel} from '@/lib/production-view.mjs';
import {WorkerOrders,WorkerOrderNotice} from './WorkerOrders';
type Product={id:string;sku:string;name:string;kind:'ingredient'|'finished'|'merchandise';unit:string;min_stock:number;sellable:boolean;quantity:string;confidence:string;version:string;cents:number|null;last_count_at:string|null;areas:string[]};
type Plan={id:string;product_id:string;name:string;target:number;shift:string;date:string;actual:string|null;areas:string[]};
type Move={id:string;type:string;occurred_at:string;display_name:string;name:string;delta:number;unit:string;reason:string|null};
type Summary={cents:string;sales:number;trend:{day:string;cents:string}[];alerts:{name:string;quantity:string;min_stock:number}[];discrepancies:number;production:{actual:string|null;records:number}};
type Pending={key:string;path:string;body:unknown};
const money=(c:number|string)=>new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'}).format(Number(c)/100);
const today=()=>localDate();
const roleNames={owner:'Administrador',seller:'Ventas',baker:'Panadería',pastry:'Pastelería',helper:'Ayudante'};
const types:Record<string,string>={receipt:'Recepción',depletion:'Agotamiento',sale:'Venta',production:'Producción',initial:'Inventario inicial',waste:'Merma',adjustment:'Ajuste',reversal:'Reversión',transformation:'Transformación'};
const category:Record<string,string>={ingredient:'Insumo',finished:'Elaborado',merchandise:'Bodega'};
const adminNav=[['inicio','Inicio',LayoutDashboard],['inventario','Inventario',Package],['ventas','Ventas',ShoppingCart],['produccion','Producción',ClipboardList],['reportes','Reportes',ChartNoAxesCombined],['configuracion','Configuración',Settings]] as const;
const productionNav=[['inicio','Pedidos del jefe',ClipboardList],['consumo','Se acabó un insumo',Package],['registro','Cantidad preparada',ClipboardList],['historial','Mi historial',History]] as const;
const salesNav=[['inicio','Nueva venta',ShoppingCart],['historial','Mis registros',History]] as const;
function Panel({title,children,sub}:{title:string;children:ReactNode;sub?:string}){return <section className="panel"><div className="panel-heading"><h2>{title}</h2>{sub&&<p className="muted">{sub}</p>}</div>{children}</section>}
function Badge({p}:{p:Product}){return <span className={'status '+(p.confidence!=='recorded'?'warning':Number(p.quantity)===0?'danger':Number(p.quantity)<=p.min_stock?'warning':'ok')}>{p.confidence!=='recorded'?'Cantidad por verificar':Number(p.quantity)===0?'Agotado':Number(p.quantity)<=p.min_stock?'Stock bajo':'Registrado'}</span>}
async function read<T>(path:string):Promise<T>{const r=await fetch('/api/v1/'+path,{cache:'no-store'});const d=await r.json();if(r.status===401){window.location.assign('/login');throw Error('Sesión vencida');}if(!r.ok)throw Error(d.message||'Error de consulta');return d;}
export default function Workspace({user,root,section,bodegaCatalog=false}:{user:User;root:string;section:string;bodegaCatalog?:boolean}){
 const owner=user.role==='owner',seller=user.role==='seller',nav=owner?adminNav:seller?salesNav:productionNav;
 const [products,setProducts]=useState<Product[]>([]),[plans,setPlans]=useState<Plan[]>([]),[moves,setMoves]=useState<Move[]>([]),[summary,setSummary]=useState<Summary|null>(null);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[menu,setMenu]=useState(false),[search,setSearch]=useState('');
 const [counts,setCounts]=useState<Record<string,number>>({}),[payment,setPayment]=useState(''),[selected,setSelected]=useState(''),[actual,setActual]=useState(''),[date,setDate]=useState(''),[shift,setShift]=useState('day'),[afterCount,setAfterCount]=useState(false);
 const [pending,setPending]=useState<Pending|null>(null);
 const [todayKey,setTodayKey]=useState(''),[ordersUpdated,setOrdersUpdated]=useState(false),[ordersError,setOrdersError]=useState(false);
 const [salesDate,setSalesDate]=useState<string|null>(null);
 const [announcementMail,setAnnouncementMail]=useState<AnnouncementInbox>({mail:[],gmailDraftsEnabled:false});
 const announcements=owner&&section==='anuncios';
 const storage='universal-pending-'+user.id;
 const reload=useCallback(async(afterRefresh?:string)=>{
  setLoading(true);setError('');
  try{
   if(announcements){setAnnouncementMail(await read<AnnouncementInbox>('announcements'));if(afterRefresh)setError(afterRefresh);return;}
   const [p,m,pl,s]=await Promise.all([read<Product[]>('products'),seller?Promise.resolve([]):read<Move[]>('inventory/movements'),seller?Promise.resolve([]):read<Plan[]>('production/plans'),owner?read<Summary>('reports/summary'):Promise.resolve(null)]);setProducts(p);setMoves(m);setPlans(pl);setTodayKey(today());setOrdersUpdated(!seller);setOrdersError(false);setSummary(s);if(afterRefresh)setError(afterRefresh);}catch(e){setError(e instanceof Error?e.message:'Error de conexión');}finally{setLoading(false);}
 },[owner,seller,announcements]);
 useEffect(()=>{setDate(today());try{const p=sessionStorage.getItem(storage);if(p)setPending(JSON.parse(p));}catch{}void reload();},[reload,storage]);
 // Refresh plans without unmounting the worker's form or resetting its quantities.
 useEffect(()=>{
  if(seller||announcements)return;
  let disposed=false,inFlight=false;
  const controller=new AbortController();
  async function refreshOrders(){
   if(disposed||inFlight||document.visibilityState==='hidden')return;
   inFlight=true;
   try{
    const r=await fetch('/api/v1/production/plans',{cache:'no-store',signal:controller.signal});
    if(r.status===401){window.location.assign('/login');return;}
    if(!r.ok)throw Error('No se pudieron actualizar los pedidos.');
    const data:Plan[]=await r.json();if(!disposed){setPlans(data);setTodayKey(today());setOrdersUpdated(true);setOrdersError(false);}
   }catch{if(!disposed)setOrdersError(true);}finally{inFlight=false;}
  }
  const interval=window.setInterval(()=>void refreshOrders(),15000);
  const onFocus=()=>void refreshOrders();
  window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onFocus);
  void refreshOrders();
  return ()=>{disposed=true;controller.abort();window.clearInterval(interval);window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);};
 },[seller,section,announcements]);
 const show=(p:Product)=>[p.name,p.sku,p.unit].join(' ').toLowerCase().includes(search.toLowerCase());
 const clearPending=()=>{sessionStorage.removeItem(storage);setPending(null);};
 async function send(path:string,body:unknown,retry?:Pending){
  if(busy||(!retry&&pending))return;
  const op=retry??{key:crypto.randomUUID(),path,body};
  setPending(op);sessionStorage.setItem(storage,JSON.stringify(op));setBusy(true);setError('');setNotice('');
  try{
   const r=await fetch('/api/v1/'+op.path,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':op.key},body:JSON.stringify(op.body)});
   const d=await r.json();
   if(r.status===401){window.location.assign('/login');return;}
   if(!r.ok){
    const message=d.message||'No se pudo confirmar el registro.';
    if(r.status>=500)throw Error(message);
    clearPending();
    if(d.code==='STALE_SALE_PAYMENT'||d.code==='SALE_NOT_CONFIRMED'||d.code==='GMAIL_DRAFT_UNCERTAIN'){
     await reload(message);
    }else if(d.code==='STALE_COUNT'){
     await reload('El saldo cambió durante el conteo. Revisa la cantidad actualizada y vuelve a contar.');
    }else if(d.code==='PRICE_CHANGED'){
     setCounts({});
     await reload(message);
    }else{
     setError(message);
    }
    return;
   }
   clearPending();setCounts({});if(op.path==='sales')setPayment('');setActual('');setAfterCount(false);
   let confirmation='Registro confirmado.';
   if(op.path.endsWith('/payment-method'))confirmation='Medio de pago corregido.';
   else if(op.path.endsWith('/reverse'))confirmation='Venta anulada.';
   else if(op.path==='inventory/waste')confirmation='Merma registrada.';
   else if(op.path==='announcements')confirmation='Anuncio guardado en el buzón de prueba.';
   else if(op.path.endsWith('/gmail-draft'))confirmation='Borrador creado en la cuenta de Gmail de prueba.';
   setNotice(confirmation+(d.warnings?.length?' '+d.warnings.join(' · '):'')+(d.totalCents?' Total: '+money(d.totalCents):''));
   await reload();
  }catch(e){setError(e instanceof Error?e.message:'Error de red.');}finally{setBusy(false);}
 }
 async function signOut(){
  try{
   const response=await fetch('/api/v1/auth/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
   if(!response.ok)throw Error('No se pudo cerrar sesión.');
   window.location.assign('/login');
  }catch{setError('No se pudo cerrar sesión. Inténtalo nuevamente.');}
 }
 const kind=section==='recepcion'?'receipt':section==='consumo'?'depletion':'sale';
 const cartProducts=products.filter(p=>kind==='receipt'||(kind==='depletion'?p.kind==='ingredient':p.sellable&&p.cents!==null));
 const cart=cartProducts.filter(p=>(counts[p.id]||0)>0),total=cart.reduce((s,p)=>s+(p.cents??0)*counts[p.id],0);
 const change=(id:string,delta:number)=>setCounts(c=>({...c,[id]:Math.max(0,Math.min(100000,(c[id]||0)+delta))}));
 function basket(){
  return <><Panel title={kind==='sale'?'Productos disponibles':kind==='receipt'?'Productos que llegaron':'Insumos que se terminaron'} sub={kind==='depletion'?'Anota solo los sacos, cajas o paquetes que se terminaron por completo.':undefined}><label className="search"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar producto o código" aria-label="Buscar producto"/></label><div className="product-grid">{cartProducts.filter(show).map(p=><div className="product-card" key={p.id}><div className="product-top">{owner&&<span className="small muted">{p.sku}</span>}<Badge p={p}/></div><h3>{p.name}</h3><p className="muted small">{p.confidence==='recorded'?p.quantity+' '+p.unit+' registrados':'Cantidad por verificar'}</p>{!owner&&kind==='depletion'&&<small>¿Cuántos {p.unit==='saco'?'sacos':p.unit==='caja'?'cajas':p.unit==='paquete'?'paquetes':'envases'} se terminaron?</small>}{kind==='sale'&&<strong className="lime">{money(p.cents!)}</strong>}<div className="quantity"><button aria-label={'Quitar '+p.name} onClick={()=>change(p.id,-1)} disabled={!counts[p.id]||busy||!!pending}><Minus size={20}/></button><input aria-label={'Cantidad '+p.name} type="number" inputMode="numeric" min="0" max="100000" step="1" value={counts[p.id]||0} disabled={busy||!!pending} onChange={e=>{const q=Number(e.target.value);if(Number.isInteger(q)&&q>=0&&q<=100000)setCounts(c=>({...c,[p.id]:q}));}}/><button aria-label={'Agregar '+p.name} onClick={()=>change(p.id,1)} disabled={busy||!!pending}><Plus size={20}/></button></div></div>)}</div>{!cartProducts.filter(show).length&&<p className="empty">No hay productos que coincidan.</p>}</Panel><Panel title={kind==='sale'?'Detalle de venta':kind==='depletion'?'Lo que se terminó':'Revisar registro'}>{cart.length?cart.map(p=><div className="line" key={p.id}><span>{p.name}<small>{counts[p.id]} × {kind==='sale'?money(p.cents!):p.unit}</small></span><b>{kind==='sale'?money((p.cents??0)*counts[p.id]):counts[p.id]}</b></div>):<p className="empty">Selecciona productos y cantidades.</p>}{kind==='sale'&&<><label>Medio de pago (opcional)<select value={payment} onChange={e=>setPayment(e.target.value)} disabled={!!pending||busy}><option value="">Sin especificar</option><option value="cash">Efectivo</option><option value="yape">Yape</option></select></label><div className="total"><span>Total a cobrar</span><strong>{money(total)}</strong></div><p className="muted small">El registro no procesa ni verifica pagos.</p></>}<button className="primary full" disabled={!cart.length||busy||!!pending} onClick={()=>void send(kind==='sale'?'sales':kind==='receipt'?'inventory/receipts':'inventory/depletions',{lines:cart.map(p=>({productId:p.id,quantity:counts[p.id],...(kind==='sale'?{expectedUnitPriceCents:p.cents}:{})})),...(kind==='sale'?{paymentMethod:payment||null}:{})})}>{busy?'Confirmando…':kind==='sale'?'Confirmar venta':kind==='depletion'?'Guardar insumos agotados':'Confirmar registro'}</button></Panel></>;
 }
 const finished=products.filter(p=>p.kind==='finished'&&(owner||productionAreas(p.areas).some(a=>productionAreas(user.areas).includes(a))));
 function productionForm(isPlan:boolean){return <Panel title={isPlan?'¿Qué preparar hoy?':'Registrar cantidad preparada'} sub={isPlan?'Indica lo que debe preparar cada turno. Esto no aumenta las existencias.':'Opcional: anota solamente lo que realmente se preparó.'}><form onSubmit={e=>{e.preventDefault();void send(isPlan?'production/plans':'production/records',{productId:selected,date,shift,[isPlan?'target':'actual']:Number(actual),...(!isPlan?{planId:plans.find(p=>p.product_id===selected&&p.shift===shift&&p.date===date)?.id??null,afterCount}:{})});}}><label>Producto<select required value={selected} onChange={e=>{setSelected(e.target.value);setAfterCount(false);}}><option value="">Seleccionar</option>{finished.map(p=><option value={p.id} key={p.id}>{p.name}{isPlan?' · '+areaLabel(p.areas):''}</option>)}</select></label><div className="form-grid"><label>Fecha<input type="date" required min={isPlan?todayKey:undefined} max={isPlan?undefined:todayKey} value={date} onChange={e=>setDate(e.target.value)}/></label><label>Turno<select value={shift} onChange={e=>setShift(e.target.value)}><option value="day">Día</option><option value="night">Noche</option></select></label></div>{isPlan&&selected&&<p className="simple-help">{productionAreas(finished.find(p=>p.id===selected)?.areas??[]).length?'Lo verán: '+areaLabel(finished.find(p=>p.id===selected)?.areas??[]):'Este producto no tiene área de producción. Asígnala en Productos y precios.'} {!productionAreas(finished.find(p=>p.id===selected)?.areas??[]).length&&<Link className="simple-text-link" href="/admin/catalogo">Configurar producto</Link>}</p>}<label>{isPlan?'Cantidad solicitada':'Cantidad preparada en este registro'}<input type="number" min="0" max="100000" step="1" required value={actual} onChange={e=>setActual(e.target.value)}/></label>{!isPlan&&finished.find(p=>p.id===selected)?.last_count_at&&<label className="check"><input type="checkbox" checked={afterCount} onChange={e=>setAfterCount(e.target.checked)}/>La producción indicada es posterior al último conteo físico.</label>}<button className="primary" disabled={busy||!!pending||!selected||actual===''||!date||(isPlan&&!productionAreas(finished.find(p=>p.id===selected)?.areas??[]).length)}>{isPlan?'Enviar pedido de producción':'Guardar cantidad preparada'}</button></form></Panel>}
 function planList(){return <Panel title="Pedidos enviados" sub="Pedidos de hoy y próximas fechas, con el área que los recibe."><div className="plan-grid">{plans.map(p=><div className="product-card" key={p.id}><div className="product-top"><span className="small muted">{p.date} · {p.shift==='day'?'Día':'Noche'}</span><span className={'status '+(p.actual===null?'warning':'ok')}>{p.actual===null?'Sin cantidad anotada':'Cantidad anotada'}</span></div><h3>{p.name}</h3><p className="small muted">{areaLabel(p.areas)}{!productionAreas(p.areas).length&&<> · <Link href="/admin/catalogo">Asignar área</Link></>}</p><div className="plan-numbers"><div><small>Pedido</small><strong>{p.target}</strong></div><div><small>Preparado</small><strong>{p.actual??'—'}</strong></div></div></div>)}</div>{!plans.length&&<p className="empty">Todavía no hay pedidos de hoy ni próximos.</p>}</Panel>}
 function history(){return <Panel title={owner?'Últimos movimientos':'Mis últimos movimientos'} sub="Hasta 100 líneas recientes; todas las cantidades tienen trazabilidad."><div className="table-wrap"><table><thead><tr><th>Producto</th><th>Operación</th><th>Cantidad</th><th>Responsable</th><th>Fecha</th></tr></thead><tbody>{moves.map((m,i)=><tr key={m.id+'-'+i}><td>{m.name}</td><td>{types[m.type]??m.type}{m.reason&&<small>{m.reason}</small>}</td><td className={m.delta>0?'lime':'muted'}>{m.delta>0?'+':''}{m.delta} {m.unit}</td><td>{m.display_name}</td><td>{new Date(m.occurred_at).toLocaleString('es-PE',{timeZone:'America/Lima',dateStyle:'short',timeStyle:'short'})}</td></tr>)}</tbody></table>{!moves.length&&<p className="empty">No se encontraron movimientos.</p>}</div></Panel>}
 function stockTable(){return <Panel title="Existencias registradas" sub="Los saldos de elaborados pueden no reflejar disponibilidad física."><label className="search"><Search size={18}/><input aria-label="Buscar inventario" placeholder="Buscar SKU o nombre" value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="table-wrap"><table><thead><tr><th>Producto / SKU</th><th>Categoría</th><th>Saldo</th><th>Mínimo</th><th>Precio</th><th>Estado</th></tr></thead><tbody>{products.filter(show).map(p=><tr key={p.id}><td><b>{p.name}</b><small>{p.sku}</small></td><td>{category[p.kind]}</td><td>{p.confidence==='recorded'?p.quantity+' '+p.unit:'N/D'}</td><td>{p.min_stock}</td><td>{p.cents===null?'—':money(p.cents)}</td><td><Badge p={p}/></td></tr>)}</tbody></table></div></Panel>}
 function alertList(){return <Panel title="Alertas de reposición">{summary?.alerts.length?summary.alerts.map(a=><div className="line" key={a.name}><span className="alert-label"><AlertTriangle size={18}/><span>{a.name}<small>Mínimo: {a.min_stock}</small></span></span><b className="warning-text">{a.quantity}</b></div>):<p className="empty">No hay alertas registradas.</p>}<p className="muted small">Los elaborados pendientes de conciliación se muestran aparte.</p></Panel>}
 function reports(){
  if(!summary)return <Panel title="Resumen no disponible"><p className="empty">No se pudieron consultar las métricas. Actualiza la información.</p></Panel>;
  const metrics=[
   {name:'Ventas registradas hoy',value:money(summary.cents),sub:'Importe registrado'},
   {name:'Operaciones de venta',value:summary.sales,sub:'Confirmadas'},
   {name:'Producción registrada',value:summary.production.actual??'N/D',sub:'Cantidades anotadas'},
   {name:'Alertas / conciliación',value:summary.alerts.length+' / '+summary.discrepancies,sub:'Requieren atención'},
  ];
  return <div className="reports-layout">
   <div className="kpis">{metrics.map(metric=><section className="panel kpi" key={metric.name}><h2>{metric.name}</h2><strong>{metric.value}</strong><p>{metric.sub}</p></section>)}</div>
   <div className="dashboard-grid"><SalesTrend summary={summary} today={todayKey} showReportLink={false}/>{alertList()}</div>
  </div>;
 }
 const active=owner?ownerSection(section):section;
 const detailTitles:Record<string,string>={anuncios:'Anuncios por correo',recepcion:'Registrar productos recibidos',conciliacion:'Revisar cantidades',historial:'Entradas y salidas',alertas:'Compras pendientes',catalogo:'Productos y precios',usuarios:'Trabajadores','ventas/nueva':'Registrar venta','inventario/detalle/bodega':'Detalle de Bodega','inventario/detalle/taller':'Detalle de Taller'};
 const title=(owner?detailTitles[section]:undefined)??nav.find(n=>n[0]===active)?.[1]??'Inicio';
 return <div className={'shell '+(owner?(section==='inicio'?'owner-shell owner-home':'owner-shell'):seller?'worker-shell seller-shell':'worker-shell')}><aside className={'sidebar '+(menu?'open':'')}><div className="brand"><span className="brand-icon"><Package size={22}/></span><div><b>UNIVERSAL</b><small>PANADERÍA</small></div></div><nav aria-label="Navegación principal">{nav.map(([slug,label,Icon])=><Link key={slug} href={slug==='inicio'?root:root+'/'+slug} onClick={()=>setMenu(false)} className={active===slug?'active':''} aria-current={active===slug?'page':undefined}><Icon size={18}/>{label}</Link>)}</nav><div className="profile"><div className="avatar">{user.display_name.slice(0,1)}</div><div><b>{user.display_name}</b><small>{roleNames[user.role]}</small></div><button title="Cerrar sesión" aria-label="Cerrar sesión" onClick={()=>void signOut()}><LogOut size={18}/></button></div></aside><main className="main"><header className="topbar"><button className="menu-btn" onClick={()=>setMenu(x=>!x)} aria-expanded={menu} aria-label="Abrir navegación"><Menu size={22}/></button><div><span className="muted small">Universal / {roleNames[user.role]}</span><h1>{title}</h1></div><button className="secondary" onClick={()=>void reload()} disabled={loading||busy}>Actualizar</button></header><div className={'content '+(owner&&(section.startsWith('inventario/detalle/')||section==='inventario-demo')?'inventory-content':'')}>{process.env.NODE_ENV!=='production'&&<p className="demo-note">Modo de prueba · No usar para ventas reales.</p>}{pending&&<div className="notice pending" role="status"><AlertTriangle size={20}/><div><b>Operación pendiente de confirmación</b><p>Reintenta exactamente la misma solicitud para evitar duplicados.</p><button className="secondary" disabled={busy} onClick={()=>void send(pending.path,pending.body,pending)}>Reintentar operación</button></div></div>}{error&&<p role="alert" className="notice error">{error}</p>}{notice&&<p role="status" className="notice success"><CheckCircle size={18}/>{notice}</p>}{loading?<p className="empty">Cargando información…</p>:<>
 {owner&&section==='inicio'&&<OwnerDashboard summary={summary} products={products} plans={plans.filter(p=>p.date===todayKey)} today={todayKey}/>}
 {owner&&section==='reportes'&&<>{reports()}{history()}</>}
 {owner&&(section==='inventario/bodega'||section==='inventario/taller')&&<OwnerInventory key={section} products={products} area={section.endsWith('taller')?'taller':'bodega'} busy={busy||!!pending} send={send}/>}
 {owner&&section==='inventario/detalle/bodega'&&<InventoryTable key="bodega" products={products} demo={false} area="bodega"/>}
 {owner&&section==='inventario/detalle/taller'&&<InventoryTable key="taller" products={products} demo={false} area="taller"/>}
 {owner&&section==='configuracion'&&<OwnerSettings/>}
 {announcements&&<Announcements {...announcementMail} busy={busy||!!pending} send={send}/>}
 {owner&&section==='ventas'&&<OwnerSales date={salesDate??todayKey} onDateChange={setSalesDate} busy={busy||!!pending} send={send}/>}
 {owner&&section==='inventario-demo'&&<InventoryTable key="demo" products={[]} demo={true}/>}
 {owner&&section==='alertas'&&<OwnerPurchases products={products}/>}
 {!owner&&!seller&&section==='consumo'&&<WorkerOrderNotice plans={plans} root={root} today={todayKey} failed={ordersError}/>}
 {(owner&&['recepcion','ventas/nueva'].includes(section)||seller&&section==='inicio'||!owner&&!seller&&section==='consumo')&&<div className={'operation-grid '+(!owner?'worker-operation':'')}>{basket()}</div>}
 {owner&&section==='produccion'&&<div className="production-layout">{productionForm(true)}{planList()}</div>}
 {!owner&&!seller&&section==='inicio'&&<WorkerOrders plans={plans} products={products} today={todayKey} updated={ordersUpdated} failed={ordersError} root={root} busy={busy||!!pending} send={send}/>}
 {!owner&&!seller&&section==='registro'&&<><WorkerOrderNotice plans={plans} root={root} today={todayKey} failed={ordersError}/>{productionForm(false)}</>}
 {section==='historial'&&(seller?<SalesHistory own/>:history())}
 {owner&&['catalogo','usuarios','conciliacion'].includes(section)&&<div className={section==='catalogo'?'settings-layout catalog-layout':'settings-layout'}><AdminTools key={section+':'+bodegaCatalog} section={section} products={products} userId={user.id} busy={busy||!!pending} send={send} reload={reload} bodegaCatalog={bodegaCatalog}/></div>}
 </>}</div></main>{owner&&<OwnerMobileNav active={active} onMore={()=>setMenu(x=>!x)}/>} {!owner&&<nav className="worker-bottom-nav" aria-label="Navegación rápida">{nav.map(([slug,label,Icon])=><Link key={slug} href={slug==='inicio'?root:root+'/'+slug} className={section===slug?'active':''} aria-current={section===slug?'page':undefined}><Icon size={23}/><span>{slug==='inicio'&&!seller?'Pedidos':slug==='consumo'?'Insumos':slug==='registro'?'Preparado':slug==='historial'?'Historial':label}</span></Link>)}</nav>}</div>;
}
