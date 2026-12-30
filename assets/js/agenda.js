/* Painel flutuante de horários. m = minutos desde 21h de 31/12/2026 (horário de Brasília). */
(()=>{
const T=s=>{const[h,m]=s.split(':').map(Number);return((h<12?h+24:h)-21)*60+m};
const EV={
 baile:{nome:'Baile da Virada',it:[
  ['21:00','21:30','a','Warm-up no palco'],['21:30','23:00','a','Gabriel Melo (acústico)'],['23:00','00:30','a','DJ Sarkis, set da virada'],['00:30','01:45','a','Em Cima da Hora (samba)'],['01:45','02:30','a','DJ Sarkis'],['02:30','03:45','a','Em Cima da Hora (pagode)'],['03:45','05:00','a','DJ Sarkis (eletrônico)'],
  ['21:00','23:00','f','Open food: antepasto Sobrallia'],['22:00','00:00','f','Open food: ilha de massas'],['01:00','02:00','f','Open food: ilha de risoto'],['02:00','03:00','f','Open food: lentilha da prosperidade'],['03:00','04:00','f','Open food: lanche da madrugada'],
  ['00:00','00:30','v','VIRADA: fogos (6 a 8 min), abraços e brindes. Nada de pílula']],
  v:'Posicione a câmera para os fogos e o relógio. Combine com a outra equipe o mesmo plano.'},
 campeche:{nome:'Réveillon Campeche',it:[
  ['21:00','22:00','a','Warm-up, DJ Guile'],['22:00','23:15','a','Tentação (samba)'],['23:15','00:30','a','DJ Guile, virada'],['00:30','01:45','a','Tentação (pagode)'],['01:45','03:00','a','Sorriso Beats'],['03:00','04:00','a','DJ Tuca (Oculto)'],['04:00','05:00','a','Lange (eletrônico)'],
  ['21:00','01:00','f','Ilha de entradas'],['22:00','02:00','f','Ilha da sorte (lentilhas)'],['23:30','00:30','f','Doces'],['02:00','03:00','f','Ilha da energia'],['04:00','05:00','f','Café da madrugada'],
  ['00:00','00:30','v','VIRADA: fogos (3 min), abraços e brindes. Nada de pílula']],
  v:'Posicione o tripé dos fogos (baixo ruído), o relógio e os brindes. Combine com a outra equipe o mesmo plano.'},
 imagina:{nome:'Imagina na Praia',it:[
  ['21:00','22:00','a','DJ Mingal'],['22:00','23:00','a','DJ Lorac'],['23:00','00:20','a','DJ Romano (CO2)'],['00:20','01:15','a','DJ Sena (CO2)'],['01:15','02:15','a','DJ Vini (CO2)'],['02:15','03:15','a','DJ Maurício (CO2)'],['03:15','04:10','a','DJ Cenoura'],['04:10','05:00','a','DJ Brinquinho'],
  ['21:00','23:30','b','Bloco Acesso: chegada, Instax, pintura, banner'],['23:30','00:30','b','Bloco Virada: sete ondas, fogos, abraços e brindes'],['00:30','01:45','b','Bloco Marcas e patrocínios: foco total'],['01:45','04:00','b','Bloco Show dos DJs'],['04:00','05:00','b','Nascer do sol (se o tempo estiver bom)'],
  ['00:00','00:30','v','VIRADA: fogos, sete ondas, abraços e brindes']],
  v:'Prepare o plano da virada: sete ondas, fogos, abraços e brindes.'}
};
const FR={imagina:['Imagina na praia','Se réveillon já é bom, imagina na praia','2026 foi foda e eu tenho certeza que 2027 vai ser melhor ainda','Vem 2027']};
const KIND={a:'Atração',f:'Comida',b:'Bloco',v:'Virada'};
const slug=(location.pathname.match(/roteiros\/([^\/]+)/)||[])[1]||document.documentElement.dataset.slug||'';
const key=window.AGENDA_EVENT||(/baile/.test(slug)?'baile':/campeche/.test(slug)?'campeche':'imagina');
let cfg,items,sim=null,dis=new Set(),lastIds='',open=innerWidth>600,snz=0,popId='';
function load(k){cfg=EV[k];items=cfg.it.map(([a,b,t,n])=>({s:T(a),e:T(b),t,n,as:a,bs:b})).sort((x,y)=>x.s-y.s);dis.clear();lastIds=''}
load(key);
const fmt=m=>{const t=((m+21*60)%1440+1440)%1440;return String(Math.floor(t/60)).padStart(2,'0')+'h'+String(t%60).padStart(2,'0')};
const hm=a=>a.replace(':','h');
const mm=x=>{const a=Math.max(0,Math.ceil(x));return a>=60?Math.floor(a/60)+'h'+String(a%60).padStart(2,'0'):a+' min'};
const now=()=>sim!==null?sim:(Date.now()-Date.UTC(2027,0,1,0,0))/60000;
const css=`#ag{position:fixed;right:16px;bottom:16px;z-index:150;width:min(380px,calc(100vw - 24px));font:600 13px/1.35 Montserrat,system-ui,sans-serif;color:#f4ecd8;background:#101010;border:1px solid #3a3a3a;border-radius:20px;box-shadow:0 18px 50px rgba(0,0,0,.55);overflow:hidden}
#ag.urg{border-color:#ef431d;animation:agp 1.4s infinite}@keyframes agp{50%{box-shadow:0 0 0 4px rgba(239,67,29,.35),0 18px 50px rgba(0,0,0,.55)}}
#ag .h{display:flex;align-items:center;gap:10px;padding:10px 12px 10px 16px;cursor:pointer;background:#181818}
#ag .h b{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#a8a39a}
#ag .cl{margin-left:auto;font-weight:900;font-size:15px;letter-spacing:-.02em}
#ag .tg{border:0;background:#262626;color:#f4ecd8;width:28px;height:28px;border-radius:50%;font:900 14px system-ui;cursor:pointer}
#ag .b{padding:12px 14px 14px;display:grid;gap:10px;max-height:min(62vh,520px);overflow:auto}
#ag.c .b{display:none}
#ag .vr{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:12px 14px;border-radius:14px;background:#1c1c1c;border:1px solid #333}
#ag .vr small{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#a8a39a;font-weight:800}
#ag .vr strong{white-space:nowrap;font-size:26px;letter-spacing:-.04em;font-weight:900;font-variant-numeric:tabular-nums}
#ag .vr.hot{background:#ef431d;border-color:#ef431d;color:#101010}#ag .vr.hot small{color:#101010}
#ag .al{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:14px;background:#262014;border:1px solid #6b4a12}
#ag .al.u{background:#3d170b;border:2px solid #ef431d;padding:9px 11px}#ag .al.n{background:#ef431d;border-color:#ef431d;color:#101010}
#ag .al i{font-style:normal;font-weight:900;font-size:11px;letter-spacing:.1em;text-transform:uppercase;white-space:nowrap;padding-top:1px}
#ag .al p{margin:0;flex:1}#ag .al button{border:0;background:transparent;color:inherit;opacity:.6;font:900 16px system-ui;cursor:pointer;padding:0 2px}
#ag h5{margin:2px 0 0;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#a8a39a;font-weight:800}
#ag ul{margin:0;padding:0;list-style:none;display:grid;gap:4px}
#ag li{display:flex;gap:10px;font-weight:600}#ag li time{min-width:46px;font-weight:900;color:#ef431d}
#ag li.on{color:#f4ecd8}#ag li span{color:#a8a39a;font-size:11px;margin-left:auto;white-space:nowrap}
#ag .nt{border:1px dashed #555;background:transparent;color:#f4ecd8;border-radius:999px;padding:7px 12px;font:800 11px system-ui;cursor:pointer}#ag .nt.ok{border-style:solid;border-color:#3d7a48;color:#9ad7a3}#ag .nt:disabled{opacity:.55;cursor:default}
#ag .no{color:#a8a39a;margin:0}
#ag-pop{position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:160;width:min(440px,calc(100vw - 24px));padding:16px 18px;border-radius:20px;background:#f4ecd8;color:#101010;border:2px solid #ef431d;box-shadow:0 20px 60px rgba(0,0,0,.6);font:600 14px/1.4 Montserrat,system-ui,sans-serif;display:none;animation:agin .35s}#ag-pop.on{display:block}@keyframes agin{from{transform:translate(-50%,-30px);opacity:0}}
#ag-pop small{display:block;font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#ef431d;font-weight:900;margin-bottom:4px}#ag-pop strong{display:block;font-size:20px;line-height:1.15;letter-spacing:-.03em;font-weight:900}#ag-pop q{display:block;margin-top:8px;padding:8px 12px;border-radius:12px;background:#101010;color:#f4ecd8;quotes:none;font-weight:700}
#ag-pop .bt{display:flex;gap:8px;margin-top:12px}#ag-pop button{flex:1;border:0;border-radius:999px;padding:10px 12px;font:900 11px system-ui;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;background:#ef431d;color:#101010}#ag-pop button+button{background:#101010;color:#f4ecd8}
#ag .al button.go{flex:none;border:1px solid currentColor;border-radius:999px;padding:3px 10px;font:800 10px system-ui;letter-spacing:.06em;text-transform:uppercase;opacity:1;margin-top:6px;display:block}
@media(max-width:600px){#ag{right:8px;left:8px;bottom:8px;width:auto}}`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const NT=new Set();let sw=null;
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('/sw-agenda.js').then(r=>{sw=r}).catch(()=>{});
function show(tag,title,body,x){if(!('Notification' in window)||Notification.permission!=='granted')return;
  const o=Object.assign({body,tag,renotify:true,vibrate:[250,120,250],icon:'/assets/images/star.png',lang:'pt-BR'},x||{});
  try{if(sw&&sw.showNotification)sw.showNotification(title,o);else{const n=new Notification(title,o);n.onclick=()=>{window.focus();n.close()}}}catch(e){try{new Notification(title,{body})}catch(_){}}}
function notify(tag,title,body){if(NT.has(tag))return;NT.add(tag);show(tag,title,body)}
/* cronômetro da virada: notificação fixa que é atualizada a cada minuto (toca nos marcos 30/20/15/10/5/3/2/1) */
let lastCd=null;
function cdNotify(n){const vm=180-n;if(vm>30){lastCd=null;return}
  const min=vm>0?Math.ceil(vm):0;if(min===lastCd)return;lastCd=min;
  if(min===0){show('cd-virada',cfg.nome+' · É AGORA! Feliz 2027','Hora da virada. Grave os fogos, os abraços e os brindes.',{requireInteraction:false,vibrate:[400,150,400,150,800]});return}
  const key=[30,20,15,10,5,3,2,1].includes(min);
  show('cd-virada','Faltam '+min+(min===1?' minuto':' minutos')+' para a virada',cfg.v+' Agora são '+fmt(n)+' (Brasília).',{renotify:key,silent:!key,requireInteraction:true,vibrate:key?[250,120,250]:undefined})}
const pop=document.createElement('div');pop.id='ag-pop';pop.setAttribute('role','alert');document.body.appendChild(pop);
const el=document.createElement('aside');el.id='ag';el.setAttribute('aria-live','polite');document.body.appendChild(el);
pop.addEventListener('click',e=>{const a=e.target.dataset&&e.target.dataset.p;if(!a)return;if(a==='ok')dis.add(popId);else snz=now()+10;popId='';drawPop()});
el.addEventListener('click',e=>{const q=e.target.closest('[data-nt]');if(q){if(q.dataset.nt==='ask')Notification.requestPermission().then(()=>{draw();if(Notification.permission==='granted')notify('teste'+Date.now(),cfg.nome+' · Avisos ativados','Você vai receber os alertas de horário, a revisão das seções e a hora da fala.')});else (lastCd=null,notify('teste'+Date.now(),cfg.nome+' · Teste','Faltam '+Math.max(0,Math.ceil(180-now()))+' min para a virada. Horário de Brasília: '+fmt(now())));draw();return}if(e.target.closest('[data-go]')){const c=document.querySelector('.ck-chips')||document.body;c.scrollIntoView({behavior:'smooth',block:'start'});return}const d=e.target.closest('[data-x]');if(d){dis.add(d.dataset.x);draw();e.stopPropagation();return}if(e.target.closest('.h')){open=!open;draw()}});
function alerts(n){const o=[];items.forEach((it,i)=>{const id=i;
  if(it.t==='v'){const w=[5,10,15,30,60].find(w=>it.s-n>0&&it.s-n<=w);if(w)o.push({id:id+'v'+w,l:w<=10?'u':'w',tag:'Daqui '+mm(it.s-n),tx:'Virada às 00h. '+cfg.v})}
  else{const d=it.s-n;
   if(d>0&&d<=30)o.push({id:id+'s'+(d<=10?10:30),l:d<=10?'u':'w',tag:'Daqui '+mm(d),tx:(it.t==='a'?'Entra no palco: ':it.t==='b'?'Começa: ':'Abre: ')+it.n+' ('+hm(it.as)+')'});
   else if(d<=0&&d>-10)o.push({id:id+'n',l:'n',tag:'Agora',tx:it.n+' (começou às '+hm(it.as)+')'});
   const f=it.e-n;if(it.t==='f'&&f>0&&f<=20)o.push({id:id+'e',l:'u',tag:'Fecha em '+mm(f),tx:it.n+' encerra às '+hm(it.bs)+'. Última chance de gravar'})}});
  const k=Math.floor(n/30);if(n>=30&&n-k*30<10&&n<490&&!(n>=170&&n<190))o.push({id:'sec'+k,l:'w',tag:'A cada 30 min',tx:'Revise todas as seções do checklist: o que ainda falta gravar?',go:1});
  return o.sort((a,b)=>('unw'.indexOf(a.l)-'unw'.indexOf(b.l))||(/^\d+v/.test(a.id)?-1:/^\d+v/.test(b.id)?1:0))}
function nb(){if(!('Notification' in window))return '<button class="nt" disabled>Este navegador não mostra notificações</button>';const p=Notification.permission;
  return p==='granted'?'<button class="nt ok" data-nt="t">Avisos no celular ativados · testar</button>':p==='denied'?'<button class="nt" disabled>Avisos bloqueados: libere nas permissões do site</button>':'<button class="nt" data-nt="ask">Ativar avisos no celular</button>'}
function drawPop(){const n=now(),k=Math.floor((n-15)/30),r=n-15-k*30;const due=n>=15&&r<10&&n<490&&!(n>=170&&n<190);const id='fala'+k;
  if(due&&!dis.has(id)&&n>=snz){if(popId!==id){popId=id;notify(id+(snz>0?'s'+snz:''),cfg.nome+' · Hora da fala','Faça uma frase agora com alguém.');if(navigator.vibrate)try{navigator.vibrate([300,120,300,120,300])}catch(e){}}
   const f=FR[key];pop.innerHTML=`<small>Hora da fala · ${fmt(n)}</small><strong>Faça uma frase agora com alguém.</strong>${f?`<q>Frase do vídeo: “${f[((k%f.length)+f.length)%f.length]}”</q>`:''}<div class="bt"><button data-p="ok">Feito</button><button data-p="later">Daqui a 10 min</button></div>`;pop.classList.add('on')}
  else{pop.classList.remove('on');if(!due)popId=''}}
function draw(){drawPop();const n=now(),t0=-1e9;const vm=180-n;const als=alerts(n).filter(a=>!dis.has(a.id));
  const ids=als.map(a=>a.id).join();if(ids!==lastIds){if(als.some(a=>!lastIds.split(',').includes(a.id))&&navigator.vibrate)try{navigator.vibrate([200,100,200])}catch(e){}lastIds=ids}
  als.filter(a=>!/^\d+v/.test(a.id)).forEach(a=>notify(a.id,cfg.nome+' · '+a.tag,a.tx));cdNotify(n);
  const hot=vm>0&&vm<=30,over=vm<=0;
  const vtxt=over?(n<210?'FELIZ 2027!':'Já virou'):(vm>=60?Math.floor(vm/60)+'h '+String(Math.floor(vm%60)).padStart(2,'0')+'min':String(Math.floor(vm)).padStart(2,'0')+':'+String(Math.floor((vm%1)*60)).padStart(2,'0'));
  const cur=items.filter(i=>i.t==='a'&&i.s<=n&&n<i.e)[0],blk=items.filter(i=>i.t==='b'&&i.s<=n&&n<i.e)[0];
  const nxt=items.filter(i=>i.t!=='v'&&i.s>n).slice(0,5);
  const pre=n<0;const clock=pre?'Evento começa às 21h':fmt(n);
  el.className=(open?'':'c ')+(als.some(a=>a.l==='u'||a.l==='n')?'urg':'');
  el.innerHTML=`<div class="h"><b>${cfg.nome}</b><span class="cl">${open?clock:(als[0]?als[0].tag+': '+als[0].tx.slice(0,28)+(als[0].tx.length>28?'…':''):'Virada '+vtxt)}</span><button class="tg" aria-label="${open?'Recolher':'Abrir'} painel">${open?'–':'+'}</button></div>
  <div class="b">${nb()}<div class="vr${hot?' hot':''}"><small>${over?'Virada':'Faltam para a virada'}</small><strong>${vtxt}</strong></div>
  ${als.length?als.map(a=>`<div class="al ${a.l}"><i>${a.tag}</i><p>${a.tx}${a.go?'<button class="go" data-go="1">Ir às seções</button>':''}</p><button data-x="${a.id}" aria-label="Dispensar">×</button></div>`).join(''):'<p class="no">Sem alertas agora.</p>'}
  <h5>No ar agora</h5>${cur||blk?`<ul>${cur?`<li class="on"><time>${hm(cur.as)}</time>${cur.n}<span>até ${hm(cur.bs)}</span></li>`:''}${blk?`<li class="on"><time>${hm(blk.as)}</time>${blk.n}<span>até ${hm(blk.bs)}</span></li>`:''}</ul>`:'<p class="no">Nada em andamento.</p>'}
  <h5>Próximos horários</h5>${nxt.length?`<ul>${nxt.map(i=>`<li><time>${hm(i.as)}</time>${i.n}<span>${KIND[i.t]}</span></li>`).join('')}</ul>`:'<p class="no">Fim da programação.</p>'}</div>`}
window.AGENDA={set(v){sim=v;draw()},ev(k){load(k);draw()},data:()=>({EV,T})};
draw();setInterval(draw,1000);
})();
