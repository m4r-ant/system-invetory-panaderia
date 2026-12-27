import {NextResponse} from 'next/server';
import {finishGoogle} from '@/lib/google-login';
import {appOrigin} from '@/lib/google-oidc.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 const next=await finishGoogle(new URL(req.url).searchParams).catch(e=>{console.error('Google sign-in failed',e instanceof Error?e.name:'Unknown');return '/login?google=failed';});
 return NextResponse.redirect(new URL(next,appOrigin(process.env)??req.url),{status:303,headers:{'Cache-Control':'no-store'}});
}
