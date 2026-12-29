// Controle por outro aparelho. As mensagens passam por servidores MQTT públicos
// (sem conta), criptografadas com uma chave tirada do código de conexão.
// Usa vários ao mesmo tempo (três na porta 443): se um falhar, os outros seguram.
(()=>{
const BROKERS=window.TP_BROKERS||['wss://public:public@public.cloud.shiftr.io','wss://demo@demo.tbmq.io/mqtt','wss://mqtt.eclipseprojects.io/mqtt','wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const rand=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>b.toString(16).padStart(2,'0')).join('');
const b64=u=>{let t='';for(let i=0;i<u.length;i+=0x8000)t+=String.fromCharCode(...u.subarray(i,i+0x8000));return btoa(t)};
const unb64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
function channel(code,side,onMsg){
  const enc=new TextEncoder(),seen=new Set(),clients=[];
  let key,base,closed=false,queue=Promise.resolve(),inbox=Promise.resolve();
  const ready=(async()=>{
    const m=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits']);
    const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode('107std-teleprompter'),iterations:150000,hash:'SHA-256'},m,384));
    base='107std/tp/'+Array.from(bits.slice(0,16),b=>b.toString(16).padStart(2,'0')).join('')+'/';
    key=await crypto.subtle.importKey('raw',bits.slice(16),'AES-GCM',false,['encrypt','decrypt']);
    if(closed)return;
    BROKERS.forEach(url=>{
      const c=mqtt.connect(url,{clientId:'107tp-'+rand(),reconnectPeriod:2000,connectTimeout:8000,keepalive:20});
      c.on('connect',()=>c.subscribe(base+side,{qos:1}));
      c.on('error',()=>{});
      c.on('message',(t,payload)=>{inbox=inbox.then(async()=>{
        const raw=unb64(payload.toString());
        const m=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12)},key,raw.slice(12))));
        if(closed||seen.has(m.n))return;
        seen.add(m.n);if(seen.size>800)seen.delete(seen.values().next().value);
        onMsg(m);
      }).catch(()=>{})});
      clients.push(c);
    });
  })();
  const online=()=>clients.some(c=>c.connected);
  return{online,
    send(msg,qos=1){queue=queue.then(async()=>{
      await ready;if(!online())return;
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const data=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify({...msg,n:rand()}))));
      const all=new Uint8Array(12+data.length);all.set(iv);all.set(data,12);
      const text=b64(all);
      clients.forEach(c=>c.connected&&c.publish(base+(side==='h'?'r':'h'),text,{qos}));
    }).catch(()=>{})},
    close(){closed=true;clients.forEach(c=>c.end(true))}
  };
}
const el=(h)=>{const d=document.createElement('div');d.innerHTML=h.trim();return d.firstChild};
document.head.append(el(`<style>
.sheet{position:fixed;inset:0;z-index:9;background:rgba(16,16,16,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:20px;text-align:center}
.sheet strong{font-size:10vw;white-space:nowrap;letter-spacing:.12em;color:#EF431D}
#rem{position:fixed;inset:0;z-index:8;background:#101010;display:flex;flex-direction:column;gap:10px;padding:10px}
#rem-area{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none}
#rem-box{position:relative;overflow:hidden;background:#000;border-radius:10px}
#rem-stage{position:absolute;left:0;top:0;overflow:hidden;transform-origin:0 0}
#rem-roll{position:absolute;left:0;right:0;top:0;white-space:pre-wrap;overflow-wrap:break-word;text-align:center;font-weight:700;line-height:1.4;transition:transform .22s linear}
#rem-dim,#rem-mark{position:absolute;pointer-events:none}
#rem-dim{inset:0}
#rem-mark{left:8px;top:35%;border:14px solid transparent;border-left-color:#EF431D}
#rem-return{position:fixed;z-index:7;bottom:max(14px,env(safe-area-inset-bottom));box-shadow:0 4px 20px #000;left:50%;transform:translateX(-50%);white-space:nowrap;background:#FCFAE3;color:#101010}
#rem-return[hidden]{display:none}
body:has(#play[style*="block"]) #rem-return{display:none}
#rem-count{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:800 20vh Montserrat;color:#EF431D}
</style>`));

// ---------- tablet: mostra o código e obedece ----------
let host=null,code='',sheet=null,docKey='',peerId='',peerSeen=0,tick=0,posKey='';
const sid=rand();
// o código é fixo por aparelho e a ligação volta sozinha depois de recarregar
const keep=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k)||'';localStorage.setItem(k,v)}catch(e){return''}};
code=keep('tp-code2');
const show=c=>c.slice(0,4)+'-'+c.slice(4);
const newCode=()=>{code=Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>ABC[b%ABC.length]).join('');keep('tp-code2',code)};
const closeSheet=()=>{sheet&&sheet.remove();sheet=null};
function showCode(){
  closeSheet();
  sheet=el(`<div class="sheet"><p>No aparelho que vai controlar, abra o Teleprompter, toque em <b>Controlar teleprompter</b> e digite:</p><strong></strong><p class="msg"></p><div class="row"><button id="renew">Gerar novo código</button><button id="close">Fechar</button></div></div>`);
  sheet.querySelector('#close').onclick=closeSheet;
  sheet.querySelector('#renew').onclick=()=>{newCode();host&&host.close();host=null;peerId='';peerSeen=0;ensureHost();update()};
  document.body.append(sheet);update();
}
const connected=()=>Date.now()-peerSeen<7000;
const update=()=>{if(sheet){sheet.querySelector('strong').textContent=show(code);sheet.querySelector('.msg').textContent=connected()?'Controle conectado.':host&&host.online()?'Aguardando o controle…':'Conectando à internet…'}};
function ensureHost(){
  if(!keep('tp-host')||host)return;
  if(!code)newCode();
  host=channel(code,'h',m=>{
    const fresh=!connected();
    peerSeen=Date.now();
    if(m.c==='hello'){if(m.id!==peerId||m.need){peerId=m.id;docKey=''}if(fresh)closeSheet();return}
    command(m);
  });
}
function startHost(){
  keep('tp-host','1');
  ensureHost();showCode();
}
const playing=()=>$('play').style.display==='block';
function load(m){
  const text=String(m.text||'').trim();
  if(!text)return;
  // não apaga o que estiver sendo editado e ainda não foi salvo no tablet
  if($('edit').hidden||snap()===saved){current=String(m.id||'');$('title').value=String(m.title||'');$('txt').value=text;saved=snap();$('del').hidden=!current}
  closeSheet();cancelCount();play(text);from='edit';
}
function command(m){
  if(!m)return;
  if(m.c==='load')return load(m);
  if(!playing())return;
  if(m.c==='toggle')toggle();
  else if(m.c==='restart'){pause();y=0;draw()}
  else if(m.c==='step'&&lim[m.k])step(m.k,m.d>0?Math.abs(lim.d[m.k]):-Math.abs(lim.d[m.k]));
  else if(m.c==='seek'&&isFinite(m.dy)){y+=m.dy;draw()}
}
lim.d={speed:2,font:4};
setInterval(()=>{
  update();tick++;
  if(!host||!connected())return;
  if(!playing()){if(tick%5===0)host.send({t:'idle',sid,s:tick},0);docKey='';return}
  const doc={t:'doc',text:roll.textContent,font:roll.style.fontSize,pad:roll.style.padding,w:stage.clientWidth,h:stage.clientHeight};
  const k=JSON.stringify(doc);
  if(k!==docKey){host.send({...doc,sid,s:tick});docKey=k;posKey=''}
  const pos={t:'pos',y,run,speed:S.speed,size:S.font,count:timer?$('count').textContent:''};
  const pk=JSON.stringify(pos);
  if(pk!==posKey||tick%5===0){host.send({...pos,sid,s:tick},0);posKey=pk}
},200);

// ---------- celular: cópia sem espelhamento + controles ----------
let link=null,view=null,doc=null,idle=false,last=keep('tp-last2'),seen=0,was=false,hostSid='',order=0;
const me=rand();
const q=s=>view.querySelector(s);
const send=m=>link&&link.send(m);
const status=t=>view&&(q('#rem-status').textContent=t);
function fit(){
  if(!view||!doc)return;
  const a=q('#rem-area'),k=Math.min(a.clientWidth/doc.w,a.clientHeight/doc.h),s=q('#rem-stage');
  Object.assign(q('#rem-box').style,{width:doc.w*k+'px',height:doc.h*k+'px'});
  Object.assign(s.style,{width:doc.w+'px',height:doc.h+'px',transform:'scale('+k+')'});
  view.k=k;
}
function receive(m){
  if(!view)return;
  seen=Date.now();
  if(m.sid!==hostSid){hostSid=m.sid;order=0}
  if(m.s<order)return;
  order=m.s;
  if(m.t==='idle'){idle=true;doc=null;q('#rem-box').style.display='none';status('Conectado. Abra um texto no teleprompter.');return}
  if(m.t==='doc'){idle=false;doc=m;const r=q('#rem-roll');r.textContent=m.text;r.style.fontSize=m.font;r.style.padding=m.pad;
    const f=parseFloat(m.font),top=m.h*0.35,end=top+f*1.4*2;
    q('#rem-dim').style.background='linear-gradient(transparent '+end+'px,rgba(0,0,0,.72) '+(end+f*0.7)+'px)';
    q('#rem-mark').style.marginTop=(f*0.7-14)+'px';
    q('#rem-box').style.display='';status('Conectado');fit()}
  if(m.t==='pos'){
    q('#rem-roll').style.transform='translate3d(0,'+(-m.y)+'px,0)';
    q('#rem-count').textContent=m.count;
    q('#rem-pp').textContent=m.run||m.count?'⏸ Pausar':'▶ Rodar';
    q('#rem-info').textContent='Veloc. '+m.speed+' · Fonte '+m.size;
  }
}
// home do teleprompter sem perder a conexão
const back=el('<button id="rem-return" hidden>📱 Voltar ao controle</button>');document.body.append(back);
function linked(){return!!link&&Date.now()-seen<6000}
function refresh(){$('totab').hidden=!linked();$('control').hidden=!back.hidden||linked();render()}
function goHome(){view.hidden=true;back.hidden=false;$('edit').hidden=true;$('home').hidden=false;refresh();sync()}
function showRemote(){back.hidden=true;view.hidden=false;fit()}
function sendText(id,title,text){
  if(!String(text).trim())return say('Cole ou digite um texto primeiro.');
  if(!linked())return say('Sem conexão com o teleprompter. Volte ao controle para reconectar.');
  link.send({c:'load',id,title,text});showRemote();
}
window.tpLinked=linked;window.tpSend=sendText;
back.onclick=showRemote;
$('totab').onclick=()=>sendText(current,$('title').value,$('txt').value);
const hello=()=>send({c:'hello',id:me,need:!doc&&!idle});
function connect(){
  link&&link.close();seen=0;doc=null;idle=false;hostSid='';
  link=channel(last,'r',receive);
  status('Conectando…');
}
function watch(){
  if(!view)return;
  const on=linked();
  if(on!==was){was=on;refresh()}
  if(on)status(idle?'Conectado. Abra um texto no teleprompter.':'Conectado');
  else status(link&&link.online()?'Procurando o teleprompter… confira o código e se a tela dele está acesa.':'Conectando à internet…');
}
function leave(){view&&view.remove();view=null;link&&link.close();link=doc=null;was=false;back.hidden=true;refresh()}
function openRemote(){
  view=el(`<div id="rem">
    <div class="row"><button id="rem-home">☰ Roteiros</button><span class="msg" id="rem-status"></span></div>
    <div id="rem-area"><div id="rem-box" style="display:none"><div id="rem-stage"><div id="rem-roll"></div><div id="rem-dim"></div><div id="rem-mark"></div></div><div id="rem-count"></div></div></div>
    <p class="msg" id="rem-info"></p>
    <div class="row"><button id="rem-restart">⏮ Início</button><button id="rem-pp" class="go">▶ Rodar</button></div>
    <div class="row"><button data-s="speed" data-d="-1">− Veloc.</button><button data-s="speed" data-d="1">+ Veloc.</button><button data-s="font" data-d="-1">A−</button><button data-s="font" data-d="1">A+</button></div>
    <div class="row"><button id="rem-leave">Desconectar</button></div>
  </div>`);
  document.body.append(view);
  q('#rem-pp').onclick=()=>send({c:'toggle'});
  q('#rem-restart').onclick=()=>send({c:'restart'});
  view.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>send({c:'step',k:b.dataset.s,d:+b.dataset.d}));
  q('#rem-leave').onclick=leave;
  q('#rem-home').onclick=goHome;
  // toque = roda/pausa; arrastar = reposiciona
  let p=null;const a=q('#rem-area'),box=q('#rem-box');
  a.onpointerdown=e=>{p={last:e.clientY,start:e.clientY,moved:false,onText:box.contains(e.target)};a.setPointerCapture(e.pointerId)};
  a.onpointermove=e=>{if(!p)return;if(Math.abs(e.clientY-p.start)>10)p.moved=true;if(p.moved){send({c:'seek',dy:(p.last-e.clientY)/(view.k||1)});p.last=e.clientY}};
  a.onpointerup=()=>{if(p&&!p.moved&&p.onText)send({c:'toggle'});p=null};
  a.onpointercancel=()=>p=null;
  connect();
}
function askCode(){
  const s=el(`<div class="sheet"><p>Digite o código que aparece no teleprompter</p><form class="row"><input maxlength="9" placeholder="XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="go">Conectar</button></form><p class="msg"></p><button>Voltar</button></div>`);
  s.querySelector('form').onsubmit=e=>{e.preventDefault();const v=s.querySelector('input').value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(v.length!==8){s.querySelector('.msg').textContent='O código tem 8 letras e números.';return}last=v;keep('tp-last2',v);s.remove();openRemote()};
  s.querySelector(':scope>button').onclick=()=>s.remove();
  s.querySelector('input').value=last?show(last):'';document.body.append(s);s.querySelector('input').focus();
}
addEventListener('resize',fit);
setInterval(()=>{watch();if(view&&!document.hidden)hello()},1500);
ensureHost();
$('phone').onclick=startHost;
$('control').onclick=askCode;
})();
