// Briefing das propostas. Cada envio do cliente vira um arquivo novo em
// data/briefings/<slug>/<data-hora>.json. Por padrão fica no branch "checklists"
// deste repositório (não gera deploy). Para guardar em um repositório PRIVADO,
// defina BRIEFING_REPO ("dono/repo"), BRIEFING_TOKEN e, se quiser, BRIEFING_BRANCH.
const OWNER=process.env.GITHUB_OWNER||'nandovent';
const REPO=process.env.GITHUB_REPO||'107std';
const BRANCH=process.env.GITHUB_BRANCH||'main';
const [STORE_OWNER,STORE_REPO]=(process.env.BRIEFING_REPO||`${OWNER}/${REPO}`).split('/');
const STORE_BRANCH=process.env.BRIEFING_BRANCH||'checklists';
const FIELDS=['nome','local','cidade','videos','roteiro','fala','anuncios','anunciosDet','refs','prazo','invest','extra'];
const hdr=token=>({'Accept':'application/vnd.github+json','Authorization':`Bearer ${token}`,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'107std-briefing'});
const url=(owner,repo,path)=>`https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
function clean(input){
  const out={};
  for(const key of FIELDS)out[key]=String(input?.[key]??'').slice(0,key==='refs'||key==='extra'?2000:300);
  return out;
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({error:'Método não permitido.'});
  if(req.headers['x-roteiro-senha']!=='107')return res.status(401).json({error:'Senha inválida.'});
  const slug=String(req.query?.slug||'');
  if(!/^[a-z0-9-]{3,80}$/.test(slug))return res.status(400).json({error:'Proposta inválida.'});
  if(!process.env.GITHUB_TOKEN)return res.status(500).json({error:'GITHUB_TOKEN não configurado.'});
  const storeToken=process.env.BRIEFING_TOKEN||process.env.GITHUB_TOKEN;
  try{
    // só aceita briefing de uma proposta que existe
    const exists=await fetch(`${url(OWNER,REPO,`propostas/${slug}/index.html`)}?ref=${BRANCH}`,{headers:hdr(process.env.GITHUB_TOKEN),cache:'no-store'});
    if(exists.status===404)return res.status(404).json({error:'Proposta não encontrada.'});
    if(!exists.ok)throw new Error(`GitHub GET ${exists.status}`);
    const body=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
    const record={proposta:slug,enviadoEm:new Date().toISOString(),respostas:clean(body.answers)};
    const stamp=record.enviadoEm.replace(/[-:]/g,'').replace(/\..*/,'').replace('T','-');
    const path=`data/briefings/${slug}/${stamp}.json`;
    const put=await fetch(url(STORE_OWNER,STORE_REPO,path),{method:'PUT',headers:{...hdr(storeToken),'Content-Type':'application/json'},body:JSON.stringify({message:`Briefing ${slug}`,branch:STORE_BRANCH,content:Buffer.from(JSON.stringify(record,null,1)).toString('base64')})});
    if(!put.ok)throw new Error(`GitHub PUT ${put.status}`);
    return res.status(200).json({ok:true});
  }catch(e){console.error(e);return res.status(500).json({error:'Não foi possível enviar o briefing.'})}
}
