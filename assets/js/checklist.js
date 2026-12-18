(()=>{
// Checklist compartilhado dos roteiros.
// Uma página pode ter vários blocos: cada [data-ck] mostra os grupos listados em data-groups ("A|B").
// Um bloco sem data-groups mostra os grupos que nenhum outro bloco pegou.
// Páginas antigas (#ck e #ck-status) continuam funcionando.
const boxes=[...document.querySelectorAll('[data-ck]')];
if(!boxes.length){const old=document.getElementById('ck');if(old)boxes.push(old)}
if(!boxes.length)return;
const statuses=[...document.querySelectorAll('[data-ck-status]')];
if(!statuses.length){const old=document.getElementById('ck-status');if(old)statuses.push(old)}
const say=t=>statuses.forEach(s=>s.textContent=t);
const url='/api/checklist?slug='+boxes[0].dataset.slug;
const claimed=new Set(boxes.flatMap(b=>b.dataset.groups?b.dataset.groups.split('|'):[]));
let queue=Promise.resolve(),pending=0;
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
function render(data){
  const active=document.activeElement,keep=active&&active.dataset&&active.dataset.group,typed={};
  document.querySelectorAll('input[data-group]').forEach(i=>typed[i.dataset.group]=i.value);
  const ph=data.placeholders||{};
  boxes.forEach(box=>{
    const mine=box.dataset.groups?box.dataset.groups.split('|').filter(g=>data.groups.includes(g)):data.groups.filter(g=>!claimed.has(g));
    box.replaceChildren(...mine.map(group=>{
      const rows=data.items.filter(i=>i.group===group).map(item=>{
        const check=el('input',{type:'checkbox',checked:item.done});
        check.onchange=()=>send({op:'toggle',id:item.id,done:check.checked});
        const del=el('button',{type:'button',textContent:'✕',title:'Remover'});
        del.onclick=()=>{if(confirm('Remover "'+item.text+'" para todos?'))send({op:'remove',id:item.id})};
        return el('div',{className:'ck-i'+(item.done?' done':'')},el('label',{},check,el('span',{textContent:item.text})),del);
      });
      const input=el('input',{placeholder:ph[group]||'+ Adicionar item',maxLength:280,value:typed[group]||''});input.dataset.group=group;
      const form=el('form',{},input,el('button',{type:'submit',textContent:'Salvar',className:'ck-add'}));
      form.onsubmit=e=>{e.preventDefault();const text=input.value.trim();if(text){input.value='';send({op:'add',group,text})}};
      return el('div',{className:'ck-g'},el('h3',{textContent:group}),...rows,form);
    }));
  });
  if(keep)document.querySelector('input[data-group="'+CSS.escape(keep)+'"]')?.focus();
  document.dispatchEvent(new CustomEvent('ck:data',{detail:data}));
}
async function call(body){
  const r=await fetch(url,{method:body?'POST':'GET',cache:'no-store',headers:{'x-roteiro-senha':'107','content-type':'application/json'},body:body&&JSON.stringify(body)});
  if(!r.ok)throw new Error(r.status);return r.json();
}
const ok=()=>say('Salvo para toda a equipe.');
function send(body){
  pending++;say('Salvando…');
  queue=queue.then(async()=>{
    try{const data=await call(body);pending--;if(!pending){render(data);ok()}}
    catch(e){pending--;say('Não salvou. Confira a internet e tente de novo.');try{render(await call())}catch(_){}}
  });
}
async function refresh(){
  if(pending||document.hidden)return;
  if(document.activeElement&&document.activeElement.dataset&&document.activeElement.dataset.group&&document.activeElement.value)return;
  try{const data=await call();if(!pending){render(data);ok()}}catch(e){say('Sem conexão com o checklist.')}
}
window.ck={send};
refresh();setInterval(refresh,10000);document.addEventListener('visibilitychange',refresh);
})();
