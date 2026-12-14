import Link from 'next/link';
import {
 AlertTriangle, ArrowRight, ArrowUpRight, CalendarDays, ChartNoAxesColumn,
 ClipboardCheck, Package, Plus, ShoppingBasket, ShoppingCart, Truck, Wheat
} from 'lucide-react';
import {purchases,stockState,type StockProduct} from '@/lib/owner-view.mjs';

type DashboardProduct=StockProduct&{id:string;unit:string};
type DashboardPlan={target:number;actual:string|null};
type SalesSummary={cents:string;sales:number;trend:{day:string;cents:string}[]};

const money=new Intl.NumberFormat('es-PE',{style:'currency',currency:'PEN'});
const dayLabel=new Intl.DateTimeFormat('es-PE',{weekday:'short',timeZone:'UTC'});
const dateLabel=new Intl.DateTimeFormat('es-PE',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
const fullDay=new Intl.DateTimeFormat('es-PE',{weekday:'long',day:'numeric',month:'short',timeZone:'UTC'});
const soles=(cents:string|number)=>money.format(Number(cents)/100);
const calendarDay=(date:string)=>new Date(date+'T12:00:00Z');

export function SalesTrend({summary,today,showReportLink=true}:{summary:SalesSummary|null;today:string;showReportLink?:boolean}){
 const byDate=new Map<string,number>(summary?.trend.map(item=>[item.day,Number(item.cents)]));
 const days=summary&&today?Array.from({length:7},(_,index)=>{
  const date=calendarDay(today);
  date.setUTCDate(date.getUTCDate()-6+index);
  const key=date.toISOString().slice(0,10);
  return {date,key,cents:byDate.get(key)};
 }):[];
 const highest=Math.max(1,...days.map(day=>day.cents??0));
 const total=days.reduce((sum,day)=>sum+(day.cents??0),0);

 return <section className="panel owner-trend" aria-labelledby="sales-trend-title">
  <header className="dash-panel-heading">
   <div>
    <h3 id="sales-trend-title">Ventas de los últimos 7 días</h3>
    {days.length>0&&<p className="owner-trend-total">{soles(total)} <small>registrados</small></p>}
   </div>
   <span className="dash-icon" aria-hidden="true"><ChartNoAxesColumn size={19}/></span>
  </header>
  {days.length>0?<ul className="owner-week-bars">
   {days.map(({date,key,cents})=>{
    const label=fullDay.format(date);
    const amount=cents===undefined?'Sin ventas registradas':soles(cents);
    return <li key={key} className={key===today?'is-today':undefined} tabIndex={0} aria-label={label+', '+amount} title={label+' · '+amount}>
     <div className="owner-week-track" aria-hidden="true">
      <span className={cents===undefined?'is-empty':'has-sales'} style={{height:cents===undefined?'20%':Math.max(4,cents/highest*100)+'%'}}/>
     </div>
     <span className="owner-week-label" aria-hidden="true">{dayLabel.format(date).replace('.','')}</span>
    </li>;
   })}
  </ul>:<p className="muted">El historial de ventas aún no está disponible.</p>}
  {showReportLink&&<Link className="dash-text-link" href="/admin/reportes">Ver reportes <ArrowUpRight size={15} aria-hidden="true"/></Link>}
 </section>;
}

export default function OwnerDashboard({summary,products,plans,today}:{
 summary:SalesSummary|null;products:DashboardProduct[];plans:DashboardPlan[];today:string;
}){
 const buy=purchases(products);
 const verify=products.filter(product=>stockState(product)==='check').length;
 const pending=plans.filter(plan=>plan.actual===null||Number(plan.actual)<plan.target).length;
 const metrics=[
  {title:'Productos por comprar',value:buy.length,detail:'En el mínimo o por debajo',href:'/admin/alertas',Icon:ShoppingBasket,tone:'amber'},
  {title:'Pedidos de producción',value:plans.length,detail:pending===1?'1 pedido pendiente':pending+' pedidos pendientes',href:'/admin/produccion',Icon:Wheat,tone:'brand'},
  {title:'Saldos por verificar',value:verify,detail:'Productos que necesitan conteo',href:'/admin/conciliacion',Icon:ClipboardCheck,tone:'soft'},
 ];
 const shortcuts=[
  {title:'Registrar productos recibidos',href:'/admin/recepcion',Icon:Truck},
  {title:'Pedir producción',href:'/admin/produccion',Icon:Wheat},
  {title:'Abrir inventario',href:'/admin/inventario',Icon:Package},
  {title:'Consultar ventas',href:'/admin/ventas',Icon:ShoppingCart},
 ];

 return <div className="owner-dashboard">
  <header className="owner-dashboard-heading">
   <div>
    <h2>Panel de operaciones</h2>
    {today&&<p><CalendarDays size={15} aria-hidden="true"/><time dateTime={today}>{dateLabel.format(calendarDay(today))}</time></p>}
   </div>
   <Link className="primary" href="/admin/ventas/nueva"><Plus size={18} aria-hidden="true"/> Registrar venta</Link>
  </header>
  <div className="owner-dashboard-lead">
   <section className="owner-sales-card" aria-labelledby="sales-today-title">
    <div className="owner-sales-card-top">
     <h3 id="sales-today-title">Ventas de hoy</h3>
     <span aria-hidden="true"><ShoppingCart size={22}/></span>
    </div>
    <div className="owner-sales-value">
     <strong>{summary?soles(summary.cents):'Sin datos'}</strong>
     {summary&&<span>{summary.sales===1?'1 venta registrada':summary.sales+' ventas registradas'}</span>}
    </div>
    <Link href="/admin/ventas">Ver resumen diario <ArrowUpRight size={17} aria-hidden="true"/></Link>
   </section>
   <SalesTrend summary={summary} today={today}/>
  </div>
  <div className="owner-dashboard-metrics">
   {metrics.map(({title,value,detail,href,Icon,tone})=><Link key={href} href={href} className="dash-metric" data-tone={tone}>
    <span className="dash-icon" aria-hidden="true"><Icon size={19}/></span>
    <div><h3>{title}</h3><strong>{value}</strong><p>{detail}</p></div>
    <ArrowUpRight size={17} className="dash-metric-arrow" aria-hidden="true"/>
   </Link>)}
  </div>
  <div className="owner-dashboard-lower">
   <section className="panel dash-purchase">
    <header className="dash-panel-heading">
     <div><h3>Lista de compras</h3><p>Existencias en el mínimo o por debajo</p></div>
     <Link className="dash-text-link" href="/admin/alertas">Ver lista <ArrowUpRight size={15} aria-hidden="true"/></Link>
    </header>
    {buy.length===0?<p className="dash-empty">No hay productos registrados en el mínimo o por debajo.</p>:<ul className="dash-stock-list">
     {buy.slice(0,4).map(product=><li key={product.id}>
      <Link href={'/admin/inventario/'+(product.kind==='ingredient'?'taller':'bodega')+'?producto='+encodeURIComponent(product.id)}>
       <span className="dash-icon" aria-hidden="true"><AlertTriangle size={17}/></span>
       <span><strong>{product.name}</strong><small>Mínimo: {product.min_stock} {product.unit}</small></span>
       <span className="dash-stock-quantity">{product.quantity} {product.unit}</span>
       <ArrowRight size={16} className="dash-row-arrow" aria-hidden="true"/>
      </Link>
     </li>)}
    </ul>}
   </section>
   <section className="panel dash-shortcuts">
    <h3>Acciones rápidas</h3>
    <div>
     {shortcuts.map(({title,href,Icon})=><Link key={href} href={href}>
      <span className="dash-icon" aria-hidden="true"><Icon size={20}/></span>
      <strong>{title}</strong><ArrowUpRight size={15} className="dash-shortcut-arrow" aria-hidden="true"/>
     </Link>)}
    </div>
   </section>
  </div>
 </div>;
}
