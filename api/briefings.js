// Lista os briefings enviados pelos clientes (painel admin).
// Lê de data/briefings/<proposta>/<data-hora>.json no mesmo lugar onde api/briefing.js grava.
const OWNER=process.env.GITHUB_OWNER||'nandovent';
const REPO=process.env.GITHUB_REPO||'107std';
const [STORE_OWNER,STORE_REPO]=(process.env.BRIEFING_REPO||`${OWNER}/${REPO}`).split('/');
const STORE_BRANCH=process.env.BRIEFING_BRANCH||'checklists';
const token=process.env.BRIEFING_TOKEN||process.env.GITHUB_TOKEN;
const hdr=()=>({'Accept':'application/vnd.github+json','Authorization':`Bearer ${token}`,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'107std-briefings'});
const api=path=>`https://api.github.com/repos/${STORE_OWNER}/${STORE_REPO}/contents/${path}?ref=${encodeURIComponent(STORE_BRANCH)}`;
async function get(path){
  const r=await fetch(api(path),{headers:hdr(),cache:'no-store'});
  if(r.status===404)return null;if(!r.ok)throw new Error(`GitHub GET ${r.status}`);
  return r.json();
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(!process.env.ADMIN_PASSWORD||req.headers['x-admin-password']!==process.env.ADMIN_PASSWORD)return res.status(401).json({error:'Senha inválida.'});
  if(!token)return res.status(500).json({error:'GITHUB_TOKEN não configurado.'});
  try{
    const dirs=(await get('data/briefings')||[]).filter(x=>x.type==='dir');
    const files=[];
    for(const dir of dirs){
      const list=(await get(`data/briefings/${dir.name}`)||[]).filter(x=>x.type==='file'&&x.name.endsWith('.json'));
      list.forEach(f=>files.push({slug:dir.name,name:f.name,path:f.path}));
    }
    files.sort((a,b)=>b.name.localeCompare(a.name));
    const out=[];
    for(const f of files.slice(0,100)){
      const d=await get(f.path);if(!d||!d.content)continue;
      try{out.push({...JSON.parse(Buffer.from(d.content,'base64').toString('utf8')),arquivo:f.path})}catch(_){}
    }
    return res.status(200).json(out);
  }catch(e){console.error(e);return res.status(500).json({error:'Não foi possível carregar os briefings.'})}
}
