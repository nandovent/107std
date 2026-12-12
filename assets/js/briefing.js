(()=>{
const form=document.getElementById('briefing'); if(!form)return;
const status=document.getElementById('bf-status'),btn=document.getElementById('bf-save');
const url='/api/briefing?slug='+form.dataset.slug;
const names=['nome','local','cidade','videos','roteiro','fala','anuncios','anunciosDet','refs','prazo','invest','extra'];
const labels={nome:'Nome e contato',local:'Onde gravar',cidade:'Cidade da gravação',videos:'Vídeos e duração',roteiro:'Roteiro',fala:'Fala, locução e trilha',anuncios:'Anúncios pagos',anunciosDet:'Detalhes dos anúncios',refs:'Referências',prazo:'Data e prazo',invest:'Investimento previsto',extra:'Observações'};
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
form.addEventListener('input',()=>say(''));
form.addEventListener('submit',async e=>{
  e.preventDefault();
  const answers=read();
  if(!Object.values(answers).some(v=>String(v).trim())){say('Preencha ao menos uma resposta para enviar.');return}
  btn.disabled=true;say('Enviando…');
  try{
    const r=await fetch(url,{method:'POST',cache:'no-store',headers:{'x-roteiro-senha':'107','content-type':'application/json'},body:JSON.stringify({answers})});
    if(!r.ok)throw new Error(r.status);
    form.reset();say('Respostas enviadas! Obrigado, a 107 Studios já recebeu e vai entrar em contato.');
  }catch(err){say('Não consegui enviar. Suas respostas continuam aqui: use “Copiar respostas” e mande por mensagem.')}
  btn.disabled=false;
});
document.getElementById('bf-copy').addEventListener('click',async()=>{
  const o=read();let t='Briefing · vídeo do livro\n';
  names.forEach(n=>{if(o[n])t+=labels[n]+': '+o[n]+'\n'});
  try{await navigator.clipboard.writeText(t);say('Copiado.')}catch(err){say('Não foi possível copiar. Selecione e copie os campos manualmente.')}
});
})();
