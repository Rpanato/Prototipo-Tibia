# Direção de Arte de Combate — dentro da engine atual

> Showcase técnico para sócios. Objetivo: **"parece um Tibia moderno"**, não "possui mais partículas".
> Base: código real (`~/workspace/tibia-prototype/game.js`, 3.254 linhas), Bíblia Visual,
> `analise-profunda-projeto.md` e `reanalise-biblia-visual.md` (auditoria: 1 S, 2 A, 8 B, 7 C, 8 D).
> **Nenhuma troca de engine/render/Canvas/WebGL é proposta. Nenhum sistema novo.**
> Tudo abaixo é redistribuição de protagonismo entre sistemas que já existem:
> fxGround, fxTop, fxAll, bloom seletivo, luz dinâmica, hover, castStrike/Hur/Mas/Area,
> atlas procedural, dusts, resíduos, flash, shake, fluxo/turbulência, seed por cast,
> propagação SQM, colisão por parede, iluminação Diablo-like.

---

## 0. Tese central

A engine não tem problema de riqueza. Tem problema de **autoria**.

Hoje uma magia típica é montada assim, em qualquer elemento:

```
sigilo de abertura + antecipação 0,20–0,26s + fillTiles (tileFx por SQM)
+ spawnFlow + fieldParticles + fieldLights + flash + bloom
```

Isso está literal no código: `castHur`, `castMas` e `castArea` executam a mesma
coreografia e só trocam `kind`, nuvem, paleta e dust. `ELEMENTS` (linha ~754) define
cada elemento por `core/mid/dark/glow/parts/dust` — ou seja, **o elemento, no código,
é uma cor com um tipo de poeira**. A Bíblia pede o inverso.

A correção não é adicionar camada. É inverter a hierarquia:

> **Um sistema protagonista por magia, com silhueta e movimento autorais.
> Todos os outros sistemas viram suporte — ou somem naquela magia.**

Regra nova, aplicada a toda magia: **silhueta própria + movimento próprio +
impacto próprio + resíduo próprio**. Sem cor, sem bloom, sem glow, ainda identificável.
Se uma magia precisa de 7 camadas para existir, ela não tem identidade; tem maquiagem.

### O que Terraria / Calamity / Gem Staff Reworks realmente fazem

Não é contagem de partículas. É isto:

1. **O projétil é um objeto desenhado, não um emissor.** No Terraria, a magia que o
   jogador lembra é o sprite do projétil (a espada, o crânio, o cristal, a serpente)
   voando com comportamento próprio — homing, bounce, aceleração, órbita. O dust é
   rastro desse objeto, não o objeto. Tire o bloom e o objeto continua lá.
2. **Cada arma tem um verbo.** Gem Staff Reworks é o exemplo perfeito para nós:
   cajados de gema que antes disparavam "projétil colorido" foram refeitos para cada
   gema ter comportamento — um perfura, outro orbita, outro deixa rastro de cristais,
   outro explode em fragmentos. Mesma família de arma, verbos diferentes. É exatamente
   FLAM expandir × FRIGO cristalizar × VIS conectar.
3. **Dust tem assinatura de forma, não só de cor.** Brasa sobe e apaga, estilhaço gira
   e cai, gota pesa, folha flutua. O jogador reconhece pelo **movimento da poeira**
   antes de registrar a cor.
4. **Luz é consequência, não protagonista.** Terraria pinta luz colorida ao redor do
   efeito para ele pertencer ao mundo — mas se você apagar a luz, a magia continua
   reconhecível. Luz que carrega identidade é luz que está escondendo falta de desenho.
5. **Silhueta sobrevive ao tamanho pequeno.** Sprites de projétil do Terraria são
   legíveis em 16–32px porque têm contorno forte e forma assimétrica deliberada.
   Detalhe interno é bônus; o contorno é a identidade.

Tradução para a nossa engine: **atlas procedural e fluxo devem virar autores;
bloom, flash, nuvem e sigilo genérico devem virar coadjuvantes raros.**

---

## 1. Sistemas: protagonistas × suporte

Escala: quanto da identidade de uma magia **deveria** vir deste sistema (0–100),
não quanto vem hoje. Sistemas-carrier (fxGround/fxTop/fxAll) não têm identidade
própria — eles decidem *onde* a identidade mora, e isso já é decisão de arte.

### 1.1 fxGround — camada de chão (resíduo, tileFx, sigilo, luz de chão)
- **Identidade que deveria vir daqui: 35/100.** É onde moram nascimento do solo
  (TERA, FRIGO), marca e resíduo (MORT), propagação (FLAM) e geometria desenhada
  no chão (VIS circuito, SAN hexágono, sigilo gigante de MORT).
- **Subutilizado?** Sim, como palco de identidade. Hoje recebe tileFx repetido por
  SQM e sigilo de abertura — textura, não desenho.
- **Superutilizado?** Como depósito: tudo que não se sabe onde pôr cai no chão.
- **Terraria faria:** o chão guarda o que a magia *deixou* (poça, cristal, raiz,
  marca) e o que ela *desenhou* antes de acontecer. Nada de preenchimento uniforme.
- **Veredito: PROTAGONISTA para TERA, FRIGO, MORT, VIS-circuito, SAN-geometria.**

### 1.2 fxTop — camada sobre criaturas (feixe, mão, partícula, orbe, nuvem, raio, flash)
- **Identidade: 40/100.** É onde mora o objeto voador, a serpente, a fenda, a mão,
  o arco — tudo que tem altura e passa sobre o mob.
- **Subutilizado?** Como palco de **um objeto grande**. Hoje é ocupado por muitos
  objetos pequenos (nuvem, dust, orbe) competindo.
- **Superutilizado?** Sim: nuvem + orbe + flash + partícula moram aqui e achatam tudo.
- **Terraria faria:** um projétil/objeto legível por vez, com rastro. O resto é poeira.
- **Veredito: PROTAGONISTA do objeto-assinatura. Esvaziar o resto.**

### 1.3 Bloom seletivo (só magia, via fxAll)
- **Identidade: 5/100.** Bloom é tempero de núcleo quente. Nunca autor.
- **Subutilizado?** Não. Está recalibrado (0,16/0,32/0,44) e correto como suporte.
- **Superutilizado?** Como muleta de identidade, sim: exori vis/san e mas vis são
  carregados pelo brilho. O teste "brilho baixo resolveu" provou que em várias
  magias não havia forma sob o halo.
- **Terraria faria:** projétil memorável **sem** bloom; brilho só no ponto mais quente.
- **Veredito: SUPORTE. Regra: se desligar o bloom mata a magia, a magia está errada.**

### 1.4 Luz dinâmica colorida (grade de tiles, BFS por parede)
- **Identidade: 10/100.** Luz diz "algo poderoso aconteceu aqui" e vende o Diablo.
  Não diz *o quê* — luz laranja e luz roxa são o mesmo clarão com cor trocada.
- **Subutilizado?** Como narrativa: luz que **some** (HOLLOW), luz que **pulsa em
  cadeia** (VIS), luz **contida num ponto** (SAN) — comportamento de luz, não cor de luz.
- **Superutilizado?** Como clarão genérico por tile (`fieldLights` em todo campo).
- **Terraria faria:** luz local seguindo o objeto, intensidade como assinatura
  (fogo tremula, gelo é fria e estável, hollow **rouba** luz do ambiente).
- **Veredito: SUPORTE forte para showcase (iluminação moderna é pilar da demo),
  mas identidade vem do comportamento, nunca da cor.**

### 1.5 Atlas procedural (~173 sprites gerados no load)
- **Identidade: 45/100 — o maior autor disponível.** Planta carnívora e estalagmite
  provam: silhueta desenhada no atlas é o que passa no teste preto-e-branco.
- **Subutilizado?** Sim, gravemente. A maior parte do atlas é sprite **estático**
  (fenda, nuvem, orbe, sigilo) repetido por SQM. Atlas bom é objeto com frames de
  vida: nascer, agir, morrer — como a planta (3 frames de mordida) e a mão
  (aberta → agarrando).
- **Superutilizado?** Como textura: sprite detalhado parado + partícula ao redor
  = "PNG com enfeite", a crítica exata ao hollow.
- **Terraria faria:** sprite autoral assimétrico, contorno forte, poucos frames mas
  poses-chave claras. Variação por deformação (escala/skew/flip já existem em
  `drawSpr`), não por repetição.
- **Veredito: PROTAGONISTA Nº 1. Cada elemento precisa de 1–2 objetos-assinatura
  no atlas com ciclo de vida animado. O resto do atlas pode encolher.**

### 1.6 Partículas / dusts
- **Identidade: 15/100.** Dust é assinatura de **movimento**, não de forma.
- **Subutilizado?** O comportamento: brasa sobe, sangue pesa e cai, estilhaço gira,
  esporo flutua, faísca salta entre pontos. Hoje `fieldParticles(tiles, parts,
  'rise', dust)` faz quase tudo **subir** — o mesmo verbo para todos os elementos.
- **Superutilizado?** Em quantidade e em onipresença. Partícula em toda magia,
  em todo tile, vira ruído colorido.
- **Terraria faria:** pouco dust, com física própria por elemento, nascendo do
  objeto-assinatura (rastro, impacto, resíduo) — nunca preenchendo área.
- **Veredito: SUPORTE com física autoral. Cortar emissão de campo; manter rastro
  e impacto.**

### 1.7 Resíduos
- **Identidade: 20/100 no geral — 60/100 para MORT.** Resíduo é memória da magia
  no mundo. Hoje dura 1,3–2,0s, é cortado primeiro no orçamento
  (`spawnResidue`: "resíduo é decoração: corta primeiro") e é um blotch recolorido.
- **Subutilizado?** Sim, é o sistema mais desperdiçado. MORT **é** resíduo
  (corromper = deixar marca). FLAM chamuscado, TERA poça/raiz morta, FRIGO poça
  de derretimento — cada um conta o que passou ali.
- **Superutilizado?** Não.
- **Terraria faria:** o mundo lembra da magia por alguns segundos; resíduo é
  assinatura, não decoração — deveria ter prioridade de orçamento **acima** de
  partícula de campo.
- **Veredito: PROTAGONISTA de MORT; suporte autoral dos outros. Subir prioridade.**

### 1.8 Fluxo procedural / turbulência / seed por cast
- **Identidade: 25/100.** Fluxo é **movimento**, e movimento é metade da Bíblia.
  Mas hoje `FLUID` diferencia física numérica (speed/turb/visc) — invisível como
  identidade em 0,5s no celular. Sangue lento e veneno viscoso leem igual:
  "fluido colorido".
- **Subutilizado?** Como **direção** autoral: convergir (SAN/HOLLOW), propagar em
  cadeia (VIS), expandir consumindo (FLAM), nascer do solo (TERA). O campo de
  velocidade pode desenhar o verbo — hoje desenha turbulência genérica.
- **Superutilizado?** Como massa: blobs de fluxo cobrindo campo inteiro viram
  preenchimento, competindo com o objeto-assinatura (poça sob as plantas).
- **Terraria faria:** movimento do projétil é a identidade (homing, bounce, órbita);
  rastro só confirma. Fluxo aqui deve mover **o objeto**, não encher a área.
- **Veredito: PROTAGONISTA de movimento, suporte de massa. Seed varia dentro de
  gramática autoral — "nunca igual, sempre reconhecível", não "nunca igual, sempre parecido".**

### 1.9 Sigilos
- **Identidade: 10/100 no geral — 50/100 para MORT, 30 para SAN/VIS geométricos.**
- **Subutilizado?** Como desenho de chão em escala de campo (sigilo gigante de
  mas mort) e como geometria que se fecha (SAN).
- **Superutilizado?** Brutalmente. Sigilo de abertura em quase toda magia dos dois
  caminhos apaga a diferença Arcanista × Conjurador e banaliza a assinatura de MORT.
  Pior: o estilo é inferido da cor (`s.color==='#ff8a2a'` → fire).
- **Terraria faria:** símbolo é assinatura de uma família só (Stars Above: sigilo é
  daquela classe de magia). Quem tem sigilo em tudo não tem sigilo em nada.
- **Veredito: SUPORTE raro e dono único. MORT dono do sigilo satânico; SAN dono da
  geometria limpa; VIS dono do circuito; FLAM/FRIGO/TERA/HOLLOW sem sigilo.**

### 1.10 Shake (+ hit-stop)
- **Identidade: 5/100.** Shake é peso, não identidade. Está correto: só magia
  forte, abertura, decaindo, desligável.
- **Subutilizado?** Hit-stop como assinatura de impacto (FRIGO rompendo, HOLLOW
  colapsando merecem o congelamento; FLAM expandindo, não).
- **Superutilizado?** Não.
- **Terraria faria:** impacto sentido no corpo da tela só no momento memorável.
- **Veredito: SUPORTE. Manter; reservar hit-stop para ruptura/colapso.**

### 1.11 Flash (reduzido fixo, teto 0,055, ~0,14s)
- **Identidade: 0/100.** Flash não identifica nada; no máximo pontua impacto.
- **Subutilizado?** Não se aplica.
- **Superutilizado?** Como clarão colorido decorativo (ex.: flash vermelho no
  mas mort) — é cor carregando o que o desenho deveria carregar.
- **Terraria faria:** flash é do impacto físico, branco e curtíssimo, ou não existe.
- **Veredito: SUPORTE mínimo. Manter o reduzido aprovado; remover flash colorido
  por elemento. Se a magia precisa de flash para impressionar, ela não impressiona.**

### Resumo de hierarquia

| Papel | Sistemas |
|---|---|
| **Protagonistas** | Atlas procedural (objeto-assinatura), fluxo como movimento/verbo, fxGround como palco de nascimento/marca, fxTop como palco do objeto único, resíduo (MORT) |
| **Suporte** | Luz dinâmica (comportamento, não cor), dust com física própria, bloom, shake/hit-stop |
| **Quase nunca** | Flash colorido, nuvem genérica, sigilo fora do dono, glow radial por tile, partícula de campo subindo |

---

## 2. Identidade por elemento

Para cada elemento: o que se vê primeiro, o que se percebe em movimento, o momento
memorável, o que fica, como ilumina, quanto bloom merece. Tudo executável com
atlas + fluxo + dust + resíduo + luz + propagação existentes.

### FLAM — expandir (fogo vivo, criatura)
- **Silhueta:** serpente/língua de chama alongada e assimétrica, cabeça larga e
  cauda fina, lambendo para frente. Nunca esfera, nunca cone pintado.
  (`drawProceduralFlame` já gera língua única por seed — é o objeto; falta tratá-la
  como criatura, não como textura de tile.)
- **Movimento:** cresce consumindo: avança por propagação SQM a SQM com atraso
  irregular, línguas novas nascendo das bordas do que já queimou. Orgânico e agressivo.
- **Impacto:** o mob é **envolvido** — chamas sobem ao redor do corpo e crescem
  um instante antes de apagar. Não explode: consome.
- **Resíduo:** chão chamuscado com brasa pulsando e apagando. Assinatura forte.
- **Luz:** quente, **tremulando** com ruído rápido — única luz que tremula de verdade.
- **Bloom:** médio, só no núcleo branco-amarelo da língua. O corpo da chama é desenho.

### FRIGO — cristalizar (matéria sólida)
- **Silhueta:** espinhos/estalagmites facetados de alturas variadas, ponta fina,
  base larga. Já é a melhor silhueta do jogo. Nunca nuvem/blob azul.
- **Movimento:** crescimento rápido com flicker preso ao chão → solta de uma vez →
  segura congelado → **rompe**. Três tempos: nascer, segurar, quebrar.
- **Impacto:** a ruptura sincronizada: todos os cristais do campo quebram juntos
  em chuva de estilhaços girando (shatter já existe a 80% da duração — sincronizar).
- **Resíduo:** poça fina de derretimento + névoa fria rente ao chão, depois da quebra.
- **Luz:** fria, estável, sem tremular; brilho interno do cristal, não clarão.
- **Bloom:** baixo. Gelo translúcido brilha por faceta desenhada, não por halo.

### VIS — conectar (inteligência mágica)
- **Silhueta:** linhas e nós. Constelação/circuito desenhado entre pontos —
  mago, grimório, chão, mobs. Nunca orbe, nunca nuvem de tempestade.
  (Hoje é tempestade azul: a maior distância da Bíblia junto com hollow.)
- **Movimento:** propagação em cadeia: um nó acende, o arco salta para o próximo,
  ordem legível seguindo a propagação SQM que já contorna parede. Inteligência
  se lê pela **ordem** do acendimento.
- **Impacto:** o circuito **fecha** — todos os nós ligados por um instante, arcos
  saltando entre mobs, depois apaga de uma vez. Não é explosão; é conexão completa.
- **Resíduo:** quase nenhum — marcas finas de queimado nos nós, apagando rápido.
  VIS não suja o mundo; ele o liga e desliga.
- **Luz:** só nos nós e nos arcos, pulsando na ordem da propagação. Campo escuro
  com pontos acesos lê muito mais "arcano" que campo azul inteiro.
- **Bloom:** baixo-médio, só nos nós. Linha fina com bloom vira borrão — proteger a linha.

### SAN — convergir (ordem, precisão)
- **Silhueta:** hexágonos e anéis limpos, geometria perfeita, simetria deliberada.
  É o único elemento **simétrico** — isso já o separa de todos em preto e branco.
- **Movimento:** convergência: anéis/hexágonos grandes se fecham sobre o alvo até
  um ponto perfeito, com easing preciso e **sem** partícula aleatória. Silêncio
  visual antes do impacto.
- **Impacto:** feixe vertical fino e exato no ponto convergido. Um instante, limpo.
- **Resíduo:** nenhum, ou um hexágono fino desenhado no chão apagando devagar.
  Ordem não deixa sujeira.
- **Luz:** contida, dourada, estável, raio pequeno e intenso no ponto — o oposto
  do clarão de campo.
- **Bloom:** baixo. SAN com bloom alto vira "sol dourado", que é exatamente a
  reprovação atual do exori san.

### TERA — brotar (terra viva)
- **Silhueta:** mandíbula vegetal, raiz retorcida, galho com espinhos — nascendo
  do solo. Planta carnívora do mas tera é a única magia S do jogo: é o modelo.
- **Movimento:** crescimento explosivo de baixo para cima (easeOutBack já usado nas
  plantas), mordida em 2–3 tempos, afundar no fim. Nunca projétil voador.
- **Impacto:** a mordida fechando no mob / raiz abraçando e apertando.
- **Resíduo:** poça de veneno onde a planta nasceu + raiz morta encolhendo.
  Veneno é resíduo e escorrimento, nunca o projétil.
- **Luz:** verde fraca e baixa, rente ao chão, borbulhando — luz de poça, não de campo.
- **Bloom:** baixo, só no brilho do líquido. Madeira e folha são desenho fosco.

### MORT — corromper (doença espiritual)
- **Silhueta:** sigilo satânico desenhado, garra/mão esquelética, marca gravada.
  Um sigilo **grande e único**, nunca mini-sigilo repetido por SQM virando textura.
- **Movimento:** lentamente invasivo: a marca aparece, o sangue escorre das linhas,
  a mão emerge e arrasta, o resíduo fica e continua "doente" depois da magia.
  Mesmo mas mort deve parecer corrupção do lugar, não explosão.
- **Impacto:** a marca **gravada no mob** + tick de curse visível (ferida que
  reabre). O dano contínuo já existe; falta o visual de infecção.
- **Resíduo:** protagonista absoluto — poça de sangue, sigilo apagando devagar,
  cinza. É o elemento que mais deve sujar o mundo e por mais tempo.
- **Luz:** vermelha baixa e suja, vindo do chão/sigilo, sem clarão. Sangue não
  ilumina como fogo; ele **mancha** a luz.
- **Bloom:** baixo, só nas linhas do sigilo. Sangue com bloom vira gelatina brilhante.

### HOLLOW — distorcer (erro na realidade)
- **Silhueta:** fenda assimétrica única, forma que **muda enquanto existe** —
  alonga, torce, abre e fecha torto. Nunca círculo perfeito, nunca cópia por SQM.
- **Movimento:** instável e sugando: tudo ao redor converge para dentro em espiral
  irregular; a fenda pulsa sem ritmo, desloca-se deformando o fundo.
- **Impacto:** **implosão** — colapsa para dentro com estalo seco e distorção
  residual breve. É a única magia que termina menor do que começou.
- **Resíduo:** distorção breve no lugar + poeira caindo de volta. Nada material fica;
  o que fica é o espaço "errado" por um instante.
- **Luz:** **negativa** — hollow rouba luz: escurece o entorno, apaga tocha perto,
  o núcleo é o ponto mais preto da tela. É a única assinatura de luz que nenhum
  outro elemento pode copiar.
- **Bloom:** zero no núcleo (preto não brilha); mínimo nas franjas de aberração,
  e só enquanto houver animação de forma. Aberração sem movimento é o PNG reprovado.

---

## 3. HOLLOW — o maior fracasso, e como torná-lo vivo

Diagnóstico sem rodeio: hoje hollow é `SPR.rift` — um sprite de fenda com aberração
cromática **embutida na textura** — desenhado repetido por SQM no fluxo e no tileFx,
com cópias deslocadas ±2,2px fingindo aberração, nuvem void por cima, mãos
emprestadas do mort e distorção por fatias anulares ao redor. A forma nasce pronta,
não muda de verdade durante a vida, e morre por fade. É um PNG com enfeite.
O objetivo não é embelezar: é dar **vida** — sucção, massa e distorção como
comportamento, usando só os sistemas atuais.

### 3.1 Sensação de sucção
Sucção não se desenha no objeto; desenha-se **no que está ao redor dele**.
- Partículas/dust existentes devem **nascer longe e morrer na fenda**: poeira,
  cinza e faísca do ambiente convergindo em espiral irregular (o modo `vortex` do
  fluxo já calcula velocidade tangencial+radial — hoje ele move blobs de fenda;
  deve mover **matéria do entorno para dentro**).
- Luz convergindo: fontes de luz próximas **deslizam em direção à fenda e apagam**
  nela (luz dinâmica já tem posição/intensidade por fonte).
- O mob alvo é **puxado visualmente**: squash/inclinação em direção à fenda durante
  o colapso (hit reaction já existe), sem mudar posição de gameplay.
- Som imaginado: silêncio que puxa. Visualmente: **nada sai da fenda**. Se algo
  irradia para fora, virou explosão roxa.

### 3.2 Sensação de massa
Massa é inércia: a fenda **demora** para abrir, resiste, pulsa com peso.
- Abertura lenta com overshoot torto (easeOutBack assimétrico: escala X e Y com
  curvas diferentes — `drawSpr` já aceita sx/sy/skew por instância).
- Pulsação irregular de forma: aspecto, ângulo e skew oscilando com ruído da seed
  em frequências diferentes — a silhueta nunca repete dois frames seguidos.
- Deslocamento com arrasto: ao se mover (hover/hur), a fenda deforma na direção
  contrária ao movimento, como ferro líquido pesado, e o rastro é distorção, não poeira.
- Reflexos especulares roxos/brancos **deslizando** sobre a superfície conforme a
  forma muda (camada do atlas deslocada por tempo) — ferro fluido, não textura colada.

### 3.3 Sensação de distorção
- A distorção por fatias anulares já existe (`drawHollowDistortion`) e está certa
  como técnica; está errada como **enfeite em volta de PNG parado**. Com a fenda
  viva, a distorção deve acompanhar a forma: raio e aspecto seguindo a pulsação,
  intensidade subindo no colapso e caindo depois.
- Aberração cromática só nas **bordas em movimento** e proporcional à velocidade
  da deformação. Parada, some. Aberração constante = filtro barato.
- O fundo atrás da fenda deve **dobrar para dentro**: fatias deslocadas
  tangencialmente em direção ao núcleo, não girando em anel decorativo.

### 3.4 O que remover
- Mãos esqueléticas (assinatura de MORT — hollow com mão é mort roxo).
- Nuvem void (blob genérico).
- Fenda repetida por SQM em hur/mas/área — **um objeto único** por magia.
- Aberração embutida no sprite e cópias ±2,2px constantes.
- Caveira no centro como enfeite estático (se ficar, que seja forma que emerge e
  some dentro da massa, nunca logotipo).
- Anel de acreção perfeito e cúpula de utamo hollow — círculo perfeito é proibido.
- Sigilo de abertura e glow roxo radial.

### 3.5 O que parece PNG estático (e por quê)
1. A silhueta nasce pronta do atlas e só gira/escala — forma não evolui.
2. A aberração está **pintada** na textura: não reage a nada.
3. Repetição por SQM: 16 cópias do mesmo desenho em cone/campo leem como textura.
4. Fade in/out por alpha (`env = sin(p·π)`) é morte de PNG, não colapso.
5. Nada do entorno reage: partículas, luz e mob ignoram a fenda. Sem reação do
   mundo, não há massa nem sucção — há adesivo.

### 3.6 Resolver só com sistemas atuais
| Necessidade | Sistema existente | Uso novo |
|---|---|---|
| Forma viva | Atlas + `drawSpr` sx/sy/skew/flip | 1 fenda única, deformação por ruído da seed em 3 frequências |
| Sucção | Fluxo modo `vortex` + dust | Poeira do entorno convergindo e morrendo na fenda |
| Massa | Easing (easeOutBack/InOut) + hit-stop | Abertura pesada, colapso com hit-stop curto |
| Distorção | `drawHollowDistortion` | Acompanhar forma/pulsação; aberração só em movimento |
| Luz negativa | Luz dinâmica BFS | Escurecer entorno, apagar fonte próxima, núcleo preto |
| Trajetória | Hover + ribbon trail | Fenda torta se deslocando, rastro = distorção |
| Campo (mas) | Propagação SQM + fluxo vortex | Uma falha central engolindo o campo alcançável |
| Proteção (utamo) | Aura grudada + distorção | Espaço errado orbitando torto, sem bolha/anel |

Critério de aceitação do hollow refeito: vídeo de 0,5s em preto e branco mostra
**algo assimétrico sugando o entorno e colapsando para dentro**. Se parecer mancha
escura parada, falhou de novo — não importa a aberração.

---

## 4. Showcase de 3 minutos

Sócio jogando livre por 3 minutos. A seleção abaixo assume a hierarquia da seção 1
aplicada; hoje, sem corte, a demonstração depende de roteiro guiado porque 15 de 26
magias são C/D.

### 4.1 As 5 que devem brilhar (trailer)
1. **Exevo gran mas tera (S)** — plantas carnívoras mordendo. Já é a prova da Bíblia.
2. **Exevo frigo hur (A)** — estalagmites com flicker e ruptura. Matéria sólida.
3. **Exevo flam hur (A)** — corrente/serpente de fogo ocupando o espaço.
4. **Exevo gran mas mort (B→A)** — com sigilo único gigante que sangra e resíduo.
5. **Exevo gran mas hollow (D→assinatura)** — refeito como falha única que engole
   o campo. É o elemento novo da vocação; se ele brilhar, o showcase inteiro sobe.
   (Enquanto não refeito: **não mostrar**. Substituir por gran mas frigo.)

### 4.2 As 5 que podem ser apenas boas
1. Exevo gran mas frigo — campo de cristais quebrando junto.
2. Exevo gran mas flam — incêndio se propagando, resíduo chamuscado.
3. Exori flam — serpente de fogo no alvo (sem orbe redondo).
4. Exori frigo — cristal crescendo no mob e rompendo.
5. Utevo lux — não é identidade, é a prova de iluminação moderna. Obrigatório no roteiro.

### 4.3 As 5 que devem ser simplificadas (ou escondidas até refazer)
1. **Utamo hollow** — simplificar para distorção orbitando torto; sem bolha/anel.
2. **Utamo vis** — simplificar para rede de arcos orbitais; sem cúpula azul.
3. **Exura** — decidir dono (SAN geométrico ou luz quente neutra); tirar cruz verde.
4. **Exevo mort pluvia** — simplificar para sigilo que sangra; sem chuva/nuvem.
5. **Exevo gran vis lux** — simplificar para linha de circuito com nós; sem barra de halo.
   (Exori vis, exori san e vis hur não são "simplificar": são **refazer** como
   conexão/convergência — ou esconder do dock até lá.)

---

## 5. Tabelas finais

### 5.1 Sistema da engine

| Sistema da Engine | Manter | Reduzir | Aumentar | Motivo |
|---|---|---|---|---|
| fxGround | Sim | Preenchimento por SQM | Nascimento/marca/geometria de chão | Palco de TERA/FRIGO/MORT/VIS/SAN |
| fxTop | Sim | Nuvem/orbe/flash morando aqui | Um objeto-assinatura grande | Projétil/objeto legível tipo Terraria |
| fxAll | Sim | — | — | Só alimenta bloom; correto como está |
| Bloom seletivo | Sim | Papel de identidade | Nada | Tempero de núcleo; forma vem antes |
| Luz dinâmica | Sim | Clarão genérico por tile | Comportamento (tremular, pulsar em cadeia, apagar no hollow) | Iluminação vende showcase; cor não é identidade |
| Atlas procedural | Sim | Sprite estático repetido | Objetos com ciclo de vida animado | Maior autor de silhueta disponível |
| Partículas/dust | Sim | Emissão de campo subindo | Física própria por elemento, rastro/impacto | Assinatura de movimento, não massa |
| Resíduos | Sim | — | Duração, prioridade de orçamento, forma autoral | Memória da magia; protagonista de MORT |
| Fluxo/turbulência | Sim | Massa cobrindo campo | Direção-verbo (convergir, propagar, expandir, sugar) | Movimento é metade da Bíblia |
| Sigilos | Só do dono | Abertura em toda magia | Escala de campo (MORT), geometria que fecha (SAN) | Assinatura banalizada não assina nada |
| Shake/hit-stop | Sim | — | Hit-stop em ruptura/colapso | Peso no momento memorável |
| Flash reduzido | Sim | Flash colorido por elemento | Nada | Pontua impacto; identidade zero |
| Nuvem genérica | Quase nunca | Tudo | Nada | Blob recolorido é o genérico nº 1 |
| Hover | Sim | Orbe esférico universal | Objeto por elemento (nó, broto, serpente, fenda) | Conceito certo, execução recolorida |
| Propagação SQM | Sim | — | Ordem de acendimento/crescimento como leitura | Já contorna parede; vira gramática visual |
| Seed por cast | Sim | Variação sem gramática | Variação dentro da silhueta autoral | Nunca igual, sempre reconhecível |

### 5.2 Elemento

| Elemento | Silhueta | Movimento | Impacto | Resíduo |
|---|---|---|---|---|
| FLAM | Serpente/língua de chama assimétrica | Expande consumindo, propaga irregular | Envolve o mob e cresce | Chão chamuscado, brasa apagando |
| FRIGO | Estalagmites facetadas | Cresce com flicker, segura, rompe | Ruptura sincronizada em estilhaços | Poça de derretimento, névoa rente ao chão |
| VIS | Linhas e nós, constelação/circuito | Propaga em cadeia, ordem legível | Circuito fecha entre pontos/mobs | Marcas finas nos nós, some rápido |
| SAN | Hexágonos/anéis simétricos limpos | Converge para um ponto perfeito | Feixe vertical fino e exato | Nenhum ou hexágono fino apagando |
| TERA | Mandíbula vegetal, raiz, galho | Brota do solo, morde em tempos | Mordida fechando / raiz apertando | Poça de veneno, raiz morta |
| MORT | Sigilo único, garra, marca | Invade devagar, sangue escorre | Marca gravada + ferida que reabre | Sangue, sigilo e cinza que ficam |
| HOLLOW | Fenda assimétrica que muda de forma | Instável, suga o entorno | Implosão para dentro, estalo seco | Distorção breve, poeira caindo de volta |

### 5.3 As 20 mudanças de maior impacto sem reescrever a engine

Ordenadas por impacto visual percebido ÷ custo, assumindo poucos dias antes da apresentação.

1. **Esconder as D do dock** (hollow inteiro até refazer, exori vis/san, vis hur,
   utamo hollow). Showcase não mostra o que envergonha. Custo: minutos.
2. **Remover nuvem genérica** de frigo/flam/mort/hollow/vis. Leitura sobe na hora.
3. **Remover glow radial por tile e flash colorido.** Menos massa brilhante, mais silhueta.
4. **Sigilo só do dono:** MORT satânico, SAN geometria, VIS circuito. FLAM/FRIGO/TERA/HOLLOW sem sigilo de abertura.
5. **Mãos só em MORT.** Hollow para de ser mort roxo.
6. **Mini-sigilo por SQM fora; mas mort com um sigilo gigante** que sangra, mãos nos vértices.
7. **Plantas carnívoras e estalagmites maiores**, timing de mordida/ruptura como protagonistas.
8. **Sincronizar ruptura do gelo** por anéis de propagação (gran frigo e mas frigo): um evento, não textura.
9. **Exori flam sem orbe:** hover língua contorcendo, disparo serpente com ribbon grosso + línguas procedurais.
10. **Hollow como objeto único vivo:** uma fenda deformando por ruído, poeira convergindo, luz apagando ao redor, colapso para dentro. Sem cópia por SQM, sem mão, sem nuvem.
11. **Resíduo com prioridade e forma autoral:** MORT suja por mais tempo; FLAM chamusca; TERA deixa poça; FRIGO derrete. Resíduo acima de partícula de campo no orçamento.
12. **Dust com verbo próprio:** brasa sobe, sangue cai pesado, estilhaço gira e cai, esporo flutua, faísca salta entre nós. Fim do `fieldParticles 'rise'` universal.
13. **VIS como circuito:** nós + arcos ligando pontos/mobs na ordem da propagação; sem nuvem, sem orbe, sem raio do céu. (Hur, lux e mas viram a mesma gramática em escalas diferentes.)
14. **SAN como convergência:** hexágonos/anéis fechando no alvo, feixe fino, zero partícula aleatória, bloom baixo.
15. **TERA sempre nasce do solo:** exori tera vira raiz/broto irrompendo sob o mob; veneno só como resíduo/escorrimento.
16. **Arcanista desenha antes, Conjurador ocupa:** preparação geométrica exclusiva do Arcanista; Conjurador sem sigilo geométrico, com objeto único grande. Diferenciação legível em preto e branco.
17. **Luz com comportamento:** FLAM tremula, FRIGO estável, VIS pulsa em cadeia, SAN contida num ponto, MORT mancha de baixo, HOLLOW apaga o entorno. Cor é o menor dos sinais.
18. **Bloom como teste de qualidade:** toda magia aprovada precisa passar com Brilho BAIXO. Se só funciona no ALTO, volta para desenho.
19. **Spam mantém silhueta:** continuação é o mesmo objeto/verbo em ritmo, não versão genérica menor. Abertura única continua; identidade não pode ser só da abertura.
20. **Roteiro de demonstração embutido:** sequência guiada (penumbra → utevo lux → frigo hur → flam hur → mas tera → mas mort → porta/propagação) para o sócio ver o melhor nos primeiros 3 minutos, sem cair numa D.

---

## 6. Critério de aceitação (para não repetir o ciclo)

Uma magia só está pronta para showcase quando passar nos quatro testes, no iPhone:

1. **Preto e branco, 0,5s:** screenshot dessaturada é identificável pelo elemento.
2. **Brilho baixo:** com bloom mínimo, a forma continua legível.
3. **Spam de 5s:** continuação mantém silhueta e verbo, não vira massa colorida.
4. **Sem cor trocada:** se trocar a paleta de duas magias no código as torna
   intercambiáveis, as duas estão erradas.

O protótipo já tem o que Terraria tem de infraestrutura: camada de objeto, dust,
rastro, luz local, resíduo, orçamento. O que falta não é sistema — é **autoria por
elemento dentro dos sistemas**: um objeto-assinatura, um verbo de movimento, um
impacto memorável e um resíduo próprio para cada elemento, com todo o resto
calado. Quando FLAM for serpente, VIS for circuito, SAN for geometria, MORT for
marca que fica e HOLLOW for espaço errado sugando o mundo, a cor volta a ser
tempero — e aí sim parece um Tibia moderno.
