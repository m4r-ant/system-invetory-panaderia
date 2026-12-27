import {randomUUID} from 'node:crypto';
import {expect} from '@playwright/test';

// Leaves the demo seller leading an open register. Changes the session of the given request context.
export async function ensureCashOpen(request,baseURL,password){
 const headers={Origin:new URL(baseURL).origin};
 await expect(await request.post('/api/v1/auth/login',{headers,data:{username:'vendedora',password}})).toBeOK();
 const {session}=await (await request.get('/api/v1/cash/current')).json();
 if(session){expect(session.mine).toBe(true);return;}
 await expect(await request.post('/api/v1/cash/open',{headers:{...headers,'Idempotency-Key':randomUUID()},data:{shift:'day',openingCents:0}})).toBeOK();
}
