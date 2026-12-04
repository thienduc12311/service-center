import {login,SB,ANON,E,PW,apiAt,ORG_A as A} from './h.mjs'; import {createHmac} from 'node:crypto';
const log=(k,v)=>console.log(k.padEnd(62),v);
const b32=s=>{const al='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits='';for(const c of s.replace(/=+$/,''))bits+=al.indexOf(c).toString(2).padStart(5,'0');const o=[];for(let i=0;i+8<=bits.length;i+=8)o.push(parseInt(bits.slice(i,i+8),2));return Buffer.from(o);};
const totp=(secret,t=Date.now())=>{const c=Math.floor(t/30000);const b=Buffer.alloc(8);b.writeBigUInt64BE(BigInt(c));const h=createHmac('sha1',b32(secret)).update(b).digest();const o=h[19]&15;return String(((h.readUInt32BE(o)&0x7fffffff)%1e6)).padStart(6,'0');};
const au=async(path,tk,body,m='POST')=>{const r=await fetch(SB+'/auth/v1'+path,{method:m,headers:{apikey:ANON,Authorization:'Bearer '+tk,'content-type':'application/json'},body:body?JSON.stringify(body):undefined});return {s:r.status,j:await r.json().catch(()=>null)};};
const S='http://localhost:4300';
const t1=await login('sa');
const jwtAal=t=>JSON.parse(Buffer.from(t.split('.')[1],'base64url')).aal;
log('sa password login aal',jwtAal(t1));
// aal1
let r=await apiAt(S,t1,'GET','/api/v1/admin/session');log('GET /admin/session (aal1)',r.s+' '+JSON.stringify(r.j));
for(const p of ['/api/v1/admin/overview','/api/v1/admin/organizations','/api/v1/admin/users','/api/v1/admin/admins']){r=await apiAt(S,t1,'GET',p);log('aal1 admin GET '+p,r.s+' '+String(r.j.code||''));}
r=await apiAt(S,t1,'POST','/api/v1/admin/organizations',{},undefined);log('aal1 admin POST /organizations (mutation)',r.s+' '+String(r.j.code||''));
// non-admins
for(const [n,a] of [['mema',await login('mema')],['ownera (org owner)',await login('ownera')],['ownerb',await login('ownerb')],['anon',null]]){r=await apiAt(S,a,'GET','/api/v1/admin/overview');log('non-admin '+n+' /admin/overview',r.s+' '+String(r.j.code||''));r=await apiAt(S,a,'GET','/api/v1/admin/session');log('non-admin '+n+' /admin/session',r.s+' '+String(r.j.code||''));}
// aal1 cannot enrol a second factor while one is verified
const en0=await au('/factors',t1,{factor_type:'totp',friendly_name:'w11-x'});log('aal1 enrol 2nd factor while one verified',en0.s+' '+(en0.j.error_code||''));
import('./h.mjs').then(async m=>{});
const {adminApi}=await import('./h.mjs');const uid='ca3ccdf3-da56-4804-acfc-de202c439ba0';
for(const f of (await adminApi('/users/'+uid)).factors||[]){await adminApi(`/users/${uid}/factors/${f.id}`,'DELETE');}
const t1b=await login('sa');
// enroll
const en=await au('/factors',t1b,{factor_type:'totp',friendly_name:'w11-'+Date.now(),issuer:'W11'});log('enroll totp',en.s+' '+Object.keys(en.j||{}).join(','));
const fid=en.j.id, secret=en.j.totp.secret;
const ch=await au(`/factors/${fid}/challenge`,t1b,{});log('challenge',ch.s);
let v=await au(`/factors/${fid}/verify`,t1b,{challenge_id:ch.j.id,code:'000000'});log('verify wrong code',v.s+' '+JSON.stringify(v.j).slice(0,80));
const ch2=await au(`/factors/${fid}/challenge`,t1b,{});
v=await au(`/factors/${fid}/verify`,t1b,{challenge_id:ch2.j.id,code:totp(secret)});log('verify correct TOTP',v.s+' aal='+(v.j.access_token?jwtAal(v.j.access_token):'-'));
const t2=v.j.access_token;
r=await apiAt(S,t2,'GET','/api/v1/admin/session');log('aal2 /admin/session',r.s+' '+JSON.stringify(r.j));
r=await apiAt(S,t2,'GET','/api/v1/admin/overview');log('aal2 /admin/overview',r.s+' keys='+Object.keys(r.j||{}).slice(0,4));
r=await apiAt(S,t2,'GET','/api/v1/admin/organizations');log('aal2 /admin/organizations',r.s);
// replay: same challenge re-verify
const rp=await au(`/factors/${fid}/verify`,t1b,{challenge_id:ch2.j.id,code:totp(secret)});log('replay used challenge',rp.s+' '+JSON.stringify(rp.j).slice(0,90));
// old aal1 token still aal1
r=await apiAt(S,t1,'GET','/api/v1/admin/overview');log('old aal1 token after enrol/verify',r.s+' '+String(r.j.code||''));
// forged aal2 claim
const parts=t1.split('.');const pl=JSON.parse(Buffer.from(parts[1],'base64url'));pl.aal='aal2';const forged=parts[0]+'.'+Buffer.from(JSON.stringify(pl)).toString('base64url')+'.'+parts[2];
r=await apiAt(S,forged,'GET','/api/v1/admin/overview');log('forged aal2 claim (bad signature)',r.s+' '+String(r.j.code||r.j.error||''));
const none=Buffer.from(JSON.stringify({alg:'none',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify(pl)).toString('base64url')+'.';
r=await apiAt(S,none,'GET','/api/v1/admin/overview');log('alg=none forged token',r.s);
// a non-admin completing 2FA gets no admin
const tm=await login('mema');const e2=await au('/factors',tm,{factor_type:'totp',friendly_name:'w11m-'+Date.now()});const c3=await au(`/factors/${e2.j.id}/challenge`,tm,{});const v3=await au(`/factors/${e2.j.id}/verify`,tm,{challenge_id:c3.j.id,code:totp(e2.j.totp.secret)});
r=await apiAt(S,v3.j.access_token,'GET','/api/v1/admin/overview');log('non-admin mema with aal2 -> /admin/overview',r.s+' '+String(r.j.code||''));
await au(`/factors/${e2.j.id}`,v3.j.access_token,undefined,'DELETE');
// refreshed aal2 session
const rf=await fetch(SB+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:ANON,'content-type':'application/json'},body:JSON.stringify({refresh_token:v.j.refresh_token})});const rj=await rf.json();log('refresh keeps aal2',rf.status+' aal='+jwtAal(rj.access_token));
// fresh password login after factor enrolled: aal1 -> blocked
const t3=await login('sa');log('new password login after enrolment aal',jwtAal(t3));r=await apiAt(S,t3,'GET','/api/v1/admin/overview');log('  /admin/overview with that session',r.s+' '+String(r.j.code||''));
// unenroll: ensure factor removal needs aal2
const un=await au(`/factors/${fid}`,t3,undefined,'DELETE');log('unenroll factor with aal1 session',un.s+' '+JSON.stringify(un.j).slice(0,80));
import('node:fs').then(f=>f.writeFileSync('mfa-secret.txt',secret+' '+fid));
