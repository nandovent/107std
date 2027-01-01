// Checklist compartilhado dos roteiros. O estado fica no branch "checklists",
// que não gera deploy (ver vercel.json). A lista inicial vem de roteiros/<slug>/checklist.json.
const OWNER=process.env.GITHUB_OWNER||'nandovent';
const REPO=process.env.GITHUB_REPO||'107std';
const BRANCH=process.env.GITHUB_BRANCH||'main';
const STATE_BRANCH='checklists';
const headers=()=>({'Accept':'application/vnd.github+json','Authorization':`Bearer ${process.env.GITHUB_TOKEN}`,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'107std-checklist'});
const fileUrl=path=>`https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}`;
async function read(path,ref){
  const r=await fetch(`${fileUrl(path)}?ref=${ref}`,{headers:headers(),cache:'no-store'});
  if(r.status===404)return null;if(!r.ok)throw new Error(`GitHub GET ${r.status}`);
  const d=await r.json();return{sha:d.sha,data:JSON.parse(Buffer.from(d.content,'base64').toString('utf8'))};
}
function apply(state,body){
  if(body.op==='toggle'){const item=state.items.find(i=>i.id===body.id);if(item)item.done=Boolean(body.done)}
  else if(body.op==='setText'){const item=state.items.find(i=>i.id===body.id);if(!item||!item.editable)return false;item.text=String(body.text||'').trim().slice(0,80)}
  else if(body.op==='remove'){
    state.items=state.items.filter(i=>i.id!==body.id);
    // quem saiu da lista deixa de estar escalado nos roteiros
    if(state.assign)for(const k of Object.keys(state.assign))if(state.assign[k].who===body.id)state.assign[k].who='';
  }
  // roteiros com "quem grava" (opcional): state.codes lista os códigos válidos
  else if(body.op==='assignMany'){
    const pairs=Array.isArray(body.pairs)?body.pairs.slice(0,200):[];
    if(!Array.isArray(state.codes)||!pairs.length)return false;
    const people=new Set(state.items.filter(i=>i.group===state.peopleGroup).map(i=>i.id));
    state.assign=state.assign||{};
    for(const [code,who] of pairs){
      if(!state.codes.includes(String(code))||(who&&!people.has(String(who))))return false;
      const cur=state.assign[code]||{who:'',done:false};cur.who=String(who||'');state.assign[code]=cur;
    }
  }
  else if(body.op==='assign'||body.op==='mark'){
    const code=String(body.code||'');
    if(!Array.isArray(state.codes)||!state.codes.includes(code))return false;
    state.assign=state.assign||{};
    const cur=state.assign[code]||{who:'',done:false};
    if(body.op==='assign'){
      const who=String(body.who||'');
      if(who&&!state.items.some(i=>i.id===who&&i.group===state.peopleGroup))return false;
      cur.who=who;
    }else cur.done=Boolean(body.done);
    state.assign[code]=cur;
  }
  else if(body.op==='add'){
    const text=String(body.text||'').trim().slice(0,280);
    if(!text||!state.groups.includes(body.group)||state.items.length>=300)return false;
    state.items.push({id:`a${Date.now().toString(36)}${Math.random().toString(36).slice(2,6)}`,group:body.group,text,done:false});
  }else if(body.op==='markMany'){
    const pairs=Array.isArray(body.pairs)?body.pairs.slice(0,300):[];
    if(!Array.isArray(state.codes)||!pairs.length)return false;
    state.assign=state.assign||{};
    for(const [code,done] of pairs){
      if(!state.codes.includes(String(code)))return false;
      const cur=state.assign[code]||{who:'',done:false};cur.done=Boolean(done);state.assign[code]=cur;
    }
  }else if(body.op==='flagMany'){
    // fala: 'done' (gravada), 'discard' (descartada) ou '' (pendente); uma exclui a outra
    const pairs=Array.isArray(body.pairs)?body.pairs.slice(0,300):[];
    if(!Array.isArray(state.codes)||!pairs.length)return false;
    state.assign=state.assign||{};
    for(const [code,flag] of pairs){
      if(!state.codes.includes(String(code))||!['done','discard',''].includes(flag))return false;
      const cur=state.assign[code]||{who:'',done:false};cur.done=flag==='done';cur.discard=flag==='discard';state.assign[code]=cur;
    }
  }else if(body.op==='addExtra'){
    // roteiro extra criado no set: vira código X<n> com falas X<n>·1, X<n>·2…
    if(!Array.isArray(state.codes))return false;
    const nome=String(body.nome||'').trim().slice(0,80);
    const linhas=(Array.isArray(body.linhas)?body.linhas:[]).map(t=>String(t||'').trim().slice(0,200)).filter(Boolean).slice(0,30);
    if(!nome||!linhas.length)return false;
    state.extras=state.extras||[];
    if(state.extras.length>=40)return false;
    let n=state.extras.length+1;while(state.codes.includes('X'+n))n++;
    const id='X'+n;
    state.extras.push({cod:id,nome,linhas});
    state.codes.push(id,...linhas.map((_,i)=>`${id}·${i+1}`));
    const who=String(body.who||'');
    state.assign=state.assign||{};
    if(who&&state.items.some(i=>i.id===who&&i.group===state.peopleGroup))state.assign[id]={who,done:false};
  }else if(body.op==='removeExtra'){
    const id=String(body.cod||'');
    if(!state.extras||!state.extras.some(x=>x.cod===id))return false;
    state.extras=state.extras.filter(x=>x.cod!==id);
    state.codes=state.codes.filter(c=>c!==id&&!c.startsWith(id+'·'));
    if(state.assign)for(const k of Object.keys(state.assign))if(k===id||k.startsWith(id+'·'))delete state.assign[k];
  }else if(body.op==='resetGroup'){
    // apaga todos os itens de um grupo (ex.: feedbacks)
    if(!state.groups.includes(body.group))return false;
    state.items=state.items.filter(i=>i.group!==body.group);
  }else if(body.op==='reset'&&body.scope==='escala'){
    // limpa quem grava, quem fala e o que foi marcado como gravado; mantém o elenco
    if(!state.assign)return false;state.assign={};
  }else if(body.op==='addMany'){
    const texts=(Array.isArray(body.texts)?body.texts:[]).map(t=>String(t||'').trim().slice(0,280)).filter(Boolean).slice(0,50);
    if(!texts.length||!state.groups.includes(body.group)||state.items.length+texts.length>300)return false;
    texts.forEach((text,n)=>state.items.push({id:`a${Date.now().toString(36)}${n}${Math.random().toString(36).slice(2,6)}`,group:body.group,text,done:false}));
  }else if(body.op==='note'){
    // descrição livre por cena (chave = id da cena). Fica em state.notes, separada das marcações.
    const id=String(body.id||'');if(!/^[A-Za-z0-9_:.-]{1,100}$/.test(id))return false;
    if(!state.notes||typeof state.notes!=='object')state.notes={};
    const text=String(body.text||'').trim().slice(0,600);
    if(text)state.notes[id]=text;else delete state.notes[id];
  }else return false;
  return true;
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.headers['x-roteiro-senha']!=='107')return res.status(401).json({error:'Senha inválida.'});
  const slug=String(req.query?.slug||'');
  if(!/^[a-z0-9-]{3,80}$/.test(slug))return res.status(400).json({error:'Roteiro inválido.'});
  if(!process.env.GITHUB_TOKEN)return res.status(500).json({error:'GITHUB_TOKEN não configurado.'});
  const path=`data/checklists/${slug}.json`;
  try{
    // até 5 tentativas: se duas pessoas salvam juntas, relê e reaplica a mudança
    for(let attempt=0;attempt<5;attempt++){
      const saved=await read(path,STATE_BRANCH);
      const tpl=await read(`roteiros/${slug}/checklist.json`,BRANCH);
      const base=saved||tpl;
      if(!base)return res.status(404).json({error:'Roteiro não encontrado.'});
      // a página pode ganhar grupos ou roteiros novos depois de já ter dados salvos
      if(saved&&tpl){
        const d=base.data,t=tpl.data;
        for(const g of t.groups||[])if(!d.groups.includes(g))d.groups.push(g);
        if(t.placeholders)d.placeholders={...(d.placeholders||{}),...t.placeholders};
        if(t.codes)d.codes=[...new Set([...t.codes,...(d.codes||[])])];
        // roteiros com syncItems recebem também os itens novos da lista inicial (nunca apaga nem desmarca)
        if(t.syncItems)for(const it of t.items||[])if(!d.items.some(x=>x.id===it.id))d.items.push(JSON.parse(JSON.stringify(it)));
        if(t.peopleGroup)d.peopleGroup=t.peopleGroup;
        if(t.multi)d.multi=t.multi;
        if(t.codes&&!d.assign)d.assign={};
      }
      if(req.method==='GET')return res.status(200).json(base.data);
      if(req.method!=='POST')return res.status(405).json({error:'Método não permitido.'});
      const body=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
      if(body.op==='reset'&&body.scope==='tudo'){
        // volta à lista inicial do roteiro (apaga elenco, escala, marcações e itens adicionados)
        if(!tpl)return res.status(400).json({error:'Ação inválida.'});
        // grupos em body.keep (ex.: feedbacks) continuam como estavam
        const keep=new Set((Array.isArray(body.keep)?body.keep:[]).map(String));
        const kept=base.data.items.filter(i=>keep.has(i.group));
        base.data=JSON.parse(JSON.stringify(tpl.data));
        base.data.items=base.data.items.filter(i=>!keep.has(i.group)).concat(kept);
      }else if(!apply(base.data,body))return res.status(400).json({error:'Ação inválida.'});
      const payload={message:`Checklist ${slug}`,branch:STATE_BRANCH,content:Buffer.from(JSON.stringify(base.data,null,1)).toString('base64')};
      if(saved)payload.sha=saved.sha;
      const put=await fetch(fileUrl(path),{method:'PUT',headers:{...headers(),'Content-Type':'application/json'},body:JSON.stringify(payload)});
      if(put.ok)return res.status(200).json(base.data);
      if(put.status!==409&&put.status!==422)throw new Error(`GitHub PUT ${put.status}`);
      await new Promise(ok=>setTimeout(ok,250*(attempt+1)));
    }
    return res.status(409).json({error:'Muita gente salvando ao mesmo tempo.'});
  }catch(e){console.error(e);return res.status(500).json({error:'Não foi possível salvar o checklist.'})}
}
