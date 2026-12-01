import {Pool} from 'pg';
const globalDb=globalThis as typeof globalThis & {universalPool?:Pool};
export const db=globalDb.universalPool ?? new Pool({connectionString:process.env.DATABASE_URL,max:8});
if(process.env.NODE_ENV!=='production') globalDb.universalPool=db;
