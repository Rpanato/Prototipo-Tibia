# Análise profunda — Protótipo Tibia (Sorcerer: Arcanista × Conjurador)

> Documento para uma IA externa analisar e propor redesenho. Escrito em 2026-12-11 a partir do código real.
> Pedido do autor (Rafael): as magias atuais foram **reprovadas** — "voltaram a ser genéricas sem identidade; a temática hollow ficou muito tosca, sem animação, sendo só um PNG estático de aberração cromática". O personagem, ao contrário, foi aprovado: "o boneco ficou ótimo".
> Queremos diagnóstico e proposta, não elogio. Seja direto sobre o que cortar/refazer.

---

## 1. Resumo do projeto

Protótipo jogável de um "Tibia literal no navegador": motor por SQM (tile), sprites estilo Tibia extraídos de cliente real, magias redesenhadas com VFX moderno. É prova de conceito para Rafael e 3 sócios, que migram um projeto tipo Tibia ("orders") para jogo HTML5 próprio, sem limitações do Tibia/OTClient.

Objetivo do protótipo: demonstrar a um sócio, no celular, uma mini-cave com mobs, vocação nova (Sorcerer com dois caminhos) e magias com visual reformulado. Foco declarado desde o início: **tilesets e magias**. Não é jogo completo: sem servidor, sem multiplayer, sem progressão real.

### Plataforma e distribuição

- **HTML único offline** (`tibia-prototipo.html`, ~713 KB), sem CDN, sem dependências externas em runtime.
- Publicado como página jogável com link público compartilhável (abre pelo WhatsApp e roda no navegador). Atualizações republicam no mesmo link.
- Otimizado para **celular em retrato** (iPhone do Rafael é a referência), jogável também em desktop (WASD/setas + teclas).
- Build: `build_html.py` embute `game.js` + sprite sheets em base64 (`sheet.png`, `vocacao-sheet.png`) + `map-data.json` num HTML só.

### Stack

| Camada | Tecnologia |
|---|---|
| Jogo | JavaScript vanilla, Canvas 2D, um arquivo `game.js` (~3.254 linhas, ~171 KB) |
| Render | Canvas lógico 480×352 (15×11 SQM de 32px), `RENDER_SCALE=2` → interno 960×704 |
| Bloom | WebGL (fragment shader, meia resolução) + fallback Canvas2D |
| Assets | Sprites extraídos de `Tibia.spr`/`Tibia.dat` (cliente Baiak/Styller 8.60), mapa recortado de `Styller.otbm`, sprites da vocação recortados de prancha conceitual (Canva) |
| Ferramentas offline | Python (parsers de .dat/.spr/.otb/.otbm, extração de áreas/sprites, build) |
| Testes | Headless Node com DOM/Canvas simulado (stubs fiéis); sem screenshot real no ambiente de build — validação visual depende de auditoria externa e do iPhone do Rafael |

Fontes originais (somente leitura, nenhum executável rodado): cliente `github.com/Brunowots/Client-baiak-styller` (Tibia.dat 4,2 MB; Tibia.spr extraído 334 MB, 547.687 sprites, ~20.369 itens, 2.904 outfits) e servidor `github.com/Brunowots/Baiak-New-styller` (mapa `Styller.otbm` 82 MB, spawns, spells Lua). Pixel VFX (`patch-gg/pixelfx`, MIT) foi usado em iterações anteriores e **removido** depois (peso/performance); hoje os efeitos são próprios.

---

## 2. Arquitetura de renderização atual

### Camadas

1. **Canvas principal** — mapa (tiles com detalhe procedural por cima), sombras de contato, criaturas (personagem/mobs), depois iluminação/escuridão, depois HP/alvo/dano/UI (sempre legíveis, sem escurecer e sem bloom).
2. **`fxGround`** — camada offscreen de magia sob as criaturas: resíduo, tileFx de chão, sigilos, luz de chão.
3. **`fxTop`** — camada offscreen de magia sobre as criaturas: feixe, mãos, partículas, orbes, auras, nuvens, raios, flash, escudo, flash de hit.
4. **`fxAll`** — composição fxGround+fxTop. É a **única fonte do bloom** (`BLOOM_SOURCE='magic-layer-only'`). HP, alvo, dano, sprites e mapa nunca passam pelo shader.
5. **Bloom WebGL** — canvas sobreposto com `mix-blend-mode: plus-lighter`, meia resolução (escala por qualidade: 0,5/0,4/0,33), threshold alto (só núcleo quente brilha), blur curto. Intensidades recalibradas após estouro: baixo 0,16 / médio 0,32 / alto 0,44.
6. **Iluminação dinâmica** — grade de tiles 19×15 suavizada, penumbra ambiente marrom-azulada (multiply), vinheta, fontes pontuais coloridas com falloff. Luz propaga por BFS só em SQM caminhável (não atravessa parede, vaza por porta). Fontes: personagem (luz fraca quente), 8 tochas decorativas tremulando, utevo lux, magias na cor do elemento (canalização, hover, voo, impacto, campo). Teto de fontes por qualidade: 28/20/14, com prioridade.
7. **Atlas procedural de sprites** — ~173 sprites gerados 1× no load em offscreens (chamas, fumaça, cristal, raiz, poça, caveira, mão esquelética, sigilos, vórtice, fenda hollow, orbes, dust por forma, resíduo, cúpula de escudo, cruz de cura, plantas carnívoras), com ruído/grão, erosão de borda, sombreamento e variantes/frames. Fallback: se o atlas falhar, jogo renderiza sem arte de magia (nunca tela preta — já houve regressão de tela preta por recursão na contagem do atlas).
8. **Fluxo/ruído** — campo de turbulência (value noise/fbm animado por tempo + seed do cast) que move partículas de "corrente fluida"; seed por conjuração para variação procedural; deformação por instância (escala não-uniforme, skew, rotação, flip).
9. **Orçamento global de partículas/efeitos** com prioridade (impacto/dano/player > decoração/resíduo) e degradação automática de qualidade por FPS:

| Qualidade | Partículas | tileFx | Nuvens | Raios | Resíduos | Bloom | Fontes de luz |
|---|---:|---:|---:|---:|---:|---:|---:|
| Alto | 280 | 220 | 56 | 36 | 70 | 0,44 | 28 |
| Médio | 180 | 160 | 36 | 24 | 40 | 0,32 | 20 |
| Baixo | 110 | 110 | 22 | 16 | 20 | 0,16 | 14 |

Efeitos de outros players (`origin:'other'`) nascem simplificados (~35% das partículas, prioridade menor, sem shake na tela do jogador) — preparação para multidão/multiplayer futuro. Stress test headless com 20 casters mistos ficou dentro dos tetos.

### Personagem e mobs (parte aprovada)

- Movimento com smootherstep entre tiles, fase de passo contínua, câmera sem arredondamento.
- Respiração idle, balanço/inclinação ao andar, squash, virada suave por interpolação angular.
- Capa/manto ondulando em 2 camadas procedurais; cajado com orbe (Conjurador) ou grimório flutuante (Arcanista) que sobe/brilha ao conjurar; pose de cast com recuo.
- Rotworm segmentado ondulante (fatias do sprite com onda senoidal), avanço ao atacar, squash/recuo ao apanhar.
- Sprites da vocação: recortados de prancha conceitual, 46px de altura ancorados nos pés do SQM de 32px. Animação de andar verdadeira só para sul (limitação da prancha); outras direções usam sprite direcional + bob.

---

## 3. Gameplay atual

- **Mapa:** recorte real da cave de rotworm do Baiak, **36×28 SQM**, z=8 (cluster x246–281, y2989–3016). Câmera 15×11 seguindo o jogador. Colisão a partir do `.dat` (not-walkable).
- **Mobs:** 8 rotworms ativos (15 spawns reais no recorte) com respawn, HP 65, vagueiam/perseguem/atacam melee. Jogador HP 600.
- **Movimento:** tocar no tile para andar (BFS), diagonal, tile a tile suave. PC: WASD/setas.
- **Auto-lock:** tocar num mob trava (tolerância de 1 SQM); magia de alvo acerta o travado sem precisar acertar o SQM; sem trava válida, trava no mais próximo no alcance; botões Trocar alvo/Destravar; alvo morre → retrava no próximo. Highlight do alvo: **borda suave azul quase branco no SQM**, estilo Tibia de navegador, sem bloom, seguindo o mob.
- **Mana infinita** (protótipo é para testar magia; só cooldown segura). **Botão de exaustão liga/desliga** cooldown para testar ritmo real × spam de endgame.
- **Spam com abertura única:** repetir a mesma magia em <1s = continuação (sem reiniciar abertura/antecipação, orbe menor já pronto, impacto imediato); parou >1s, próxima tem abertura completa.
- **Dock fixo embaixo** com abas **Exori / Hur / Mas / Suporte**, botões grandes, cooldown varrendo o próprio botão, dock acima da barra inferior do app (padding 104px + safe-area), sem rolagem de página no retrato. Ajustes: Exaustão, Brilho, Shake, Luz. Preferências salvas (localStorage com fallback).
- **Caminhos:** Arcanista (azul, grimório, runas, direcionado/preciso) × Conjurador (vermelho, cajado, waves/área/volume). Mastery 150 e Tier 5 exibidos (display), +10% de dano na família do caminho. Progressão/addons ainda não jogáveis.
- **Colisão/propagação de área:** magia de área só existe em SQM caminhável alcançável por caminho real (BFS 8 direções, sem cortar canto de parede, orçamento em passos de propagação). Parede bloqueia desenho/dano/partícula; por porta aberta o efeito vaza e se espalha até o alcance restante. Ripple usa distância de propagação (onda contorna a parede).
- **Flash reduzido fixo** (sem botão, sem opções normal/off): piscada curta e viva, teto de alpha 0,055, ~0,14s. Shake sutil só em magia forte, desligável. Hit-stop mínimo em mas/área grande.

### Magias atuais (26 únicas; exura e utevo lux nos dois caminhos)

Cooldowns: exori/hur/área/suporte 2s, mas 4s, exura 0,9s (grupos attack/healing/support). Dano em faixas fixas × bônus de caminho; referência de caster level 25 / ML 15 das fórmulas Lua originais para as 4 magias clássicas.

#### Arcanista — azul/branco/amarelo/verde, canalização, sigilos, precisão

| Magia | Tipo | Área/alcance | Efeito pretendido |
|---|---|---|---|
| exori vis | alvo (hover) | até ~4 SQM, auto-lock | esfera de faíscas que cresce, paira e dispara; nuvem+raio no impacto |
| exori frigo | alvo (hover) | auto-lock | cristal de gelo girando, estilhaça no mob |
| exori tera | alvo (hover) | auto-lock | pedra/raiz verde com líquido venenoso |
| exori san | alvo (hover) | auto-lock | orbe dourado pulsante tipo cometa |
| exevo vis hur | hur estreito | leque 1-1-3-3 | tempestade direcional: nuvens + raios caindo |
| exevo frigo hur | hur estreito | leque 1-3-3-3 | estalagmites de gelo com flicker ao soltar |
| exevo gran vis lux | feixe | linha 6 SQM, para na parede | feixe de energia com halo e arcos laterais |
| exevo gran frigo | área no alvo | 3×3 | explosão de gelo translúcido |
| utamo vis | suporte | self | escudo de sigilo azul seguindo o mago |
| exevo gran mas vis | mas | campo 13×13 cruz, 85 SQM | nuvens de tempestade + raios em ondas |
| exevo gran mas frigo | mas | 13×13, 85 SQM | campo de gelo, cristais quebrando |
| exevo gran mas tera | mas | 13×13, 85 SQM | veneno + plantas carnívoras mordendo |
| exura | suporte | self | cura, aura grudada no personagem |
| utevo lux | suporte | raio ~6,8 SQM, 25s | luz quente ao redor do mago, contador no botão |

#### Conjurador — fogo/hollow/mort, área, volume, sigilos grandes

| Magia | Tipo | Área/alcance | Efeito pretendido |
|---|---|---|---|
| exori flam | alvo (hover) | auto-lock | chama viva pairando e disparando |
| exori hollow | alvo (hover) | auto-lock | buraco negro/caveira espectral |
| exori mort | alvo (hover) | auto-lock | crânio de fumaça/sangue, curse com tick extra |
| exevo flam hur | hur largo | cone 1→3→5→7 | corrente de fogo alargando no final |
| exevo hollow hur | hur largo | cone 1→3→5→7 | cone de vazio que suga |
| exevo mort hur | hur largo | cone 1→3→5→7 | sangue/fumaça com sigilos vermelhos, mãos |
| exevo gran hollow | área no alvo | 3×3 | colapso de buraco negro |
| exevo mort pluvia | área | 5×5 ao redor | chuva mort + sigilo vermelho + mãos |
| utamo hollow | suporte | self | anel de acreção + sigilo do vazio |
| exevo gran mas flam | mas | 13×13, 85 SQM | campo de fogo enorme |
| exevo gran mas hollow | mas | 13×13, 85 SQM | buraco negro + caveiras + distorção |
| exevo gran mas mort | mas | 13×13, 85 SQM | sangue, sigilo satânico, mãos de esqueleto |
| exura / utevo lux | suporte | self | iguais ao Arcanista |

Arquétipos no código: `castStrike` (hover), `castHur`, `castMas`, `castArea`, suporte/cura/utevo. Elementos em tabela `ELEMENTS` (fire, hollow, mortRed, mort, energy, ice, holy, earth) com core/mid/dark/glow/parts/dust — **muita da identidade hoje é essa tabela de cores + troca de sprite/dust**, o que é parte do diagnóstico abaixo.

---

## 4. Histórico de iterações e feedback do Rafael (em ordem)

1. **Base fiel:** cave real, rotworms, 4 magias Lua fiéis (exori flam, exevo flam hur, exevo gran mas vis, exura) com Pixel VFX. Foco tileset+magias, celular, tocar para andar.
2. **Vocação:** Arcanista × Conjurador da prancha conceitual; +10 magias de "fogo negro/mort" (depois renomeadas). Grade rolável de botões.
3. **Mana infinita + auto-lock** (pedido direto: "tá difícil acertar o SQM do mob"). Link jogável compartilhável em vez de download.
4. **Primeiro polish:** hur preenchendo SQM, todos os mas como campo enorme 13×13 (vis/frigo/flam/nigra/mort), Arcanista direcionado azul/branco/amarelo/verde com canalização e partículas convergindo; Conjurador fogo largo no final, área, mãos de esqueleto, sigilos volumosos.
5. **Crítica forte (virada de direção):** magias genéricas, só trocam a cor; canalização deve partir do centro do personagem; efeito no personagem deve acompanhar o personagem (cura/escudo); wave de fogo surgindo do chão com partículas; gelo = estalagmites com flicker antes do tamanho total ("presas no chão se soltando abruptamente"); mort preto/cinza (verde é tera/poison); pensar cast único completo × spam de endgame (abertura uma vez, continuação spawnando); magias "cheias de vida", nem 10s nem curtas demais, partículas e glow místicos; botão de exaustão; repensar escolha de magias no retrato (rolar empurrava o jogo).
6. **Proibição de desenhar o SQM:** nada de quadrado aceso inteiro nem triângulo genérico saindo do chão; efeito orgânico/irregular dentro do tile, variação por SQM.
7. **Hover nos exoris:** partículas conjuradas crescem, pairam/flutuam e disparam no mob — porque exori seleciona o mob primeiro, diferente de área.
8. **Referências:** Crimson Desert (partículas 3D, elemento como material), Terraria e mods (efeitos muito além do original), depois Calamity/Stars Above/Hades/Wizard of Legend/CrossCode/Octopath/Dead Cells/Path of Exile 2 discutidos como repertório.
9. **Pacote aplicado:** identidade por elemento, hover, hur do chão, mas orgânico, canalização do centro, aura grudada, spam abertura única, dock fixo com abas, botão exaustão, antecipação/resíduo/luz ambiente/mob reagindo.
10. **Print real reprovou vis hur:** "o cúmulo da bosta" — gravetos azuis sobre elipses cinzentas desenhando SQM, feixe branco sólido tipo barra; gran mas vis "podre", raios surgindo do nada → pedido clássico nuvens+raios e **sistema de shader** para brilho.
11. **Performance:** gran mas mort lagando no iPhone (excesso de partículas); pensar multidão de players soltando skill. Shake leve em magia forte. Prevenção: efeito dos outros simplificado, flash com teto, alvo sempre por cima, salvar preferências.
12. **Shader/bloom estourou:** prints com exori vis virando borrão branco e exori san virando "sol" ocupando 1/4 da tela. Rafael: "bloom forte demais em todas as magias"; brilho baixo (bloom desligado) resolveu. Recalibração: bloom virou tempero, escala de orbe/nuvem/impacto reduzida.
13. **Bloom só nas magias:** sem bloom em barra de vida nem seletor de alvo; indicador virou highlight azul quase branco nas bordas do SQM (Tibia de navegador).
14. **Materiais:** fogo/elementos mais realistas; tera com madeira + líquido verde; mort com sigilos satânicos vermelhos brilhantes + fumaça escura leve; "nigra" renomeado para **hollow** (morte/caveira/buraco negro). Pergunta sobre como Terraria renderiza e se dá para aproximar.
15. **Colisão/propagação de área** (sala 3×3 com porta como exemplo canônico). **Flash reduzido ideal** (pisca interessante; normal fica tempo demais) → depois flash reduzido fixo, sem botão, removidas opções normal/off.
16. **"Desenhos MUITO simples":** atlas procedural de 127→173 sprites texturizados substituindo primitivas. Regressão de tela preta (recursão no atlas) corrigida com fallback.
17. **Iluminação Diablo:** mapa mais escuro, magia clareia na cor dela, utevo lux para testar; 4 imagens conceituais "DLSS" como direção de arte (cave com tochas, explosão iluminando sala, cidade ao entardecer com lampiões, comparação clássico × aprimorado). UX: dock acima da barra inferior do app.
18. **Fluidez/textura/procedural:** animações fluidas de personagem e skills "quase Diablo", texturas mais altas, efeitos procedurais para não repetir sprite. Render 2×, detalhe procedural no chão, fluxo com turbulência, seed por cast. **Personagem aprovado.**
19. **Fluidos por elemento:** veneno (tera) + **exevo gran mas tera com plantas carnívoras**; sangue (mort); gelo translúcido azul quebrando em partículas no fim; fogo procedural sem repetir sprite; hollow fluido preto com aberração cromática, ferro fluido refletivo roxo/branco, buraco negro distorcendo a luz, forma nem sempre circular.
20. **Veredito atual (2026-12-11):** "Não gostei das magias, o boneco ficou ótimo. Mas as magias voltaram a ser genéricas sem identidade, a temática hollow ficou muito tosca sem animação sendo só um PNG estático de aberração cromática." → pedido desta análise profunda para outra IA.

---

## 5. Diagnóstico honesto: por que as magias parecem genéricas

Hipótese central: **temos muitos sistemas, mas pouca arte e pouca animação autoral por magia.** Cada iteração adicionou uma camada genérica (tileFx, fluxo, atlas, bloom, luz, dust) aplicada a todas as magias com troca de paleta/sprite. O resultado é tecnicamente rico e visualmente intercambiável. Evidências:

### 5.1 Identidade diluída em tabela de cores

- `ELEMENTS` define cada elemento por `core/mid/dark/glow/parts/dust`. Trocar elemento = trocar cores + tipo de dust + sprite do atlas. Arquétipos (`castStrike/castHur/castMas/castArea`) são os mesmos para todos; a diferença de comportamento entre, por exemplo, mas flam e mas mort é menor que a diferença de paleta.
- Teste mental do próprio Rafael: em preto e branco, poucas magias seriam reconhecíveis só por forma/movimento. Fogo, sangue e veneno usam o mesmo sistema de fluxo/blobs com viscosidade diferente — no celular, em movimento rápido, lê-se "fluido colorido", não material.

### 5.2 Sprite procedural estático no lugar de animação

- O atlas gera sprites detalhados, mas majoritariamente **estáticos** (variantes e poucos frames: chama 4×3, planta carnívora 3 frames, mão aberta→agarrando). Em tela, sprite detalhado parado + partículas ao redor lê como "PNG com enfeite" — exatamente a crítica ao hollow: fenda com aberração cromática embutida no sprite, distorção por fatias, mas **sem vida própria** (não pulsa, não gira com massa, não suga de forma convincente, não muda de forma ao longo da vida).
- Aberração cromática e distorção são pós-efeitos; sem animação primária forte (forma, escala, rotação, timing), viram truque visual barato.

### 5.3 Camadas demais competindo

- Uma magia típica empilha: sigilo + canalização + orbe/fluxo + tileFx por SQM + dust + resíduo + luz dinâmica + flash + bloom + shake/hit-stop. Cada camada é fraca sozinha; juntas viram ruído. No SQM de 32px exibido pequeno no celular (palco ~29dvh de altura), detalhe fino some e sobra massa colorida brilhante.
- Bloom e luz, mesmo recalibrados, homogeneízam: tudo ganha halo e clarão da cor do elemento, aproximando magias diferentes.

### 5.4 Escala e leitura no celular

- Campo 13×13 cobre a tela; hur e mas enchem de tileFx. Com orçamento cortando partículas em stress, o que sobra é o denominador comum (blob + glow). Identidade que depende de detalhe pequeno (glifo de sigilo, dente de planta, faceta de cristal) não sobrevive à escala.
- Personagem aprovou porque é **um** objeto grande, contínuo, com movimento legível. Magias são muitos objetos pequenos, curtos (0,8–1,7s), simultâneos.

### 5.5 Animação sem autoria de timing

- Easing existe (easeOutCubic/InOut/Back), hover tem fases, antecipação de 0,20–0,26s existe. Mas falta **coreografia por magia**: poses-chave, overshoot, hold, dissipação com caráter. Tudo nasce, cresce, some com curvas parecidas.
- Spam com abertura única, embora correto para endgame, achata ainda mais: continuação é versão menor/rápida da mesma coisa.

### 5.6 Procedural sem direção de arte

- Seed por cast varia forma/ruído/timing, mas variação aleatória sem gramática visual vira "nunca igual, sempre parecido". Terraria/Calamity não é procedural livre: é sprite autoral + dust autoral + timing autoral, com variação controlada.
- Atlas procedural desenhado por código (blobPath, speckle, erode, flameTongue etc.) tem teto de qualidade: silhuetas moles, sem linha/pixel art deliberada. Suavização ligada nos sprites dá textura "macia", distante do pixel crocante do Tibia e do detalhe pintado das referências DLSS.

### 5.7 Performance empurrando para o genérico

- Tetos (280 partículas, 220 tileFx etc.), meia resolução de bloom/luz, fluidos por blobs com alpha (não solver), distorção por fatias. Cada corte de performance remove justamente o detalhe que daria identidade, e o sistema degrada para o visual comum a todos.

### 5.8 O que está bom e não deve ser jogado fora

- Motor SQM, colisão/propagação de área e luz, auto-lock, hover como conceito, spam abertura única, dock/UX mobile, iluminação Diablo + utevo lux, bloom seletivo só magias, orçamento/prioridade, personagem fluido, flash reduzido. O problema é **arte/animação das magias**, não a fundação.

---

## 6. Restrições inegociáveis

- **Arquivo único offline**, abre por link no navegador do celular; sem servidor no protótipo.
- **iPhone como referência** de performance e leitura; tela pequena, retrato, dock acima da barra do app.
- **Multidão futura:** muitos players soltando skill ao mesmo tempo; efeito dos outros simplificado, orçamento global, degradação automática.
- **Não repetir sprite** de forma óbvia; variação por cast/instância.
- **Bloom só nas magias.** HP, alvo, dano, UI, mapa e sprites sem bloom e sem escurecer.
- **Highlight de alvo** azul quase branco nas bordas do SQM, legível sempre.
- **Luz respeita parede** e vaza por abertura; **área propaga só por SQM caminhável**.
- **Nada de desenhar o SQM** (quadrado aceso, elipse, triângulo genérico).
- Canalização nasce do centro do personagem; cura/escudo acompanham o personagem.
- Mort: sigilo satânico vermelho brilhante + sangue/fumaça escura leve. Tera: madeira + líquido verde/veneno. Hollow: buraco negro/caveira, ferro fluido, aberração cromática — mas com animação de verdade.
- Flash reduzido fixo; shake só em magia forte; mana infinita e exaustão toggle são ferramentas do protótipo.

## 7. Referências

- **Tibia:** SQM, áreas (wave/cross), utevo lux, highlight de alvo, cave escura com tocha, identidade por vocação. Imagens conceituais "DLSS" do Rafael: mesma essência, mais detalhe/luz/vida (cave Rats Lair com fire wave, burst arrow iluminando sala, cidade ao entardecer com lampiões, druid com poison wave verde fluida).
- **Diablo:** iluminação dramática, penumbra, luz colorida de skill no ambiente, peso de impacto.
- **Terraria + mods (Calamity, Stars Above, Thorium/Fargo):** dust texturizado por elemento, ribbon/prim trails, easing, projétil com sprite autoral + rastro, buff grudado no personagem, spam como fluxo. Padrão de polimento desejado.
- **Hades:** identidade por deus/elemento sem recolor (forma e movimento próprios).
- **Crimson Desert / Black Desert:** elemento como material (brasa, névoa, cinza, estilhaço), abertura cinematográfica × spam em fluxo.
- **Wizard of Legend, CrossCode, Octopath, Dead Cells, Path of Exile 2:** canalização/orbe, projétil carregado, sigilo+glow+ luz ambiente, antecipação/resíduo/hit-stop, área lida pelo efeito e não pelo molde.

---

## 8. Perguntas para a IA externa responder

Responda com proposta concreta e priorizada, assumindo as restrições da seção 6. Se discordar do diagnóstico, diga onde e por quê.

1. **Identidade visual por elemento:** como redesenhar para cada elemento ser reconhecível em preto e branco, em 32px, em 0,5s? Defina para fogo, gelo, vis, san, tera/veneno, mort/sangue e hollow: silhueta, movimento, nascimento, morte, som imaginado, e o que **nunca** fazer. Como diferenciar Arcanista × Conjurador além de cor?
2. **Pipeline de arte:** sprite manual (pixel art autoral em sprite sheet embutida), procedural por código, shader (WebGL por magia), ou híbrido? Custo de produção, tamanho de arquivo, manutenção e teto de qualidade de cada caminho para um time pequeno. Vale gerar sprite sheets com IA de imagem e limpar à mão? Como manter consistência de estilo com sprites do Tibia?
3. **Hollow de verdade:** como animar buraco negro/ferro fluido com vida — forma mudando, sucção legível, aberração cromática e distorção sem parecer PNG estático nem truque barato? Técnica concreta em Canvas2D/WebGL mobile, orçamento de partículas e o que cortar.
4. **Animação e timing:** coreografia por arquétipo (hover, hur, mas, área, suporte) com poses-chave, antecipação, hold, overshoot e dissipação. Como manter cast único bonito e spam de endgame fluido sem achatar identidade?
5. **Menos camadas, mais leitura:** quais sistemas atuais cortar, fundir ou subordinar (tileFx, fluxo, dust, resíduo, sigilo, luz, flash, bloom)? Qual é o orçamento visual por magia em tela de celular?
6. **Arquitetura de VFX escalável:** como estruturar um sistema de VFX data-driven (definição por magia/elemento) que suporte dezenas de casters, degradação por distância/origem e multiplayer futuro, sem virar tabela de cores genérica?
7. **Performance:** onde gastar o orçamento (fill-rate, partículas, shader, luz) para máximo impacto percebido no iPhone? Render 2× vale a pena? Meia resolução onde?
8. **Plano de refação:** ordem de ataque em fases jogáveis (o que refazer primeiro para o Rafael ver diferença em uma sessão), o que preservar da fundação, o que deletar sem dó, e critérios objetivos de aceitação por magia (print/vídeo de teste, teste preto-e-branco, teste de spam, teste de multidão).

---

## 9. Inventário de arquivos e como rodar/testar

### Entregável jogável

| Arquivo | Tamanho | Descrição |
|---|---:|---|
| `~/workspace/your_files/tibia-prototipo/tibia-prototipo.html` | ~713 KB | Jogo completo em arquivo único offline; abrir no navegador |
| `~/workspace/your_files/tibia-prototipo/preview-cave.png` | ~1,2 MB | Preview antigo da cave |
| `~/workspace/your_files/tibia-prototipo/preview-magias.png` | ~464 KB | Preview antigo de formas de magia |
| `~/workspace/your_files/tibia-prototipo/analise-profunda-projeto.md` | este arquivo | Análise para IA externa |

Link jogável público (mesmo endereço a cada republicação): https://muse.ai/s/prototipo-tibia-al6sxdmx0vtrxw/FeRLuwhiCILmGGeTVelXb1qQA00A4sRTNdJzp81-ylQ

### Código-fonte e build (`~/workspace/tibia-prototype/`)

| Arquivo | Tamanho | Descrição |
|---|---:|---|
| `game.js` | ~171 KB, 3.254 linhas | Todo o jogo: motor, render, VFX, iluminação, UI |
| `build_html.py` | ~7,2 KB | Embute game.js + sheets base64 + mapa no HTML único |
| `sheet.png` | ~297 KB | Sprite sheet do mapa/criaturas extraída do cliente |
| `vocacao-sheet.png` + `.json` | ~79 KB | Sprites Arcanista/Conjurador da prancha conceitual |
| `map-data.json` | ~36 KB | Recorte 36×28 da cave |
| `areas.json` | ~567 KB | Áreas de spells extraídas (referência) |
| `spells-analysis.md` | ~12 KB | Análise das spells Lua originais (fórmulas, áreas ASCII) |
| `NOTES.md` | ~2,9 KB | Notas do projeto (parcialmente desatualizadas) |
| `parse_dat.py`, `spr.py`, `otb_otbm.py`, `build_assets.py`, `extract_*.py` | pequenos | Parsers/extratores offline |
| `pixelfx-bundle.js` / `pixelfx-entry.js` | ~232 KB / ~6,8 KB | Pixel VFX antigo, **fora** do build atual |
| `Client-baiak-styller/`, `Baiak-New-styller/`, `assets/`, `vocacao/`, `pixelfx/` | 128 MB / 266 MB / 338 MB / 89 MB / 37 MB | Fontes brutas locais, não vão para o HTML |

### Como rodar/testar

1. Abrir `tibia-prototipo.html` no navegador (celular ou desktop), ou o link jogável acima. Fechar e reabrir para fugir de cache após atualização.
2. Tocar em tile para andar, tocar em rotworm para travar, abas Exori/Hur/Mas/Suporte para conjurar. Botões Exaustão/Brilho/Shake/Luz para comparar. Utevo lux na aba Suporte.
3. Rebuild: `cd ~/workspace/tibia-prototype && python3 build_html.py` regenera o HTML em `~/workspace/your_files/tibia-prototipo/`.
4. Testes existentes são headless (Node, DOM/Canvas simulado): inicialização sem tela preta, conjuração de todas as magias, propagação/colisão, orçamento/stress com 20 casters, bloom só magias. **Não substituem screenshot/vídeo real no iPhone** — várias regressões visuais só apareceram em print do Rafael.

### Limitações conhecidas declaradas

- Arte de magia procedural por código, não pixel art manual; sprites suavizados (textura macia) em vez de pixel crocante.
- Fluido é aproximação por blobs/fluxo, não solver; distorção hollow é deslocamento de fatias, não refração física.
- Iluminação por grade de tiles suavizada, não raycast por pixel.
- Mastery/addons/progressão são display; sem multiplayer/servidor; som ainda não implementado (metade do peso da magia, desenhado para depois).
- Referências DLSS são renders conceituais: alvo é direção/sensação no navegador mobile, não igualdade pixel a pixel.
