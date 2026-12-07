type OriginEnv={NODE_ENV?:string;APP_ORIGIN?:string;APP_DEV_ORIGINS?:string};
export function allowedOrigins(env:OriginEnv):string[];
export function isAllowedOrigin(origin:string|null,env:OriginEnv):boolean;
