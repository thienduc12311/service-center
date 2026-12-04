import {login,api,SB,ANON,SVC,ORG_A as A,ORG_B as B} from './h.mjs';
import {randomUUID} from 'node:crypto';
const PLAN='ac3a1282-9322-462f-a0cd-2cf32c4f2c7f';
const T={}; for(const c of ['ownera','mema','ownerb','memb','outsider'])T[c]=await login(c); T.anon=null;
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==','base64');
const up=async(tk,path,body=png,ct='image/png',method='POST',extra={})=>{const r=await fetch(`${SB}/storage/v1/object/attachments/${path}`,{method,headers:{apikey:ANON,...(tk?{Authorization:'Bearer '+tk}:{}),'content-type':ct,...extra},body});return r.status+' '+(await r.text()).slice(0,110);};
const log=(k,v)=>console.log(k.padEnd(52),v);
// 1. no intent: arbitrary paths
log('raw upload ownera, no intent, org A path',await up(T.ownera,`${A}/nointent-${randomUUID()}.png`));
log('raw upload ownera, random path',await up(T.ownera,`${randomUUID()}/x.png`));
log('raw upload mema (member A) org A path',await up(T.mema,`${A}/nointent-${randomUUID()}.png`));
log('raw upload ownerb into org A folder',await up(T.ownerb,`${A}/nointent-${randomUUID()}.png`));
log('raw upload outsider into org A folder',await up(T.outsider,`${A}/nointent-${randomUUID()}.png`));
log('raw upload anon',await up(null,`${A}/nointent-${randomUUID()}.png`));
log('raw upload service-role (setup comparison only)',await up(SVC,`${A}/nointent-svc-${randomUUID()}.png`));
// 2. legitimate intent
const ik=randomUUID();
const it=await api(T.ownera,'POST','/api/v1/files/upload-intents',{owner:{kind:'plan',id:PLAN},filename:'w11.png',mime_type:'image/png',size_bytes:png.length,idempotency_key:ik},A);
log('create intent (ownera)',it.s+' '+JSON.stringify(it.j).slice(0,500));
const intent=it.j; const path=intent.upload?.path||intent.storage_path||intent.path;
console.log(Object.keys(intent), path);
import('node:fs').then(fs=>fs.writeFileSync('intent1.json',JSON.stringify(intent)));
