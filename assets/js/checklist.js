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
  const active=document.activeElement,keep=active&&active.dataset&&active.dataset.group?active.dataset.group+'|'+(active.dataset.idx||0):'',typed={},counts={};
  document.querySelectorAll('input[data-group]').forEach(i=>{typed[i.dataset.group+'|'+(i.dataset.idx||0)]=i.value;counts[i.dataset.group]=(counts[i.dataset.group]||0)+1});
  const ph=data.placeholders||{},multi=new Set(data.multi||[]);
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
      let form;
      if(multi.has(group)){
        // vários campos, um nome em cada; vírgula também separa. Salva tudo de uma vez.
        const n=Math.max(counts[group]||0,3);
        const fields=el('div',{className:'ck-multi'});
        const mk=i=>{const f=el('input',{placeholder:(ph[group]||'Nome')+' '+(i+1),maxLength:280,value:typed[group+'|'+i]||''});f.dataset.group=group;f.dataset.idx=i;return f};
        for(let i=0;i<n;i++)fields.append(mk(i));
        const more=el('button',{type:'button',textContent:'+ Mais um campo',className:'ck-more'});
        more.onclick=()=>{const f=mk(fields.children.length);fields.append(f);f.focus()};
        form=el('form',{className:'ck-form-multi'},fields,el('div',{className:'ck-multi-actions'},more,el('button',{type:'submit',textContent:'Salvar todos',className:'ck-add'})));
        form.onsubmit=e=>{e.preventDefault();
          const have=new Set(data.items.filter(i=>i.group===group).map(i=>i.text.toLowerCase()));
          const texts=[...fields.querySelectorAll('input')].flatMap(f=>f.value.split(/[,;\n]/)).map(t=>t.trim()).filter(t=>t&&!have.has(t.toLowerCase())&&(have.add(t.toLowerCase()),true));
          fields.querySelectorAll('input').forEach(f=>f.value='');
          if(texts.length)send({op:'addMany',group,texts});
        };
      }else{
        const input=el('input',{placeholder:ph[group]||'+ Adicionar item',maxLength:280,value:typed[group+'|0']||''});input.dataset.group=group;
        form=el('form',{},input,el('button',{type:'submit',textContent:'Salvar',className:'ck-add'}));
        form.onsubmit=e=>{e.preventDefault();const text=input.value.trim();if(text){input.value='';send({op:'add',group,text})}};
      }
      return el('div',{className:'ck-g'},el('h3',{textContent:group}),...rows,form);
    }));
  });
  if(keep){const [g,i]=keep.split('|');(document.querySelector('input[data-group="'+CSS.escape(g)+'"][data-idx="'+i+'"]')||document.querySelector('input[data-group="'+CSS.escape(g)+'"]'))?.focus()}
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
  if([...document.querySelectorAll('input[data-group]')].some(i=>i.value.trim()))return;
  try{const data=await call();if(!pending){render(data);ok()}}catch(e){say('Sem conexão com o checklist.')}
}
window.ck={send};
refresh();setInterval(refresh,10000);document.addEventListener('visibilitychange',refresh);
})();
