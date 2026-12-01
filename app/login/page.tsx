import {redirect} from 'next/navigation';
import {session,home} from '@/lib/auth';
import LoginForm from '@/components/LoginForm';
export const dynamic='force-dynamic';
export default async function LoginPage(){const u=await session();if(u)redirect(home(u.role));return <LoginForm/>;}
