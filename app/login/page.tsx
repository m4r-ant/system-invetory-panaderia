import {redirect} from 'next/navigation';
import {session,home} from '@/lib/auth';
import {googleSettings} from '@/lib/google-oidc.mjs';
import LoginForm from '@/components/LoginForm';
export const dynamic='force-dynamic';
export default async function LoginPage({searchParams}:{searchParams:Promise<{google?:string|string[]}>}){
 const u=await session();if(u)redirect(home(u.role));
 const {google}=await searchParams;
 // While developing, the button also shows before it is set up and explains what is missing.
 const offered=!!googleSettings(process.env)||process.env.NODE_ENV==='development';
 return <LoginForm offerGoogle={offered} google={typeof google==='string'?google:undefined}/>;
}
