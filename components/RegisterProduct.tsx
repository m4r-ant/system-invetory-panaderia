'use client';
import {useState,type FormEvent} from 'react';
import {PencilLine,ScanLine} from 'lucide-react';
import {parseCents} from '@/lib/money.mjs';
import {findScannedProduct,normalizeCode} from '@/lib/scan-code.mjs';
import {CategorySelect,useCategories} from './Categories';
import CodeScanner from './CodeScanner';

type Product={id:string;sku:string;name:string;sellable:boolean};
type Props={products:Product[];busy:boolean;send:(path:string,body:unknown)=>Promise<void>};

const makers:Record<string,string[]>={bakery:['bakery'],pastry:['pastry'],both:['bakery','pastry']};

export default function RegisterProduct({products,busy,send}:Props){
 const [mode,setMode]=useState<'scan'|'manual'>('scan'),[code,setCode]=useState(''),[existing,setExisting]=useState(false);
 const [maker,setMaker]=useState('bakery'),[replaced,setReplaced]=useState(''),[error,setError]=useState('');
 const {categories}=useCategories();
 const registered=code?findScannedProduct(products,code):undefined;
 const sellable=products.filter(p=>p.sellable),homemade=mode==='manual'&&maker!=='none';
 const old=sellable.find(p=>p.id===replaced);

 function choose(next:'scan'|'manual'){setMode(next);setCode('');setExisting(false);setReplaced('');setError('');}
 function onCode(text:string){
  const next=normalizeCode(text);
  setExisting(false);setReplaced('');setError(next?'':'Ese código no sirve para identificar un producto. Usa el código de barras del envase o regístralo a mano.');setCode(next??'');
  return null;
 }
 function create(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return;
  const f=new FormData(e.currentTarget),priceCents=parseCents(f.get('price')),count=String(f.get('count')??'').trim();
  if(!priceCents){setError('Escribe un precio mayor que cero, por ejemplo 2.50.');return;}
  setError('');
  void send('products',{
   // Products without a barcode still need a unique internal code.
   sku:mode==='scan'?code:'MAN-'+crypto.randomUUID().slice(0,8).toUpperCase(),
   name:f.get('name'),kind:homemade?'finished':'merchandise',unit:f.get('unit'),
   areas:homemade?[...makers[maker],'sales']:['sales'],minStock:homemade?0:Number(f.get('minimum')),
   sellable:true,priceCents,categoryId:f.get('category')||null,...(count===''?{}:{initialCount:Number(count)}),
  });
 }
 function assign(e:FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy||!old)return;
  void send('products/'+old.id+'/code',{code,expectedCode:old.sku});
 }
 const newForm=<form onSubmit={create}>
  <div className="form-grid">
   <label>Nombre<input name="name" required maxLength={120} autoComplete="off"/></label>
   {mode==='manual'&&<label>¿Quién lo prepara?<select value={maker} onChange={e=>setMaker(e.target.value)}>
    <option value="bakery">Panadería</option><option value="pastry">Pastelería</option><option value="both">Panadería y Pastelería</option><option value="none">Nadie, se compra hecho</option>
   </select></label>}
   <label>Precio de venta (S/)<input name="price" inputMode="decimal" placeholder="2.50" required/></label>
   <CategorySelect categories={categories}/>
   <label>Presentación<input name="unit" defaultValue="unidad" required maxLength={40}/></label>
   <label>{homemade?'¿Cuántos hay ahora? (opcional)':'¿Cuántos hay ahora?'}<input name="count" type="number" inputMode="numeric" min="0" max="100000" step="1" required={!homemade}/></label>
   {!homemade&&<label>Avisarme cuando queden<input name="minimum" type="number" inputMode="numeric" min="0" max="100000" step="1" defaultValue="0" required/></label>}
  </div>
  <button className="primary" disabled={busy}>Registrar producto</button>
 </form>;

 return <div className="simple-page">
  <div className="simple-heading"><div><h2>Registrar productos</h2><p>Los vendedores solo pueden vender lo que registres aquí.</p></div></div>
  <div className="simple-filter" role="group" aria-label="Forma de registro">
   <button type="button" className={mode==='scan'?'active':''} aria-pressed={mode==='scan'} onClick={()=>choose('scan')}><ScanLine size={18} aria-hidden="true"/>Con cámara</button>
   <button type="button" className={mode==='manual'?'active':''} aria-pressed={mode==='manual'} onClick={()=>choose('manual')}><PencilLine size={18} aria-hidden="true"/>A mano, sin código</button>
  </div>
  <section className="panel simple-panel">
   {mode==='scan'&&<CodeScanner label={code?'Escanear otro código':'Escanear código'} hint="Apunta la cámara al código de barras o QR del producto." once disabled={busy} onCode={onCode}/>}
   {mode==='manual'&&<><h2>Producto sin código</h2><p className="simple-help">Para panes, pasteles y otros productos que no se escanean. El vendedor los elige de la lista.</p>{newForm}</>}
   {registered&&<p role="status" className="notice success">{registered.name} ya está registrado con el código {code}.</p>}
   {code&&!registered&&<>
    <h2>Código {code}</h2>
    <div className="simple-filter" role="group" aria-label="Qué registrar con este código">
     <button type="button" className={!existing?'active':''} aria-pressed={!existing} onClick={()=>setExisting(false)}>Es un producto nuevo</button>
     <button type="button" className={existing?'active':''} aria-pressed={existing} onClick={()=>setExisting(true)}>Ya está en mi inventario</button>
    </div>
    {!existing?newForm:<form onSubmit={assign}>
     <label>Producto<select required value={replaced} onChange={e=>setReplaced(e.target.value)}><option value="">Seleccionar</option>{sellable.map(p=><option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}</select></label>
     {old&&<p className="simple-help">El código {old.sku} dejará de funcionar y se usará {code}. El precio y las existencias no cambian.</p>}
     <button className="primary" disabled={busy||!old}>Guardar código</button>
    </form>}
   </>}
   {error&&<p role="alert" className="notice error">{error}</p>}
  </section>
 </div>;
}
