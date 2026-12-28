# Imperator: protótipo de batalha

Jogo original de estratégia na Antiguidade. Código, modelos, cenário, regras e valores são próprios; nenhum arquivo de outro jogo é usado.

- **Jogar:** dois cliques em `JOGAR.cmd`.
- **Desenvolver:** `npm run dev -- --port 5178 --host 127.0.0.1`
- **Testar as regras:** `npm test`
- **Medir o desempenho:** com o servidor de desenvolvimento na porta 5178, `npm run medir`

| Pasta | Conteúdo |
| --- | --- |
| `src/data/units.json` | Unidades e seus valores; ajustes não exigem mexer no programa |
| `src/sim` | Regras, terreno e general adversário, sem dependência da imagem |
| `src/render` | Modelos gerados por código, luz, sombras e câmera |
| `src/main.ts` | Comandos e painéis |
| `tests` | Testes das regras e batalhas completas |
| `copia-antes-visual` | Cópia do código antes da troca do visual, em 27/12/2026 |

**Conferir mouse e imagens:** com o servidor na porta 5178, `node tests/mouse.check.mjs` e `node tools/foto.mjs`.
