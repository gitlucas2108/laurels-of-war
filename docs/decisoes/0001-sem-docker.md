# 1. Não usar Docker enquanto o jogo não tiver servidor

**Data:** 28/12/2026 · **Situação:** proposta

**Contexto.** Depois de montado, o jogo é um conjunto de arquivos estáticos que roda no navegador. Não há servidor, banco de dados nem outro serviço.

**Decisão.** Não usar Docker. O `package-lock.json` com `npm ci` reproduz o ambiente, e o GitHub Pages publica o resultado.

**Consequências.** Jogar não exige instalação, e a esteira fica mais simples. A decisão deve ser revista se o jogo ganhar um servidor, como partidas em rede, contas ou campanhas salvas na nuvem.
