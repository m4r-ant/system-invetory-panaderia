'use client';
import {useEffect,useState,type FormEvent} from 'react';
import {MIN_PASSWORD_LENGTH,MAX_PASSWORD_LENGTH} from '@/lib/password.mjs';
import PasswordInput from './PasswordInput';
import {parseCents as cents} from '@/lib/money.mjs';
type Product={id:string;sku:string;name:string;kind:string;unit:string;quantity:string;confidence:string;version:string;min_stock:number;sellable:boolean;cents:number|null;areas:string[]};
type Account={id:string;username:string;display_name:string;role:string;areas:string[];active:boolean};
type Count={id:string;name:string;counted:number;ledger_before:string;reason:string;created_at:string};
const areas=[['bakery','Panadería'],['pastry','Pastelería'],['sales','Ventas']];
const roles=[['owner','Dueño'],['baker','Panadero'],['pastry','Pastelero'],['helper','Ayudante'],['seller','Vendedora']];
export default function AdminTools({section,products,userId,busy,send,reload,bodegaCatalog=false}:{section:string;products:Product[];userId:string;busy:boolean;send:(path:string,body:unknown)=>Promise<void>;reload:()=>Promise<void>;bodegaCatalog?:boolean}){
 const [accounts,setAccounts]=useState<Account[]>([]),[counts,setCounts]=useState<Count[]>([]),[error,setError]=useState(''),[notice,setNotice]=useState(''),[working,setWorking]=useState(false),[chosen,setChosen]=useState(''),[countVersion,setCountVersion]=useState(''),[counted,setCounted]=useState(''),[reason,setReason]=useState(''),[role,setRole]=useState('owner');
 async function list(){try{const r=await fetch('/api/v1/'+(section==='usuarios'?'users':'stock-counts'),{cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.message);if(section==='usuarios')setAccounts(d);else setCounts(d);}catch(e){setError(e instanceof Error?e.message:'Error');}}
 useEffect(()=>{if(section==='usuarios'||section==='conciliacion')void list();},[section,products]);
 async function account(path:string,body:unknown){setWorking(true);setError('');setNotice('');try{const r=await fetch('/api/v1/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.message);setNotice('Cuenta actualizada.');await list();}catch(e){setError(e instanceof Error?e.message:'Error; verifica la lista antes de repetir.');}finally{setWorking(false);}}
 function userForm(e:FormEvent<HTMLFormElement>){e.preventDefault();const form=e.currentTarget,f=new FormData(form);void account('users',{username:String(f.get('username')).trim().toLowerCase(),name:f.get('name'),role:f.get('role'),areas:role==='helper'?[f.get('helperArea')]:f.getAll('areas'),password:f.get('password')});form.reset();setRole('owner');}
 function productForm(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const f=new FormData(e.currentTarget),sellable=f.get('sellable')==='on';
  const initialCount=String(f.get('initialCount')??'').trim();
  void send('products',{
   sku:String(f.get('sku')).trim().toUpperCase(),name:f.get('name'),kind:f.get('kind'),unit:f.get('unit'),
   areas:f.getAll('areas'),minStock:Number(f.get('minimum')),sellable,priceCents:sellable?cents(f.get('price')):null,
   ...(initialCount===''?{}:{initialCount:Number(initialCount)})
  });
 }
 const areaInputs=(ventas=false)=> <fieldset><legend>¿Quién utiliza este producto o cuenta?</legend>{areas.map(([id,label])=><label className="check" key={id}><input type="checkbox" name="areas" value={id} defaultChecked={ventas&&id==='sales'}/>{label}</label>)}</fieldset>;
 const p=products.find(x=>x.id===chosen);
 if(section==='usuarios')return <><section className="panel"><h2>Crear cuenta</h2><p className="muted">La contraseña puede ser cualquiera, desde 5 caracteres. No compartir cuentas.</p><form onSubmit={userForm}><div className="form-grid"><label>Usuario<input name="username" required maxLength={60}/></label><label>Nombre visible<input name="name" required maxLength={100}/></label><label>Rol<select name="role" value={role} onChange={e=>setRole(e.target.value)}>{roles.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><PasswordInput label="Contraseña inicial" name="password" autoComplete="new-password" minLength={MIN_PASSWORD_LENGTH} maxLength={MAX_PASSWORD_LENGTH} required/></div>{role==='helper'?<label>¿A qué área ayuda?<select name="helperArea" required defaultValue=""><option value="">Seleccionar</option><option value="bakery">Panadería</option><option value="pastry">Pastelería</option></select></label>:areaInputs()}<button className="primary" disabled={working||busy}>Crear cuenta</button></form>{error&&<p role="alert" className="notice error">{error}</p>}{notice&&<p role="status" className="notice success">{notice}</p>}</section><section className="panel"><h2>Cuentas registradas</h2><div className="table-wrap"><table><thead><tr><th>Usuario</th><th>Rol</th><th>Estado</th><th>Acción</th></tr></thead><tbody>{accounts.map(a=><tr key={a.id}><td>{a.display_name}<small>{a.username}</small></td><td>{roles.find(r=>r[0]===a.role)?.[1]}{a.role==='helper'&&<select aria-label={'Área de '+a.display_name} value={a.areas.length===1?a.areas[0]:''} disabled={working||busy} onChange={e=>void send('users/'+a.id+'/area',{area:e.target.value})}>{a.areas.length!==1&&<option value="">Elegir área</option>}<option value="bakery">Panadería</option><option value="pastry">Pastelería</option></select>}</td><td>{a.active?'Activo':'Inactivo'}</td><td><button disabled={working||busy||a.id===userId} onClick={()=>void account('users/'+a.id+'/status',{active:!a.active})}>{a.active?'Desactivar':'Activar'}</button></td></tr>)}</tbody></table></div></section></>;
 if(section==='catalogo')return <>
  <section className="panel">
   <h2>{bodegaCatalog?'Nuevo producto de Bodega':'Nuevo producto'}</h2>
   <p className="muted">Usa un código distinto por cada presentación que se maneje por separado.</p>
   <form onSubmit={productForm}>
    <div className="form-grid">
     <label>Código de producto<input name="sku" required maxLength={40}/></label>
     <label>Nombre<input name="name" required maxLength={120}/></label>
     <label>Tipo<select name="kind" defaultValue={bodegaCatalog?'merchandise':'ingredient'}>
      <option value="ingredient">Taller · Insumo de producción</option>
      <option value="finished">Bodega · Elaborado propio</option>
      <option value="merchandise">Bodega · Mercadería para venta</option>
     </select></label>
     <label>Presentación<input name="unit" placeholder="botella, paquete, unidad" required maxLength={40}/></label>
     <label>Avisarme cuando queden<input name="minimum" type="number" min="0" max="100000" step="1" defaultValue="0" required/></label>
     <label>Precio (S/)<input name="price" inputMode="decimal" placeholder="0.50"/></label>
    </div>
    <label className="check"><input name="sellable" type="checkbox" defaultChecked={bodegaCatalog}/>Se vende al público (solo Bodega)</label>
    {areaInputs(bodegaCatalog)}
    <label>
     Conteo físico inicial (opcional)
     <input name="initialCount" type="number" inputMode="numeric" min="0" max="100000" step="1" aria-describedby="initial-count-help"/>
    </label>
    <p className="muted small" id="initial-count-help">Escribe 0 si contaste y no hay existencias. Si todavía falta contar, deja el campo vacío.</p>
    <button className="primary" disabled={busy}>Crear producto</button>
   </form>
  </section><section className="panel"><h2>Actualizar precio</h2><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void send('products/'+f.get('product')+'/prices',{priceCents:cents(f.get('price'))});}}><label>Producto<select name="product" required><option value="">Seleccionar</option>{products.filter(p=>p.sellable).map(p=><option key={p.id} value={p.id}>{p.name} · S/ {((p.cents??0)/100).toFixed(2)}</option>)}</select></label><label>Nuevo precio S/<input name="price" inputMode="decimal" required/></label><button className="primary" disabled={busy}>Guardar precio</button></form></section><section className="panel"><h2>Quién prepara cada producto</h2><p className="muted">Elige Panadería o Pastelería para que los pedidos lleguen a los trabajadores correctos. No cambia el precio ni las existencias.</p><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void send('products/'+f.get('product')+'/production-areas',{areas:f.get('destination')==='both'?['bakery','pastry']:[f.get('destination')]});}}><label>Producto<select name="product" required><option value="">Seleccionar</option>{products.filter(p=>p.kind==='finished').map(p=><option key={p.id} value={p.id}>{p.name} · {p.areas.filter(a=>a==='bakery'||a==='pastry').map(a=>a==='bakery'?'Panadería':'Pastelería').join(' y ')||'Sin área de producción'}</option>)}</select></label><label>Quién prepara<select name="destination" required defaultValue=""><option value="">Seleccionar área</option><option value="bakery">Panadería</option><option value="pastry">Pastelería</option><option value="both">Ambas áreas</option></select></label><button className="primary" disabled={busy}>Guardar destino de pedidos</button></form></section></>;
 return <><section className="panel"><h2>Revisar cantidades</h2><p className="muted">Selecciona primero el producto, cuenta físicamente y confirma. Si otro trabajador modifica el saldo durante el conteo, se rechaza para evitar sobrescribir movimientos.</p><form onSubmit={e=>{e.preventDefault();if(!p||!countVersion)return;void send('stock-counts',{productId:p.id,version:countVersion,counted:Number(counted),reason}).then(()=>{setChosen('');setCountVersion('');setCounted('');setReason('');});}}><label>Producto<select value={chosen} onChange={e=>{setChosen(e.target.value);setCountVersion(products.find(x=>x.id===e.target.value)?.version??'');setCounted('');}} required><option value="">Seleccionar</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>{p&&<p className="muted">Unidad: {p.unit}. Cantidad registrada: {p.quantity}. {p.confidence==='uncertain'?'No representa stock físico.':''}</p>}<label>¿Cuánto hay ahora?<input type="number" min="0" max="100000" step="1" value={counted} onChange={e=>setCounted(e.target.value)} required/></label><label>Motivo<input value={reason} maxLength={300} onChange={e=>setReason(e.target.value)} required placeholder="Conteo inicial, revisión de cantidades…"/></label><button className="primary" disabled={busy||!p||counted===''||!reason.trim()}>Guardar cantidad contada</button></form></section><section className="panel"><h2>Últimos conteos</h2>{counts.map(c=><div className="line" key={c.id}><span>{c.name}<small>{c.reason} · anterior {c.ledger_before}</small></span><b>{c.counted}</b></div>)}{!counts.length&&<p className="empty">Sin conteos registrados.</p>}{error&&<p role="alert" className="notice error">{error}</p>}</section></>;
}
