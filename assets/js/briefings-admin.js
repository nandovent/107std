const loginCard=document.querySelector('#login-card'),app=document.querySelector('#admin-app'),
  passwordInput=document.querySelector('#password'),loginBtn=document.querySelector('#login'),
  loginStatus=document.querySelector('#login-status'),statusEl=document.querySelector('#status'),
  listEl=document.querySelector('#list');
let password=sessionStorage.getItem('107_admin_password')||'';
const LABELS=[['nome','Nome e contato'],['local','Onde gravar'],['cidade','Cidade da gravação'],['videos','Vídeos e duração'],['roteiro','Roteiro'],['fala','Fala, locução e trilha'],['anuncios','Anúncios pagos'],['anunciosDet','Detalhes dos anúncios'],['refs','Referências'],['prazo','Data de lançamento e prazo'],['invest','Investimento previsto'],['extra','Observações']];
const setStatus=(m,t='')=>{statusEl.textContent=m;statusEl.className='status '+t};
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const when=iso=>{try{return new Date(iso).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})}catch(_){return iso}};
const api=async()=>{
  const r=await fetch('/api/briefings',{headers:{'x-admin-password':password},cache:'no-store'});
  const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Erro na API');return d;
};
const asText=item=>{
  let t=`Briefing · ${item.proposta}\nEnviado em ${when(item.enviadoEm)}\n\n`;
  LABELS.forEach(([k,l])=>{const v=(item.respostas||{})[k];if(v)t+=`${l}: ${v}\n`});return t;
};
function render(items){
  if(!items.length){listEl.innerHTML='<div class="bf-empty"><strong>Nenhum briefing recebido ainda.</strong></div>';return}
  listEl.innerHTML=items.map((item,i)=>{
    const r=item.respostas||{};
    const rows=LABELS.map(([k,l])=>r[k]?`<div class="bf-row"><b>${l}</b><span>${esc(r[k])}</span></div>`:`<div class="bf-row empty"><b>${l}</b><span>Não respondeu</span></div>`).join('');
    return `<article class="bf-card" data-i="${i}"><div class="bf-head"><strong>${esc(item.proposta)}</strong><small>Enviado em ${esc(when(item.enviadoEm))}</small></div><div class="bf-rows">${rows}</div><div class="bf-actions"><a href="/propostas/${encodeURIComponent(item.proposta)}/" target="_blank">Abrir proposta</a><button class="ghost copy" type="button">Copiar respostas</button></div></article>`;
  }).join('');
  listEl.querySelectorAll('.bf-card').forEach(card=>{
    const item=items[card.dataset.i],btn=card.querySelector('.copy');
    btn.onclick=async()=>{try{await navigator.clipboard.writeText(asText(item));const o=btn.textContent;btn.textContent='Copiado ✓';setTimeout(()=>btn.textContent=o,1600)}catch(_){window.prompt('Copie:',asText(item))}};
  });
}
const load=async()=>{
  setStatus('Carregando...');
  try{const items=await api();render(items);setStatus(`${items.length} briefing${items.length===1?'':'s'}.`,'ok')}
  catch(e){setStatus(e.message,'error');if(e.message.includes('Senha')){sessionStorage.removeItem('107_admin_password');app.hidden=true;loginCard.hidden=false}}
};
loginBtn.onclick=async()=>{password=passwordInput.value;loginStatus.textContent='Entrando...';try{await api();sessionStorage.setItem('107_admin_password',password);loginCard.hidden=true;app.hidden=false;loginStatus.textContent='';load()}catch(e){loginStatus.textContent=e.message;loginStatus.className='status error'}};
passwordInput.addEventListener('keydown',e=>{if(e.key==='Enter')loginBtn.click()});
document.querySelector('#reload').onclick=load;
if(password){loginCard.hidden=true;app.hidden=false;load()}
