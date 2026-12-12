// Briefing das propostas. As respostas do cliente ficam no branch "checklists",
// que não gera deploy (ver vercel.json), em data/briefings/<slug>.json.
const OWNER=process.env.GITHUB_OWNER||'nandovent';
const REPO=process.env.GITHUB_REPO||'107std';
const BRANCH=process.env.GITHUB_BRANCH||'main';
const STATE_BRANCH='checklists';
const FIELDS=['nome','local','cidade','videos','roteiro','fala','anuncios','anunciosDet','refs','prazo','invest','extra'];
const headers=()=>({'Accept':'application/vnd.github+json','Authorization':`Bearer ${process.env.GITHUB_TOKEN}`,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'107std-briefing'});
const fileUrl=path=>`https://api.github.com/repos/${OWNER}/${REPO}/contents/${path}`;
async function read(path,ref){
  const r=await fetch(`${fileUrl(path)}?ref=${ref}`,{headers:headers(),cache:'no-store'});
  if(r.status===404)return null;if(!r.ok)throw new Error(`GitHub GET ${r.status}`);
  const d=await r.json();return{sha:d.sha,data:d.content?Buffer.from(d.content,'base64').toString('utf8'):''};
}
function clean(input){
  const out={};
  for(const key of FIELDS)out[key]=String(input?.[key]??'').slice(0,key==='refs'||key==='extra'?2000:300);
  return out;
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.headers['x-roteiro-senha']!=='107')return res.status(401).json({error:'Senha inválida.'});
  const slug=String(req.query?.slug||'');
  if(!/^[a-z0-9-]{3,80}$/.test(slug))return res.status(400).json({error:'Proposta inválida.'});
  if(!process.env.GITHUB_TOKEN)return res.status(500).json({error:'GITHUB_TOKEN não configurado.'});
  const path=`data/briefings/${slug}.json`;
  try{
    // só aceita briefing de uma proposta que existe
    if(!await read(`propostas/${slug}/index.html`,BRANCH))return res.status(404).json({error:'Proposta não encontrada.'});
    if(req.method==='GET'){
      const saved=await read(path,STATE_BRANCH);
      return res.status(200).json(saved?JSON.parse(saved.data):{answers:{}});
    }
    if(req.method!=='POST')return res.status(405).json({error:'Método não permitido.'});
    const body=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
    const record={answers:clean(body.answers),updatedAt:new Date().toISOString()};
    for(let attempt=0;attempt<5;attempt++){
      const saved=await read(path,STATE_BRANCH);
      const payload={message:`Briefing ${slug}`,branch:STATE_BRANCH,content:Buffer.from(JSON.stringify(record,null,1)).toString('base64')};
      if(saved)payload.sha=saved.sha;
      const put=await fetch(fileUrl(path),{method:'PUT',headers:{...headers(),'Content-Type':'application/json'},body:JSON.stringify(payload)});
      if(put.ok)return res.status(200).json(record);
      if(put.status!==409&&put.status!==422)throw new Error(`GitHub PUT ${put.status}`);
      await new Promise(ok=>setTimeout(ok,250*(attempt+1)));
    }
    return res.status(409).json({error:'Muita gente salvando ao mesmo tempo.'});
  }catch(e){console.error(e);return res.status(500).json({error:'Não foi possível salvar o briefing.'})}
}
