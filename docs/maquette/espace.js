/* Espace de Babacar : maquette. Les données sont des exemples gardés dans ce navigateur. */
{
const VL=window.VL,{O,TY,nb,esc,store,dessin,DK}=VL,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const F=n=>nb(Math.round(n))+' F',CLE='espace-1';
const ST=['Nouvelle','Avance attendue','Confirmée','Livrée','Terminée','Annulée'];
const jour=n=>{const d=new Date();d.setDate(d.getDate()+n);return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const dit=d=>!d?'Date à préciser':d==jour(0)?'Aujourd’hui':d==jour(1)?'Demain':d==jour(-1)?'Hier':new Date(d+'T12:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});

function exemples(){
const px={vl1:['e1',3000,3500],vl2:['e2',3800,4500],vl3:['e3',3600,4200],vl4:['e4',2000,2500],vl5:['e5',3300,3900],vl6:['e6',3700,4300],va1:['e3',3100,3600],va2:['e2',3600,4200]};
O.forEach(o=>{const[e,pa,pv]=px[o.id];Object.assign(o,{e,pa,pv,ok:!['vl2','vl4'].includes(o.id)})});
const c=(id,n,q,tel,lieu,date,qte,m,parts,st,recu,pv,livr=0,frais=0)=>({id,n,q,tel,lieu,date,qte,m,parts,st,recu,pv,livr,frais,pris:st>1&&st<5});
return{v:1,offres:O,
el:[['e1','Modou F.','77 000 00 01','Derrière le marché, près de la station','Keur Massar'],['e2','Fatou N.','77 000 00 02','Route de Pout, portail bleu','Thiès'],['e3','Ibrahima S.','77 000 00 03','Quartier Keury Souf','Rufisque'],['e4','Aliou B.','77 000 00 04','Après la mosquée, piste à droite','Sangalkam'],['e5','Khady D.','77 000 00 05','Route de Joal, km 3','Mbour'],['e6','Ousmane T.','77 000 00 06','Quartier Médina Baye','Kaolack']].map(([id,n,tel,ad,z])=>({id,n,tel,ad,z})),
cmd:[
c('VL-0043','Hôtel Les Filaos',2,'77 000 00 21','Saly, Mbour',jour(5),300,1,[],0,0,3900,40000,40000),
c('VL-0042','Restaurant Le Baobab',1,'77 000 00 22','Almadies, Dakar',jour(3),50,1,[{o:'vl1',q:50}],0,0,3500,0,5000),
c('VL-0041','Teranga Traiteur',3,'77 000 00 23','Plateau, Dakar',jour(2),80,1,[{o:'vl3',q:80}],1,0,4200,0,6000),
c('VL-0040','Awa S.',0,'77 000 00 24','Mermoz, Dakar',jour(0),4,0,[{o:'vl2',q:4}],2,0,4500,0,1000),
c('VL-0039','Restaurant Chez Mame',1,'77 000 00 25','Pikine',jour(0),30,1,[{o:'vl1',q:30}],2,0,3500,0,3000),
c('VL-0038','Hôtel du Phare',2,'77 000 00 26','Ouakam, Dakar',jour(-1),60,1,[{o:'vl5',q:60}],3,117000,3900,0,6000),
c('VL-0037','Restaurant Le Baobab',1,'77 000 00 22','Almadies, Dakar',jour(-4),45,1,[{o:'vl1',q:45}],4,157500,3500,0,4000),
c('VL-0036','Moussa G.',0,'77 000 00 27','Keur Massar',jour(-6),6,0,[{o:'vl2',q:6}],4,27000,4500,0,1500),
c('VL-0035','Teranga Traiteur',3,'77 000 00 23','Plateau, Dakar',jour(-9),100,1,[{o:'vl3',q:70},{o:'vl5',q:30}],4,420000,4200,0,8000),
c('VL-0034','Hôtel Les Filaos',2,'77 000 00 21','Saly, Mbour',jour(-12),120,1,[{o:'vl5',q:120}],4,483000,3900,15000,15000)],
att:{vl6:[{n:'Restaurant Chez Mame',tel:'77 000 00 25'}]},avis:[],
reg:{h1:8,h2:20,rappel:'07:30',seuil:50,fete:true,pay:['Espèces','Wave','Orange Money','Mixx by Yas','Carte bancaire','Chèque']}}}

let S=store.g(CLE);const types=S?.types;
if(S?.v==1){Object.entries(types||{}).forEach(([k,n])=>TY[k]={n:[n,n],f:'#ffd05e',c:TY.pays.c});O.splice(0,O.length,...S.offres);S.offres=O}else S=exemples();
const off=id=>O.find(o=>o.id==id),elv=id=>S.el.find(e=>e.id==id)||{n:'Éleveur',z:''};
let onglet='jour',filtre=-1,entre=false,defait=null,tt;
const publie=()=>{VL.avis=S.avis;VL.reg=S.reg;VL.maj()};
const garde=()=>{store.s(CLE,S);publie()};
/* Chaque changement peut être annulé */
function fait(msg,f){defait=JSON.stringify(S);f();garde();rendu();dire(msg,true)}
function dire(m,a){const b=$('.toast');b.querySelector('span').textContent=m;b.querySelector('button').hidden=!a;b.classList.add('la');clearTimeout(tt);tt=setTimeout(()=>b.classList.remove('la'),a?7000:3500)}
function annule(){if(!defait)return;const p=JSON.parse(defait);defait=null;O.splice(0,O.length,...p.offres);p.offres=O;S=p;garde();rendu();if(ouv&&S.cmd.some(c=>c.id==ouv))detail(ouv);dire('C’est annulé')}

const calc=c=>{const tot=c.pv*c.qte+c.livr,ach=c.parts.reduce((a,p)=>a+p.q*(off(p.o)?.pa||0),0),rep=c.parts.reduce((a,p)=>a+p.q,0);return{tot,ach,rep,marge:tot-ach-c.frais,av:c.qte>=S.reg.seuil?Math.ceil(tot/2):0,reste:tot-c.recu}};
const nom=c=>{const t=[...new Set(c.parts.map(p=>off(p.o)?.ty))];return t.length==1&&TY[t[0]]?TY[t[0]].n[0]:'Poulets'};
const quoi=c=>nom(c)=='Poulets'?nb(c.qte)+' poulets':nb(c.qte)+' × '+nom(c);
const gagne=()=>S.cmd.filter(c=>c.st==3||c.st==4);

const IC={jour:'M4 11L12 4l8 7v9H4z',cmd:'M5 4h14v16l-3-2-2 2-2-2-2 2-2-2-3 2zM9 9h6M9 13h6',stocks:'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',benef:'M5 20V11M12 20V5M19 20v-6',plus:'M5 12h.01M12 12h.01M19 12h.01',el:'M4 20V10l8-6 8 6v10zM9 20v-6h6v6',cl:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-4 4-6 8-6s8 2 8 6z',avis:'M4 5h16v11H10l-5 4v-4H4z',reg:'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6',ch:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5'};
const ic=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k=='plus'?4:2.2}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
const NAV=[['jour','Aujourd’hui'],['cmd','Commandes'],['stocks','Stocks'],['benef','Bénéfices'],['el','Éleveurs'],['cl','Clients'],['avis','Avis'],['reg','Réglages']];
const vig=o=>`<span class="vig" style="background:${o?.s===0?'#cdd8d1':TY[o?.ty]?.f||'#ffc13b'}">${o?dessin(o,{o:0}):''}</span>`;

const ligneC=c=>{const k=calc(c);return `<button class="rg" data-a="detail" data-id="${c.id}">${vig(off(c.parts[0]?.o)||{ty:'chair'})}<span class="m"><b>${esc(c.n)}</b><small>${esc(quoi(c))}, ${c.m?'prêt à cuire':'vivant'}<br>${esc(c.lieu)}, ${dit(c.date).toLowerCase()}</small></span><span class="dr"><span class="st s${c.st}">${ST[c.st]}</span>${c.st>2&&c.st<5?`<small>${k.reste>0?'Reste '+F(k.reste):'Payée'}</small>`:`<small>${c.id}</small>`}</span></button>`};
const ligneS=o=>{const e=elv(o.e),g=o.pv-o.pa,a=(S.att[o.id]||[]).length;return `<div class="stock" data-o="${o.id}">${vig(o)}<div><b>${esc(TY[o.ty].n[0])}</b><small style="display:block;color:var(--gris)">${esc(e.n)}, ${esc(o.z)}${o.d?'<br>Arrivage du '+esc(o.d):''}</small><span class="jauge ${o.s/o.m<.3?'bas-stock':''}"><i style="--n:${Math.min(100,o.s/o.m*100)}%"></i></span></div>
<div class="pm"><button data-a="moins" data-id="${o.id}" aria-label="Enlever 1">−</button><input class="nu" type="number" min="0" inputmode="numeric" value="${o.s}" data-ch="s" data-id="${o.id}" aria-label="Stock"><button data-a="plus" data-id="${o.id}" aria-label="Ajouter 1">+</button></div>
<div class="pp"><label>Éleveur<input class="nu" type="number" step="50" value="${o.pa}" data-ch="pa" data-id="${o.id}"></label><label>Vente<input class="nu" type="number" step="50" value="${o.pv}" data-ch="pv" data-id="${o.id}"></label><span class="g ${g<=0?'perte':''}">${g>0?'+ '+F(g)+' par poulet':'Vous perdez de l’argent'}</span></div>
<div class="act">${a&&o.s?`<button class="ok" data-a="prevenir" data-id="${o.id}">Prévenir ${a} client${a>1?'s':''}</button>`:''}<button data-a="partage" data-id="${o.id}">Partager</button></div></div>`};

const V={
jour(){const n=S.cmd.filter(c=>c.st==0),l=S.cmd.filter(c=>c.st==2&&c.date<=jour(0)),v=O.filter(o=>!o.ok&&!o.d),h=new Date().getUTCHours(),b=gagne().reduce((a,c)=>a+calc(c).marge,0),p=n[0];
return `<div class="tt"><h1>${h<18?'Bonjour':'Bonsoir'} Babacar</h1></div>${p?`<div class="une"><div><h2>${esc(p.n)} attend votre prix</h2><p>${esc(quoi(p))}, livraison à ${esc(p.lieu)}, ${dit(p.date).toLowerCase()}</p></div><button class="btn" data-a="detail" data-id="${p.id}">Donner le prix</button></div>`:`<div class="une"><div><h2>Toutes les demandes ont une réponse</h2><p>Une notification vous préviendra à la prochaine.</p></div></div>`}
${n.length>1?`<h2>Autres demandes</h2><div class="bloc">${n.slice(1).map(ligneC).join('')}</div>`:''}
<h2>À livrer aujourd’hui</h2><div class="bloc">${l.map(ligneC).join('')||'<p class="vide-e">Aucune livraison prévue aujourd’hui.</p>'}</div>
<h2>Ces stocks sont-ils toujours bons ?</h2><div class="bloc">${v.map(o=>`<div class="rg">${vig(o)}<span class="m"><b>${o.s} × ${esc(TY[o.ty].n[0])}</b><small>${esc(elv(o.e).n)}, ${esc(o.z)}</small></span><span class="act"><button class="ok" data-a="bon" data-id="${o.id}">Toujours bon</button><button data-a="versstock" data-id="${o.id}">Changer</button></span></div>`).join('')||'<p class="vide-e">Tous les stocks sont vérifiés. Prochain rappel demain à '+esc(S.reg.rappel.replace(':',' h '))+'.</p>'}</div>
<h2>Bénéfice des commandes livrées</h2><div class="bloc" style="padding:24px"><p class="gros-n">${F(b)}</p><button class="link" data-a="nav" data-id="benef">Voir le détail</button></div>`},
cmd(){const a=S.cmd.filter(c=>filtre<0||c.st==filtre);return `<div class="tt"><h1>Commandes</h1></div><div class="chips" role="group" aria-label="Statut">${[-1,0,1,2,3,4].map(i=>`<button data-a="filtre" data-id="${i}" aria-pressed="${i==filtre}">${i<0?'Toutes':ST[i]} ${i<0?S.cmd.length:S.cmd.filter(c=>c.st==i).length}</button>`).join('')}</div><div class="bloc">${a.map(ligneC).join('')||'<p class="vide-e">Aucune commande ici.</p>'}</div>`},
stocks(){return `<div class="tt"><h1>Stocks</h1><button class="btn or" data-a="ajout">Ajouter des poulets</button></div><p style="margin:-8px 0 18px;color:var(--gris)">Touchez un chiffre pour le changer. Le site est mis à jour tout de suite.</p><div class="bloc">${O.filter(o=>!o.d).map(ligneS).join('')}</div><h2>Prochains arrivages</h2><div class="bloc">${O.filter(o=>o.d).map(ligneS).join('')||'<p class="vide-e">Aucun arrivage prévu.</p>'}</div>`},
benef(){const g=gagne(),b=g.reduce((a,c)=>a+calc(c).marge,0),q=g.reduce((a,c)=>a+c.qte,0),du=g.reduce((a,c)=>a+calc(c).reste,0),par={};
g.forEach(c=>{const k=calc(c);c.parts.forEach(p=>{const e=off(p.o)?.e;par[e]=(par[e]||0)+k.marge*p.q/k.rep})});const l=Object.entries(par).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...l.map(x=>x[1]));
return `<div class="tt"><h1>Bénéfices</h1></div><div class="une"><div><p class="gros-n">${F(b)}</p><p>gagnés sur ${nb(q)} poulets livrés, transport déduit</p></div>${du>0?`<p><b>${F(du)}</b><br>reste à encaisser</p>`:''}</div>
<h2>Par éleveur</h2><div class="bloc" style="padding:8px 0">${l.map(([e,v])=>`<div class="barre-b"><span>${esc(elv(e).n)}, ${esc(elv(e).z)}</span><i style="--w:${Math.max(0,v/mx*100)}%"></i><b>${F(v)}</b></div>`).join('')}</div>
<h2>Par commande</h2><div class="bloc">${g.map(c=>`<button class="rg" data-a="detail" data-id="${c.id}"><span class="m"><b>${esc(c.n)}</b><small>${c.qte} poulets, ${dit(c.date).toLowerCase()}</small></span><b class="dr">${F(calc(c).marge)}</b></button>`).join('')}</div>`},
el(){return `<div class="tt"><h1>Éleveurs</h1><button class="btn or" data-a="ajout-el">Ajouter un éleveur</button></div><div class="bloc">${S.el.map(e=>{const o=O.filter(o=>o.e==e.id),s=o.filter(o=>!o.d).reduce((a,o)=>a+o.s,0);return `<div class="rg"><span class="m"><b>${esc(e.n)}</b><small>${esc(e.tel)}<br>${esc(e.ad)}</small></span><span class="dr"><b>${nb(s)} poulets</b><small>Sur le site : ${esc(e.z)}</small></span></div>`}).join('')}</div><p style="margin-top:14px;color:var(--gris)">Les clients voient seulement la zone. Le nom, le téléphone et l’adresse restent ici.</p>`},
cl(){const m={};S.cmd.forEach(c=>(m[c.n]??=[]).push(c));return `<div class="tt"><h1>Clients</h1></div><div class="bloc">${Object.entries(m).map(([n,l])=>`<div class="rg"><span class="m"><b>${esc(n)}</b><small>${esc(VL.quis[l[0].q]||'')}, ${esc(l[0].tel)}<br>${esc(l[0].lieu)}</small></span><span class="dr"><b>${l.length} commande${l.length>1?'s':''}</b><small>${nb(l.reduce((a,c)=>a+c.qte,0))} poulets</small></span></div>`).join('')}</div>`},
avis(){const f=S.cmd.filter(c=>c.st==4);return `<div class="tt"><h1>Avis</h1><button class="btn or" data-a="ajout-avis">Ajouter un avis reçu</button></div><h2 style="margin-top:0">Demander un avis</h2><div class="bloc">${f.slice(0,4).map(c=>`<div class="rg"><span class="m"><b>${esc(c.n)}</b><small>${c.qte} poulets, ${dit(c.date).toLowerCase()}</small></span><span class="act"><button data-a="demande" data-id="${c.id}">Demander</button></span></div>`).join('')}</div>
<h2>Avis reçus</h2><div class="bloc">${S.avis.map((a,i)=>`<div class="rg"><span class="m"><b>${esc(a.n)}</b><small>${esc(a.txt)}</small></span><label class="dr" style="display:grid;justify-items:end;gap:4px;font-size:14px"><input class="int" type="checkbox" data-ch="pub" data-id="${i}" ${a.pub?'checked':''}>Sur le site</label></div>`).join('')||'<p class="vide-e">Aucun avis pour le moment. Demandez-en un à un client livré, puis ajoutez sa réponse ici.</p>'}</div>`},
reg(){const r=S.reg,h=(k)=>`<select data-ch="${k}">${Array.from({length:24},(_,i)=>`<option value="${i}" ${r[k]==i?'selected':''}>${i} h</option>`).join('')}</select>`;return `<div class="tt"><h1>Réglages</h1></div><div class="bloc">
<div class="regl"><span><b>Heures de réponse</b><small>Affichées sur le site</small></span><span class="champ">de ${h('h1')} à ${h('h2')}</span></div>
<div class="regl"><span><b>Rappel du matin</b><small>Pour vérifier les stocks</small></span><input type="time" value="${esc(r.rappel)}" data-ch="rappel" aria-label="Heure du rappel"></div>
<div class="regl"><span><b>Avance de la moitié du prix</b><small>À partir de ce nombre de poulets</small></span><input type="number" min="1" value="${r.seuil}" data-ch="seuil" style="width:96px" aria-label="Seuil"></div>
<div class="regl"><span><b>Mode fêtes</b><small>Annonce la Korité sur l’accueil</small></span><input class="int" type="checkbox" data-ch="fete" ${r.fete?'checked':''} aria-label="Mode fêtes"></div>
<div class="regl"><span><b>Numéro WhatsApp</b><small>Reçoit les commandes</small></span><b>+221 77 483 63 90</b></div></div>
<h2>Moyens de paiement</h2><div class="bloc">${['Espèces','Wave','Orange Money','Mixx by Yas','Carte bancaire','Chèque'].map(p=>`<div class="regl"><b>${p}</b><input class="int" type="checkbox" data-ch="pay" data-id="${p}" ${r.pay.includes(p)?'checked':''} aria-label="${p}"></div>`).join('')}</div>
<h2>Maquette</h2><div class="bloc"><div class="regl"><span><b>Remettre les exemples</b><small>Efface tout ce que vous avez essayé ici</small></span><span class="act"><button data-a="raz">Remettre</button></span></div></div>`}};
V.plus=()=>`<div class="tt"><h1>Plus</h1></div><div class="bloc">${NAV.slice(4).map(([k,n])=>`<button class="rg" data-a="nav" data-id="${k}">${ic(k)}<b class="m">${n}</b></button>`).join('')}<a class="rg" href="#accueil" style="text-decoration:none"><b class="m">Voir le site des clients</b></a></div>`;
IC.el&&0;

function porte(){$('#esp').innerHTML=`<div class="porte"><form id="porte"><h1>Espace de Babacar</h1><label>Numéro de téléphone<input value="+221 77 483 63 90" readonly></label><label>Mot de passe<input value="Inutile dans la maquette" readonly></label><button class="btn or">Entrer</button><p>Les noms, prix et commandes sont des exemples.</p><a class="link" href="#accueil">Retour au site</a></form></div>`;$('#porte').onsubmit=e=>{e.preventDefault();entre=true;cadre()}}
function cadre(){$('#esp').innerHTML=`<div class="cadre"><nav class="cote" aria-label="Espace"></nav><div class="zone"><div class="hautbar"><div class="cherche">${ic('ch')}<input id="cherche" type="search" placeholder="Chercher un client, un éleveur, une commande" autocomplete="off" aria-label="Chercher"><kbd>Ctrl K</kbd><div id="trouve" hidden></div></div></div><div id="ecran"></div></div><nav class="tabs" aria-label="Espace"></nav></div>
<div class="fond-t" data-a="ferme"></div><aside class="tir" role="dialog" aria-modal="true" aria-label="Détail" inert></aside><div class="toast" role="status"><span></span><button data-a="annule">Annuler</button></div>`;rendu();
const q=$('#cherche');q.oninput=cherche;q.onfocus=cherche}
function navs(){const n=S.cmd.filter(c=>c.st==0).length,pt=n?`<span class="pt">${n}</span>`:'',pr=NAV.slice(4).some(x=>x[0]==onglet)?'plus':onglet;
$('.cote').innerHTML=`<span class="logo">Volaille Link</span>`+NAV.map(([k,l])=>`<button data-a="nav" data-id="${k}" ${k==onglet?'aria-current="page"':''}>${ic(k)}${l}${k=='cmd'?pt:''}</button>`).join('')+'<a href="#accueil">Voir le site des clients</a>';
$('.tabs').innerHTML=[['jour','Jour'],...NAV.slice(1,4),['plus','Plus']].map(([k,l])=>`<button data-a="nav" data-id="${k}" ${k==pr?'aria-current="page"':''}>${ic(k)}${l}${k=='cmd'?pt:''}</button>`).join('')}
function rendu(){if(!entre||!$('#ecran'))return;navs();$('#ecran').innerHTML=V[onglet]()}
function va(k){onglet=k;store.s('onglet',k);rendu();scrollTo({top:0,behavior:'instant'})}
function cherche(){const v=$('#cherche').value.trim().toLowerCase(),b=$('#trouve');b.hidden=!v;if(!v)return;const ok=(...x)=>x.join(' ').toLowerCase().includes(v);
const r=[...S.cmd.filter(c=>ok(c.id,c.n,c.lieu,c.tel)).map(c=>[c.id,'detail',c.n,c.id+', '+ST[c.st]]),...S.el.filter(e=>ok(e.n,e.z,e.tel)).map(e=>['el','nav',e.n,'Éleveur, '+e.z]),...O.filter(o=>ok(TY[o.ty].n[0],o.z)).map(o=>['stocks','nav',TY[o.ty].n[0],o.s+' à '+o.z])].slice(0,7);
b.innerHTML=r.map(([id,a,x,y])=>`<button data-a="${a}" data-id="${esc(id)}"><b>${esc(x)}</b><small>${esc(y)}</small></button>`).join('')||'<p>Rien trouvé. Essayez un nom ou une zone.</p>'}

/* Tiroir */
let ouv=null,rendre=null;const T=()=>$('.tir');
function tiroir(h){if(!document.body.classList.contains('tire'))rendre=document.activeElement;T().innerHTML=h;T().inert=false;document.body.classList.add('tire');T().scrollTop=0;T().querySelector('.ft button')?.focus({preventScroll:true})}
function ferme(){ouv=null;if(!T())return;document.body.classList.remove('tire');T().inert=true;rendre?.isConnected&&rendre.focus({preventScroll:true})}
const tete=t=>`<div class="ft"><h2>${t}</h2><button data-a="ferme" aria-label="Fermer"><svg viewBox="0 0 20 20" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M3 3l14 14M17 3L3 17"/></svg></button></div>`;
const wa=m=>'https://wa.me/?text='+encodeURIComponent(m);
const reponse=c=>{const k=calc(c),dk=DK.test(c.lieu);return[`Bonjour, voici le prix de votre commande ${c.id}.`,'',`${quoi(c)}, ${c.m?'prêt à cuire':'vivant'} : ${F(c.pv*c.qte)}`,`Livraison à ${c.lieu} : ${dk||!c.livr?'gratuite':F(c.livr)}`,`Total : ${F(k.tot)}`,'',...(k.av?[`Avance à verser : ${F(k.av)}`,`Reste à payer après la livraison : ${F(k.tot-k.av)}`]:['Vous payez après la livraison.']),'','Vous confirmez ?'].join('\n')};

function detail(id){const c=S.cmd.find(c=>c.id==id);if(!c)return;ouv=id;const k=calc(c),dk=DK.test(c.lieu),edit=c.st==0;
const dispo=O.filter(o=>!o.d&&(o.s>0||c.parts.some(p=>p.o==o.id)));
tiroir(tete(esc(c.n))+`<p><span class="st s${c.st}">${ST[c.st]}</span> ${c.id}</p><p style="margin-top:12px">${esc(quoi(c))}, <b>${c.m?'prêt à cuire':'vivant'}</b><br>${esc(c.lieu)}, ${dit(c.date).toLowerCase()}<br>${esc(c.tel)}</p>
${edit?`<h3>Chez quels éleveurs ?</h3>${dispo.map(o=>`<div class="part"><span><b>${esc(elv(o.e).n)}</b><small>${esc(TY[o.ty].n[0])}, ${o.s} disponibles à ${F(o.pa)}</small></span><input class="nu" type="number" min="0" max="${o.s}" value="${c.parts.find(p=>p.o==o.id)?.q||0}" data-part="${o.id}" aria-label="Quantité chez ${esc(elv(o.e).n)}"></div>`).join('')}<p class="somme" data-c="rep"></p><div class="sec"><button data-a="repartir" data-id="${id}">Répartir pour moi</button></div>`:`<h3>Éleveurs</h3>${c.parts.map(p=>`<div class="part"><span><b>${esc(elv(off(p.o)?.e).n)}</b><small>${esc(TY[off(p.o)?.ty]?.n[0]||'')}</small></span><b>${p.q}</b></div>`).join('')}`}
<h3>Prix</h3><div class="calc"><div><span>Prix par poulet</span>${edit?`<span class="pm"><button data-a="pv" data-id="-50" aria-label="Moins 50 F">−</button><input class="nu" type="number" step="50" value="${c.pv}" data-cc="pv" aria-label="Prix par poulet"><button data-a="pv" data-id="50" aria-label="Plus 50 F">+</button></span>`:`<b>${F(c.pv)}</b>`}</div>
<div><span>Livraison payée par le client</span>${dk?'<b>Gratuite</b>':edit?`<input class="nu" type="number" step="500" value="${c.livr}" data-cc="livr" aria-label="Livraison">`:`<b>${F(c.livr)}</b>`}</div>
<div><span>Votre transport</span>${edit?`<input class="nu" type="number" step="500" value="${c.frais}" data-cc="frais" aria-label="Transport">`:`<b>${F(c.frais)}</b>`}</div>
<div><span>Total pour le client</span><b data-c="tot"></b></div><div><span>Votre bénéfice</span><b class="marge" data-c="marge"></b></div></div>
${edit?`<h3>Message pour le client</h3><p class="bulle" style="margin:0" data-c="msg"></p><a class="btn" data-c="wa" target="_blank" rel="noopener">Envoyer sur WhatsApp</a><button class="btn or" data-a="accepte" data-id="${id}" data-c="acc">Le client accepte</button>`:''}
${c.st==1?`<button class="btn or" data-a="avance" data-id="${id}">J’ai reçu l’avance : ${F(k.av)}</button>`:''}${c.st==2?`<button class="btn or" data-a="livree" data-id="${id}">C’est livré</button>`:''}${c.st==3?`<p class="somme">Déjà reçu : ${F(c.recu)}</p><button class="btn or" data-a="paye" data-id="${id}">J’ai reçu le reste : ${F(k.reste)}</button>`:''}
${c.st<3?`<div class="sec"><button class="non" data-a="abandon" data-id="${id}">Annuler la commande</button></div>`:''}`);chiffres(c)}
function chiffres(c){const k=calc(c),p=(n,v)=>{const e=T().querySelector(`[data-c="${n}"]`);if(e)e.textContent=v;return e};p('tot',F(k.tot));p('marge',F(k.marge))?.classList.toggle('perte',k.marge<=0);
const r=p('rep',k.rep==c.qte?`${nb(c.qte)} poulets répartis, c’est bon`:k.rep<c.qte?`Il manque ${nb(c.qte-k.rep)} poulets`:`${nb(k.rep-c.qte)} poulets en trop`);r?.classList.toggle('non',k.rep!=c.qte);const m=reponse(c);p('msg',m);const w=T().querySelector('[data-c=wa]');if(w)w.href=wa(m);const a=T().querySelector('[data-c=acc]');if(a)a.disabled=k.rep!=c.qte}
const prend=(c,s)=>c.parts.forEach(p=>{const o=off(p.o);if(o)o.s=Math.max(0,o.s+s*p.q)});
const confirme=c=>{prend(c,-1);c.pris=true;c.st=2};
function repartir(c){let r=c.qte;const ty=off(c.parts[0]?.o)?.ty||'chair',l=O.filter(o=>!o.d&&o.s>0).sort((a,b)=>(b.ty==ty)-(a.ty==ty)||a.pa-b.pa);c.parts=[];for(const o of l){const q=Math.min(r,o.s);if(q){c.parts.push({o:o.id,q});r-=q}}}

/* Ajouts */
const ch=(l,x)=>`<label>${l}${x}</label>`;
function ajout(){let img=null;tiroir(tete('Ajouter des poulets')+`<form id="aj" novalidate><label class="photo"><span><b>Ajouter une photo</b><br>Sans adresse ni visage visible</span><input type="file" accept="image/*" id="a-img"></label>
<div class="deux">${ch('Type',`<select id="a-ty">${Object.entries(TY).map(([k,v])=>`<option value="${k}">${esc(v.n[0])}</option>`).join('')}<option value="+">Autre type</option></select>`)}${ch('Éleveur',`<select id="a-e">${S.el.map(e=>`<option value="${e.id}">${esc(e.n)}, ${esc(e.z)}</option>`).join('')}</select>`)}</div><label id="a-aut" hidden>Nom du type<input id="a-tn"></label>
<div class="deux">${ch('Combien de poulets','<input id="a-s" type="number" class="" inputmode="numeric" min="1" style="height:56px;border:2px solid #c4d8ca;border-radius:16px;padding:0 16px;width:100%">')}${ch('Poids','<input id="a-p" placeholder="1,5 à 1,8 kg">')}</div>
<div class="deux">${ch('Prix de l’éleveur','<input id="a-pa" type="number" step="50" inputmode="numeric" style="height:56px;border:2px solid #c4d8ca;border-radius:16px;padding:0 16px;width:100%">')}${ch('Votre prix','<input id="a-pv" type="number" step="50" inputmode="numeric" style="height:56px;border:2px solid #c4d8ca;border-radius:16px;padding:0 16px;width:100%">')}</div><p class="somme" id="a-g"></p>
<label>Prêts plus tard ? Mettez la date<input id="a-d" type="date" min="${jour(1)}"></label><p class="err" role="alert"></p><button class="btn or" style="margin:0">Mettre sur le site</button></form>`);
const f=$('#aj'),v=i=>$('#a-'+i).value.trim();$('#a-ty').onchange=()=>$('#a-aut').hidden=v('ty')!='+';
f.oninput=()=>{const g=v('pv')-v('pa'),e=$('#a-g');if(!v('pv')||!v('pa')){e.textContent='';return}e.textContent=g>0?`Vous gagnez ${F(g)} par poulet`:'Votre prix doit être plus haut que celui de l’éleveur';e.classList.toggle('non',g<=0)};
$('#a-img').onchange=async e=>{const x=e.target.files[0];if(!x)return;try{const b=await createImageBitmap(x),r=Math.min(1,900/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*r;c.height=b.height*r;c.getContext('2d').drawImage(b,0,0,c.width,c.height);img=c.toDataURL('image/jpeg',.8);f.querySelector('.photo img')?.remove();const i=new Image;i.src=img;i.alt='';f.querySelector('.photo').append(i)}catch{f.querySelector('.err').textContent='Cette image ne s’ouvre pas. Essayez une photo JPEG ou PNG.'}};
f.onsubmit=e=>{e.preventDefault();const er=!(+v('s')>0)?'Indiquez le nombre de poulets.':!(+v('pa')>0&&+v('pv')>0)?'Indiquez les deux prix.':+v('pv')<=+v('pa')?'Votre prix doit être plus haut que celui de l’éleveur.':v('ty')=='+'&&!v('tn')?'Donnez un nom au type.':'';if(er){f.querySelector('.err').textContent=er;return}
let ty=v('ty');const n=+v('s'),d=v('d');fait(d?'Arrivage ajouté sur le site':`${n} poulets ajoutés sur le site`,()=>{if(ty=='+'){ty='t'+Date.now();TY[ty]={n:[v('tn'),v('tn')],f:'#ffd05e',c:TY.pays.c};(S.types??={})[ty]=v('tn')}O.unshift({id:'n'+Date.now(),ty,z:elv(v('e')).z,p:v('p')||'Poids à préciser',s:n,m:n,e:v('e'),pa:+v('pa'),pv:+v('pv'),ok:true,img,...(d?{d:new Date(d+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}:{})});onglet='stocks'});ferme()}}
function ajoutEl(){tiroir(tete('Ajouter un éleveur')+`<form id="ae" novalidate>${ch('Nom','<input id="e-n">')}${ch('Téléphone','<input id="e-t" type="tel">')}${ch('Adresse exacte, pour vous seul','<input id="e-a">')}${ch('Zone affichée sur le site','<input id="e-z" placeholder="Keur Massar">')}<p class="err" role="alert"></p><button class="btn or" style="margin:0">Ajouter</button></form>`);
$('#ae').onsubmit=e=>{e.preventDefault();const v=i=>$('#e-'+i).value.trim();if(!v('n')||!v('z')){$('#ae .err').textContent='Il faut au moins le nom et la zone.';return}const x={id:'e'+Date.now(),n:v('n'),tel:v('t'),ad:v('a'),z:v('z')};fait(x.n+' est ajouté',()=>S.el.unshift(x));ferme()}}
function ajoutAvis(){tiroir(tete('Ajouter un avis reçu')+`<form id="av" novalidate>${ch('Client',`<select id="v-c">${[...new Set(S.cmd.filter(c=>c.st==4).map(c=>c.n))].map(n=>`<option>${esc(n)}</option>`).join('')}</select>`)}<label>Ses mots, sans les changer<textarea id="v-t"></textarea></label><label class="co"><input class="int" type="checkbox" id="v-o">Le client accepte qu’on l’affiche</label><p class="err" role="alert"></p><button class="btn or" style="margin:0">Mettre sur le site</button></form>`);
$('#av').onsubmit=e=>{e.preventDefault();const x=$('#v-t').value.trim(),n=$('#v-c').value;if(!x||!$('#v-o').checked){$('#av .err').textContent=!x?'Écrivez les mots du client.':'Il faut l’accord du client pour afficher son avis.';return}fait('L’avis est sur le site',()=>S.avis.unshift({n,q:VL.quis[S.cmd.find(c=>c.n==n).q],txt:x,pub:true}));ferme()}}

/* Image à partager */
async function partage(o){tiroir(tete('Partager cette offre')+'<canvas class="affiche" width="1080" height="1350" style="margin-top:16px" role="img" aria-label="Image de l’offre"></canvas><p style="margin-top:14px">Gardez le doigt sur l’image pour l’enregistrer, puis mettez-la dans votre statut WhatsApp. Elle ne montre ni prix ni éleveur.</p>');
const c=T().querySelector('canvas'),g=c.getContext('2d');await document.fonts?.ready;g.fillStyle=o.img?'#0b4a32':TY[o.ty].f;g.fillRect(0,0,1080,1350);
const d=document.createElement('div');d.innerHTML=dessin(o,{});const s=d.firstElementChild,i=new Image;if(o.img)i.src=o.img;else{s.setAttribute('xmlns','http://www.w3.org/2000/svg');s.setAttribute('width',1100);s.setAttribute('height',990);i.src='data:image/svg+xml,'+encodeURIComponent(s.outerHTML)}
try{await i.decode();if(o.img){const r=Math.max(1080/i.width,1010/i.height);g.save();g.beginPath();g.rect(0,0,1080,1010);g.clip();g.drawImage(i,(1080-i.width*r)/2,(1010-i.height*r)/2,i.width*r,i.height*r);g.restore()}else g.drawImage(i,-20,90,1100,990)}catch{}
g.fillStyle='#07281c';g.fillRect(0,1010,1080,340);g.fillStyle='#ffc13b';g.font='800 150px Gabarito,sans-serif';g.fillText(nb(o.s),60,1165);g.fillStyle='#fff';g.font='700 54px Gabarito,sans-serif';g.fillText(TY[o.ty].n[0],60,1240);g.font='500 36px Figtree,sans-serif';g.fillText((o.d?'Prêts le '+o.d:'Disponibles maintenant')+', '+o.z,60,1296);
if(window.qrcode){const q=qrcode(0,'M');q.addData('https://wa.me/221774836390');q.make();const n=q.getModuleCount(),u=Math.floor(230/n),w=u*n;g.fillStyle='#fff';g.fillRect(1020-w-24,1056,w+24,w+24);g.fillStyle='#07281c';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))g.fillRect(1020-w-12+x*u,1068+y*u,u,u)}}
const envoi=(t,m)=>tiroir(tete(t)+`<p class="bulle">${esc(m)}</p><a class="btn" target="_blank" rel="noopener" href="${wa(m)}">Envoyer sur WhatsApp</a>`);

/* Gestes */
const A={nav:va,detail:id=>{$('#trouve').hidden=true;$('#cherche').value='';detail(id)},ferme,annule,filtre:id=>{filtre=+id;rendu()},ajout:()=>{$('.toast').classList.remove('la');ajout()},'ajout-el':ajoutEl,'ajout-avis':ajoutAvis,partage:id=>{$('.toast').classList.remove('la');partage(off(id))},versstock:()=>va('stocks'),
bon:id=>fait('Stock vérifié',()=>off(id).ok=true),
plus:id=>pas(id,1),moins:id=>pas(id,-1),
repartir:id=>{const c=S.cmd.find(c=>c.id==id);repartir(c);garde();detail(id)},
pv:n=>{const c=S.cmd.find(c=>c.id==ouv);c.pv=Math.max(0,c.pv+ +n);T().querySelector('[data-cc=pv]').value=c.pv;garde();chiffres(c)},
accepte:id=>{const c=S.cmd.find(c=>c.id==id),k=calc(c);if(c.parts.some(p=>p.q>off(p.o).s)){dire('Un éleveur n’a pas assez de poulets');return}fait(k.av?'En attente de l’avance':'Commande confirmée, stock mis à jour',()=>k.av?c.st=1:confirme(c));detail(id)},
avance:id=>{const c=S.cmd.find(c=>c.id==id);if(c.parts.some(p=>p.q>off(p.o).s)){dire('Un éleveur n’a plus assez de poulets');return}fait('Avance reçue, stock mis à jour',()=>{c.recu=calc(c).av;confirme(c)});detail(id)},
livree:id=>{fait('Livraison notée',()=>{const c=S.cmd.find(c=>c.id==id);c.st=3});detail(id)},
paye:id=>{fait('Tout est payé',()=>{const c=S.cmd.find(c=>c.id==id);c.recu=calc(c).tot;c.st=4});detail(id)},
abandon:id=>{fait('Commande annulée',()=>{const c=S.cmd.find(c=>c.id==id);if(c.pris)prend(c,1);c.pris=false;c.st=5});ferme()},
prevenir:id=>{const o=off(id),m=`Bonjour, c’est Babacar de Volaille Link. Le ${TY[o.ty].n[0].toLowerCase()} est de retour. Combien en voulez-vous ?`;envoi('Prévenir '+S.att[id].map(x=>x.n).join(', '),m);fait('Clients prévenus',()=>delete S.att[id])},
demande:id=>{const c=S.cmd.find(c=>c.id==id);envoi('Demander un avis',`Bonjour, c’est Babacar de Volaille Link. Merci pour votre commande de ${c.qte} poulets. Êtes-vous satisfait ? Si vous êtes d’accord, j’aimerais afficher votre avis sur le site.`)},
raz:()=>{store.s(CLE,null);location.reload()}};
let lot;function pas(id,n){const o=off(id);if(!lot)defait=JSON.stringify(S);clearTimeout(lot);lot=setTimeout(()=>{lot=0;garde();dire('Stock mis à jour sur le site',true)},900);o.s=Math.max(0,o.s+n);o.m=Math.max(o.m,o.s);o.ok=true;const r=$(`.stock[data-o="${id}"]`);r.querySelector('[data-ch=s]').value=o.s;r.querySelector('.jauge i').style.setProperty('--n',o.s/o.m*100+'%')}
document.addEventListener('click',e=>{if(!document.body.classList.contains('esp'))return;const b=e.target.closest('[data-a]');if(!e.target.closest('.cherche'))$('#trouve')&&($('#trouve').hidden=true);if(b){$('#trouve')&&b.closest('#trouve')&&($('#trouve').hidden=true);A[b.dataset.a](b.dataset.id)}});
document.addEventListener('input',e=>{const x=e.target;if(!ouv||!x.closest?.('.tir'))return;const c=S.cmd.find(c=>c.id==ouv),n=Math.max(0,Math.round(+x.value)||0);if(x.dataset.cc)c[x.dataset.cc]=n;else if(x.dataset.part){c.parts=c.parts.filter(p=>p.o!=x.dataset.part);if(n)c.parts.push({o:x.dataset.part,q:n})}else return;garde();chiffres(c)});
document.addEventListener('change',e=>{const x=e.target,k=x.dataset?.ch;if(!k||!x.closest('#esp'))return;const n=Math.max(0,Math.round(+x.value)||0),id=x.dataset.id;let msg='Réglage enregistré';
defait=JSON.stringify(S);if(['s','pa','pv'].includes(k)){const o=off(id);o[k]=n;if(k=='s'){o.m=Math.max(o.m,n);o.ok=true}msg=k=='s'?'Stock mis à jour sur le site':'Prix changé, les clients ne le voient pas'}else if(k=='pub')S.avis[id].pub=x.checked;else if(k=='pay')S.reg.pay=x.checked?[...S.reg.pay,id]:S.reg.pay.filter(p=>p!=id);else S.reg[k]=x.type=='checkbox'?x.checked:k=='rappel'?x.value||'07:30':k=='seuil'?Math.max(1,n):n;
garde();dire(msg,true);if(['s','pa','pv'].includes(k)){rendu();const y=$(`.stock [data-ch="${k}"][data-id="${id}"]`);y?.classList.add('flash')}});
addEventListener('keydown',e=>{if(!document.body.classList.contains('esp'))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()=='k'&&$('#cherche')){e.preventDefault();$('#cherche').focus()}if(e.key=='Escape'){ferme();$('#trouve')&&($('#trouve').hidden=true)}});

/* Ce qui arrive du site */
VL.commande=c=>{const n=Math.max(...S.cmd.map(c=>+c.id.slice(3)))+1,o=off(c.id),dk=DK.test(c.lieu);S.cmd.unshift({id:'VL-'+String(n).padStart(4,'0'),n:c.n,q:c.q,tel:c.tel,lieu:c.lieu,date:c.date,qte:c.qte,m:c.m,parts:o?[{o:o.id,q:c.qte}]:[],st:0,recu:0,pv:o?o.pv:3900,livr:0,frais:dk?2000:0,pris:false});store.s(CLE,S)};
VL.attente=(id,x)=>{(S.att[id]??=[]).push({n:x.n,tel:x.tel});store.s(CLE,S)};
VL.entre=()=>{if(!entre)porte();else rendu()};
onglet=NAV.some(n=>n[0]==store.g('onglet'))?store.g('onglet'):'jour';
publie();if(location.hash=='#espace')VL.entre();
}
