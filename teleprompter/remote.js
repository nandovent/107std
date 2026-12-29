// Controle pelo celular: conexão direta (WebRTC) entre os aparelhos.
// O servidor público do PeerJS só serve para um encontrar o outro pelo código.
(()=>{
const PREFIX='107std-tp-';
const make=id=>id?new Peer(id,window.TP_PEER||{}):new Peer(window.TP_PEER||{});
const el=(h)=>{const d=document.createElement('div');d.innerHTML=h.trim();return d.firstChild};
document.head.append(el(`<style>
.sheet{position:fixed;inset:0;z-index:9;background:rgba(16,16,16,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:20px;text-align:center}
.sheet strong{font-size:14vw;letter-spacing:.12em;color:#EF431D}
#rem{position:fixed;inset:0;z-index:8;background:#101010;display:flex;flex-direction:column;gap:10px;padding:10px}
#rem-area{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none}
#rem-box{position:relative;overflow:hidden;background:#000;border-radius:10px}
#rem-stage{position:absolute;left:0;top:0;overflow:hidden;transform-origin:0 0}
#rem-roll{position:absolute;left:0;right:0;top:0;white-space:pre-wrap;overflow-wrap:break-word;text-align:center;font-weight:700;line-height:1.4;transition:transform .12s linear}
#rem-dim,#rem-mark{position:absolute;pointer-events:none}
#rem-dim{inset:0}
#rem-mark{left:8px;top:35%;border:14px solid transparent;border-left-color:#EF431D}
#rem-return{position:fixed;z-index:7;bottom:max(14px,env(safe-area-inset-bottom));box-shadow:0 4px 20px #000;left:50%;transform:translateX(-50%);white-space:nowrap;background:#FCFAE3;color:#101010}
#rem-return[hidden]{display:none}
body:has(#play[style*="block"]) #rem-return{display:none}
#rem-count{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:800 20vh Montserrat;color:#EF431D}
</style>`));

// ---------- tablet: mostra o código e obedece ----------
let host=null,conn=null,code='',sheet=null,docKey='',tries=0,again=null;
// o código é fixo por aparelho e a ligação volta sozinha depois de recarregar
const keep=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k)||'';localStorage.setItem(k,v)}catch(e){return''}};
try{code=keep('tp-code')||sessionStorage.getItem('tp-code')||''}catch(e){}
const newCode=()=>{code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);keep('tp-code',code)};
const closeSheet=()=>{sheet&&sheet.remove();sheet=null};
function showCode(msg){
  closeSheet();
  sheet=el(`<div class="sheet"><p>No aparelho que vai controlar, abra o Teleprompter, toque em <b>Controlar teleprompter</b> e digite:</p><strong>${code}</strong><p class="msg">${msg}</p><button>Fechar</button></div>`);
  sheet.querySelector('button').onclick=closeSheet;document.body.append(sheet);
}
const hostText=()=>conn&&conn.open?'Controle conectado.':host&&host.open?'Aguardando o controle…':'Conectando…';
const update=msg=>{if(sheet){sheet.querySelector('strong').textContent=code;sheet.querySelector('.msg').textContent=msg||hostText()}};
function retryHost(ms){clearTimeout(again);again=setTimeout(ensureHost,ms)}
function ensureHost(){
  if(!keep('tp-host'))return;
  if(host&&!host.destroyed){if(host.disconnected)host.reconnect();return}
  const peer=host=make(PREFIX+code);
  peer.on('open',()=>{tries=0;update()});
  peer.on('connection',c=>{
    c.on('open',()=>{if(conn&&conn!==c)conn.close();conn=c;docKey='';closeSheet()});
    c.on('data',command);
  });
  peer.on('disconnected',()=>retryHost(1500));
  peer.on('error',e=>{
    if(peer!==host||(peer.open&&e.type!=='unavailable-id'))return;
    peer.destroy();host=null;
    // logo após recarregar o servidor ainda segura o código antigo: espera em vez de trocar
    if(e.type==='unavailable-id'&&++tries>30){tries=0;newCode()}
    update(e.type==='unavailable-id'?'Liberando o código, aguarde…':'Sem conexão. Tentando de novo…');
    retryHost(3000);
  });
}
function startHost(){
  if(!code)newCode();
  keep('tp-host','1');
  showCode(hostText());
  ensureHost();update();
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
  if(!conn||!conn.open)return;
  if(!playing()){conn.send({t:'idle'});docKey='';return}
  const doc={t:'doc',text:roll.textContent,font:roll.style.fontSize,pad:roll.style.padding,w:stage.clientWidth,h:stage.clientHeight};
  const k=JSON.stringify(doc);
  if(k!==docKey){conn.send(doc);docKey=k}
  conn.send({t:'pos',y,run,speed:S.speed,size:S.font,count:timer?$('count').textContent:''});
},100);

// ---------- celular: cópia sem espelhamento + controles ----------
let me=null,link=null,view=null,doc=null,last=keep('tp-last'),retry=null,seen=0;
const q=s=>view.querySelector(s);
const send=m=>link&&link.open&&link.send(m);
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
  if(m.t==='idle'){doc=null;q('#rem-box').style.display='none';status('Conectado. Abra um texto no teleprompter.');return}
  if(m.t==='doc'){doc=m;const r=q('#rem-roll');r.textContent=m.text;r.style.fontSize=m.font;r.style.padding=m.pad;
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
function linked(){return!!(link&&link.open)}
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
function connect(){
  clearTimeout(retry);
  if(!view)return;
  seen=Date.now();link=null;
  if(me)me.destroy();
  status('Conectando…');
  const peer=me=make();
  const again=t=>{if(!view||peer!==me)return;status(t);clearTimeout(retry);retry=setTimeout(connect,3000)};
  peer.on('open',()=>{
    link=peer.connect(PREFIX+last,{reliable:true});
    link.on('open',()=>{seen=Date.now();status('Conectado');refresh()});
    link.on('data',receive);
    link.on('close',()=>{again('Conexão perdida. Tentando de novo…');refresh()});
  });
  peer.on('error',e=>again(e.type==='peer-unavailable'?'Código não encontrado. Confira o número no teleprompter.':'Sem conexão. Tentando de novo…'));
}
function leave(){clearTimeout(retry);view&&view.remove();view=null;me&&me.destroy();me=link=doc=null;back.hidden=true;refresh()}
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
  const s=el(`<div class="sheet"><p>Digite o código que aparece no teleprompter</p><form class="row"><input inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="off"><button class="go">Conectar</button></form><button>Voltar</button></div>`);
  s.querySelector('form').onsubmit=e=>{e.preventDefault();const v=s.querySelector('input').value.replace(/\D/g,'');if(v.length!==6)return;last=v;keep('tp-last',v);s.remove();openRemote()};
  s.querySelector(':scope>button').onclick=()=>s.remove();
  s.querySelector('input').value=last;document.body.append(s);s.querySelector('input').focus();
}
addEventListener('resize',fit);
// se a ligação travar sem avisar, o celular refaz sozinho
setInterval(()=>{if(view&&!document.hidden&&Date.now()-seen>(linked()?6000:12000))connect()},1000);
// libera o código na hora ao recarregar ou fechar
addEventListener('pagehide',()=>{host&&host.destroy();host=null;me&&me.destroy()});
addEventListener('pageshow',ensureHost);
addEventListener('online',ensureHost);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)ensureHost()});
ensureHost();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&view&&!(link&&link.open))connect()});
$('phone').onclick=startHost;
$('control').onclick=askCode;
})();
