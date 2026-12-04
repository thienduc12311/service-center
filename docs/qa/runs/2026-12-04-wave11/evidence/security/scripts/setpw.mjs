import {adminApi,E,PW} from './h.mjs';
for (const a of ['ownera','admina','scopeda','scheda','mema','ownerb','memb','outsider','sa']) {
  const u=(await adminApi('/users?per_page=1000')).users.find(x=>x.email===E(a));
  const r=await adminApi('/users/'+u.id,'PUT',{password:PW,email_confirm:true});
  console.log(a,u.id,r.id?'ok':JSON.stringify(r));
}
