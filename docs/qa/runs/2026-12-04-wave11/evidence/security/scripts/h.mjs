import fs from 'node:fs';
const env = Object.fromEntries(fs.readFileSync('/Users/nguyen/orca/workspaces/service-center/emperor/backend/.env','utf8').split('\n').filter(l=>/^[A-Z_]+=/.test(l)).map(l=>{const i=l.indexOf('=');return [l.slice(0,i),l.slice(i+1).replace(/^["']|["']$/g,'')]}));
export const SB=env.SUPABASE_URL, ANON=env.SUPABASE_ANON_KEY, SVC=env.SUPABASE_SERVICE_ROLE_KEY, CRON=env.CRON_SECRET;
export const API=process.env.API||'http://localhost:4300';
export const PW='<redacted>';
export const ORG_A='b61d6834-1e21-4954-b37a-815da7c43390', ORG_B='b5247919-53ca-480c-8463-57b4d87dc371';
export const E=a=>`${a}.qa20261204.sec@example.test`;
export async function adminApi(path,method='GET',body){const r=await fetch(SB+'/auth/v1/admin'+path,{method,headers:{apikey:SVC,Authorization:'Bearer '+SVC,'content-type':'application/json'},body:body?JSON.stringify(body):undefined});return r.json();}
export async function login(alias){const r=await fetch(SB+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:ANON,'content-type':'application/json'},body:JSON.stringify({email:E(alias),password:PW})});const j=await r.json();if(!j.access_token)throw new Error('login '+alias+' '+JSON.stringify(j));return j.access_token;}
// raw PostgREST with caller's JWT (token null => anon key only)
export async function pg(token,method,path,body,extra={}){const h={apikey:ANON,'content-type':'application/json',Prefer:'return=representation',...extra};if(token)h.Authorization='Bearer '+token;const r=await fetch(SB+'/rest/v1'+path,{method,headers:h,body:body?JSON.stringify(body):undefined});const t=await r.text();let j;try{j=JSON.parse(t)}catch{j=t}return {s:r.status,j};}
export async function rpc(token,fn,args){return pg(token,'POST','/rpc/'+fn,args||{});}
export async function api(token,method,path,body,org,extra={}){const h={'content-type':'application/json',...extra};if(token)h.Authorization='Bearer '+token;if(org)h['X-Organization-Id']=org;const r=await fetch(API+path,{method,headers:h,body:body!==undefined?JSON.stringify(body):undefined});const t=await r.text();let j;try{j=JSON.parse(t)}catch{j=t}return {s:r.status,j,h:r.headers};}
export const sql=(q)=>{const {execFileSync}=require('node:child_process');};
export async function apiAt(base,token,method,path,body,org,extra={}){const h={'content-type':'application/json',...extra};if(token)h.Authorization='Bearer '+token;if(org)h['X-Organization-Id']=org;const r=await fetch(base+path,{method,headers:h,body:body!==undefined?JSON.stringify(body):undefined});const t=await r.text();let j;try{j=JSON.parse(t)}catch{j=t}return {s:r.status,j,h:r.headers};}
