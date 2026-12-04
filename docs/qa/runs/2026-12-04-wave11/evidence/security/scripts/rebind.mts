import http from 'node:http';
import { resolveDestination, DestinationError } from '/Users/nguyen/orca/workspaces/service-center/emperor/backend/src/lib/destination-guard.ts';
import { postToDestination } from '/Users/nguyen/orca/workspaces/service-center/emperor/backend/src/services/webhook-dispatch.ts';
const log=(k:string,v:unknown)=>console.log(k.padEnd(66),v);
const code=async(p:Promise<unknown>)=>{try{await p;return 'ALLOWED';}catch(e){return e instanceof DestinationError?e.code:'ERR '+String(e);}};
// 1. Rebinding: answer flips public -> private between registration and send
let calls=0; const flip=async()=>{calls++;return calls===1?[{address:'93.184.216.34',family:4}]:[{address:'127.0.0.1',family:4}];};
log('registration-time check (public answer)',await code(resolveDestination('https://rebind.example/hook',{resolver:flip})));
log('send-time recheck (answer flipped to 127.0.0.1)',await code(resolveDestination('https://rebind.example/hook',{resolver:flip})));
for(const [n,ans] of [['mixed public+private',[{address:'93.184.216.34',family:4},{address:'10.0.0.5',family:4}]],['private first then public',[{address:'192.168.1.9',family:4},{address:'93.184.216.34',family:4}]],['public + IPv4-mapped v6',[{address:'93.184.216.34',family:4},{address:'::ffff:7f00:1',family:6}]],['169.254.169.254 metadata',[{address:'169.254.169.254',family:4}]],['100.64.0.1 CGNAT',[{address:'100.64.0.1',family:4}]],['fd00::1 ULA',[{address:'fd00::1',family:6}]],['fe80::1',[{address:'fe80::1',family:6}]],['64:ff9b::7f00:1 NAT64',[{address:'64:ff9b::7f00:1',family:6}]],['empty answer',[]]] as const)
  log('resolver returns '+n,await code(resolveDestination('https://x.example/h',{resolver:async()=>ans as any})));
log('resolver throws -> dns_failed',await code(resolveDestination('https://x.example/h',{resolver:async()=>{throw new Error('NX');}})));
// 2. Pinning: request to a hostname that does not resolve; connects only to the checked address, no 2nd lookup
let hit=0; const srv=http.createServer((q,r)=>{hit++;r.end('ok');}); await new Promise<void>(r=>srv.listen(4652,'127.0.0.1',()=>r()));
const res=await postToDestination({url:new URL('http://unresolvable-host.invalid:4652/hook'),address:'127.0.0.1',family:4},{},'{}');
log('pinned connect (host unresolvable, address pinned)',JSON.stringify(res)+' server hits='+hit);
// 3. pinned address wins even if a different one would resolve: host "localhost" pinned to 127.0.0.2 (nothing listens)
const res2=await postToDestination({url:new URL('http://localhost:4652/hook'),address:'127.0.0.2',family:4},{},'{}');
log('pinned to 127.0.0.2 while localhost->127.0.0.1 has a listener',JSON.stringify(res2)+' server hits='+hit);
srv.close();
