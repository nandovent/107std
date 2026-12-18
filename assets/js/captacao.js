(()=>{
// Páginas de captação: elenco, quem grava cada roteiro, vozes por linha, sorteio e exportação.
// O conteúdo vem do JSON #cap-data (gerado por _project/captacao/gerar.py).
// Os dados ficam no checklist compartilhado (api/checklist.js) via evento ck:data e window.ck.send.
const dataEl=document.getElementById('cap-data');if(!dataEl)return;
const CAP=JSON.parse(dataEl.textContent);
const R={};CAP.roteiros.forEach(r=>R[r.cod]=r);
let ORDER=CAP.ordem.slice();let extrasSig='';
const lineCode=(cod,i)=>cod+'·'+(i+1);
let st=null,filter='';
const FKEY='cap-filtro-'+CAP.slug;
try{filter=localStorage.getItem(FKEY)||''}catch(_){}
const $=(q,r=document)=>r.querySelector(q),$$=(q,r=document)=>[...r.querySelectorAll(q)];
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ppl=()=>st.items.filter(i=>i.group===CAP.peopleGroup);
const asg=c=>(st.assign&&st.assign[c])||{who:'',done:false};
// estado da fala: 'discard' (descartada), 'done' (gravada) ou '' (pendente)
const lineState=(c,i)=>{const a=asg(lineCode(c,i));return a.discard?'discard':a.done?'done':''};
const lineDone=(c,i)=>lineState(c,i)!=='';
const doneCount=c=>R[c].linhas.filter((_,i)=>lineDone(c,i)).length;
const rDone=c=>!!asg(c).done||doneCount(c)===R[c].linhas.length;
const send=b=>window.ck&&window.ck.send(b);
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function setFilter(f){filter=f;try{localStorage.setItem(FKEY,f)}catch(_){}render()}

// roteiros extras criados no set (state.extras): mesmo formato dos outros cards
function syncExtras(){
  const ex=(st&&st.extras)||[];
  Object.keys(R).forEach(k=>{if(R[k].extra&&!ex.some(x=>x.cod===k))delete R[k]});
  ex.forEach(x=>R[x.cod]={cod:x.cod,nome:x.nome,pos:'Extra',linhas:x.linhas,vozes:false,extra:true});
  ORDER=CAP.ordem.concat(ex.map(x=>x.cod));
  const sig=JSON.stringify(ex);if(sig===extrasSig)return;extrasSig=sig;
  const box=$('#extras');if(!box)return;
  box.innerHTML=ex.map(x=>`
        <article class="ch ch-extra" id="ch-${x.cod}" data-code="${esc(x.cod)}" data-pos="Extra">
          <header><span class="ch-cod">${esc(x.cod)}</span><h3>${esc(x.nome)}</h3><button type="button" class="ch-del" data-del-extra="${esc(x.cod)}" aria-label="Apagar roteiro extra">✕</button></header>
          <div class="ch-ctl">
            <label class="who"><span>Quem grava</span><select data-assign="${esc(x.cod)}" aria-label="Quem grava o roteiro ${esc(x.cod)}"><option value="">Ninguém ainda</option></select></label>
            <label class="okd"><input type="checkbox" data-rot-mark="${esc(x.cod)}"> Gravado <span class="prog" data-prog="${esc(x.cod)}"></span></label>
          </div>
          <ol class="falas">${x.linhas.map((l,i)=>{const lc=x.cod+'·'+(i+1),last=i===x.linhas.length-1&&CAP.cta&&l===CAP.cta;
            return `<li class="ln${last?' cta-line':''}" data-line="${esc(lc)}"><div class="lk"><button type="button" class="lk-ok" data-line-flag="done" data-line="${esc(lc)}" aria-pressed="false" aria-label="Fala ${esc(lc)} gravada"></button><button type="button" class="lk-x" data-line-flag="discard" data-line="${esc(lc)}" aria-pressed="false" aria-label="Fala ${esc(lc)} descartada"></button></div><div class="lt"><span class="lc">${esc(lc)}</span><span class="tx">${esc(l)}</span></div></li>`}).join('')}</ol>
        </article>`).join('');
  const blk=$('#setup-extra');if(blk)blk.classList.toggle('has-extras',ex.length>0);
}
// o que está sem pessoa: roteiros solo sem "quem grava" e falas de várias vozes sem "quem fala"
function looseItems(){
  const ids=new Set(ppl().map(p=>p.id)),who=c=>ids.has(asg(c).who)?asg(c).who:'';
  const out=[];
  ORDER.forEach(c=>{const r=R[c];if(r.vozes)r.linhas.forEach((_,i)=>{if(!who(lineCode(c,i)))out.push(lineCode(c,i))});else if(!who(c))out.push(c)});
  return out;
}
function fillLoose(){
  const people=ppl();if(!people.length){alert('Cadastra pelo menos um nome no elenco.');return}
  const ids=new Set(people.map(p=>p.id)),who=c=>ids.has(asg(c).who)?asg(c).who:'';
  const pairs=[];
  // roteiros solo: vai pra quem tem menos roteiros
  const load={};people.forEach(p=>load[p.id]=0);
  ORDER.filter(c=>!R[c].vozes).forEach(c=>{const w=who(c);if(w)load[w]++});
  ORDER.filter(c=>!R[c].vozes&&!who(c)).forEach(c=>{const m=Math.min(...Object.values(load));const pick=shuffle(Object.keys(load).filter(k=>load[k]===m))[0];load[pick]++;pairs.push([c,pick])});
  // falas de várias vozes: vai pra quem tem menos falas naquele roteiro
  ORDER.filter(c=>R[c].vozes).forEach(c=>{const l={};people.forEach(p=>l[p.id]=0);
    R[c].linhas.forEach((_,i)=>{const w=who(lineCode(c,i));if(w)l[w]++});
    R[c].linhas.forEach((_,i)=>{const lc=lineCode(c,i);if(who(lc))return;const m=Math.min(...Object.values(l));const pick=shuffle(Object.keys(l).filter(k=>l[k]===m))[0];l[pick]++;pairs.push([lc,pick])})});
  if(pairs.length)send({op:'assignMany',pairs});
}
function paintLine(li,v){
  li.classList.toggle('done',v==='done');li.classList.toggle('discard',v==='discard');
  const ok=$('.lk-ok',li),x=$('.lk-x',li);if(ok)ok.setAttribute('aria-pressed',v==='done');if(x)x.setAttribute('aria-pressed',v==='discard');
}
function render(){
  if(!st)return;
  syncExtras();
  const people=ppl(),ids=new Set(people.map(p=>p.id));
  const whoOf=c=>ids.has(asg(c).who)?asg(c).who:'';
  if(filter&&filter!=='none'&&!ids.has(filter))filter='';
  const want=filter==='none'?'':filter;
  // seletores (roteiro inteiro ou linha)
  $$('select[data-assign]').forEach(sel=>{
    if(document.activeElement===sel)return;
    const first=sel.classList.contains('line-who')?'Quem fala?':'Ninguém ainda';
    sel.innerHTML=`<option value="">${first}</option>`+people.map(p=>`<option value="${esc(p.id)}">${esc(p.text)}</option>`).join('');
    sel.value=whoOf(sel.dataset.assign);
  });
  $$('.ch').forEach(card=>{
    const r=R[card.dataset.code],chk=$('input[data-rot-mark]',card),done=rDone(r.cod),n=doneCount(r.cod);
    chk.checked=done;card.classList.toggle('is-done',done);
    const prog=$('[data-prog]',card);if(prog)prog.textContent=n?`${n}/${r.linhas.length}`:'';
    $$('li[data-line]',card).forEach((li,i)=>paintLine(li,lineState(r.cod,i)));
    if(r.vozes){
      const ws=r.linhas.map((_,i)=>whoOf(lineCode(r.cod,i)));
      card.hidden=filter?!ws.includes(want):false;
      $$('li[data-line]',card).forEach((li,i)=>{li.classList.toggle('mine',!!filter&&ws[i]===want);li.classList.toggle('other',!!filter&&ws[i]!==want)});
    }else card.hidden=filter?whoOf(r.cod)!==want:false;
  });
  $$('.setup-block').forEach(b=>b.hidden=$$('.ch',b).every(c=>c.hidden));
  document.body.classList.toggle('filtering',!!filter);
  const lo=looseItems(),al=$('#loose-alert');
  if(al){al.hidden=!people.length||!lo.length;
    if(lo.length){const nr=lo.filter(c=>!c.includes('·')).length,nf=lo.length-nr;
      $('[data-loose-text]',al).textContent=`Sem pessoa: ${[nr?nr+(nr===1?' roteiro':' roteiros'):'',nf?nf+(nf===1?' fala':' falas'):''].filter(Boolean).join(' e ')}. Tudo precisa ter alguém.`}}
  const note=$('#filter-note');
  if(note){
    if(filter){const name=filter==='none'?'sem pessoa':(people.find(p=>p.id===filter)||{}).text;
      note.hidden=false;note.innerHTML=`Mostrando só os roteiros ${filter==='none'?'':'de'} <span>${esc(name)}</span><button type="button">Ver todos</button>`;
      $('button',note).onclick=()=>setFilter('')}
    else note.hidden=true;
  }
  // painel por pessoa
  const lines=(r,id)=>r.linhas.map((_,i)=>whoOf(lineCode(r.cod,i))===id?i+1:0).filter(Boolean);
  const of=id=>ORDER.filter(c=>R[c].vozes?lines(R[c],id).length>0:whoOf(c)===id);
  const loose=of('');
  const item=(c,id)=>{const r=R[c];const extra=r.vozes?` · ${lines(r,id).length===r.linhas.length?'todas as linhas':'linhas '+lines(r,id).join(', ')}`:'';
    return `<li class="${rDone(c)?'done':''}"><a href="#ch-${c.replace(/\W/g,'-')}"><b>${esc(c)}</b>${esc(r.nome)}${esc(extra)}<i>Pos. ${esc(r.pos)}</i></a></li>`};
  const sub=list=>{const d=list.filter(c=>rDone(c)).length,pos=[...new Set(list.map(c=>R[c].pos))];return `${list.length} ${list.length===1?'roteiro':'roteiros'} · ${d} gravado${d===1?'':'s'}${pos.length?' · posições '+pos.join(', '):''}`};
  const card=(title,id)=>{const list=of(id);return `<div class="p-card"><h3>${esc(title)}</h3><p class="p-sub">${sub(list)}</p>${list.length?`<ol>${list.map(c=>item(c,id)).join('')}</ol>`:'<p class="p-empty">Nenhum roteiro escalado ainda.</p>'}</div>`};
  const chip=(id,label,n)=>`<button type="button" data-f="${esc(id)}" aria-pressed="${filter===id}">${esc(label)}<small>${n}</small></button>`;
  let cards;
  if(!people.length)cards='<p class="p-empty">Cadastra o elenco na seção 01 e toca em “Sortear roteiros”.</p>';
  else if(filter==='none')cards=card('Sem pessoa','');
  else if(filter)cards=card(people.find(x=>x.id===filter).text,filter);
  else cards=people.map(p=>card(p.text,p.id)).join('')+(loose.length?card('Sem pessoa',''):'');
  const box=$('#people');
  if(box){box.innerHTML=`<div class="chips">${chip('','Todos',ORDER.length)}${people.map(p=>chip(p.id,p.text,of(p.id).length)).join('')}${chip('none','Sem pessoa',loose.length)}</div><div class="p-grid">${cards}</div>`;
    $$('[data-f]',box).forEach(b=>b.onclick=()=>setFilter(b.dataset.f))}
}

// sorteio: roteiros solo em blocos seguidos por posição (menos troca de lugar do tripé),
// roteiros de várias vozes em rodízio embaralhado (todo mundo fala, ninguém fala muito mais)
function pairsFor(people,onlyVoices){
  const pairs=[],ids=people.map(p=>p.id);
  if(!onlyVoices){
    const solo=ORDER.filter(c=>!R[c].vozes),order=shuffle(ids),n=order.length;
    let k=0;order.forEach((id,i)=>{const size=Math.floor(solo.length/n)+(i<solo.length%n?1:0);solo.slice(k,k+size).forEach(c=>pairs.push([c,id]));k+=size});
  }
  ORDER.filter(c=>R[c].vozes).forEach(c=>{
    const deck=[];while(deck.length<R[c].linhas.length)deck.push(...shuffle(ids));
    R[c].linhas.forEach((_,i)=>pairs.push([lineCode(c,i),deck[i]]));
  });
  return pairs;
}
function sortear(onlyVoices){
  if(!st)return;const people=ppl();
  if(!people.length){alert('Cadastra pelo menos um nome no elenco.');return}
  if(onlyVoices&&people.length<2){alert('Cadastra pelo menos dois nomes pra dividir as falas.');return}
  const codes=onlyVoices?ORDER.filter(c=>R[c].vozes).flatMap(c=>R[c].linhas.map((_,i)=>lineCode(c,i))):st.codes||[];
  if(codes.some(c=>asg(c).who)&&!confirm(onlyVoices?'Sortear de novo quem fala cada linha?':'Sortear de novo todos os roteiros? A escala atual será trocada.'))return;
  send({op:'assignMany',pairs:pairsFor(people,onlyVoices)});
}

function exportText(){
  if(!st)return 'Carregando… tente de novo em alguns segundos.';
  const people=ppl(),ids=new Set(people.map(p=>p.id)),name=id=>(people.find(p=>p.id===id)||{}).text||'(sem pessoa)';
  const whoOf=c=>ids.has(asg(c).who)?asg(c).who:'';
  const disc=c=>R[c].linhas.map((_,i)=>lineState(c,i)==='discard'?i+1:0).filter(Boolean);
  const ok=c=>{const d=disc(c),dt=d.length?' · descartadas: '+d.join(', '):'';
    if(rDone(c))return 'gravado'+dt;const miss=R[c].linhas.map((_,i)=>lineDone(c,i)?0:i+1).filter(Boolean);
    return (miss.length===R[c].linhas.length?'NÃO GRAVADO':'FALTAM falas '+miss.join(', '))+dt};
  const now=new Date().toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
  const L=[...CAP.exportHead,'Exportado em '+now+' (horário de Brasília)',''];
  if(CAP.regras&&CAP.regras.length)L.push('REGRAS',...CAP.regras.map(r=>'- '+r),'');
  ORDER.filter(c=>R[c].vozes).forEach(c=>{
    const r=R[c];L.push(`${r.cod} · ${r.nome.toUpperCase()} · VÁRIAS VOZES · ${ok(c)}`);
    r.linhas.forEach((t,i)=>{const v=lineState(c,i);L.push(`${v==='done'?'✓':v==='discard'?'✕':'·'} ${lineCode(c,i).padEnd(7)} ${name(whoOf(lineCode(c,i))).padEnd(16)}  "${t}"${v==='discard'?'  (DESCARTADA)':v?'':'  (não gravada)'}`)});
    L.push('Legenda: ✓ gravada · ✕ descartada · · não gravada','');
  });
  L.push('POR PESSOA (ordem de gravação)');
  people.forEach(p=>{
    L.push('',p.text.toUpperCase()+(p.done?' · terminou':''));let any=false;
    ORDER.forEach(c=>{const r=R[c];
      if(r.vozes){const ls=r.linhas.map((_,i)=>whoOf(lineCode(c,i))===p.id?i+1:0).filter(Boolean);if(ls.length){any=true;L.push(`  ${c} · linhas ${ls.join(', ')}`)}}
      else if(whoOf(c)===p.id){any=true;L.push(`  ${c} · ${r.nome} · posição ${r.pos} · ${ok(c)}`)}});
    if(!any)L.push('  (nada escalado)');
  });
  const loose=ORDER.filter(c=>!R[c].vozes&&!whoOf(c));
  if(loose.length){L.push('','SEM PESSOA (não escalados)');loose.forEach(c=>L.push(`  ${c} · ${R[c].nome}`))}
  L.push('','POR ROTEIRO');
  ORDER.filter(c=>!R[c].vozes).forEach(c=>L.push(`  ${c} · ${R[c].nome} · ${name(whoOf(c))} · ${ok(c)}`));
  const fb=st.items.filter(i=>i.group===CAP.feedbackGroup);
  L.push('','FEEDBACKS DO SET');
  if(fb.length)fb.forEach(f=>L.push(`- ${f.text}${f.done?' (resolvido)':''}`));else L.push('(nenhum)');
  return L.join('\n');
}

document.addEventListener('ck:data',e=>{st=e.detail;render();fillExtraWho()});
function fillExtraWho(){
  const sel=$('#extra-who');if(!sel||document.activeElement===sel)return;const v=sel.value;
  sel.innerHTML='<option value="">Quem grava?</option>'+ppl().map(p=>`<option value="${esc(p.id)}">${esc(p.text)}</option>`).join('');sel.value=v;
}
document.addEventListener('submit',e=>{
  if(e.target.id!=='extra-form')return;e.preventDefault();
  const f=e.target,nome=f.nome.value.trim(),linhas=f.linhas.value.split('\n').map(t=>t.trim()).filter(Boolean);
  if(!nome||!linhas.length){alert('Dá um nome e escreve pelo menos um trecho (um por linha).');return}
  if(f.cta&&f.cta.checked&&CAP.cta)linhas.push(CAP.cta);
  send({op:'addExtra',nome,linhas,who:f.who.value});
  f.nome.value='';f.linhas.value='';
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.matches('select[data-assign]')){send({op:'assign',code:t.dataset.assign,who:t.value});t.blur()}
  else if(t.matches('input[data-rot-mark]')){
    // roteiro inteiro: marca ou desmarca todas as falas juntas
    const c=t.dataset.rotMark,v=t.checked;
    $$('li[data-line]',t.closest('.ch')).forEach(li=>{if(!li.classList.contains('discard'))li.classList.toggle('done',v)});
    send({op:'markMany',pairs:[[c,v],...R[c].linhas.map((_,i)=>[lineCode(c,i),v])]});
  }
});
document.addEventListener('click',e=>{
  const fb=e.target.closest('[data-line-flag]');
  if(fb){
    if(!st)return;
    const code=fb.dataset.line,li=fb.closest('li'),c=fb.closest('.ch').dataset.code,want=fb.dataset.lineFlag;
    const cur=li.classList.contains('discard')?'discard':li.classList.contains('done')?'done':'';
    const v=cur===want?'':want;
    paintLine(li,v);
    if(navigator.vibrate)try{navigator.vibrate(10)}catch(_){}
    const ops=[{op:'flagMany',pairs:[[code,v]]}];
    // todas as falas resolvidas (gravadas ou descartadas) marcam o roteiro; voltar uma pra pendente desmarca
    const others=R[c].linhas.every((_,i)=>lineCode(c,i)===code||lineDone(c,i));
    if(v&&others&&!asg(c).done)ops.push({op:'mark',code:c,done:true});
    if(!v&&asg(c).done)ops.push({op:'mark',code:c,done:false});
    ops.forEach(send);
    return;
  }
  if(e.target.closest('[data-fill-loose]')){fillLoose();return}
  const del=e.target.closest('[data-del-extra]');
  if(del){if(confirm('Apagar o roteiro extra '+del.dataset.delExtra+' para toda a equipe?'))send({op:'removeExtra',cod:del.dataset.delExtra});return}
  if(e.target.closest('[data-reset="feedbacks"]')){
    if(confirm('Apagar todos os feedbacks do set? Não dá pra desfazer.'))send({op:'resetGroup',group:CAP.feedbackGroup});
    return;
  }
  if(e.target.closest('[data-reset="escala"]')){
    if(confirm('Limpar a escala? Quem grava cada roteiro, quem fala cada linha e as falas marcadas como gravadas serão apagados para toda a equipe. O elenco continua.'))send({op:'reset',scope:'escala'});
  }
  else if(e.target.closest('[data-reset="tudo"]')){
    const ans=prompt('Recomeçar do zero apaga elenco, escala, falas gravadas e checklist para toda a equipe. Os feedbacks continuam. Não dá pra desfazer.\n\nDigite RESET para confirmar:');
    if(ans===null)return;
    if(ans.trim().toUpperCase()==='RESET'){try{localStorage.removeItem(FKEY)}catch(_){}filter='';send({op:'reset',scope:'tudo',keep:[CAP.feedbackGroup]})}
    else alert('Não apagou nada: a palavra não confere.');
  }
  else if(e.target.closest('[data-sortear]'))sortear(false);
  else if(e.target.closest('[data-vozes-sortear]'))sortear(true);
  else{const ex=e.target.closest('[data-export]');if(!ex)return;
    const out=$('#export-out');out.hidden=false;out.value=exportText();
    if(ex.dataset.export==='copy'){out.select();try{navigator.clipboard.writeText(out.value);ex.textContent='Copiado!';setTimeout(()=>ex.textContent='Copiar texto',2000)}catch(_){}}
    else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([out.value],{type:'text/plain;charset=utf-8'}));a.download=CAP.slug+'-instrucoes-edicao.txt';document.body.append(a);a.click();a.remove()}}
});
})();
