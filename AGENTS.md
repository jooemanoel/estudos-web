# Instruções do projeto — Estudos (Web)

## Visão geral

- Aplicação web PWA unificada (Vue 3 + Vite 8) do ecossistema **Estudos**, publicada no GitHub Pages (`https://jooemanoel.github.io/estudos-web/`, pasta `docs/`).
- Consome cursos, aulas (`aula.md`), resumos (`resumo.md`) e questões (`questoes/<disc>.json`) diretamente do `estudos-conteudo` (GitHub Pages).
- Sincroniza progresso das aulas (`POST /progresso`) e histórico de questões (`POST /historico/:curso`) via `estudos-api` + `contas-api`.
- Leitura em voz alta via Web Speech API (`useLeitor.js`) a partir de `aula.md` (sem MP3 e sem `roteiro.txt`).

## Comandos

| Comando | Quando usar |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento Vite. |
| `npm test` | Testes unitários de `src/nucleo/` em `test/`. |
| `npm run build` | Gera `docs/` para o GitHub Pages. |
| `npm run preview` | Pré-visualização local do build. |

## Regras e convenções

- **Paridade com `estudos-mobile`**: `src/nucleo/` espelha `../estudos-mobile/src/nucleo/`.
- **Prefixo local**: chaves no `localStorage` usam `estudos:`.
- **Service Worker**: `public/sw.js` usa network-first para `cursos.json` e `catalogo.json`, e cache-first com verificação SHA-256 para arquivos com `?v=<hash>`.
- **Verificação antes de concluir**: rode `npm test` e `npm run build`.
