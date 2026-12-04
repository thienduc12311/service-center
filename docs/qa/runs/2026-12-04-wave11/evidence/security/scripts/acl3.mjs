import {login,apiAt,pg,ORG_A as A} from './h.mjs';
const S='http://localhost:4300';
for(const c of ['ownera','admina','scheda','mema']){const T=await login(c);const l=await apiAt(S,T,'GET','/api/v1/people?search=VictimPerson',undefined,A);const row=Array.isArray(l.j)?l.j[0]:l.j.data[0];console.log(c,'API list: email=',JSON.stringify(row?.email),'phone=',JSON.stringify(row?.phone),'keys=',Object.keys(row||{}).filter(k=>/email|phone|birth|address|medical/.test(k)).join(','));
 const d=await pg(T,'GET','/people_directory?id=eq.aaaaaaaa-0000-4000-8000-000000000040&select=*');console.log('   raw people_directory:',d.s,JSON.stringify(d.j[0]||d.j).slice(0,250));
 const s=await pg(T,'GET','/people_owner_search?select=*&limit=1');console.log('   raw people_owner_search rows:',s.s,Array.isArray(s.j)?s.j.length:'');
 const rs=await pg(T,'GET','/people_directory?select=id&email=eq.victim@example.test');console.log('   raw directory filter by hidden email:',rs.s,JSON.stringify(rs.j).slice(0,80));}
