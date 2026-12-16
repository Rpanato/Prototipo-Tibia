# Protótipo Tibia — orders

Protótipo jogável estilo Tibia (HTML5), para testar vocações, spells,
skins/addons e online no navegador do celular.

**Jogar:** https://rpanato.github.io/Prototipo-Tibia/

## Estrutura

- `index.html` — jogo publicado (arquivo gerado, não editar na mão)
- `src/` — código-fonte: `game.js`, `pixel-char.js`, sprites, dados e testes
- `docs/` — documentos de design das vocações, elementos e spells
- `AGENTS.md` — regras e fluxo de alteração para agentes de IA

## Gerar o jogo a partir do código

```bash
node --check src/game.js
node src/test-pacote2.js
python3 src/build_html.py   # regenera o index.html da raiz
```
