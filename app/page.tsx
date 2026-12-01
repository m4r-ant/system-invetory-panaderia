import {redirect} from 'next/navigation';
import {session,home} from '@/lib/auth';
export const dynamic='force-dynamic';
export default async function Page(){const u=await session();redirect(u?home(u.role):'/login');}
