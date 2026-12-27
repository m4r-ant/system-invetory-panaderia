'use client';
import {Fragment,useEffect,useState,useMemo,useCallback,type ReactNode} from 'react';
import Link from 'next/link';
import {Package,LayoutDashboard,ShoppingCart,ClipboardList,Truck,History,Bell,ChartNoAxesCombined,LogOut,Menu,Search,Plus,Minus,AlertTriangle,CheckCircle,Users,Settings,ClipboardCheck,PackagePlus,RefreshCw,Wallet} from 'lucide-react';
import type {User} from '@/lib/auth';
import {BrandLogo,BrandMark} from './BrandLogo';
import AdminTools from './AdminTools';
import Announcements from './Announcements';
import type {AnnouncementInbox} from '@/lib/announcement-mail';
import InventoryTable from './InventoryTable';
import OwnerDashboard, {SalesTrend} from './OwnerDashboard';
import {OwnerInventory,OwnerSettings,OwnerSales,OwnerPurchases,OwnerMobileNav,SalesHistory} from './OwnerSimple';
import {ownerSection} from '@/lib/owner-view.mjs';
import {addDays,localDate} from '@/lib/rules.mjs';
import {productionAreas,areaLabel,visibleOrders} from '@/lib/production-view.mjs';
import CodeScanner from './CodeScanner';
import CashEvents from './CashEvents';
import CategoryTools,{CategoryBubbles,activeCategory,inCategory} from './Categories';
import RegisterProduct from './RegisterProduct';
import {CashStatus,CloseCash,MyOrders,OpenCash,OrderQueue,PaymentFields,StockNotices,differenceText,useCash,type StockNotice} from './CashRegister';
import {findScannedProduct} from '@/lib/scan-code.mjs';
import {WorkerOrders,WorkerOrderNotice} from './WorkerOrders';
import {EmailNotice,MyEmailPanel,OwnerEmails} from './AccountEmail';
import Deliveries from './Deliveries';
import {LeftoversToUse,ProductionRecords,RecordPrepared} from './WorkerRecords';
import {DeliverySummary,LowNotices,OwnerLeftovers,SuggestedOrders,SuggestionNotice} from './OwnerProduction';
type Product={id:string;sku:string;name:string;kind:'ingredient'|'finished'|'merchandise';unit:string;min_stock:number;sellable:boolean;quantity:string;confidence:string;version:string;cents:number|null;last_count_at:string|null;areas:string[];low_at:string|null;low_by:string|null;category_id:string|null;category:string|null;category_position:number|null};
type Plan={id:string;product_id:string;name:string;target:number;shift:string;date:string;actual:string|null;areas:string[]};
type Move={id:string;type:string;occurred_at:string;display_name:string;name:string;delta:number;unit:string;reason:string|null};
type Summary={notices:StockNotice[];deliveries:{waiting:number;different:number};cents:string;sales:number;trend:{day:string;cents:string}[];alerts:{name:string;quantity:string;min_stock:number}[];discrepancies:number;production:{actual:string|null;records:number}};
type Pending={key:string;path:string;body:unknown};
const money=(c:number|string)=>new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'}).format(Number(c)/100);
const today=()=>localDate();
const helperNames={bakery:'Ayudante de Panadería',pastry:'Ayudante de Pastelería'};
const roleNames={owner:'Administrador',seller:'Ventas',baker:'Panadería',pastry:'Pastelería',helper:'Ayudante'};
const types:Record<string,string>={receipt:'Recepción',depletion:'Agotamiento',sale:'Venta',production:'Producción',initial:'Inventario inicial',waste:'Merma',adjustment:'Ajuste',reversal:'Reversión',transformation:'Transformación'};
const category:Record<string,string>={ingredient:'Insumo',finished:'Elaborado',merchandise:'Bodega'};
const adminNav=[['inicio','Inicio',LayoutDashboard],['registrar','Registrar productos',PackagePlus],['inventario','Inventario',Package],['ventas','Ventas',ShoppingCart],['produccion','Producción',ClipboardList],['reportes','Reportes',ChartNoAxesCombined],['configuracion','Configuración',Settings]] as const;
const productionNav=[['inicio','Pedidos del jefe',ClipboardList],['consumo','Insumos',Package],['registro','Cantidad preparada',ClipboardList],['historial','Mi historial',History]] as const;
const salesNav=[['inicio','Nueva venta',ShoppingCart],['caja','Caja',Wallet],['historial','Mis registros',History]] as const;
function Panel({title,children,sub}:{title:string;children:ReactNode;sub?:string}){return <section className="panel"><div className="panel-heading"><h2>{title}</h2>{sub&&<p className="muted">{sub}</p>}</div>{children}</section>}
function Badge({p}:{p:Product}){return <span className={'status '+(p.confidence!=='recorded'?'warning':Number(p.quantity)===0?'danger':Number(p.quantity)<=p.min_stock?'warning':'ok')}>{p.confidence!=='recorded'?'Cantidad por verificar':Number(p.quantity)===0?'Agotado':Number(p.quantity)<=p.min_stock?'Stock bajo':'Registrado'}</span>}
async function read<T>(path:string):Promise<T>{const r=await fetch('/api/v1/'+path,{cache:'no-store'});const d=await r.json();if(r.status===401){window.location.assign('/login');throw Error('Sesión vencida');}if(!r.ok)throw Error(d.message||'Error de consulta');return d;}
// What the last screen showed, so the next one opens at once and refreshes behind. Only the browser fills it,
// and signing out or in loads the page again, which empties it.
type Snapshot={userId:string;products:Product[];moves:Move[];plans:Plan[];summary:Summary|null};
let snapshot:Snapshot|null=null;
export default function Workspace({user,root,section,bodegaCatalog=false}:{user:User;root:string;section:string;bodegaCatalog?:boolean}){
 const owner=user.role==='owner',seller=user.role==='seller',nav=owner?adminNav:seller?salesNav:productionNav;
 const [known]=useState(()=>snapshot?.userId===user.id?snapshot:null);
 const [products,setProducts]=useState<Product[]>(known?.products??[]),[plans,setPlans]=useState<Plan[]>(known?.plans??[]),[moves,setMoves]=useState<Move[]>(known?.moves??[]),[summary,setSummary]=useState<Summary|null>(known?.summary??null);
 // ready: there is something to show. version: a new number starts the forms and lists of the screen again.
 const [ready,setReady]=useState(!!known&&section!=='anuncios'),[version,setVersion]=useState(0);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[menu,setMenu]=useState(false),[search,setSearch]=useState('');
 const [counts,setCounts]=useState<Record<string,number>>({}),[payment,setPayment]=useState(''),[orderNote,setOrderNote]=useState(''),[categoryFilter,setCategoryFilter]=useState('all'),[selected,setSelected]=useState(''),[actual,setActual]=useState(''),[date,setDate]=useState(''),[shift,setShift]=useState('day');
 const [pending,setPending]=useState<Pending|null>(null);
 const [todayKey,setTodayKey]=useState(()=>known?today():''),[ordersUpdated,setOrdersUpdated]=useState(false),[ordersError,setOrdersError]=useState(false);
 const [salesDate,setSalesDate]=useState<string|null>(null);
 const [announcementMail,setAnnouncementMail]=useState<AnnouncementInbox>({mail:[],gmailDraftsEnabled:false});
 const announcements=owner&&section==='anuncios';
 const {cash,failed:cashFailed,refresh:refreshCash}=useCash(seller);
 const leading=!!cash?.session?.mine;
 const storage='universal-pending-'+user.id;
 const reload=useCallback(async(afterRefresh?:string,first=false)=>{
  setLoading(true);setError('');
  try{
   if(announcements){setAnnouncementMail(await read<AnnouncementInbox>('announcements'));if(afterRefresh)setError(afterRefresh);return;}
   const [p,m,pl,s]=await Promise.all([read<Product[]>('products'),seller?Promise.resolve([]):read<Move[]>('inventory/movements'),seller?Promise.resolve([]):read<Plan[]>('production/plans'),owner?read<Summary>('reports/summary'):Promise.resolve(null)]);setProducts(p);setMoves(m);setPlans(pl);setTodayKey(today());setOrdersUpdated(!seller);setOrdersError(false);setSummary(s);snapshot={userId:user.id,products:p,moves:m,plans:pl,summary:s};if(afterRefresh)setError(afterRefresh);}catch(e){setError(e instanceof Error?e.message:'Error de conexión');}finally{
   // The first load must not erase what the person already typed over the previous data.
   if(!first)setVersion(v=>v+1);
   setReady(true);setLoading(false);
  }
 },[owner,seller,announcements,user.id]);
 useEffect(()=>{setDate(today());try{const p=sessionStorage.getItem(storage);if(p)setPending(JSON.parse(p));}catch{}void reload(undefined,true);},[reload,storage]);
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
    if(seller)await refreshCash();
    if(d.code==='STALE_SALE_PAYMENT'||d.code==='SALE_NOT_CONFIRMED'||d.code==='GMAIL_DRAFT_UNCERTAIN'){
     await reload(message);
    }else if(d.code==='STALE_COUNT'&&op.path==='stock-counts'){
     await reload('El saldo cambió durante el conteo. Revisa la cantidad actualizada y vuelve a contar.');
    }else if(d.code==='PRICE_CHANGED'&&!op.path.startsWith('sale-orders/')){
     setCounts({});
     await reload(message);
    }else{
     setError(message);
    }
    return;
   }
   clearPending();
   // Charging a colleague's order must not empty the sale in progress.
   if(!/^(sale-orders\/|cash\/|sales\/|production\/|low-notices)/.test(op.path)){setCounts({});setPayment('');setOrderNote('');}
   setActual('');
   let confirmation='Registro confirmado.';
   if(op.path.endsWith('/payment-method'))confirmation='Medio de pago corregido.';
   else if(op.path.endsWith('/reverse'))confirmation='Venta anulada.';
   else if(op.path==='production/records')confirmation=d.needsReceipt?'Cantidad guardada. Falta que ventas confirme lo que recibe.':'Registro guardado.';
   else if(op.path.startsWith('production/deliveries/'))confirmation=d.difference?'Recepción confirmada. El dueño verá la diferencia.':'Recepción confirmada. Ya está en la vitrina.';
   else if(op.path==='production/suggestions/approve')confirmation=d.approved===1?'Pedido enviado a los trabajadores.':d.approved+' pedidos enviados a los trabajadores.';
   else if(op.path==='production/plans')confirmation='Pedido enviado a los trabajadores.';
   else if(op.path==='production/leftovers')confirmation='Sobrantes anotados.';
   else if(op.path==='low-notices')confirmation='Aviso enviado al dueño.';
   else if(op.path==='low-notices/dismiss')confirmation='Aviso quitado.';
   else if(op.path.endsWith('/area'))confirmation='Área del ayudante actualizada.';
   else if(op.path==='products')confirmation='Producto registrado.';
   else if(op.path.endsWith('/code'))confirmation='Código guardado. Los vendedores ya pueden escanearlo.';
   else if(op.path==='sales'||op.path.endsWith('/charge'))confirmation='Venta registrada.';
   else if(op.path==='sale-orders')confirmation='Pedido enviado a la caja.';
   else if(op.path.endsWith('/cancel'))confirmation='Pedido cancelado.';
   else if(op.path==='cash/open')confirmation='Caja abierta. Tú cobras este turno.';
   else if(op.path==='cash/events')confirmation='Evento de caja guardado.';
   else if(op.path.startsWith('cash/events/'))confirmation='Evento anulado.';
   else if(op.path.startsWith('categories'))confirmation='Categoría guardada.';
   else if(op.path.endsWith('/category'))confirmation='Categoría del producto actualizada.';
   else if(op.path==='cash/close')confirmation='Caja cerrada. '+differenceText(d.differenceCents)+'. Esperado: '+money(d.expectedCents)+'. Contado: '+money(d.countedCents)+'. Yape del turno: '+money(d.yapeCents)+'.';
   else if(op.path==='stock-notices/seen')confirmation='Avisos marcados como vistos.';
   else if(op.path==='inventory/waste')confirmation='Merma registrada.';
   else if(op.path==='announcements')confirmation='Anuncio guardado en el buzón de prueba.';
   else if(op.path.endsWith('/gmail-draft'))confirmation='Borrador creado en la cuenta de Gmail de prueba.';
   setNotice(confirmation+(d.warnings?.length?' '+d.warnings.join(' · '):'')+(d.totalCents?' Total: '+money(d.totalCents):''));
   if(seller)await refreshCash();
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
 const chosenCategory=kind==='sale'?activeCategory(cartProducts,categoryFilter):'all',shown=cartProducts.filter(p=>show(p)&&inCategory(p,chosenCategory));
 const cart=cartProducts.filter(p=>(counts[p.id]||0)>0),total=cart.reduce((s,p)=>s+(p.cents??0)*counts[p.id],0);
 const change=(id:string,delta:number)=>setCounts(c=>({...c,[id]:Math.max(0,Math.min(100000,(c[id]||0)+delta))}));
 function scanForSale(text:string){
  const p=findScannedProduct(cartProducts,text);
  if(!p)return {ok:false,message:'El código '+text.trim().slice(0,60)+' no está registrado para la venta. Pide al administrador que lo registre.'};
  change(p.id,1);
  return {ok:true,message:p.name+' agregado. Cantidad en la venta: '+((counts[p.id]||0)+1)+'.'};
 }
 function basket(){
  return <><Panel title={kind==='sale'?'Productos disponibles':kind==='receipt'?'Productos que llegaron':'Insumos que se terminaron'} sub={kind==='depletion'?'Anota solo los sacos, cajas o paquetes que se terminaron por completo.':undefined}>{kind==='sale'&&<CodeScanner label="Escanear producto" hint="Apunta la cámara al código. Cada lectura agrega una unidad a la venta." disabled={busy||!!pending} onCode={scanForSale}/>}<label className="search"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar producto o código" aria-label="Buscar producto"/></label>{kind==='sale'&&<CategoryBubbles products={cartProducts} value={chosenCategory} onChange={setCategoryFilter}/>}<div className="product-grid">{shown.map(p=><div className="product-card" key={p.id}><div className="product-top">{owner&&<span className="small muted">{p.sku}</span>}<Badge p={p}/></div><h3>{p.name}</h3><p className="muted small">{p.confidence==='recorded'?p.quantity+' '+p.unit+' registrados':'Cantidad por verificar'}</p>{!owner&&kind==='depletion'&&<small>¿Cuántos {p.unit==='saco'?'sacos':p.unit==='caja'?'cajas':p.unit==='paquete'?'paquetes':'envases'} se terminaron?</small>}{kind==='sale'&&<strong className="lime">{money(p.cents!)}</strong>}<div className="quantity"><button aria-label={'Quitar '+p.name} onClick={()=>change(p.id,-1)} disabled={!counts[p.id]||busy||!!pending}><Minus size={20}/></button><input aria-label={'Cantidad '+p.name} type="number" inputMode="numeric" min="0" max="100000" step="1" value={counts[p.id]||0} disabled={busy||!!pending} onChange={e=>{const q=Number(e.target.value);if(Number.isInteger(q)&&q>=0&&q<=100000)setCounts(c=>({...c,[p.id]:q}));}}/><button aria-label={'Agregar '+p.name} onClick={()=>change(p.id,1)} disabled={busy||!!pending}><Plus size={20}/></button></div>{kind==='depletion'&&(p.low_at?<small className="warning-text">Ya se avisó que queda poco</small>:<button type="button" className="secondary" aria-label={'Queda poco: '+p.name} disabled={busy||!!pending} onClick={()=>void send('low-notices',{productId:p.id})}>Queda poco</button>)}</div>)}</div>{!shown.length&&<p className="empty">No hay productos que coincidan.</p>}</Panel><Panel title={kind==='sale'?(leading?'Detalle de venta':'Pedido para la caja'):kind==='depletion'?'Lo que se terminó':'Revisar registro'}>{cart.length?cart.map(p=><div className="line" key={p.id}><span>{p.name}<small>{counts[p.id]} × {kind==='sale'?money(p.cents!):p.unit}</small></span><b>{kind==='sale'?money((p.cents??0)*counts[p.id]):counts[p.id]}</b></div>):<p className="empty">Selecciona productos y cantidades.</p>}{kind==='sale'&&<><div className="total"><span>Total a cobrar</span><strong>{money(total)}</strong></div>{leading?<><PaymentFields total={total} payment={payment} onPayment={setPayment} disabled={!!pending||busy}/><p className="muted small">El registro no procesa ni verifica pagos.</p></>:<label>Nota para la caja (opcional)<input value={orderNote} maxLength={120} placeholder="Me dio S/ 20, señora de rojo" onChange={e=>setOrderNote(e.target.value)} disabled={!!pending||busy}/></label>}</>}<button className="primary full" disabled={!cart.length||busy||!!pending||(kind==='sale'&&leading&&!payment)} onClick={()=>void send(kind==='sale'?(leading?'sales':'sale-orders'):kind==='receipt'?'inventory/receipts':'inventory/depletions',{lines:cart.map(p=>({productId:p.id,quantity:counts[p.id],...(kind==='sale'?{expectedUnitPriceCents:p.cents}:{})})),...(kind==='sale'?(leading?{paymentMethod:payment}:{note:orderNote.trim()||null}):{})})}>{busy?'Confirmando…':kind==='sale'?(leading?'Confirmar venta':'Enviar a la caja'):kind==='depletion'?'Guardar insumos agotados':'Confirmar registro'}</button></Panel></>;
 }
 function sellerView(){
  if(!cash)return <p className="empty">{cashFailed?'No se pudo consultar la caja. Revisa tu conexión.':'Consultando la caja…'}</p>;
  const actions={busy:busy||!!pending,send};
  const deliveries=<Deliveries deliveries={cash.deliveries} {...actions}/>;
  if(!cash.session)return <>{deliveries}<OpenCash {...actions}/></>;
  if(section==='caja')return <><CashStatus cash={cash} failed={cashFailed}/>{leading&&cash.deliveries.length>0&&<p className="notice pending" role="alert"><AlertTriangle size={18} aria-hidden="true"/><span>Hay entregas del taller por confirmar. <Link href="/ventas">Confirma las que ya llegaron</Link> antes de contar los sobrantes.</span></p>}{leading&&<CashEvents events={cash.events} {...actions}/>}{leading?<CloseCash key={cash.session.id} cash={cash} {...actions}/>:<Panel title="Caja en uso"><p>Solo {cash.session.leader} puede cobrar, anular ventas y cerrar la caja de este turno.</p></Panel>}</>;
  return <><CashStatus cash={cash} failed={cashFailed}/>{leading&&<OrderQueue orders={cash.orders} {...actions}/>}{deliveries}<div className="operation-grid worker-operation">{basket()}</div>{!leading&&<MyOrders orders={cash.orders} {...actions}/>}</>;
 }
 const orders=todayKey?visibleOrders(plans,todayKey,addDays(todayKey,-1)):[];
 const finished=products.filter(p=>p.kind==='finished'&&(owner||productionAreas(p.areas).some(a=>productionAreas(user.areas).includes(a))));
 function planForm(){
  const areas=productionAreas(finished.find(p=>p.id===selected)?.areas??[]);
  return <Panel title="Pedir a mano" sub="Indica lo que debe preparar cada turno. Esto no aumenta las existencias."><form onSubmit={e=>{e.preventDefault();void send('production/plans',{productId:selected,date,shift,target:Number(actual)});}}><label>Producto<select required value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Seleccionar</option>{finished.map(p=><option value={p.id} key={p.id}>{p.name} · {areaLabel(p.areas)}</option>)}</select></label><div className="form-grid"><label>Fecha<input type="date" required min={todayKey} value={date} onChange={e=>setDate(e.target.value)}/></label><label>Turno<select value={shift} onChange={e=>setShift(e.target.value)}><option value="day">Día</option><option value="night">Noche</option></select></label></div>{selected&&<p className="simple-help">{areas.length?'Lo verán: '+areaLabel(areas):'Este producto no tiene área de producción. Asígnala en Productos y precios.'} {!areas.length&&<Link className="simple-text-link" href="/admin/catalogo">Configurar producto</Link>}</p>}<label>Cantidad solicitada<input type="number" min="0" max="100000" step="1" required value={actual} onChange={e=>setActual(e.target.value)}/></label><button className="primary" disabled={busy||!!pending||!selected||actual===''||!date||!areas.length}>Enviar pedido de producción</button></form></Panel>;
 }
 function planList(){return <Panel title="Pedidos enviados" sub="Pedidos de hoy y próximas fechas, y los de ayer que falta completar."><div className="plan-grid">{orders.map(p=><div className="product-card" key={p.id}><div className="product-top"><span className="small muted">{p.date} · {p.shift==='day'?'Día':'Noche'}</span><span className={'status '+(p.actual===null?'warning':'ok')}>{p.actual===null?(p.date<todayKey?'No lo anotaron':p.date>todayKey?'Próximo':'Falta anotar'):'Cantidad anotada'}</span></div><h3>{p.name}</h3><p className="small muted">{areaLabel(p.areas)}{!productionAreas(p.areas).length&&<> · <Link href="/admin/catalogo">Asignar área</Link></>}</p><div className="plan-numbers"><div><small>Pedido</small><strong>{p.target}</strong></div><div><small>Preparado</small><strong>{p.actual??'—'}</strong></div></div></div>)}</div>{!orders.length&&<p className="empty">Todavía no hay pedidos de hoy ni próximos.</p>}</Panel>}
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
 const helperAreas=productionAreas(user.areas) as (keyof typeof helperNames)[];
 const roleName=user.role==='helper'&&helperAreas.length===1?helperNames[helperAreas[0]]:roleNames[user.role];
 const active=owner?ownerSection(section):section;
 const detailTitles:Record<string,string>={anuncios:'Anuncios por correo',correos:'Correos de las cuentas',recepcion:'Registrar productos recibidos',conciliacion:'Revisar cantidades',historial:'Entradas y salidas',alertas:'Compras pendientes',catalogo:'Productos y precios',usuarios:'Trabajadores','inventario/detalle/bodega':'Detalle de Bodega','inventario/detalle/taller':'Detalle de Taller'};
 const title=(section==='cuenta'?'Mi cuenta':owner?detailTitles[section]:undefined)??nav.find(n=>n[0]===active)?.[1]??'Inicio';
 // Not a div: browser extensions insert divs at the top of the page, and React would take one of them for this element.
 return <section className={'shell '+(owner?(section==='inicio'?'owner-shell owner-home':'owner-shell'):seller?'worker-shell seller-shell':'worker-shell')}><aside className={'sidebar '+(menu?'open':'')}><div className="brand"><BrandLogo/></div><nav aria-label="Navegación principal">{nav.map(([slug,label,Icon])=><Link key={slug} href={slug==='inicio'?root:root+'/'+slug} onClick={()=>setMenu(false)} className={active===slug?'active':''} aria-current={active===slug?'page':undefined}><Icon size={18}/>{label}</Link>)}</nav><div className="profile"><div className="avatar">{user.display_name.slice(0,1)}</div><Link className="profile-link" href={root+'/cuenta'} onClick={()=>setMenu(false)}><b>{user.display_name}</b><small>{roleName} · Mi cuenta</small></Link><button title="Cerrar sesión" aria-label="Cerrar sesión" onClick={()=>void signOut()}><LogOut size={18}/></button></div></aside><main className="main"><header className="topbar"><button className="menu-btn" onClick={()=>setMenu(x=>!x)} aria-expanded={menu} aria-label="Abrir navegación"><Menu size={22}/></button><BrandMark/><div><span className="muted small">Universal / {roleName}</span><h1>{title}</h1></div><button className="secondary refresh" onClick={()=>void reload()} disabled={loading||busy}><RefreshCw size={17} aria-hidden="true"/><span>Actualizar</span></button></header><div className={'content '+(owner&&(section.startsWith('inventario/detalle/')||section==='inventario-demo')?'inventory-content':'')}>{process.env.NODE_ENV!=='production'&&<p className="demo-note">Modo de prueba · No usar para ventas reales.</p>}{pending&&<div className="notice pending" role="status"><AlertTriangle size={20}/><div><b>Operación pendiente de confirmación</b><p>Reintenta exactamente la misma solicitud para evitar duplicados.</p><button className="secondary" disabled={busy} onClick={()=>void send(pending.path,pending.body,pending)}>Reintentar operación</button></div></div>}{error&&<p role="alert" className="notice error">{error}</p>}{notice&&<p role="status" className="notice success"><CheckCircle size={18}/>{notice}</p>}{!ready?<p className="empty">Cargando información…</p>:<Fragment key={version}>
 {section==='inicio'&&<EmailNotice root={root}/>}
 {section==='cuenta'&&<MyEmailPanel reload={reload}/>}
 {owner&&section==='correos'&&<OwnerEmails reload={reload}/>}
 {owner&&section==='inicio'&&<StockNotices notices={summary?.notices??[]} busy={busy||!!pending} send={send}/>}
 {owner&&section==='inicio'&&<><LowNotices products={products} busy={busy||!!pending} send={send}/>{summary&&<DeliverySummary {...summary.deliveries}/>}<SuggestionNotice/></>}
 {owner&&section==='inicio'&&<OwnerDashboard summary={summary} products={products} plans={plans.filter(p=>p.date===todayKey)} today={todayKey}/>}
 {owner&&section==='reportes'&&<>{reports()}{history()}</>}
 {owner&&(section==='inventario/bodega'||section==='inventario/taller')&&<OwnerInventory key={section} products={products} area={section.endsWith('taller')?'taller':'bodega'} busy={busy||!!pending} send={send}/>}
 {owner&&section==='inventario/detalle/bodega'&&<InventoryTable key="bodega" products={products} demo={false} area="bodega"/>}
 {owner&&section==='inventario/detalle/taller'&&<InventoryTable key="taller" products={products} demo={false} area="taller"/>}
 {owner&&section==='registrar'&&<RegisterProduct products={products} busy={busy||!!pending} send={send}/>}
 {owner&&section==='configuracion'&&<OwnerSettings/>}
 {announcements&&<Announcements {...announcementMail} busy={busy||!!pending} send={send}/>}
 {owner&&section==='ventas'&&<OwnerSales date={salesDate??todayKey} onDateChange={setSalesDate} busy={busy||!!pending} send={send}/>}
 {owner&&section==='inventario-demo'&&<InventoryTable key="demo" products={[]} demo={true}/>}
 {owner&&section==='alertas'&&<LowNotices products={products} busy={busy||!!pending} send={send}/>}
 {owner&&section==='alertas'&&<OwnerPurchases products={products}/>}
 {!owner&&!seller&&section==='consumo'&&<WorkerOrderNotice plans={orders} root={root} today={todayKey} failed={ordersError}/>}
 {(owner&&section==='recepcion'||!owner&&!seller&&section==='consumo')&&<div className={'operation-grid '+(!owner?'worker-operation':'')}>{basket()}</div>}
 {seller&&(section==='inicio'||section==='caja')&&sellerView()}
 {owner&&section==='produccion'&&<>{todayKey&&<SuggestedOrders today={todayKey} busy={busy||!!pending} send={send}/>}<div className="production-layout">{planForm()}{planList()}</div><OwnerLeftovers/><ProductionRecords owner/></>}
 {!owner&&!seller&&section==='inicio'&&<WorkerOrders plans={orders} products={products} today={todayKey} updated={ordersUpdated} failed={ordersError} root={root} busy={busy||!!pending} send={send}/>}
 {!owner&&!seller&&section==='registro'&&todayKey&&<><WorkerOrderNotice plans={orders} root={root} today={todayKey} failed={ordersError}/><LeftoversToUse finished={finished} today={todayKey} busy={busy||!!pending} send={send}/><RecordPrepared finished={finished} plans={plans} today={todayKey} busy={busy||!!pending} send={send}/></>}
 {section==='historial'&&(seller?<SalesHistory own busy={busy||!!pending} send={send}/>:<>{!owner&&<ProductionRecords/>}{history()}</>)}
 {owner&&['catalogo','usuarios','conciliacion'].includes(section)&&<div className={section==='catalogo'?'settings-layout catalog-layout':'settings-layout'}><AdminTools key={section+':'+bodegaCatalog} section={section} products={products} userId={user.id} busy={busy||!!pending} send={send} reload={reload} bodegaCatalog={bodegaCatalog}/>{section==='catalogo'&&<CategoryTools products={products} busy={busy||!!pending} send={send}/>}</div>}
 </Fragment>}</div></main>{owner&&<OwnerMobileNav active={active} onMore={()=>setMenu(x=>!x)}/>} {!owner&&<nav className="worker-bottom-nav" aria-label="Navegación rápida">{nav.map(([slug,label,Icon])=><Link key={slug} href={slug==='inicio'?root:root+'/'+slug} className={section===slug?'active':''} aria-current={section===slug?'page':undefined}><Icon size={23}/><span>{slug==='inicio'&&!seller?'Pedidos':slug==='consumo'?'Insumos':slug==='registro'?'Preparado':slug==='historial'?'Historial':label}</span></Link>)}</nav>}</section>;
}
