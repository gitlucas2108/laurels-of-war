# Laurels of War: protótipo de batalha

Jogo original de estratégia, ambientado na Antiguidade, com código e arte próprios. O motor gráfico é o [Babylon.js](https://www.babylonjs.com/), de código aberto, com [licença Apache 2.0](public/licencas/babylonjs.txt).

[![Esteira](https://github.com/gitlucas2108/laurels-of-war/actions/workflows/esteira.yml/badge.svg?branch=main)](https://github.com/gitlucas2108/laurels-of-war/actions/workflows/esteira.yml)

- **Jogar no navegador:** https://gitlucas2108.github.io/laurels-of-war/
- **Jogar no Windows, a partir da pasta:** dois cliques em `JOGAR.cmd`.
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

**Conferir mouse e imagens:** com o servidor na porta 5178, `node tests/mouse.check.mjs` e `node tools/foto.mjs`.

## Licença e contribuições

Você pode ler, baixar, executar e modificar o código para jogar, estudar ou fazer experiências pessoais. Não é software de código aberto: é proibido usar o código ou a arte com fim comercial, ou publicar, distribuir ou vender cópias e versões modificadas, mesmo de graça. Sugestões são bem-vindas pelas Issues.

Os termos completos estão na [Licença de Código Visível Laurels of War](LICENSE), e o passo a passo para sugerir uma mudança está em [Como contribuir](CONTRIBUTING.md). A licença vale para o código e a arte deste projeto. O Babylon.js continua com a licença dele, a Apache 2.0.
