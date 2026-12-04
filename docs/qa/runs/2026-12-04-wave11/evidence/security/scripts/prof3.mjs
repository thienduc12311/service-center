import {login,pg} from './h.mjs'; import {execSync} from 'node:child_process';
const Q=q=>execSync(`docker exec supabase_db_service-center psql -U postgres -Atc "${q}"`).toString().trim();
const mt=await login('mema'),ob=await login('ownerb'),ow=await login('ownera');const min={Prefer:'return=minimal'};const M='006adc8a-8e6d-4680-9be5-0c9b6c9cbfec',O='80d5e824-80a5-4840-9209-f71b4804592b';
const log=(k,v)=>console.log(k.padEnd(60),v);
for(const [n,T,tgt,b] of [['own full_name',mt,M,{full_name:'Mema Raw'}],['own phone',mt,M,{phone:'+1 555 0111'}],['own email',mt,M,{email:'evil@example.test'}],['own id',mt,M,{id:'11111111-1111-4111-8111-111111111111'}],['mema -> ownera full_name',mt,O,{full_name:'HACKED'}],['ownerb -> mema full_name',ob,M,{full_name:'HACKED'}],['owner A -> mema full_name (same org)',ow,M,{full_name:'HACKED'}],['anon -> mema',null,M,{full_name:'HACKED'}]]){
 const x=await pg(T,'PATCH',`/profiles?id=eq.${tgt}`,b,min);log('raw PATCH '+n,x.s+' '+String(x.j.code||''));}
console.log('mema:',Q(`select full_name,phone,email from profiles where id='${M}'`),'| ownera:',Q(`select full_name from profiles where id='${O}'`));
Q(`update profiles set full_name='Mema QA' where id='${M}'`);
