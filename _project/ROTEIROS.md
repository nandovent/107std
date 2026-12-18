# Roteiros / ordem do dia

- Página em `roteiros/<job-codigo>/index.html`, no visual do site, `noindex` e senha **107**.
- Checklist compartilhado: itens iniciais em `roteiros/<job-codigo>/checklist.json`; marcações no branch `checklists` (via `api/checklist.js`).
- A senha não é segurança real e o repositório é público: não colocar telefone, documento ou dado sensível.
- `assets/js/checklist.js` (v2): a página pode ter vários blocos `[data-ck data-slug=… data-groups="A|B"]`; bloco sem `data-groups` mostra os grupos restantes. Texto do campo por grupo em `"placeholders"` no checklist.json. Exemplo: campo de nomes dos influenciadores em `roteiros/se-tu-dix-2027-fah792/`.
- Escala por pessoa (opcional): no checklist.json, `"peopleGroup"` (grupo com os nomes), `"codes"` (códigos dos roteiros) e `"assign":{}`. A API aceita `assign` (quem grava) e `mark` (gravado); o checklist.js dispara o evento `ck:data` e expõe `window.ck.send`.
