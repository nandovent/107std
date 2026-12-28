// Cadastro de textos do teleprompter. Fica no branch "checklists" (não gera deploy).
// O repositório é público, então o arquivo é gravado criptografado (AES-256-GCM).
// A chave vem de TELEPROMPTER_KEY ou, se não houver, do GITHUB_TOKEN:
// trocar essa chave torna os textos já salvos ilegíveis.
import crypto from 'node:crypto';
const OWNER=process.env.GITHUB_OWNER||'nandovent';
const REPO=process.env.GITHUB_REPO||'107std';
const BRANCH='checklists';
const PATH='data/teleprompter/textos.enc.json';
const url=`https://api.github.com/repos/${OWNER}/${REPO}/contents/${PATH}`;
const headers=()=>({'Accept':'application/vnd.github+json','Authorization':`Bearer ${process.env.GITHUB_TOKEN}`,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'107std-teleprompter'});
const key=()=>crypto.createHash('sha256').update(`teleprompter:${process.env.TELEPROMPTER_KEY||process.env.GITHUB_TOKEN}`).digest();
export function seal(list){
  const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key(),iv);
  const data=Buffer.concat([c.update(JSON.stringify(list),'utf8'),c.final()]);
  return JSON.stringify({iv:iv.toString('base64'),tag:c.getAuthTag().toString('base64'),data:data.toString('base64')});
}
export function open(raw){
  const o=JSON.parse(raw),d=crypto.createDecipheriv('aes-256-gcm',key(),Buffer.from(o.iv,'base64'));
  d.setAuthTag(Buffer.from(o.tag,'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(o.data,'base64')),d.final()]).toString('utf8'));
}
async function read(){
  const r=await fetch(`${url}?ref=${BRANCH}`,{headers:headers(),cache:'no-store'});
  if(r.status===404)return{sha:null,list:[]};
  if(!r.ok)throw new Error(`GitHub GET ${r.status}`);
  const d=await r.json();
  return{sha:d.sha,list:open(Buffer.from(d.content,'base64').toString('utf8'))};
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(!process.env.ADMIN_PASSWORD||req.headers['x-admin-password']!==process.env.ADMIN_PASSWORD)return res.status(401).json({error:'Senha inválida.'});
  if(!process.env.GITHUB_TOKEN)return res.status(500).json({error:'GITHUB_TOKEN não configurado.'});
  if(req.method!=='GET'&&req.method!=='POST')return res.status(405).json({error:'Método não permitido.'});
  try{
    for(let attempt=0;attempt<5;attempt++){
      const {sha,list}=await read();
      if(req.method==='GET')return res.status(200).json({textos:list});
      const body=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
      const id=String(body.id||'').slice(0,40);
      let next;
      if(body.op==='save'){
        const texto=String(body.texto||'').trim().slice(0,30000);
        if(!id||!texto)return res.status(400).json({error:'Texto vazio.'});
        const titulo=String(body.titulo||'').trim().slice(0,80)||texto.split('\n')[0].slice(0,50);
        next=[{id,titulo,texto,atualizado:new Date().toISOString()},...list.filter(t=>t.id!==id)];
        if(next.length>200)return res.status(400).json({error:'Limite de 200 textos.'});
      }else if(body.op==='delete')next=list.filter(t=>t.id!==id);
      else return res.status(400).json({error:'Ação inválida.'});
      const payload={message:'Teleprompter: textos',branch:BRANCH,content:Buffer.from(seal(next)).toString('base64')};
      if(sha)payload.sha=sha;
      const put=await fetch(url,{method:'PUT',headers:{...headers(),'Content-Type':'application/json'},body:JSON.stringify(payload)});
      if(put.ok)return res.status(200).json({textos:next});
      if(put.status!==409&&put.status!==422)throw new Error(`GitHub PUT ${put.status}`);
      await new Promise(ok=>setTimeout(ok,250*(attempt+1)));
    }
    return res.status(409).json({error:'Tente salvar de novo.'});
  }catch(e){console.error(e);return res.status(500).json({error:'Não foi possível acessar os textos.'})}
}
