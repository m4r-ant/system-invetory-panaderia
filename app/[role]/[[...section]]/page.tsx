import {redirect,notFound} from 'next/navigation';
import {session,home} from '@/lib/auth';
import Workspace from '@/components/Workspace';
export const dynamic='force-dynamic';
export default async function RolePage({params,searchParams}:{params:Promise<{role:string;section?:string[]}>;searchParams:Promise<{origen?:string|string[]}>}){
 const u=await session();if(!u)redirect('/login');
 const p=await params;const root=home(u.role);
 if('/'+p.role!==root)redirect(root);
 const section=p.section?.join('/')||'inicio';
 const allowed=u.role==='owner'?['inicio','inventario','inventario/bodega','inventario/taller','inventario/detalle/bodega','inventario/detalle/taller','configuracion','anuncios','correos','cuenta','registrar','recepcion','produccion','ventas','historial','alertas','reportes','catalogo','usuarios','conciliacion','inventario-demo']:u.role==='seller'?['inicio','caja','historial','cuenta']:['inicio','consumo','registro','historial','cuenta'];
 if(!allowed.includes(section))notFound();
 if(section==='inventario')redirect('/admin/inventario/bodega');
 const bodegaCatalog=section==='catalogo'&&(await searchParams).origen==='bodega';
 return <Workspace user={u} root={root} section={section} bodegaCatalog={bodegaCatalog}/>;
}
