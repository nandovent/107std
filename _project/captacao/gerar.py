#!/usr/bin/env python3
"""Gera uma página de captação (roteiro de gravação) no visual da 107.

Uso:  python3 _project/captacao/gerar.py _project/captacao/<producao>.json

Cria roteiros/<slug>/index.html e roteiros/<slug>/checklist.json.
Visual em assets/css/captacao.css; funcionamento em assets/js/captacao.js;
dados salvos pelo api/checklist.js (elenco, quem grava, gravado, equipamento, feedbacks).
O checklist.json só é a lista inicial: depois que alguém usa a página, o estado fica no
branch "checklists". Grupos e roteiros novos adicionados aqui entram sem apagar o que foi salvo.
"""
import sys, json, os, re, html as H
from datetime import datetime
from zoneinfo import ZoneInfo

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
cfg = json.load(open(sys.argv[1]))
e = H.escape
SLUG = cfg['slug']; PATH = f'/roteiros/{SLUG}/'
ELENCO = cfg.get('elenco', 'Elenco'); FEEDBACK = 'Feedbacks'; EQUIP = 'Equipamento'
ATUALIZADO = datetime.now(ZoneInfo('America/Sao_Paulo')).strftime('%d/%m/%Y às %Hh%M')
try:
    V = re.search(r'site\.css\?v=(\d+)', open(os.path.join(ROOT, 'index.html')).read()).group(1)
except Exception:
    V = '21'
CTA = cfg.get('cta', '')
POS = cfg['posicoes']          # [código, nome, quadro, posição, luz]
ROT = cfg['roteiros']          # {cod, nome, pos, linhas, cta, vozes?}
for r in ROT:
    r['todas'] = list(r['linhas']) + ([CTA] if r.get('cta') and CTA else [])
ORDEM = [r['cod'] for p in POS for r in ROT if r['pos'] == p[0]]
anchor = lambda c: 'ch-' + re.sub(r'\W', '-', c)

def roteiro(r):
    cod = r['cod']
    if r.get('vozes'):
        ctl = f'''<div class="ch-ctl vp-ctl">
            <p class="vp-note"><b>Várias vozes.</b> Cada linha com uma pessoa do elenco. Sorteia e ajusta à mão.</p>
            <button type="button" class="btn-mini" data-vozes-sortear>Sortear as falas</button>
            <label class="okd"><input type="checkbox" data-rot-mark="{e(cod)}"> Gravado <span class="prog" data-prog="{e(cod)}"></span></label>
          </div>'''
    else:
        ctl = f'''<div class="ch-ctl">
            <label class="who"><span>Quem grava</span><select data-assign="{e(cod)}" aria-label="Quem grava o roteiro {e(cod)}"><option value="">Ninguém ainda</option></select></label>
            <label class="okd"><input type="checkbox" data-rot-mark="{e(cod)}"> Gravado <span class="prog" data-prog="{e(cod)}"></span></label>
          </div>'''
    lis = []
    for i, l in enumerate(r['todas']):
        last = i == len(r['todas']) - 1
        pick = f'<select class="line-who" data-assign="{e(cod)}·{i+1}" aria-label="Quem fala a linha {e(cod)}·{i+1}"><option value="">Quem fala?</option></select>' if r.get('vozes') else ''
        lc = f'{e(cod)}·{i+1}'
        lis.append(f'<li class="ln{" cta-line" if last else ""}" data-line="{lc}"><div class="lk"><button type="button" class="lk-ok" data-line-flag="done" data-line="{lc}" aria-pressed="false" aria-label="Fala {lc} gravada"></button><button type="button" class="lk-x" data-line-flag="discard" data-line="{lc}" aria-pressed="false" aria-label="Fala {lc} descartada"></button></div><div class="lt"><span class="lc">{lc}</span><span class="tx">{e(l)}</span>{pick}</div></li>')
    return f'''
        <article class="ch" id="{anchor(cod)}" data-code="{e(cod)}" data-pos="{e(r['pos'])}">
          <header><span class="ch-cod">{e(cod)}</span><h3>{e(r['nome'])}</h3><span class="ch-set">Posição {e(r['pos'])}</span></header>
          {ctl}
          <ol class="falas">{''.join(lis)}</ol>
        </article>'''

def bloco(p):
    rs = [r for r in ROT if r['pos'] == p[0]]
    if not rs: return ''
    return f'''
    <div class="setup-block" id="setup-{p[0].lower()}">
      <div class="setup-head" data-reveal>
        <span class="setup-tag">Posição {e(p[0])}</span>
        <h3 class="h3">{e(p[1])}</h3>
        <p>{len(rs)} {"roteiro" if len(rs)==1 else "roteiros"} · {e(", ".join(r['cod'] for r in rs))}</p>
      </div>
      <div class="ch-grid">{''.join(roteiro(r) for r in rs)}
      </div>
    </div>'''

def cards(items, cls='mode'):
    return ''.join(f'\n        <div class="{cls}" data-reveal style="--d:{(i%4)*.06:.2f}s"><strong>{e(t)}</strong><p>{e(x)}</p></div>' for i, (t, x) in enumerate(items))

def steps(items):
    return ''.join(f'\n      <li><strong>{e(t)}</strong><p>{e(x)}</p></li>' for t, x in items)

pos_cards = ''.join(f'''
        <div class="mode setup-card" data-reveal style="--d:{i*.06:.2f}s">
          <span class="setup-tag">Posição {e(p[0])}</span>
          <strong>{e(p[1])}</strong>
          <p><b>Quadro:</b> {e(p[2])}</p>
          <p><b>Posição:</b> {e(p[3])}</p>
          <p><b>Luz:</b> {e(p[4])}</p>
          <p class="setup-list"><b>Roteiros:</b> {e(", ".join(r['cod'] for r in ROT if r['pos']==p[0]))}</p>
        </div>''' for i, p in enumerate(POS))

tit = cfg['titulo']
title_html = '<h1 class="title" aria-label="' + e(' '.join(tit)) + '">' + ''.join(
    f'<span class="line{" accent" if i==len(tit)-1 else ""}"><span style="--i:{i}">{e(t)}</span></span>' for i, t in enumerate(tit)) + '</h1>'
MAPS = f'https://www.google.com/maps/search/?api=1&amp;query={e(cfg["mapa"].replace(" ", "+"))}' if cfg.get('mapa') else ''
# o card "Local" abre o Google Maps quando o config tem "mapa"
fatos = ''.join(
    f'<a class="fact fact-link" href="{MAPS}" target="_blank" rel="noopener" aria-label="{e(b)}: abrir no Google Maps"><small>{e(a)}</small><b>{e(b)}</b><span class="fact-go">Abrir no Maps ↗</span></a>'
    if (MAPS and a.lower() == 'local') else f'<div class="fact"><small>{e(a)}</small><b>{e(b)}</b></div>'
    for a, b in cfg.get('fatos', []))
orig = f'<a class="btn ghost" href="{e(cfg["original"])}" target="_blank" rel="noopener">Roteiro original do cliente ↗</a>' if cfg.get('original') else ''
mapa = ''

cap = {'slug': SLUG, 'cta': CTA, 'peopleGroup': ELENCO, 'feedbackGroup': FEEDBACK, 'ordem': ORDEM,
       'exportHead': cfg.get('export_cabecalho', [cfg['nome'].upper() + ' · INSTRUÇÕES DE EDIÇÃO']),
       'regras': cfg.get('regras_export', []),
       'roteiros': [{'cod': r['cod'], 'nome': r['nome'], 'pos': r['pos'], 'linhas': r['todas'], 'vozes': bool(r.get('vozes'))} for r in ROT]}
cap_json = json.dumps(cap, ensure_ascii=False).replace('</', '<\\/')

page = f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#101010">
<meta name="format-detection" content="telephone=no">
<title>Captação — {e(cfg['nome'])} | 107 Studios</title>
<meta name="description" content="Roteiro de produção 107 Studios">
<link rel="canonical" href="https://107std.com{PATH}">
<meta name="robots" content="noindex,nofollow,noarchive,nosnippet">
<link rel="icon" href="/assets/images/star.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/site.css?v={V}">
<link rel="stylesheet" href="/assets/css/captacao.css?v=9">
<script>document.documentElement.classList.add('js')</script>
<script src="/assets/js/site.js?v={V}" defer></script>
<script>try{{if(sessionStorage.getItem('107-proposta')!=='ok')document.documentElement.classList.add('locked')}}catch(e){{document.documentElement.classList.add('locked')}}</script>
</head>
<body>

<div class="lock" role="dialog" aria-modal="true" aria-label="Acesso ao roteiro">
  <form class="lock-card" id="lock-form">
    <img src="/assets/images/logo-vertical-offwhite.png" alt="107 Studios">
    <h1>Captação · {e(cfg['nome'])}</h1>
    <p>Digite a senha enviada junto com o link.</p>
    <div class="lock-row"><input id="lock-pass" type="password" inputmode="numeric" autocomplete="off" aria-label="Senha" placeholder="Senha"><button class="btn" type="submit">Entrar</button></div>
    <div class="lock-error" id="lock-error" role="alert"></div>
  </form>
</div>
<script>
(()=>{{const f=document.getElementById('lock-form'),i=document.getElementById('lock-pass'),e=document.getElementById('lock-error');
if(!document.documentElement.classList.contains('locked'))return;
setTimeout(()=>i.focus(),50);
f.addEventListener('submit',ev=>{{ev.preventDefault();
if(i.value.trim()==='107'){{try{{sessionStorage.setItem('107-proposta','ok')}}catch(_){{}}
document.documentElement.classList.remove('locked');document.body.classList.remove('is-loaded');
requestAnimationFrame(()=>requestAnimationFrame(()=>document.body.classList.add('is-loaded')));scrollTo(0,0)}}
else{{e.textContent='Senha incorreta.';f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake');i.select()}}}})}})();
</script>
<header class="nav proposal-nav" data-nav><div class="nav-inner">
<a class="nav-logo" href="/" target="_blank" rel="noopener" aria-label="107 Studios"><img src="/assets/images/logo-vertical-offwhite.png" alt="107 Studios" width="86" height="44"></a>
<div class="nav-actions"><a class="btn ghost" href="#falas">Roteiros</a><a class="btn" href="#exportar">Exportar</a></div></div></header>

<main>
  <section class="wrap page-head">
    <span class="eyebrow" data-reveal>{e(cfg.get('eyebrow', 'Captação · Ordem do dia'))}</span>
    {title_html}
    <p class="lead" data-reveal style="--d:.5s">{e(cfg.get('lead', ''))}</p>
    <div class="facts four" data-reveal style="--d:.6s">{fatos}</div>
    {mapa}
    {f'<div class="cast-actions" data-reveal style="--d:.68s">{orig}</div>' if orig else ''}
    <p class="updated" data-reveal style="--d:.7s">Última atualização: {ATUALIZADO} (horário de Brasília)</p>
  </section>

  <!-- 01 ELENCO -->
  <section class="light rounded-top" id="elenco">
    <div class="wrap sec infl">
      <div class="section-head" data-reveal>
        <span class="eyebrow">01 · Elenco</span>
        <h2 class="h2">Quem grava hoje.</h2>
        <p class="lead">Um nome em cada campo (ou separados por vírgula) e toca em “Salvar todos”. Depois, “Sortear roteiros”: a página divide tudo entre o elenco, e dá pra trocar à mão em cada roteiro.</p>
      </div>
      <div class="ck-wrap" data-ck data-slug="{SLUG}" data-groups="{e(ELENCO)}"></div>
      <div class="cast-actions">
        <button type="button" class="btn" data-sortear>Sortear roteiros</button>
        <button type="button" class="btn ghost" data-reset="escala">Limpar escala</button>
        <button type="button" class="btn ghost" data-reset="tudo">Recomeçar do zero</button>
      </div>
      <div class="cast-note">
        <p><b>Recomeçar do zero</b> apaga elenco, escala, falas gravadas e checklist. Os feedbacks continuam (têm botão próprio na seção 09).</p>
        <p>Cada pessoa recebe roteiros seguidos na ordem das posições (menos troca de lugar do tripé). Os de várias vozes têm as falas divididas entre todos.</p>
      </div>
      <div class="loose-alert" id="loose-alert" hidden><p data-loose-text></p><button type="button" class="btn" data-fill-loose>Distribuir o que falta</button></div>
      <p class="ck-status" data-ck-status role="status">Carregando…</p>
    </div>
  </section>

  <!-- 02 POR PESSOA -->
  <section class="wrap sec" id="pessoas">
    <div class="section-head" data-reveal>
      <span class="eyebrow">02 · Por pessoa</span>
      <h2 class="h2">Quem grava o quê.</h2>
      <p class="lead">Toca no nome pra ver só os roteiros da pessoa, na ordem de gravação. Mudou na hora, todo mundo vê.</p>
    </div>
    <div class="people" id="people"><p class="ck-status">Carregando…</p></div>
  </section>

  <!-- 03 MÉTODO -->
  <section class="light rounded-top">
    <div class="wrap sec">
      <div class="section-head" data-reveal>
        <span class="eyebrow">03 · Como gravar rápido</span>
        <h2 class="h2">Uma pessoa por vez.</h2>
        <p class="lead">Ninguém precisa decorar: a gente fala, a pessoa repete, corta e vai pro próximo trecho.</p>
      </div>
      <ol class="method" data-reveal>{steps(cfg.get('metodo', []))}
      </ol>
      {f'<div class="cta-box" data-reveal><small>CTA · escrito no fim de cada roteiro pra ninguém esquecer</small><p>“{e(CTA)}”</p></div>' if CTA else ''}
    </div>
  </section>

  <!-- 04 POSIÇÕES -->
  <section class="wrap sec" id="setups">
    <div class="section-head" data-reveal>
      <span class="eyebrow">04 · Ângulos</span>
      <h2 class="h2">Uma câmera. {len(POS)} posições.</h2>
      <p class="lead">Cada roteiro tem uma posição sugerida, pra variar o feed. É sugestão: se a pessoa tiver poucos roteiros, grava tudo num lugar só.</p>
    </div>
    <div class="mode-grid">{pos_cards}
    </div>
  </section>

  <!-- 05 DICAS -->
  <section class="light rounded-top">
    <div class="wrap sec">
      <div class="section-head" data-reveal>
        <span class="eyebrow">05 · Luz e set</span>
        <h2 class="h2">{e(cfg.get('dicas_titulo', 'Dicas do set.'))}</h2>
        <p class="lead">{e(cfg.get('dicas_lead', ''))}</p>
      </div>
      <div class="sun">{cards(cfg.get('dicas', []))}
      </div>
    </div>
  </section>

  <!-- 06 EDIÇÃO -->
  <section class="wrap sec" id="edicao">
    <div class="section-head" data-reveal>
      <span class="eyebrow">06 · Pra edição</span>
      <h2 class="h2">Gravar já organizando.</h2>
      <p class="lead">Gravando por pessoa, os arquivos já chegam separados. Esses hábitos deixam a timeline pronta pra montar.</p>
    </div>
    <ol class="method" data-reveal>{steps(cfg.get('edicao', []))}
    </ol>
  </section>

  <!-- 07 ROTEIROS -->
  <section class="light rounded-top" id="falas">
    <div class="wrap sec">
      <div class="section-head" data-reveal>
        <span class="eyebrow">07 · Roteiros</span>
        <h2 class="h2">Linhas curtas. Uma por take.</h2>
        <p class="lead">Em cada fala: <b class="key-ok">azul</b> = gravada, <b class="key-x">vermelho</b> = descartada. O “Gravado” do roteiro marca todas as falas de uma vez.</p>
        <p class="filter-note" id="filter-note" hidden></p>
        {f'<div class="cast-actions">{orig}</div>' if orig else ''}
        <div class="jump">{''.join(f'<a class="chip" href="#setup-{p[0].lower()}">Posição {e(p[0])} · {e(p[1])}</a>' for p in POS if any(r['pos']==p[0] for r in ROT))}</div>
      </div>{''.join(bloco(p) for p in POS)}
      <div class="setup-block" id="setup-extra">
        <div class="setup-head"><span class="setup-tag">Extras</span><h3 class="h3">Roteiros extras</h3><p>Criados no set.</p></div>
        <div class="ch-grid" id="extras"></div>
      </div>
      <form class="extra-form" id="extra-form" autocomplete="off">
        <h3>+ Roteiro extra</h3>
        <p>Pra quando surgir uma chamada nova no set. Um trecho por linha, como nos outros.</p>
        <input name="nome" maxlength="80" placeholder="Nome do roteiro" aria-label="Nome do roteiro extra">
        <textarea name="linhas" rows="5" placeholder="Um trecho por linha&#10;Ex.: Bora pro Se Tu Dix?&#10;Dias 5 e 6 de fevereiro…" aria-label="Trechos do roteiro extra, um por linha"></textarea>
        <div class="extra-row">
          <select name="who" id="extra-who" aria-label="Quem grava o roteiro extra"><option value="">Quem grava?</option></select>
          {f'<label class="okd"><input type="checkbox" name="cta" checked> Incluir o CTA no fim</label>' if CTA else ''}
        </div>
        <button type="submit" class="btn">Adicionar roteiro extra</button>
      </form>
    </div>
  </section>

  <!-- 08 CHECKLIST -->
  <section class="wrap sec" id="checklist">
    <div class="section-head" data-reveal>
      <span class="eyebrow">08 · Checklist da equipe</span>
      <h2 class="h2">Marcou, todo mundo vê.</h2>
    </div>
    <div class="ck-wrap" data-ck data-slug="{SLUG}" data-groups="{EQUIP}"></div>
  </section>

  <!-- 09 FEEDBACKS -->
  <section class="light rounded-top" id="feedbacks">
    <div class="wrap sec fb">
      <div class="section-head" data-reveal>
        <span class="eyebrow">09 · Feedbacks do set</span>
        <h2 class="h2">O que melhorar.</h2>
        <p class="lead">Anota o que travou, o que funcionou e o que mudar na próxima. Vai junto na exportação.</p>
      </div>
      <div class="ck-wrap" data-ck data-slug="{SLUG}" data-groups="{FEEDBACK}"></div>
      <div class="cast-actions"><button type="button" class="btn ghost" data-reset="feedbacks">Apagar feedbacks</button></div>
    </div>
  </section>

  <!-- 10 EXPORTAR -->
  <section class="wrap sec page-end" id="exportar">
    <div class="section-head" data-reveal>
      <span class="eyebrow">10 · Exportar</span>
      <h2 class="h2">Instruções pra edição.</h2>
      <p class="lead">Quem falou cada linha, os roteiros de cada pessoa na ordem de gravação, o que ficou sem gravar e os feedbacks. Usa no fim do dia.</p>
    </div>
    <div class="export-row">
      <button type="button" class="btn" data-export="download">Baixar instruções (.txt)</button>
      <button type="button" class="btn ghost" data-export="copy">Copiar texto</button>
    </div>
    <textarea class="export-out" id="export-out" readonly hidden aria-label="Instruções de edição"></textarea>
    <p class="ck-status" data-ck-status role="status"></p>
  </section>
</main>

<footer class="footer">
  <span>© <span data-year>2026</span> 107 Studios</span>
  <span>Atualizado em {ATUALIZADO}</span>
  <a href="/" target="_blank" rel="noopener">107std.com</a>
</footer>
<script type="application/json" id="cap-data">{cap_json}</script>
<script src="/assets/js/captacao.js?v=5" defer></script>
<script src="/assets/js/checklist.js?v=4" defer></script>
</body>
</html>
'''
out = os.path.join(ROOT, 'roteiros', SLUG)
os.makedirs(out, exist_ok=True)
open(os.path.join(out, 'index.html'), 'w').write(page)

items = [{'id': f'i{n+1}', 'group': EQUIP, 'text': t, 'done': False} for n, t in enumerate(cfg.get('equipamento', []))]
codes = [r['cod'] for r in ROT] + [f"{r['cod']}·{i+1}" for r in ROT for i in range(len(r['todas']))]
state = {'groups': [ELENCO, EQUIP, FEEDBACK],
         'placeholders': {ELENCO: 'Nome', EQUIP: '+ Adicionar item', FEEDBACK: 'Anotar feedback (o que melhorar)'},
         'peopleGroup': ELENCO, 'multi': [ELENCO], 'codes': codes, 'assign': {}, 'items': items}
json.dump(state, open(os.path.join(out, 'checklist.json'), 'w'), ensure_ascii=False, indent=1)
print(PATH, len(page), 'bytes ·', len(ROT), 'roteiros ·', len(codes), 'códigos')
