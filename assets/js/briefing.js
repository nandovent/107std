(()=>{
const form=document.getElementById('briefing'); if(!form)return;
const status=document.getElementById('bf-status'),btn=document.getElementById('bf-save');
const url='/api/briefing?slug='+form.dataset.slug;
const names=['nome','local','cidade','videos','roteiro','fala','anuncios','anunciosDet','refs','prazo','invest','extra'];
const labels={nome:'Nome e contato',local:'Onde gravar',cidade:'Cidade da gravação',videos:'Vídeos e duração',roteiro:'Roteiro',fala:'Fala, locução e trilha',anuncios:'Anúncios pagos',anunciosDet:'Detalhes dos anúncios',refs:'Referências',prazo:'Data e prazo',invest:'Investimento previsto',extra:'Observações'};
let dirty=false;
const say=t=>status.textContent=t;
function read(){
  const o={};
  names.forEach(n=>{
    const els=form.elements[n]; if(!els)return;
    if(els.length&&els[0].type==='radio'){o[n]='';for(const r of els)if(r.checked)o[n]=r.value}
    else o[n]=els.value||'';
  });
  return o;
}
function fill(o){
  names.forEach(n=>{
    const els=form.elements[n]; if(!els||o[n]==null)return;
    if(els.length&&els[0].type==='radio'){for(const r of els)r.checked=(r.value===o[n])}
    else if(document.activeElement!==els)els.value=o[n];
  });
}
async function call(body){
  const r=await fetch(url,{method:body?'POST':'GET',cache:'no-store',headers:{'x-roteiro-senha':'107','content-type':'application/json'},body:body&&JSON.stringify(body)});
  if(!r.ok)throw new Error(r.status);return r.json();
}
form.addEventListener('input',()=>{dirty=true;say('')});
form.addEventListener('change',()=>{dirty=true});
form.addEventListener('submit',async e=>{
  e.preventDefault();btn.disabled=true;say('Salvando…');
  try{await call({answers:read()});dirty=false;say('Respostas salvas. Obrigado!')}
  catch(err){say('Não consegui salvar. Use “Copiar respostas” e envie por mensagem.')}
  btn.disabled=false;
});
document.getElementById('bf-copy').addEventListener('click',async()=>{
  const o=read();let t='Briefing · vídeo do livro\n';
  names.forEach(n=>{if(o[n])t+=labels[n]+': '+o[n]+'\n'});
  try{await navigator.clipboard.writeText(t);say('Copiado.')}catch(err){say('Não foi possível copiar. Selecione e copie os campos manualmente.')}
});
(async()=>{try{const d=await call();if(d&&d.answers&&!dirty)fill(d.answers)}catch(e){}})();
})();
