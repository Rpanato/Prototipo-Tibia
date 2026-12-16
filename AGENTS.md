# Protótipo Tibia (orders) — instruções para agentes

Protótipo jogável estilo Tibia, HTML5, feito para testar vocações, spells,
skins/addons e online com os sócios. **O foco é só protótipo/vitrine.**
Não transformar em MMORPG nem jogo lançado: nada de NPC, quest, placar,
trade ou conteúdo novo sem o Rafael pedir explicitamente.

Jogo no ar: https://rpanato.github.io/Prototipo-Tibia/ (GitHub Pages,
branch `main`). **A `main` é o jogo publicado.** Trabalhe em branch e
abra pull request; nunca envie direto para a `main` sem o Rafael aprovar,
porque qualquer erro lá quebra o link que os sócios abrem no celular.

## Como o repositório funciona (leia antes de mexer)

- `index.html` (raiz) é **arquivo gerado** (1,6 MB, tudo embutido).
  **Nunca edite o `index.html` na mão**: a próxima geração apaga sua edição.
- O código de verdade fica em `src/`:
  - `src/game.js` — o jogo inteiro (lógica, spells, online, HUD)
  - `src/pixel-char.js` — personagens pixel detalhados
  - `src/build_html.py` — gera o `index.html` a partir de `src/`
  - `src/map-data.json`, `src/mob-sprites.json` — dados
  - `src/sheet.png`, `src/vocacao-sheet.png`, `src/vocacao-sheet.json`,
    `src/mob-sheet.png` — sprites embutidos no build (sem eles o build falha)
  - `src/test-pacote2.js`, `src/test-element-skins.js` — testes
- `docs/` — design: vocações, famílias de elementos, descrição das spells.

## Fluxo obrigatório de qualquer alteração

1. Edite em `src/` (quase sempre `src/game.js`), no menor trecho possível.
2. Confira a sintaxe: `node --check src/game.js`
3. Rode os testes: `node src/test-pacote2.js` e `node src/test-element-skins.js`
4. Regenere o jogo publicado: `python3 src/build_html.py`
   (ele escreve o `index.html` na raiz do repositório)
5. Commite **juntos** a alteração em `src/` e o `index.html` regenerado.
   Só `src/` = o link publicado não muda. Só `index.html` = edição perdida
   no próximo build.
6. Abra pull request descrevendo o que mudou e o que foi testado.
   O Rafael aprova e faz merge; aí o Pages republica em 1–2 minutos.

## Regras do projeto (não quebrar)

- **Knight é sempre STEAL, nunca STEEL** — o gelo rouba vida. Gelo é
  ativa que liga/desliga, não um estilo permanente.
- **Vocação acima de elemento; elemento é família**: material,
  comportamento, silhueta e movimento reconhecíveis até em preto e
  branco. exori/hur/gran/mas/suporte são fantasias diferentes da mesma
  família, não a mesma spell trocando de cor.
- **Nada de quadrados/triângulos de sqm desenhados** nas spells.
- **Bloom só nas magias**; alvo e personagem legíveis sem bloom.
- **Celular em retrato primeiro**: tela de jogo grande (13×19 sqm),
  HUD estilo ARPG, barra superior de personagens, Select Outfit só
  segurando no personagem, auto-attack só com alvo travado.
- `/debug` só pelo chat. Online: sala de 4 slots, chat com Enter e
  balão de fala, mobs sincronizados na sala, PK com caveira.
- **Performance importa**: `exevo gran mas flam` e `mas tera` já deram
  frame drop. Poucos sprites grandes por spell, não milhares pequenos.
- Não "melhore" o que não foi pedido. Ideia guardada sem implementar
  só entra quando o Rafael mandar implementar. A última palavra é dele.

- Mapa original Baiak em `mapa-original/`: Styller.otbm em partes base64 (ver README da pasta), styller-spawn.xml, styller-house.xml, items.xml e items.otb.b64. O jogo usa src/map-data.json e src/areas.json.
