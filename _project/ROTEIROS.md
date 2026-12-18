# Roteiros / ordem do dia

- Página em `roteiros/<job-codigo>/index.html`, no visual do site, `noindex` e senha **107**.
- Checklist compartilhado: itens iniciais em `roteiros/<job-codigo>/checklist.json`; marcações no branch `checklists` (via `api/checklist.js`).
- A senha não é segurança real e o repositório é público: não colocar telefone, documento ou dado sensível.
- `assets/js/checklist.js` (v2): a página pode ter vários blocos `[data-ck data-slug=… data-groups="A|B"]`; bloco sem `data-groups` mostra os grupos restantes. Texto do campo por grupo em `"placeholders"` no checklist.json. Exemplo: campo de nomes dos influenciadores em `roteiros/se-tu-dix-2027-fah792/`.
- Escala por pessoa (opcional): no checklist.json, `"peopleGroup"` (grupo com os nomes), `"codes"` (códigos dos roteiros) e `"assign":{}`. A API aceita `assign` (quem grava) e `mark` (gravado); o checklist.js dispara o evento `ck:data` e expõe `window.ck.send`.

## Modelo de captação (influenciadores / falas curtas)

- Conteúdo de cada produção em `_project/captacao/<producao>.json` (títulos, fatos, posições de câmera, dicas, roteiros com linhas curtas, `"vozes": true` para roteiro dividido entre várias pessoas, CTA, equipamento).
- Gerar: `python3 _project/captacao/gerar.py _project/captacao/<producao>.json` → `roteiros/<slug>/index.html` + `checklist.json`.
- Visual: `assets/css/captacao.css`. Funcionamento: `assets/js/captacao.js` (elenco, sortear roteiros, quem grava, gravado, filtro por pessoa, exportar .txt com feedbacks).
- Exemplo completo: `_project/captacao/se-tu-dix-2027.json`. Para uma nova produção, copiar esse arquivo, trocar o `slug` (com sufixo aleatório) e o conteúdo.

### Regras combinadas para roteiros de captação (valem para as próximas)

- **Fidelidade ao cliente:** todas as frases do roteiro do cliente entram. A gente só quebra em trechos curtos (uma linha = um take) pra quem grava repetir sem decorar. Não cortar por cortar: se tirar algo, é pra ficar mais claro e completo, nunca mais pobre. Conferir contra o PDF antes de publicar (comparação de palavras por roteiro).
- **CTA:** escrito no fim de todo roteiro (pra equipe não esquecer). Padrão: o fecho que o cliente mais usa; avisar quando unificar variações.
- **Roteiro original:** o PDF do cliente vai junto (`"original"` no config) e abre num botão em nova aba.
- **Fluxo no set:** uma pessoa por vez (lapela uma vez); elenco cadastrado no topo (vários campos, vírgula separa); “Sortear roteiros” divide igual, em blocos por posição; troca manual em cada roteiro; roteiro de várias vozes (`"vozes": true`) tem “quem fala” por linha.
- **Marcação por fala:** azul = gravada, vermelho = descartada (não será usada). Gravada ou descartada contam como resolvidas no progresso do roteiro. “Gravado” do roteiro marca todas.
- **Take livre** (influenciador com as próprias palavras) é só backup, se sobrar tempo; avisar o cliente quando ele pedir as duas tomadas.
- **Resets:** “Limpar escala” (mantém elenco), “Recomeçar do zero” (tudo, menos feedbacks, pede digitar RESET), “Apagar feedbacks” (botão próprio).
- **Fim do dia:** exportar as instruções de edição (.txt): vozes do VP com ✓/✕, roteiros por pessoa, o que falta, descartes e feedbacks do Yago.
- **Nada sem pessoa:** aviso vermelho quando algum roteiro ou fala fica sem pessoa, com “Distribuir o que falta” (reparte só as pendências pra quem tem menos).
- **Roteiro extra no set:** formulário no fim dos roteiros (nome, um trecho por linha, quem grava, CTA opcional); vira código X1, X2… com azul/vermelho por fala e entra na exportação.
- **Layout pensado pro celular** (é o que vai pro set).
