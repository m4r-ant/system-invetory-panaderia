import {redirect} from 'next/navigation';
import {session,home} from '@/lib/auth';
import RecoverForm from '@/components/RecoverForm';
export const dynamic='force-dynamic';
export default async function RecoverPage(){const u=await session();if(u)redirect(home(u.role));return <RecoverForm/>;}
