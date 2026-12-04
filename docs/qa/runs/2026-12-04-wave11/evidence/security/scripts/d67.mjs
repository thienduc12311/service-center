import {login,api,pg,ORG_A as A,ORG_B as B} from './h.mjs'; import {randomUUID} from 'node:crypto';
const PLAN='ac3a1282-9322-462f-a0cd-2cf32c4f2c7f';const log=(k,v)=>console.log(k.padEnd(56),v);
const T=await login('scheda'), M=await login('mema'), OB=await login('ownerb');
// D6
const k=randomUUID();
let a=await api(T,'POST','/api/v1/files/links',{owner:{kind:'plan',id:PLAN},title:'W11 link',url:'https://example.com/a',idempotency_key:k},A);log('link #1',a.s);
let b=await api(T,'POST','/api/v1/files/links',{owner:{kind:'plan',id:PLAN},title:'W11 link',url:'https://example.com/a',idempotency_key:k},A);log('link same key same body (replay)',b.s+' replayed?='+(b.j.replayed));
let c=await api(T,'POST','/api/v1/files/links',{owner:{kind:'plan',id:PLAN},title:'W11 link',url:'https://example.com/DIFFERENT',idempotency_key:k},A);log('link same key DIFFERENT url',c.s+' '+JSON.stringify(c.j).slice(0,100));
const k2=randomUUID();
a=await api(T,'POST','/api/v1/files/documents',{owner:{kind:'plan',id:PLAN},title:'W11 doc',body:'one',idempotency_key:k2},A);log('doc #1',a.s);
c=await api(T,'POST','/api/v1/files/documents',{owner:{kind:'plan',id:PLAN},title:'W11 doc',body:'TWO',idempotency_key:k2},A);log('doc same key DIFFERENT body',c.s+' '+JSON.stringify(c.j).slice(0,100));
c=await api(T,'POST','/api/v1/files/documents',{owner:{kind:'plan',id:PLAN},title:'W11 doc renamed',body:'one',idempotency_key:k2},A);log('doc same key different title',c.s);
c=await api(T,'POST','/api/v1/files/links',{owner:{kind:'plan',id:PLAN},title:'x',url:'https://example.com/a',idempotency_key:k2},A);log('same key reused across kinds (link vs doc)',c.s+' '+JSON.stringify(c.j).slice(0,80));
// cross-tenant key reuse: other tenant same key
c=await api(OB,'POST','/api/v1/files/links',{owner:{kind:'plan',id:PLAN},title:'x',url:'https://example.com/a',idempotency_key:k},B);log('ownerb uses A key against A plan id',c.s);
// D7
await api(T,'POST','/api/v1/me/calendar-feed',{},A);
const own=await pg(T,'GET','/calendar_feed_tokens?select=id,user_id,revoked_at');log('scheda SELECT own tokens (raw)',JSON.stringify(own.j).slice(0,120));
const id=own.j[0]?.id;
for(const [n,Tk] of [['scheda(own)',T],['mema(other user)',M],['ownerb',OB],['anon',null]]){
 const p=await pg(Tk,'PATCH',`/calendar_feed_tokens?id=eq.${id}`,{token_hash:'deadbeef'.repeat(8)});log('PATCH token_hash '+n,p.s+' '+JSON.stringify(p.j).slice(0,90));
 const q=await pg(Tk,'PATCH',`/calendar_feed_tokens?id=eq.${id}`,{revoked_at:null});log('PATCH revoked_at=null '+n,q.s+' '+JSON.stringify(q.j).slice(0,90));
 const i=await pg(Tk,'POST','/calendar_feed_tokens',{organization_id:A,user_id:'4383b659-fc40-4965-b8f7-d8e230bf4184',token_hash:'ab'.repeat(32)});log('INSERT token '+n,i.s+' '+JSON.stringify(i.j).slice(0,90));
 const d=await pg(Tk,'DELETE',`/calendar_feed_tokens?id=eq.${id}`);log('DELETE token '+n,d.s+' '+JSON.stringify(d.j).slice(0,60));
 const s=await pg(Tk,'GET',`/calendar_feed_tokens?id=eq.${id}&select=token_hash`);log('SELECT token_hash '+n,s.s+' '+JSON.stringify(s.j).slice(0,90));
}
const del=await api(T,'DELETE','/api/v1/me/calendar-feed',undefined,A);log('revoke via API',String(del.s));
