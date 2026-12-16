# Reanálise pela Bíblia Visual — Magias do Protótipo Tibia

> Reanálise de todas as magias usando a bíblia visual do Rafael, a partir do código real
> (`~/workspace/tibia-prototype/game.js`, 3.254 linhas) e da análise anterior
> (`analise-profunda-projeto.md`). Nenhuma alteração foi feita no jogo.
> Veredito do autor que motiva este documento: boneco ótimo; magias genéricas sem
> identidade; hollow tosco, sem animação, "só um PNG estático de aberração cromática".

---

## 0. A regra que julga tudo

**Elemento = material + comportamento + silhueta + movimento. Nunca cor.**

Teste máximo: screenshot em preto e branco, vídeo de 0,5 segundo, SQM de 32px no celular.
Se a magia só é reconhecível pela cor, ela falhou — não importa quantas partículas tenha.

| Elemento | Verbo | Material | Silhueta | Movimento | Nunca |
|---|---|---|---|---|---|
| FLAM | expandir | fogo vivo | serpentes, ondas, línguas | orgânico, agressivo, criatura | esfera vermelha, glow genérico, explosão circular MMO |
| FRIGO | cristalizar | gelo, vidro congelado | espinhos, estalagmites, cristais facetados | crescimento rápido + ruptura | fumaça/nuvem/blob azul |
| TERA | brotar | raízes, madeira, veneno, plantas | galhos, espinhos, raízes, mandíbulas vegetais | crescimento explosivo, nasce do solo | projétil/fumaça verde genérica |
| VIS | conectar | energia arcana | arcos, linhas, constelações, circuitos | propagação inteligente entre pontos | orb/plasma azul genérico |
| SAN | convergir | luz sagrada | hexágonos, anéis, formas limpas | precisão absoluta, ordem | caos, partículas aleatórias |
| MORT | corromper | sangue, cinzas, maldição | garras, marcas, feridas, sigilos | lentamente invasivo, deixa resíduo | fumaça verde, veneno reciclado |
| HOLLOW | distorcer | vácuo, ferro líquido negro, falha na realidade | assimétrica | instável, absorve/dobra/deforma | círculo preto perfeito, PNG estático, aberração sem animação |

Classes: **Arcanista** = precisão, canalização, inteligência, controle — preparação, foco,
trajetória legível. **Conjurador** = volume, matéria, força bruta, invasão do espaço —
toda magia ocupa o mundo.

Referências positivas: Terraria vanilla, Calamity, Stars Above, Gem Staff Reworks, Hades,
Wizard of Legend. Foco é identidade, não quantidade de partículas. Protótipo é demonstração
para sócios: magias memoráveis, iluminação moderna, direção consistente, caminho para um
Tibia moderno. **Não reescrever a engine** — bloom, luz dinâmica, partículas, hover,
castHur/Mas/Area, atlas procedural e render mobile já existem e devem ser a base.

---

## 1. Diagnóstico estrutural (por que o código produz genérico)

Antes das magias individuais, o problema está na arquitetura de VFX. Quatro evidências
diretas do código:

### 1.1 `ELEMENTS` é, literalmente, uma tabela de cores

```js
const ELEMENTS={
  fire:{core:'#ffe98a',mid:'#ff8a2a',dark:'#c2430d',glow:'rgba(255,122,26,',parts:[...],dust:'ember'},
  hollow:{core:'#ffffff',mid:'#b79cff',dark:'#0a0618',glow:'rgba(140,110,255,',parts:[...],dust:'voidmote'},
  mort:{...}, energy:{...}, ice:{...}, holy:{...}, earth:{...}
};
```

Trocar de elemento troca `core/mid/dark/glow/parts/dust`. Não há campo de silhueta,
comportamento, nascimento, morte ou proibição. A bíblia pede o inverso: cor é a
**última** camada, não a definição.

### 1.2 Quatro arquétipos para 26 magias

`castStrike`, `castHur`, `castMas`, `castArea` executam a mesma coreografia para todos
os elementos: sigilo de abertura (se houver) → antecipação de 0,20–0,26s → `fillTiles`
(tileFx por SQM) + `spawnFlow` + `fieldParticles` + `fieldLights` + flash + dano.
As diferenças entre, por exemplo, `masFlam` e `masMort` são: `kind`, nuvem
(`ember`/`ash`), flash, mãos e paleta. A **gramática visual é idêntica**.

Pior: parâmetros mortos da era Pixel VFX (`fx:'flamePillar'`, `centerFx:'blackHole'`,
`coneFx:'fireBreath'`, `palette`, `fxOpts`) continuam no `castSpell` mas não são lidos
pelos arquétipos atuais. São fósseis que dão falsa sensação de diferenciação por magia.

### 1.3 `FLUID` diferencia física, não identidade

`FLUID` varia `speed/turb/visc/emit/size/shape` por elemento. Isso é comportamento
numérico, invisível como identidade: sangue lento e veneno viscoso, no celular, em
0,5s, leem como "fluido colorido escorrendo". Viscosidade sem silhueta não passa no
teste preto-e-branco.

### 1.4 Nuvem, sigilo e orbe são sistemas únicos recoloridos

- `drawClouds`: mesmo `puffCluster` para storm/ash/ember/frost/void, só muda a cor.
  Nuvem é a silhueta mais genérica possível — e é usada por vis, frigo, flam, mort e hollow.
- `drawSigils`: mesmo sprite rúnico girando; o estilo é **inferido da cor**
  (`s.color==='#ff8a2a'` → fire). Sigilo virou enfeite de abertura para quase tudo,
  quando pela bíblia sigilo é assinatura de MORT (e, no máximo, geometria de SAN/VIS).
- `drawOrbs`: mesmo orbe com sprite trocado por elemento + halo + pulso. Para VIS e SAN
  isso viola a bíblia de forma explícita ("nunca orb genérica azul", "nunca caos").
- `vol` (volume do Conjurador) quase não faz nada: muda velocidade de rotação do sigilo
  e um shake de 1,5px no hur. Volume não é flag, é ocupação do espaço.

**Conclusão estrutural:** o jogo tem sistemas bons (hover, propagação, luz, bloom seletivo,
orçamento) executando uma gramática única. Identidade não vai nascer de mais camadas;
vai nascer de **comportamentos diferentes por elemento dentro dos arquétipos existentes**.

---

## 2. Teste preto-e-branco por elemento (estado atual)

| Elemento | Passa em P&B? | Por quê |
|---|---|---|
| FLAM | **Parcial** | Língua de chama procedural tem silhueta própria; mas hur/mas viram massa com nuvem ember e glow — em P&B confunde com mort/hollow. |
| FRIGO | **Sim, o melhor** | Estalagmite facetada com flicker + ruptura é silhueta e movimento únicos. Nuvem frost por cima atrapalha. |
| TERA | **Parcial→sim no mas** | Raiz + planta carnívora mordendo é inconfundível; exori/hur com poça verde viram blob. |
| VIS | **Não** | Nuvem + raio + orbe azul. Em P&B é "tempestade genérica", não conexão/circuito. Raio sozinho não é identidade VIS da bíblia. |
| SAN | **Não** | Orbe dourado + feixe de luz + partículas. Em P&B é blob brilhante com caos — o oposto de ordem/hexágono. |
| MORT | **Parcial** | Pentagrama + mão esquelética passam; sangue/poça/fumaça não. Sigilo em todo SQM dilui a marca. |
| HOLLOW | **Não** | Fenda estática com aberração embutida no sprite, girando devagar. Em P&B é mancha escura assimétrica sem vida — exatamente a crítica do Rafael. |

---

## 3. Magia por magia

Legenda: **Respeita / Parcial / Viola** a bíblia. Para cada magia: o que está genérico,
o que cortar, o que enfatizar e ajuste usando só sistemas existentes
(bloom, luz dinâmica, partículas/dust, hover, ribbon trail, tileFx, fluxo/ruído,
atlas procedural, nuvens/raios, sigilos, mãos, plantas, propagação, shake/hit-stop).

### 3.1 Arcanista

Identidade esperada da classe: preparação visível, foco, trajetória legível, controle.
Hoje o Arcanista tem sigilo + canalização convergindo — mas o Conjurador também recebe
sigilo na maioria das magias, então a preparação não diferencia classe nenhuma.

#### exori vis — **Viola**
- **Genérico:** orbe de faíscas pairando e disparando (`castStrike` + `SPR.orb.energy`),
  nuvem+raio no impacto. É literalmente a "orb genérica azul" proibida.
- **Cortar:** orbe, nuvem de tempestade no impacto, partículas convergindo aleatórias.
- **Enfatizar:** CONECTAR. O hover deve ser um **nó** (ponto) que desenha linhas/arcos
  até pontos ao redor (grimório, chão, alvo) formando constelação/circuito; o disparo é
  a energia **propagando pelo caminho** mago→nó→alvo, com arcos saltando entre pontos.
- **Ajuste com sistemas atuais:** reusar `beams`/`bolts` como arcos finos entre pontos,
  ribbon trail como linha de conexão, dust `spark` só nos nós. Hover continua, mas o
  objeto pairando é um nó com linhas, não uma esfera.

#### exori frigo — **Parcial (perto de respeitar)**
- **Genérico:** cristal girando como projétil é aceitável, mas o impacto usa o mesmo
  `fillTiles`+fluxo radial de todo exori.
- **Cortar:** fluxo radial genérico no impacto, glow azul em volta do cristal.
- **Enfatizar:** CRISTALIZAR no alvo: cristal **cresce a partir do mob** (espinhos
  nascendo do corpo/chão sob ele), congela por um instante e **quebra** em estilhaços.
- **Ajuste:** tileFx de gelo já tem flicker+ruptura+shatter — usar ele como impacto
  principal e remover fluxo/poça. Trajetória: cristal fino e rápido, sem halo.

#### exori tera — **Viola**
- **Genérico:** "pedra/raiz verde" voando como projétil. Bíblia: tera **nasce do solo**,
  nunca projétil verde genérico.
- **Cortar:** orbe/projétil voador, poça no impacto como efeito principal.
- **Enfatizar:** BROTAR no alvo: raiz/tronco irrompe do chão sob o mob, galhos abraçam,
  líquido venenoso escorre da madeira. O hover pode ser semente/broto sobre o grimório
  que "planta" a marca no alvo — trajetória legível sem virar projétil.
- **Ajuste:** reusar `SPR.root` + tileFx earth como impacto; hover vira broto pequeno
  com linhas de raiz até o chão. Veneno é resíduo, não o projétil.

#### exori san — **Viola**
- **Genérico:** orbe dourado pulsante tipo cometa + flash. Caos com glow, proibido.
- **Cortar:** orbe, partículas aleatórias, flash de tela, rastro de cometa.
- **Enfatizar:** CONVERGIR: hexágonos/anéis limpos se fechando sobre o alvo até um
  **ponto perfeito**, depois um feixe vertical fino e preciso. Ordem, geometria, silêncio
  visual antes do impacto.
- **Ajuste:** sigilo hexagonal (novo estilo no atlas) encolhendo no alvo + `holyBeam`
  estreito. Sem dust aleatório; no máximo motes alinhados subindo em coluna.

#### exevo vis hur — **Viola**
- **Genérico:** tempestade direcional com nuvens e raios caindo — é clima, não inteligência
  mágica. Nuvem é a silhueta proibida por associação (blob) e rouba a leitura do leque estreito.
- **Cortar:** nuvens de tempestade, raios do céu, groundSpark em cada SQM.
- **Enfatizar:** circuito avançando: arcos **ligando SQM a SQM** na ordem do leque,
  nós acendendo em sequência, propagação inteligente que contorna parede pela propagação
  já existente. Leque estreito = precisão do Arcanista.
- **Ajuste:** `bolts` horizontais entre centros de tile alcançáveis + nós (dust spark
  concentrado), ripple por distância de propagação já existe — usar como ordem de acendimento.

#### exevo frigo hur — **Respeita (melhor hur do jogo)**
- **Genérico:** nuvem frost acompanhando a onda e fluxo de partículas por cima dos cristais.
- **Cortar:** nuvem frost, fluxo, glow radial por tile.
- **Enfatizar:** fileira de estalagmites crescendo em cadeia, flicker presas ao chão,
  soltando e quebrando. Só matéria sólida.
- **Ajuste:** manter tileFx ice como protagonista; névoa fria só como resíduo fino no
  chão depois da ruptura, nunca sobre os cristais.

#### exevo gran vis lux — **Parcial**
- **Genérico:** feixe reto com halo em camadas ainda lê como "barra de energia", apesar
  dos arcos laterais. Não conecta pontos, só atravessa.
- **Cortar:** halo grosso, nuvem+raio no fim do feixe, partículas convergindo.
- **Enfatizar:** linha de circuito: feixe fino com **nós** ao longo do caminho e arcos
  saltando entre nós e para mobs próximos ao trajeto. Para na parede = circuito interrompido.
- **Ajuste:** reusar `beams` com largura menor + nós de dust spark + arcos curtos
  (`bolts` pequenos) entre nós. Precisão Arcanista: trajetória perfeitamente legível.

#### exevo gran frigo — **Parcial**
- **Genérico:** "explosão de gelo 3×3" com fluxo radial e nuvem frost — explosão circular
  de MMO com tema gelo.
- **Cortar:** fluxo radial, nuvem, flash.
- **Enfatizar:** cristalização em bloco: os 9 SQM congelam como **placa única facetada**
  que racha e quebra em estilhaços ao final. Crescer → segurar → romper.
- **Ajuste:** tileFx ice sincronizado (mesmo lag) para ler como um objeto só; shatter
  já existe a 80% da duração — sincronizar a quebra de todos os tiles.

#### utamo vis — **Viola**
- **Genérico:** cúpula de escudo azul girando + sigilo. Escudo genérico de MMO; VIS não é bolha.
- **Cortar:** cúpula facetada, glow azul.
- **Enfatizar:** rede de arcos/linhas ao redor do mago ligando pontos em órbita —
  constelação defensiva. Dano recebido acende o arco correspondente.
- **Ajuste:** reusar aura grudada + arcos entre nós orbitais (dust spark + linhas finas);
  sigilo só na conjuração, não permanente.

#### exevo gran mas vis — **Viola**
- **Genérico:** campo de nuvens com raios em ondas. É o vis hur maior, não outra magia.
  Em P&B, tempestade. Não conecta nada.
- **Cortar:** nuvens de tempestade sobre o campo, raios aleatórios do céu.
- **Enfatizar:** **circuito gigante**: nós nos mobs e em pontos do campo ligados por arcos
  que propagam em cadeia (mob→mob), constelação desenhada no chão seguindo a propagação
  por SQM caminhável. O campo inteiro vira placa de circuito viva.
- **Ajuste:** `storms` vira propagador de arcos entre alvos/pontos alcançáveis; luz azul
  só nos nós; sem nuvem. É a magia-assinatura do Arcanista se for refeita assim.

#### exevo gran mas frigo — **Parcial**
- **Genérico:** campo de tileFx gelo + nuvem frost + flash. Cristais por SQM repetidos
  leem como textura, não como evento de cristalização.
- **Cortar:** nuvem frost, flash, fluxo radial, glow por tile.
- **Enfatizar:** onda de cristalização: frente de gelo avançando pela propagação,
  cristais maiores perto do centro, tudo **quebra junto** no final em chuva de estilhaços.
- **Ajuste:** ripple já usa distância de propagação — sincronizar crescimento e shatter
  por anéis de distância; variação de altura por distância, não aleatória pura.

#### exevo gran mas tera — **Respeita (melhor mas do jogo)**
- **Genérico:** poça verde + fluxo de líquido por baixo das plantas compete com as
  mandíbulas; sigilo verde de abertura não pertence a tera.
- **Cortar:** sigilo de abertura, fluxo líquido cobrindo o campo, flash verde.
- **Enfatizar:** plantas carnívoras mordendo + raízes irrompendo entre elas. Veneno só
  escorrendo das mandíbulas e em poças pequenas onde a planta nasceu.
- **Ajuste:** aumentar protagonismo das plantas (escala/timing de mordida), reduzir
  blobs de poça. É a prova de que silhueta autoral funciona: em P&B, mandíbula vegetal
  é inconfundível.

### 3.2 Conjurador

Identidade esperada: volume, matéria, força bruta, invasão do espaço. Hoje o Conjurador
usa os mesmos arquétipos com cone mais largo (1→3→5→7) e flag `vol` quase decorativa.
Largura não é volume: volume é matéria ocupando o mundo e empurrando a leitura da tela.

#### exori flam — **Parcial**
- **Genérico:** chama pairando como projétil ainda é "bola de fogo" com sprite melhor.
  Bíblia: fogo é criatura, serpente, língua — nunca esfera.
- **Cortar:** orbe de chama redondo, halo.
- **Enfatizar:** **serpente de fogo**: hover é chama viva se contorcendo sobre a mão/cajado;
  disparo é língua/serpente ondulando até o alvo e **envolvendo** o mob, crescendo ao consumir.
- **Ajuste:** ribbon trail grosso com línguas procedurais ao longo do trajeto (já existe
  `drawProceduralFlame`); impacto = tileFx fire crescendo, sem fluxo radial.

#### exori hollow — **Viola (pior do jogo, junto dos outros hollow)**
- **Genérico:** orbe buraco negro girando + mão de esqueleto no impacto. Mão é assinatura
  de MORT, não de hollow; orbe circular perfeito é proibido.
- **Cortar:** orbe circular, mão esquelética, aberração como enfeite.
- **Enfatizar:** DISTORCER: uma **fenda assimétrica** que nasce torta ao lado do mago,
  pulsa irregular, **suga** partículas e luz do entorno e se desloca deformando o fundo
  até o alvo, onde colapsa para dentro (não explode para fora).
- **Ajuste:** sprite de fenda precisa de animação de forma (escala não-uniforme animada,
  rotação instável, skew oscilando) + partículas convergindo para dentro + distorção
  existente seguindo o objeto. Sem animação de forma, continua PNG.

#### exori mort — **Parcial**
- **Genérico:** crânio pairando + mão + tick de curse. Crânio voador é projétil com tema.
- **Cortar:** crânio-projétil, fumaça decorativa.
- **Enfatizar:** CORROMPER: marca/sigilo vermelho **gravado no mob**, ferida que abre,
  sangue escorrendo, resíduo que fica. O tick extra já é comportamento de doença — o
  visual precisa mostrar infecção, não impacto.
- **Ajuste:** hover vira sigilo pequeno se formando; impacto = marca no alvo + garra
  arranhando (mão pode ficar aqui, é mort) + sangue pesado caindo. Resíduo obrigatório.

#### exevo flam hur — **Parcial (direção certa)**
- **Genérico:** cone de tileFx fogo + nuvem ember + fluxo. A corrente existe, mas a
  nuvem e o preenchimento por SQM achatam a serpente.
- **Cortar:** nuvem ember, glow por tile, partículas subindo genéricas.
- **Enfatizar:** **onda-serpente de fogo** alargando no final, línguas lambendo para
  frente, consumindo e deixando chão chamuscado. O fogo avança como criatura, não como cone pintado.
- **Ajuste:** fluxo wave com línguas procedurais maiores e menos tileFx; resíduo de
  cinza/brasa como assinatura. Shake leve mantido (força bruta).

#### exevo hollow hur — **Viola**
- **Genérico:** cone de fendas estáticas repetidas por SQM + nuvem void + mãos.
  Repetição de PNG é o oposto de falha na realidade.
- **Cortar:** tileFx de fenda repetido, nuvem void, mãos.
- **Enfatizar:** uma **rasgadura única** avançando: o espaço à frente do mago se abre
  torto, suga partículas e luz para dentro enquanto alarga. Um objeto, não 16 cópias.
- **Ajuste:** fluxo vortex alongado com distorção acompanhando a frente; partículas
  convergindo para a fenda; forma assimétrica animada por seed.

#### exevo mort hur — **Parcial**
- **Genérico:** cone de sangue/fumaça com mini-sigilo em cada SQM e mãos — sigilo repetido
  vira textura, perde o caráter de marca/maldição.
- **Cortar:** mini-sigilo por SQM, nuvem ash, fumaça como massa principal.
- **Enfatizar:** onda de **sangue e garras**: fluido escuro pesado avançando rente ao
  chão, garras/mãos arrastando, um único sigilo grande na origem. Invasão lenta e suja.
- **Ajuste:** fluxo mort já é lento/pesado — protagonizar poça/sangue e mãos, sigilo
  só na canalização. Resíduo de sangue obrigatório no caminho.

#### exevo gran hollow — **Viola**
- **Genérico:** "colapso 3×3" = fluxo vortex + tileFx de fenda + nuvem void + mãos.
  Explosão circular com tema vazio.
- **Cortar:** mãos, nuvem, fendas repetidas nos 9 SQM.
- **Enfatizar:** **um** buraco assimétrico no alvo que **implode**: tudo ao redor é puxado
  para dentro (partículas, luz, poeira), forma instável, depois fecha com um estalo seco
  e distorção residual breve.
- **Ajuste:** distorção existente centrada no alvo + convergência de partículas +
  fenda única animada em forma. Dano no colapso, não na abertura.

#### exevo mort pluvia — **Parcial**
- **Genérico:** chuva 5×5 com nuvem ash e mãos. "Chuva" é clima genérico; mort não é meteorologia.
- **Cortar:** nuvem, chuva uniforme de partículas.
- **Enfatizar:** o sigilo satânico **sangra**: gotas pesadas e fios de sangue caem do
  sigilo sobre a área, marcas aparecem no chão, mãos emergem onde o sangue toca.
- **Ajuste:** sigilo grande como fonte visual única + dust blood com gravidade (já existe)
  + resíduo de sangue. Sem nuvem, sem fumaça como massa.

#### utamo hollow — **Viola**
- **Genérico:** anel de acreção + cúpula de escudo roxa girando. Anel circular perfeito
  é proibido; escudo-bolha é genérico.
- **Cortar:** cúpula, anel perfeito, nuvem void.
- **Enfatizar:** o espaço ao redor do mago está **errado**: distorção assimétrica orbitando
  torto, partículas sendo sugadas e desviadas, luz dobrando. Proteção por deformação, não por bolha.
- **Ajuste:** distorção existente grudada no personagem + partículas em órbita irregular
  convergindo; sem sprite de escudo.

#### exevo gran mas flam — **Parcial**
- **Genérico:** campo 13×13 de tileFx fogo + nuvem ember + flash. Em P&B, massa brilhante
  igual a outros mas. Explosão circular padrão MMO em escala maior.
- **Cortar:** nuvem ember, flash, glow por tile, fluxo radial uniforme.
- **Enfatizar:** o campo **pega fogo como criatura**: serpentes de chama se espalhando
  pela propagação, consumindo SQM a SQM, deixando cinza. Crescimento orgânico, não
  preenchimento simultâneo.
- **Ajuste:** ripple por propagação já existe — atrasar mais e variar altura das línguas
  por distância/seed para ler como propagação de incêndio; resíduo chamuscado forte.

#### exevo gran mas hollow — **Viola (a mais tosca segundo o autor)**
- **Genérico:** fendas estáticas repetidas + nuvem void + mãos + aberração embutida.
  Tudo que a bíblia proíbe, em campo enorme.
- **Cortar:** mãos, nuvem, fenda repetida por SQM, aberração como textura.
- **Enfatizar:** **uma falha de realidade** no centro: forma assimétrica gigante e
  instável sugando o campo inteiro — partículas, luz e poeira convergindo em espiral
  irregular, distorção nas bordas, silêncio visual no núcleo preto. O campo não
  "explode", ele é **engolido**.
- **Ajuste:** fluxo vortex já suga — protagonizar convergência + distorção + fenda única
  animada em forma; tileFx hollow fora. Se só uma magia for refeita, é esta.

#### exevo gran mas mort — **Parcial**
- **Genérico:** sangue + sigilo + mãos + nuvem ash em campo enorme. Os ingredientes são
  certos; a composição é a mesma dos outros mas.
- **Cortar:** nuvem ash, mini-sigilos repetidos, flash vermelho.
- **Enfatizar:** **um sigilo satânico gigante** desenhado no chão do campo, sangue
  escorrendo das linhas, mãos emergindo dos vértices, resíduo que fica depois que a
  magia acaba. Corrupção do lugar, não explosão.
- **Ajuste:** sigilo em escala de campo (sprite atual com raio maior, achatado) +
  sangue nas linhas + mãos só nos vértices. Lento e invasivo, mesmo sendo mas.

### 3.3 Comuns

#### exura — **Parcial**
- **Genérico:** cruz de cura verde + motes subindo. Cruz verde é linguagem de outro jogo;
  aqui cura não tem elemento definido e rouba o verde do tera.
- **Cortar:** cruz verde, glow verde.
- **Enfatizar:** decidir dono visual: se cura é SAN, anéis/hexágonos limpos convergindo
  no personagem; se é neutra, luz quente simples sem geometria de outro elemento.
- **Ajuste:** aura grudada já existe e está certa; trocar sprite e cor para a decisão acima.

#### utevo lux — **Respeita (função, não magia de identidade)**
- **Genérico:** sigilo + partículas na conjuração são enfeite desnecessário.
- **Cortar:** sigilo de abertura, canalização.
- **Enfatizar:** só a luz: halo quente acendendo ao redor do mago. É ferramenta de
  iluminação para sócios, não precisa de identidade elemental.
- **Ajuste:** manter como está, simplificar a conjuração.

---

## 4. Veredito por elemento

| Elemento | Veredito | Síntese |
|---|---|---|
| FLAM | Parcial | Língua procedural é o caminho; orbe/cone/nuvem puxam para genérico. Falta serpente/criatura. |
| FRIGO | **Melhor** | Silhueta e movimento certos (crescer-flicker-romper). Só cortar nuvem/glow/fluxo por cima. |
| TERA | Parcial→bom | Mas com plantas prova a bíblia; exori projétil viola. Tera tem que nascer do solo sempre. |
| VIS | **Viola** | Hoje é tempestade azul. Precisa virar conexão/circuito/constelação. Maior distância da bíblia junto com hollow. |
| SAN | **Viola** | Orbe+caos dourado. Precisa geometria limpa e convergência. Poucas magias, correção barata. |
| MORT | Parcial | Sigilo+mão+sangue são ingredientes certos; repetição por SQM e nuvem diluem. Falta marca/resíduo como protagonista. |
| HOLLOW | **Viola, pior** | PNG estático com aberração. Precisa animação de forma, sucção e distorção como comportamento, não textura. |

## 5. Veredito por classe

**Arcanista — parcial.** Preparação existe (sigilo + canalização + hover), mas é a mesma
preparação do Conjurador e os elementos vis/san violam a própria bíblia. Precisão aparece
no leque estreito e no feixe, não na linguagem visual. Correção: Arcanista é o único que
prepara com geometria (nós, hexágonos, circuitos); trajetória sempre desenhada.

**Conjurador — parcial.** Cone largo e mãos dão volume bruto, mas os arquétipos são os
mesmos e `vol` é decorativo. Invasão do espaço exige objetos únicos grandes (serpente,
fenda, sigilo gigante), não mais cópias por SQM. Correção: Conjurador quase nunca tem
preparação geométrica; a magia nasce como matéria e ocupa.

Regra prática de diferenciação: **Arcanista desenha antes de acontecer; Conjurador
acontece ocupando.** Se as duas classes tiverem sigilo de abertura igual, a diferenciação falhou.

---

## 6. O que preservar (não mexer)

- **Boneco aprovado:** animação fluida do personagem, capa, cajado/grimório, pose de cast,
  rotworm segmentado, sombras de contato.
- **Iluminação Diablo + utevo lux:** penumbra, luz por elemento, luz respeitando parede.
- **Colisão/propagação de área e de luz** (sala 3×3 com porta como caso canônico).
- **Dock/UX mobile** acima da barra do app, abas, cooldown no botão, preferências salvas.
- **Bloom só nas magias** recalibrado, flash reduzido fixo, shake/hit-stop em magia forte.
- **Hover como conceito** de exori (seleção de alvo legível), spam com abertura única,
  auto-lock com highlight azul no SQM, mana infinita/exaustão como ferramentas de teste.
- **Orçamento de partículas** com prioridade e degradação automática; efeito de outros
  players simplificado.
- **Plantas carnívoras e estalagmites** como prova de silhueta autoral dentro do sistema atual.

## 7. Prioridades de refação em fases

Sem reescrever engine. Cada fase jogável e julgável em uma sessão no iPhone.

### Fase 0 — Cortar o ruído (antes de adicionar qualquer coisa)
Remover nuvem genérica de todas as magias que não são tempestade (e questionar até nela),
glow radial por tile, flash decorativo, sigilo de abertura onde não é assinatura,
parâmetros mortos do Pixel VFX no `castSpell`. Critério: nenhuma magia perde leitura;
várias ganham. Se cortar piorar, a camada estava escondendo falta de silhueta.

### Fase 1 — Uma magia-assinatura por elemento (prova da bíblia)
Refazer 7 magias, uma por elemento, até passarem no teste P&B: exori flam (serpente),
exevo frigo hur (só cristal), exevo gran mas tera (plantas, já perto), exevo gran mas vis
(circuito), exori san (hexágonos convergindo), exevo gran mas mort (sigilo gigante que
sangra), exevo gran mas hollow (falha única que engole). Critério de aceitação: screenshot
em preto e branco de cada uma identificável por sócio que não viu o código; vídeo de 0,5s
sem som idem.

### Fase 2 — Propagar a gramática aos arquétipos
Com as assinaturas aprovadas, ajustar `castStrike/Hur/Mas/Area` para comportamento por
elemento (não só paleta): nascimento, trajetória, impacto e morte definidos por elemento
dentro dos sistemas existentes (fluxo, tileFx, dust, luz, distorção, plantas, mãos).
Critério: trocar a cor de duas magias no código não as torna intercambiáveis.

### Fase 3 — Diferenciar classes de verdade
Arcanista ganha preparação geométrica exclusiva; Conjurador perde sigilo geométrico e
ganha objetos únicos ocupando espaço. Critério: em P&B, dá para dizer a classe pela
forma de nascer da magia, não pelo tamanho do cone.

### Fase 4 — Spam, multidão e performance
Revalidar abertura única × continuação com a nova gramática (continuação mantém silhueta,
não vira versão genérica menor), stress com 20 casters, iPhone sem lag no gran mas mais
pesado. Critério: spam de 5s continua identificável; multidão degrada detalhe, não identidade.

---

## 8. Resumo executivo

O protótipo tem fundação forte e personagem aprovado, mas as magias ainda são
**arquétipos compartilhados vestidos com paleta, sprite e dust por elemento**.
Pela bíblia, frigo e mas tera provam que silhueta autoral funciona dentro da engine
atual; vis, san e hollow violam a identidade de forma explícita; flam e mort têm
ingredientes certos diluídos por nuvem, repetição por SQM e camadas competindo.

A refação não é "mais partículas" nem engine nova: é **cortar camadas genéricas e dar
a cada elemento um comportamento único** — conectar, convergir, brotar, cristalizar,
expandir como criatura, corromper deixando marca, distorcer sugando. Quando cada
elemento for reconhecível em preto e branco, a cor volta a ser tempero, não muleta.

---

## 9. Auditoria brutal de showcase (3 minutos para convencer um sócio)

Pergunta desta seção não é "funciona?". É: **"essa magia impressiona?"**

Objetivo: em 3 minutos, um sócio concluir que existe caminho real para um Tibia moderno
muito mais impactante. Protótipo de demonstração, não jogo final. Sem elogio, sem propor
efeito novo imediatamente, sem nova engine/shader/sistema/biblioteca/refactor massivo.
Tudo abaixo usa só o que já existe: bloom, luz dinâmica, partículas/dust, hover, ribbon,
tileFx, fluxo/ruído, atlas procedural, nuvens/raios, sigilos, mãos, plantas, propagação,
shake/hit-stop, dock e iluminação.

Classificação: **S** showcase principal · **A** muito boa · **B** boa o suficiente ·
**C** genérica · **D** precisa ser refeita.
Notas: impacto visual / identidade / clareza, 0–10.
P&B 0,5s: em screenshot preto e branco vista por meio segundo, saberia qual magia é?

### 9.1 Nota por magia

| Magia | Classe | Impacto | Identidade | Clareza | P&B 0,5s? | Diagnóstico curto |
|---|---|---:|---:|---:|---|---|
| exori vis | D | 3 | 2 | 4 | NÃO | Orbe azul proibido; carregado pela cor e pelo bloom. |
| exori frigo | B | 6 | 7 | 7 | SIM | Cristal lê; impacto genérico derruba. |
| exori tera | C | 4 | 4 | 5 | NÃO | Projétil verde; viola "nasce do solo". |
| exori san | D | 3 | 2 | 5 | NÃO | Sol dourado com caos; oposto de ordem. |
| exevo vis hur | D | 4 | 2 | 4 | NÃO | Tempestade com nuvem; não conecta nada. |
| exevo frigo hur | A | 8 | 9 | 8 | SIM | Estalagmite com flicker e ruptura: matéria sólida. |
| exevo gran vis lux | B | 6 | 5 | 8 | NÃO | Feixe legível, mas barra de energia genérica. |
| exevo gran frigo | B | 6 | 7 | 7 | SIM | Gelo lê; "explosão 3×3" é forma de MMO. |
| utamo vis | C | 4 | 3 | 6 | NÃO | Bolha azul de escudo. |
| exevo gran mas vis | C | 5 | 2 | 4 | NÃO | Tempestade grande; tamanho não é identidade. |
| exevo gran mas frigo | B | 7 | 8 | 7 | SIM | Campo de cristais quebrando lê em P&B. |
| exevo gran mas tera | S | 9 | 9 | 8 | SIM | Plantas carnívoras mordendo: única magia memorável hoje. |
| exori flam | B | 6 | 6 | 7 | SIM | Língua de chama lê; orbe ainda puxa para bola de fogo. |
| exori hollow | D | 2 | 2 | 3 | NÃO | PNG circular com aberração + mão emprestada do mort. |
| exori mort | C | 5 | 5 | 5 | NÃO | Crânio-projétil; marca/corrupção não aparece. |
| exevo flam hur | A | 8 | 8 | 8 | SIM | Corrente de fogo alargando ocupa o mundo. |
| exevo hollow hur | D | 3 | 2 | 3 | NÃO | Fenda estática repetida em cone. |
| exevo mort hur | C | 5 | 5 | 5 | NÃO | Sangue+fumaça+sigilo repetido vira textura. |
| exevo gran hollow | D | 3 | 2 | 4 | NÃO | Explosão circular com tema vazio. |
| exevo mort pluvia | C | 5 | 5 | 5 | NÃO | Chuva genérica com sigilo. |
| utamo hollow | D | 3 | 2 | 4 | NÃO | Anel perfeito + bolha roxa. Proibido duas vezes. |
| exevo gran mas flam | B | 7 | 7 | 7 | SIM | Campo pegando fogo impressiona; forma é explosão MMO. |
| exevo gran mas hollow | D | 3 | 2 | 3 | NÃO | A pior: repetição de PNG em campo enorme. |
| exevo gran mas mort | B | 7 | 7 | 6 | SIM | Sigilo+mãos+sangue leem; composição igual aos outros mas. |
| exura | C | 4 | 3 | 8 | NÃO | Cruz verde de outro jogo; clareza alta, identidade zero. |
| utevo lux | B | 6 | 5 | 9 | NÃO | Função clara e útil para sócios; não é magia de identidade. |

Contagem brutal: **1 S, 2 A, 8 B, 7 C, 8 D.** Ou seja: 15 de 26 magias são genéricas
ou precisam ser refeitas. Para showcase de 3 minutos, isso é fatal se o sócio testar
magia aleatória: a chance de cair numa C/D é maior que a de cair numa boa.
A demonstração hoje depende de **roteiro guiado** (mostrar mas tera, frigo hur, flam hur,
iluminação e boneco) e de esconder o resto. Isso precisa ser dito sem rodeio.

### 9.2 O que funciona / genérico / só cor / só bloom

**Funciona de verdade**
- Plantas carnívoras do mas tera: silhueta, movimento e nascimento do solo.
- Estalagmites de frigo com flicker e ruptura: matéria sólida com timing próprio.
- Corrente de fogo do flam hur alargando: volume de Conjurador.
- Boneco, iluminação Diablo, utevo lux, propagação por porta, dock mobile.
- Hover como conceito de seleção de alvo (a execução por elemento é que falha).

**Genérico**
- Nuvem (`puffCluster` recolorido) em vis/frigo/flam/mort/hollow.
- Orbe hover com sprite trocado; sigilo de abertura para quase tudo; cúpula de escudo.
- `fillTiles` + fluxo + partículas + luz + flash empilhados em todo arquétipo.
- Mas como preenchimento simultâneo de campo, igual para todos os elementos.

**Carregado só pela cor**
- Vis inteiro (azul = "energia"), san (dourado = "sagrado"), utamo vis (azul = escudo),
  exura (verde = cura), tera exori (verde = natureza), hollow (roxo = vazio).
  Em P&B essas magias desaparecem como identidade.

**Carregado só pelo bloom**
- Exori vis e san (núcleo brilhante sem forma), feixe vis lux, impactos de exori em geral,
  mas vis. Sem bloom, sobra pouco desenho — foi o que o teste "brilho baixo resolveu"
  revelou: a forma estava sendo apagada pelo brilho, e em várias magias não havia forma.

**Remover (sem dó, antes de qualquer adição)**
- Nuvem genérica de todas as magias; glow radial por tile; flash decorativo;
  sigilo de abertura onde não é assinatura; mãos fora de mort; mini-sigilo por SQM;
  parâmetros mortos do Pixel VFX; fenda hollow repetida por SQM.

**Enfatizar**
- Silhueta única por elemento em tamanho grande (planta, estalagmite, serpente, circuito,
  hexágono, sigilo gigante, fenda única animada).
- Nascimento e morte com caráter: brotar, cristalizar/romper, expandir consumindo,
  conectar em cadeia, convergir, corromper deixando marca, distorcer sugando.
- Resíduo como assinatura de mort/tera/flam; luz colorida como apoio, nunca protagonista.

### 9.3 TOP 5 magias mais fortes (trailer / demonstração guiada)

1. **Exevo gran mas tera (S)** — plantas carnívoras mordendo em campo enorme. É a prova
   viva da bíblia e a imagem que um sócio lembra depois.
2. **Exevo frigo hur (A)** — estalagmites com flicker soltando do chão. Matéria sólida,
   timing próprio, lê em P&B.
3. **Exevo flam hur (A)** — corrente de fogo alargando e ocupando o espaço. Volume de
   Conjurador de verdade.
4. **Exevo gran mas mort (B)** — sigilo satânico, sangue e mãos em campo enorme.
   Ingredientes certos; com sigilo único gigante vira A.
5. **Exevo gran mas frigo (B)** — campo de cristais quebrando. Segunda melhor leitura
   em P&B depois do tera.

Roteiro de 3 minutos hoje: boneco andando na penumbra → utevo lux → frigo hur →
flam hur → mas tera → mas mort → fechar com iluminação/porta. **Não deixar o sócio
escolher magia aleatória** até as D saírem do caminho.

### 9.4 TOP 5 problemas que mais prejudicam a percepção

1. **Hollow é PNG estático.** É o elemento mais "novo" da vocação e o mais tosco.
   Um sócio que testar qualquer hollow conclui que o resto é maquiagem. Dano desproporcional.
2. **VIS e SAN violam a própria bíblia.** Orbe azul e sol dourado são exatamente o que
   a direção proíbe. Se a demonstração promete identidade e entrega recolor, a promessa quebra.
3. **Arquétipos idênticos com paleta trocada.** `ELEMENTS` é tabela de cores; castStrike/
   Hur/Mas/Area repetem a coreografia. O olho percebe o padrão em 30 segundos de teste.
4. **Camadas competindo em escala pequena.** Sigilo+fluxo+tileFx+dust+luz+flash+bloom
   em SQM de 32px vira massa colorida. Detalhe fino (glifo, faceta, dente) não sobrevive.
5. **Nuvem e sigilo banalizados.** Quando tudo tem nuvem e sigilo, nada tem assinatura.
   Sigilo deveria ser mort; nuvem, quase nada.

### 9.5 10 ganhos rápidos (maior impacto, menor custo, poucos dias)

Sem engine nova, sem shader novo, sem biblioteca. Só corte, escala, timing e reuso:

1. **Esconder/retirar do dock as D** até serem refeitas (hollow inteiro, exori vis/san,
   vis hur, utamo hollow). Showcase não mostra o que envergonha. Custo: minutos.
2. **Remover nuvem genérica** de frigo/flam/mort/hollow; manter só onde for tempestade
   enquanto vis não é refeito. Leitura sobe na hora.
3. **Remover glow radial por tile e flash decorativo.** Menos massa brilhante, mais silhueta.
4. **Sigilo só para mort** (e geometria futura de san/vis). Arcanista/Conjurador param de
   abrir igual.
5. **Mãos só em mort.** Hollow perde a mão emprestada e para de parecer mort roxo.
6. **Aumentar plantas carnívoras e estalagmites** (escala/timing de mordida e ruptura).
   As duas silhuetas que já funcionam viram protagonistas.
7. **Sincronizar quebra do gelo** por anéis de propagação no mas/gran frigo: um evento,
   não textura. Reusa ripple e shatter existentes.
8. **Mas mort com um sigilo gigante** em vez de mini-sigilos: mesmo sprite, escala de
   campo, sangue nas linhas, mãos nos vértices. Vira imagem de trailer.
9. **Exori flam sem orbe redondo:** hover como língua de chama contorcendo e disparo como
   serpente com ribbon grosso + línguas procedurais existentes.
10. **Roteiro guiado de demonstração dentro do protótipo** (sequência sugerida de magias
    fortes + utevo + porta) para o sócio não cair numa D nos primeiros 3 minutos.

### 9.6 Tabela final

Nota final = média impacto/identidade/clareza, arredondada.

| Magia | Nota Final | Classe | Refazer? | Prioridade |
|---|---:|---|---|---|
| exori vis | 3 | D | Sim | Alta |
| exori frigo | 7 | B | Não, ajustar impacto | Baixa |
| exori tera | 4 | C | Sim, nascimento do solo | Média |
| exori san | 3 | D | Sim | Alta |
| exevo vis hur | 3 | D | Sim | Alta |
| exevo frigo hur | 8 | A | Não, só cortar nuvem | Baixa |
| exevo gran vis lux | 6 | B | Ajustar para circuito | Média |
| exevo gran frigo | 7 | B | Não, sincronizar quebra | Baixa |
| utamo vis | 4 | C | Sim | Média |
| exevo gran mas vis | 4 | C | Sim | Alta |
| exevo gran mas frigo | 7 | B | Não, sincronizar quebra | Baixa |
| exevo gran mas tera | 9 | S | Não, enfatizar plantas | Baixa |
| exori flam | 6 | B | Ajustar para serpente | Média |
| exori hollow | 2 | D | Sim | **Máxima** |
| exori mort | 5 | C | Sim, marca/corrupção | Média |
| exevo flam hur | 8 | A | Não, só cortar nuvem | Baixa |
| exevo hollow hur | 3 | D | Sim | **Máxima** |
| exevo mort hur | 5 | C | Ajustar composição | Média |
| exevo gran hollow | 3 | D | Sim | **Máxima** |
| exevo mort pluvia | 5 | C | Ajustar para sigilo que sangra | Média |
| utamo hollow | 3 | D | Sim | Alta |
| exevo gran mas flam | 7 | B | Ajustar propagação de incêndio | Baixa |
| exevo gran mas hollow | 3 | D | Sim | **Máxima** |
| exevo gran mas mort | 7 | B | Ajustar sigilo gigante | Média |
| exura | 5 | C | Decidir dono visual | Baixa |
| utevo lux | 7 | B | Não, simplificar conjuração | Baixa |

**Veredito de showcase:** hoje o protótipo convence em demonstração guiada de 3 minutos
(boneco + iluminação + tera/frigo/flam) e **não convence em teste livre**, porque 15 de
26 magias são C/D e hollow — o elemento mais novo — é o pior. A correção de maior retorno
não é adicionar efeito: é esconder o que envergonha, cortar camadas genéricas e refazer
hollow, vis e san até passarem no teste preto-e-branco.
