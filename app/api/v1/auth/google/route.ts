import {NextResponse} from 'next/server';
import {beginGoogle} from '@/lib/google-login';
import {appOrigin} from '@/lib/google-oidc.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 return NextResponse.redirect(new URL(await beginGoogle(),appOrigin(process.env)??req.url),{status:303,headers:{'Cache-Control':'no-store'}});
}
