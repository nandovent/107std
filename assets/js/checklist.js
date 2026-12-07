(()=>{
const box=document.getElementById('ck'),status=document.getElementById('ck-status');
const url='/api/checklist?slug='+box.dataset.slug;
let queue=Promise.resolve(),pending=0;
const el=(tag,props={},...kids)=>{const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n};
function render(data){
  const active=document.activeElement,keep=active&&active.dataset.group,typed={};
  box.querySelectorAll('input[data-group]').forEach(i=>typed[i.dataset.group]=i.value);
  box.replaceChildren(...data.groups.map(group=>{
    const rows=data.items.filter(i=>i.group===group).map(item=>{
      const check=el('input',{type:'checkbox',checked:item.done});
      check.onchange=()=>send({op:'toggle',id:item.id,done:check.checked});
      const del=el('button',{type:'button',textContent:'✕',title:'Remover'});
      del.onclick=()=>{if(confirm('Remover "'+item.text+'" para todos?'))send({op:'remove',id:item.id})};
      return el('div',{className:'ck-i'+(item.done?' done':'')},el('label',{},check,el('span',{textContent:item.text})),del);
    });
    const input=el('input',{placeholder:'+ Adicionar item',maxLength:120,value:typed[group]||''});input.dataset.group=group;
    const form=el('form',{},input);
    form.onsubmit=e=>{e.preventDefault();const text=input.value.trim();if(text){input.value='';send({op:'add',group,text})}};
    return el('div',{className:'ck-g'},el('h3',{textContent:group}),...rows,form);
  }));
  if(keep)box.querySelector('input[data-group="'+CSS.escape(keep)+'"]')?.focus();
}
async function call(body){
  const r=await fetch(url,{method:body?'POST':'GET',cache:'no-store',headers:{'x-roteiro-senha':'107','content-type':'application/json'},body:body&&JSON.stringify(body)});
  if(!r.ok)throw new Error(r.status);return r.json();
}
const ok=()=>status.textContent='Salvo para toda a equipe.';
function send(body){
  pending++;status.textContent='Salvando…';
  queue=queue.then(async()=>{
    try{const data=await call(body);pending--;if(!pending){render(data);ok()}}
    catch(e){pending--;status.textContent='Não salvou. Confira a internet e marque de novo.';try{render(await call())}catch(_){}}
  });
}
async function refresh(){
  if(pending||document.hidden)return;
  try{const data=await call();if(!pending){render(data);ok()}}catch(e){status.textContent='Sem conexão com o checklist.'}
}
refresh();setInterval(refresh,10000);document.addEventListener('visibilitychange',refresh);
})();
