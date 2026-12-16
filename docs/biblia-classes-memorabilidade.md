# Bíblia de Classes e Memorabilidade — Showcase Tibia Moderno

> Decisões de Diretor Criativo / Diretor de Arte de Combate / Combat Designer.
> Base: `game.js` atual (26 magias, pós-adaptação à Bíblia Visual), `reanalise-biblia-visual.md`, `direcao-arte-engine.md`.
> **Nada aqui propõe engine, sistema, elemento, classe ou tecnologia nova.** Tudo cabe em fxGround, fxTop, fxAll, atlas procedural, hover, castStrike/Hur/Mas/Area, fluxo/turbulência, resíduos, dusts, bloom, luz dinâmica, shake, flash reduzido, propagação SQM e colisão por parede.

## Decisão-mãe

**Vocação primeiro, elemento depois.** Se o sócio não souber dizer "isso é Arcanista" ou "isso é Conjurador" antes de dizer o elemento, a magia falhou — mesmo bonita.

- **Arcanista = a magia é DESENHADA antes de acontecer.** O jogador vê a intenção: nó, linha, hexágono, broto marcado, cristal nascendo no ponto exato. Depois a realidade obedece ao desenho.
- **Conjurador = a magia CHEGA antes de ser entendida.** O jogador vê matéria invadindo: serpente, fenda, sangue, mão. Primeiro ocupa, depois explica.

Teste de bolso para qualquer cast: **congelou o frame no meio — dá para saber a vocação?** Arcanista congela em geometria limpa. Conjurador congela em massa irregular. Se congela em "brilho colorido", é efeito, não magia.

Os quatro testes são lei, nesta ordem: **Terraria** (sem bloom/glow/partícula o objeto continua?) → **3 pixels** (silhueta mínima reconhecível?) → **preto e branco** (forma/movimento/timing distinguem?) → **sócio** (2 min de jogo, 1h depois, o que ficou na cabeça?).

---

## 1. Bíblia definitiva do Arcanista

**Frase:** o Arcanista não cria matéria — ele reorganiza a realidade desenhando a estrutura que ela vai obedecer.

### 1.1 Sempre faz
1. **Desenha antes:** nó, linha, hexágono, circuito ou ponto de broto aparece antes do dano. A intenção é legível.
2. **Conecta pontos:** magia viaja de ponto a ponto (nó→nó, SQM→SQM, mob→mob), nunca como massa contínua.
3. **Trajetória legível:** o olho acompanha o caminho inteiro; nada aparece "do nada" no alvo sem origem desenhada.
4. **Geometria com dono:** hexágono é SAN, nó+arco é VIS, cristal facetado é FRIGO, mandíbula vegetal é TERA. Forma nunca é emprestada entre elementos.
5. **Impacto pontual e limpo:** o dano acontece num ponto, numa linha ou numa estrutura — e termina. Sem sujeira residual longa, exceto TERA (que é vida, não sujeira).
6. **Canaliza a partir do centro do mago:** grimório flutuante sobe, a estrutura nasce da mão/centro e se projeta. O mago é a origem do desenho.

### 1.2 Nunca faz
1. Nunca invoca criatura, mão, serpente ou qualquer coisa com vontade própria. (Planta carnívora é exceção controlada: ela **brota** onde foi desenhada, não é invocada — ver §3 TERA.)
2. Nunca ocupa espaço com massa: sem nuvem, sem poça, sem campo de fumaça, sem "área preenchida".
3. Nunca corrompe nem deixa resíduo invasivo: nada de sangue, marca que reabre, sujeira que fica.
4. Nunca usa sigilo satânico, pentagrama ou geometria "oculta" — geometria do Arcanista é matemática, não ritual.
5. Nunca explode em círculo genérico de MMO. Área do Arcanista é estrutura (circuito, placa, jardim), não explosão.
6. Nunca depende de bloom: se desligar o brilho mata a magia, ela está errada.

### 1.3 Formas que pertencem ao Arcanista
Hexágono, anel fino, nó (ponto com halo curto), linha/arco entre nós, constelação, cristal facetado/estalagmite, placa de gelo, raiz com mandíbula vegetal, feixe vertical fino. **Tudo com contorno nítido e simetria deliberada** — exceto TERA, cuja assimetria é orgânica mas nasce em ponto desenhado.

### 1.4 Movimentos que pertencem ao Arcanista
Propagação ponto a ponto em cadeia; convergência (formas fechando num ponto); crescimento cristalino rápido com pausa de tensão; broto explosivo a partir de um ponto; desenho que se completa e só então dispara. Movimento **com direção e destino claros** — nunca turbulência, nunca deriva.

### 1.5 Impactos que pertencem ao Arcanista
Ruptura (cristal quebra), fechamento (hexágonos colapsam no ponto), mordida (mandíbula fecha), descarga em cadeia (nós acendem em sequência). Impacto é **evento**, não processo: acontece, é lido, acaba. Shake quase zero; flash só pontua o fechamento/ruptura.

---

## 2. Bíblia definitiva do Conjurador

**Frase:** o Conjurador não desenha nada — ele traz coisas para dentro do mundo e o mundo que se vire.

### 2.1 Sempre faz
1. **Materializa:** serpente de fogo, fenda, sangue, mão esquelética, sigilo que sangra. Sempre há uma **coisa** ocupando o espaço.
2. **Invade e alarga:** hur nasce estreito e termina largo; mas ocupa o campo inteiro; a magia cresce além do ponto de origem.
3. **Deixa consequência:** chamuscado, poça de sangue, marca que reabre, luz apagada. O chão lembra que ele passou.
4. **Massa com comportamento:** fogo consome e se espalha, sangue pesa e escorre, fenda suga e colapsa. Matéria com física própria, nunca forma geométrica estável.
5. **Impacto como processo:** queimar, corromper, sugar — o dano é contínuo na leitura visual, mesmo quando o número é instantâneo.
6. **O mago libera, não controla:** cajado levanta e a coisa sai; depois ela age sozinha. Recuo do corpo vende força bruta.

### 2.2 Nunca faz
1. Nunca geometria perfeita: sem hexágono, sem anel limpo, sem circuito, sem constelação.
2. Nunca trajetória fina e precisa: sem feixe cirúrgico, sem linha reta limpa, sem ponto único elegante.
3. Nunca "desenha antes": no máximo um rasgo/sigilo de abertura que já é matéria chegando — nunca diagrama.
4. Nunca termina limpo: se não sobrou resíduo, fumaça, marca ou escuridão, não foi Conjurador.
5. Nunca cristal, raiz ou mandíbula vegetal — matéria sólida organizada é do Arcanista.
6. Nunca simetria perfeita: forma do Conjurador é assimétrica por seed, sempre. Círculo perfeito é proibido em qualquer elemento dele.

### 2.3 Formas que pertencem ao Conjurador
Serpente/língua de chama, fenda assimétrica, garra, mão esquelética, sigilo satânico gigante, poça irregular, rasgo alongado. **Contorno vivo, irregular, mudando por frame** — a forma nunca congela igual duas vezes.

### 2.4 Movimentos que pertencem ao Conjurador
Expansão e alargamento; propagação como incêndio (frentes irregulares); sucção convergindo para dentro da fenda; escorrimento pesado rente ao chão; colapso para dentro. Movimento **com massa e inércia** — acelera, pesa, arrasta.

### 2.5 Impactos que pertencem ao Conjurador
Envolver (serpente fecha no alvo), implodir (fenda colapsa), corromper (marca reabre), agarrar (mão fecha), sangrar (sigilo verte). Impacto é **processo com clímax**, não evento instantâneo. Shake e hit-stop pertencem a ele — Arcanista quase não treme a tela, Conjurador sim.

### 2.6 A fronteira em uma tabela

| Pergunta | Arcanista | Conjurador |
|---|---|---|
| O que aparece primeiro? | O desenho (nó, hexágono, ponto) | A matéria (serpente, fenda, sangue) |
| A magia ocupa espaço? | Não — estrutura pontos | Sim — invade e alarga |
| Termina como? | Evento limpo, acaba | Resíduo fica no chão |
| Simetria | Deliberada | Proibida |
| Shake/flash | Quase zero / pontua fechamento | Sim / pontua clímax |
| Bloom | Mínimo, só núcleo | Moderado, só núcleo quente |
| Luz | Contida, em cadeia ou num ponto | Expande — ou apaga (HOLLOW) |
| Verbo do mago | Desenha, calcula, conecta | Libera, rompe, materializa |


---

## 3. Bíblia de objetos de assinatura

Regra: **o jogador lembra do objeto, nunca da cor.** "Cristal", "serpente de fogo", "fenda", "mandíbula vegetal" — se a memória for "feitiço azul/vermelho/preto/verde", falhou.

| Elemento | Vocação dona | Objeto principal | Objeto secundário | Objeto proibido |
|---|---|---|---|---|
| **FLAM** | Conjurador | **Serpente de fogo** (línguas procedurais com cabeça e corpo que envolve) | Brasa viva que continua queimando no chão | Esfera/orbe vermelha, explosão circular MMO, glow vermelho |
| **FRIGO** | Arcanista | **Cristal** (estalagmite facetada que cresce e rompe) | Estilhaço que gira e cai | Nuvem/fumaça azul, blob brilhante, floco decorativo |
| **VIS** | Arcanista | **Nó + arco** (ponto que conecta em cadeia mob→mob, SQM→SQM) | Constelação/circuito desenhado no chão | Orbe azul, plasma, raio do céu genérico, nuvem de tempestade |
| **SAN** | Arcanista | **Hexágono** (anéis hexagonais convergindo num ponto) | Feixe vertical fino de fechamento | Sol dourado, caos de partículas, cruz genérica de heal MMO |
| **TERA** | Arcanista | **Mandíbula vegetal** (planta carnívora que brota e morde) | Raiz/cipó que marca o ponto de broto | Projétil verde, fumaça verde, folha decorativa voando |
| **MORT** | Conjurador | **Sigilo que sangra** (pentagrama gigante único vertendo sangue) | Mão esquelética / garra que agarra | Fumaça verde, veneno reciclado, crânio decorativo repetido por SQM |
| **HOLLOW** | Conjurador | **Fenda viva** (rasgo assimétrico deformando, sugando, colapsando) | Poeira/luz convergindo e morrendo na fenda | Círculo preto perfeito, PNG estático de buraco negro, aberração cromática parada, mão (é do MORT) |

Decisões duras desta tabela:
- **Mão esquelética é só do MORT.** Hollow com mão vira "mort roxo" — proibido.
- **Sigilo é só do MORT** (satânico) e geometria limpa é só VIS/SAN. Conjurador não tem sigilo de abertura genérico; Arcanista não tem pentagrama.
- **Nuvem está proibida nos sete elementos.** Nuvem é o objeto que não é objeto — foi o maior sabotador da identidade.
- **Orbe esférico está proibido nos sete.** Hover só existe se o objeto hover for o objeto-assinatura (cristal, nó, hexágono), nunca bola colorida.
- Cada elemento tem **um** objeto principal. Magia que precisa de dois protagonistas não tem nenhum.

---

## 4. Tarefa 1 — Cada magia definida

Memorabilidade = nota do teste do sócio (2 min, volta 1h depois), estado atual pós-adaptação, sem maquiagem. 9–10 imagem que fica; 7–8 lembra com esforço; 5–6 "era bonita"; ≤4 só efeito.

### 4.1 Arcanista

| Magia | Elemento | Objeto-assinatura | Verbo | Silhueta | Movimento | Impacto | Resíduo | Memorab. |
|---|---|---|---|---|---|---|---|---|
| exori vis | VIS | Nó que conecta | Conectar | Ponto + arco curto | Nasce no mago, salta e liga no alvo | Descarga no fechamento do arco | Nenhum (limpo) | 7 |
| exori frigo | FRIGO | Cristal no alvo | Cristalizar | Estalagmite facetada | Cresce rápido, pausa, rompe | Ruptura em estilhaços | Fragmentos que derretem | 8 |
| exori tera | TERA | Mandíbula vegetal | Brotar | Planta com dentes sob o mob | Raiz marca, planta explode pra cima e morde | Mordida | Raiz/poça verde curta | 9 |
| exori san | SAN | Hexágonos convergindo | Convergir | Anéis hexagonais fechando | Formas limpas fecham num ponto | Feixe fino de fechamento | Nenhum | 7 |
| exevo vis hur | VIS | Circuito em cadeia | Conectar | Linha de nós SQM→SQM | Propaga nó a nó na direção | Nós acendem em sequência | Circuito apaga em ordem | 7 |
| exevo frigo hur | FRIGO | Estalagmites em cadeia | Cristalizar | Fileira de espinhos | Crescimento em onda, flicker, ruptura | Quebra em cadeia | Estilhaços no chão | 9 |
| exevo gran vis lux | VIS | Linha de circuito com nós | Conectar | Reta de nós (6 SQM) | Desenha a linha, depois descarrega | Descarga ao longo da linha | Nenhum | 6 |
| exevo gran frigo | FRIGO | Placa de gelo 3×3 | Cristalizar | Placa facetada única | Cristaliza como uma peça só | Quebra junto, num evento | Placa rachada derretendo | 7 |
| utamo vis | VIS | Constelação defensiva | Conectar | Nós e arcos ao redor do mago | Nós orbitam ligados por arcos | — (suporte) | Constelação persiste | 6 |
| exevo gran mas vis | VIS | Circuito gigante | Conectar | Rede de nós no campo 13×13 | Propaga ligando mobs entre si | Cadeia acende o campo | Rede apaga em ordem | 8 |
| exevo gran mas frigo | FRIGO | Onda de cristalização | Cristalizar | Campo de espinhos em anéis | Cristaliza em anéis a partir do mago | Ruptura em anéis | Campo de fragmentos | 8 |
| exevo gran mas tera | TERA | Jardim de mandíbulas | Brotar | Plantas carnívoras no campo | Brotam em onda, mordem 2–3× | Mordidas simultâneas | Raízes e veneno residual | **10** |

### 4.2 Conjurador

| Magia | Elemento | Objeto-assinatura | Verbo | Silhueta | Movimento | Impacto | Resíduo | Memorab. |
|---|---|---|---|---|---|---|---|---|
| exori flam | FLAM | Serpente de fogo | Expandir | Serpente enrolando no alvo | Sai do mago, envolve e aperta | Fechamento da serpente | Chamuscado curto | 8 |
| exori hollow | HOLLOW | Fenda viva | Distorcer | Rasgo assimétrico deformando | Abre, suga poeira/luz, colapsa | Colapso para dentro | Escuridão breve | 7 |
| exori mort | MORT | Marca que corrompe | Corromper | Marca/sigilo pequeno no alvo | Marca abre, sangra, reabre no tick | Reabertura da ferida | Sangue no chão | 7 |
| exevo flam hur | FLAM | Três serpentes alargando | Expandir | Leque de serpentes 1→7 | Avançam consumindo e alargando | Envolvem o que alcançam | Trilha chamuscada | 9 |
| exevo hollow hur | HOLLOW | Rasgadura à frente | Distorcer | Fenda alongada sugando | Rasga o ar na direção, puxa pra dentro | Sucção + colapso parcial | Luz apagada na trilha | 6 |
| exevo mort hur | MORT | Sangue e garras rente ao chão | Corromper | Onda baixa de sangue/garras | Escorre pesado e alarga | Garras fecham nos alvos | Poça de sangue | 7 |
| exevo gran hollow | HOLLOW | Implosão única | Distorcer | Fenda grande no alvo | Cresce sugando, depois implode | Implosão com hit-stop | Escuridão + poeira caindo | 8 |
| exevo mort pluvia | MORT | Sigilo que sangra (5×5) | Corromper | Sigilo médio vertendo | Sangue cai pesado sobre a área | Gotas/garras nos alvos | Poça duradoura | 6 |
| utamo hollow | HOLLOW | Espaço errado ao redor | Distorcer | Deformação assimétrica orbitando | Distorce continuamente ao redor do mago | — (suporte) | Escuridão local persiste | 5 |
| exevo gran mas flam | FLAM | Incêndio em 5 frentes | Expandir | Frentes irregulares de fogo | Propaga como incêndio, consumindo | Frentes fecham no campo | Campo chamuscado longo | 8 |
| exevo gran mas hollow | HOLLOW | Uma falha engolindo o campo | Distorcer | Fenda gigante única assimétrica | Deforma, suga o campo, colapsa | Colapso com hit-stop | Escuridão residual | 8 |
| exevo gran mas mort | MORT | Sigilo gigante que sangra | Corromper | Pentagrama único raio ~3,3 | Desenha sangrando, mãos nos vértices | Mãos agarram + sangue verte | Poça de sangue longa | 9 |

### 4.3 Comuns (decisão: são função, não identidade — e tudo bem)

| Magia | Elemento | Objeto | Verbo | Silhueta | Movimento | Impacto | Resíduo | Memorab. |
|---|---|---|---|---|---|---|---|---|
| exura | SAN (emprestado) | Hexágono de cura | Convergir | Geometria limpa subindo | Fecha sobre o mago | Fechamento suave | Nenhum | 4 |
| utevo lux | — (luz) | Halo quente | Iluminar | Círculo de luz | Acende e acompanha | — | Luz por 25s | 5 |

**Decisão sobre comuns:** exura e utevo lux não são magias de identidade e não devem tentar ser. Utevo lux é pilar do showcase por outro motivo: vende iluminação moderna. Exura só precisa não envergonhar (geometria SAN, sem cruz verde de MMO — já corrigido).


---

## 5. Bíblia de timing

Toda magia é uma história curta: **nascimento → intenção → ação → consequência**. Quem pula a intenção vira efeito; quem pula a consequência vira fogos de artifício.

### 5.1 CastStrike (exori — alvo único, auto-lock)
1. **Nascimento (no mago):** objeto-assinatura nasce no centro do mago ou é desenhado no alvo (Arcanista) / liberado do cajado (Conjurador). Nunca nasce "no meio do caminho".
2. **Intenção:** o jogador lê o que vai acontecer — nó mira, cristal começa a crescer, serpente se enrola para saltar, fenda começa a sugar. É o frame que vende a vocação.
3. **Ação:** conexão, ruptura, mordida, envolvimento, colapso. Um clímax só.
4. **Consequência:** resíduo curto ou limpeza total, conforme a vocação. Arcanista limpa; Conjurador deixa marca.
- Spam: abertura completa só no primeiro cast; continuações encurtam nascimento+intenção, nunca a ação. O objeto continua o mesmo, menor e pronto.

### 5.2 CastHur (direcional)
1. **Nascimento:** origem no mago, direção legível no primeiro frame.
2. **Intenção:** Arcanista desenha o caminho (nós/cristais em cadeia); Conjurador libera a massa (serpentes/rasgo/sangue) já alargando.
3. **Ação:** propagação SQM a SQM respeitando parede — a onda **contorna e vaza pela porta**, e esse vazamento é parte do show.
4. **Consequência:** trilha residual (chamuscado, estilhaço, sangue, escuridão) ou apagamento em ordem (circuito).
- Regra: hur do Arcanista é estreito e preciso; hur do Conjurador alarga 1→3→5→7. Largura é assinatura de vocação.

### 5.3 CastArea (área no alvo: gran frigo, gran hollow, mort pluvia)
1. **Nascimento:** estrutura/massa nasce centrada no alvo, não no mago.
2. **Intenção:** placa cristaliza, fenda cresce sugando, sigilo começa a sangrar — o alvo entende que está dentro de algo.
3. **Ação:** um evento único (quebra junto, implosão, vertimento). Área nunca é "vários tileFx ao mesmo tempo".
4. **Consequência:** resíduo da área inteira como uma peça (placa rachada, escuridão, poça).

### 5.4 CastMas (campo 13×13)
1. **Nascimento:** o objeto gigante ou a estrutura do campo aparece como **uma coisa só** — sigilo único, fenda única, circuito, jardim, incêndio, onda de cristalização. Nunca 85 cópias.
2. **Intenção:** ripple de propagação mostra o campo sendo tomado, respeitando parede e vazando por abertura.
3. **Ação:** clímax do campo (mordidas, ruptura em anéis, cadeia acende, colapso, mãos agarram).
4. **Consequência:** o campo fica marcado por segundos. Mas sem consequência longa é só clarão grande.
- Mas é a magia de trailer: shake e hit-stop só aqui e no gran hollow. Se tudo treme, nada treme.

### 5.5 Suporte (utamo, exura, utevo lux)
1. **Nascimento:** geometria/constelação/espaço errado/luz nasce colada no mago e **segue o mago** sempre.
2. **Intenção:** leitura imediata de "estou protegido/curado/iluminado" sem texto.
3. **Ação:** estado persistente com movimento próprio (nós orbitam, distorção respira, luz tremula).
4. **Consequência:** expira sem espetáculo. Suporte que rouba cena do ataque está errado — exceto utevo lux na demo, onde a luz **é** a cena.

---

## 6. Bíblia de coreografia por elemento

| Elemento | Como nasce | Como cresce | Como ataca | Como termina | O que fica |
|---|---|---|---|---|---|
| **FLAM** | Língua de chama sai do cajado como cabeça de serpente | Corpo se alonga, ramifica, consome o caminho | Envolve e aperta o alvo; frentes fecham | Apaga de fora pra dentro, brasas por último | Chamuscado + brasa viva |
| **FRIGO** | Ponto de cristalização marcado no chão/alvo | Estalagmite sobe rápido, flicker de tensão preso no solo | Rompe — a quebra é o ataque | Estilhaços giram, caem, derretem | Fragmentos e poça fria |
| **VIS** | Nó acende no mago | Arcos saltam nó→nó, rede se desenha | Descarga percorre a rede em cadeia | Nós apagam em ordem inversa | Nada — circuito some limpo |
| **SAN** | Hexágono menor aparece no ponto | Anéis hexagonais se alinham e fecham | Feixe fino no fechamento perfeito | Some no instante da perfeição | Nada — ordem não deixa sujeira |
| **TERA** | Raiz marca o ponto, solo racha | Planta explode pra cima já com mandíbula aberta | Morde 2–3 vezes com peso | Afunda de volta ao solo | Raiz, cipó e veneno residual |
| **MORT** | Marca/sigilo se abre sangrando | Sangue verte, mãos/garras emergem dos vértices | Agarra, corrompe, marca reabre | Sangue para de verter, sigilo apaga | Poça de sangue longa, cinza |
| **HOLLOW** | Rasgo assimétrico abre deformando o ar | Cresce sugando poeira, luz e partículas; forma nunca repete | Colapsa para dentro — implosão | Some para dentro de si, luz volta | Escuridão breve, poeira caindo |

---

## 7. Tempo relativo por elemento

Preparação / ação / consequência. A porcentagem é decisão de identidade, não de balanceamento.

| Elemento | Prep. | Ação | Consequência | Por quê |
|---|---|---|---|---|
| FLAM | 10% | 40% | 50% | Fogo continua existindo depois do golpe; brasa e chamuscado são metade da memória |
| FRIGO | 30% | 20% | 50% | Crescimento com tensão prepara; a quebra é clímax curto; estilhaço/derretimento contam o resto |
| VIS | 40% | 40% | 20% | Desenhar a rede é metade do show; descarga é a outra; não sobra nada |
| SAN | 50% | 30% | 20% | Convergência lenta e perfeita é a identidade; fechamento é breve; resíduo zero |
| TERA | 15% | 55% | 30% | Broto é explosivo e rápido; mordidas são o corpo da magia; raiz fica um pouco |
| MORT | 20% | 30% | 50% | Corrupção é invasão lenta; sangue e marca que reabre são a consequência protagonista |
| HOLLOW | 35% | 25% | 40% | Sucção precisa de tempo para ser sentida; colapso é curto; escuridão residual vende o "erro na realidade" |

Leitura de vocação: Arcanista concentra tempo em **preparação** (VIS/SAN/FRIGO) — desenhar é o show. Conjurador concentra em **consequência** (FLAM/MORT/HOLLOW) — o que fica é o show. TERA é a exceção do Arcanista: vida não espera desenho, brota.


---

## 8. Rotworm × Dragon

Premissa: rotworm é alvo pequeno (1 SQM, baixo, rápido de matar); dragon é alvo grande (ocupa vários SQM, alto, fica vivo durante a magia inteira). Magia boa em um pode sumir no outro.

### 8.1 Melhor contra alvo pequeno (rotworm)
- **exori tera** — mandíbula do tamanho do mob morde o mob inteiro; leitura perfeita.
- **exori frigo** — cristal nasce no mob e rompe nele; silhueta maior que o alvo, sem cobrir a tela.
- **exevo frigo hur / flam hur** — cadeia/leque varre vários rotworms e a propagação por parede aparece.
- **exevo gran mas tera** — jardim de mandíbulas comendo a cave inteira é a imagem do showcase.
- **exori vis / san** — precisão pontual combina com alvo único pequeno.

### 8.2 Melhor contra alvo grande (dragon)
- **exevo gran mas mort** — sigilo gigante sob o dragon + mãos nos vértices agarrando; escala combina com o corpo.
- **exevo gran mas hollow / gran hollow** — fenda do tamanho do peito do dragon sugando poeira e apagando a luz ao redor dele.
- **exevo flam hur / mas flam** — serpentes envolvendo um corpo grande vendem "criatura de fogo" melhor que em rotworm.
- **exevo gran mas vis** — circuito ligando dragon→mobs ao redor mostra inteligência em escala.
- **exevo mort hur** — sangue e garras rente ao chão sob um corpo enorme viram invasão.

### 8.3 Precisam mudar para funcionar nos dois
| Magia | Problema | Ajuste (sistemas existentes) |
|---|---|---|
| exori flam | Serpente envolve rotworm bem; em dragon vira fiozinho | Escala do objeto por tamanho do alvo: serpente mais grossa e com mais voltas em alvo grande (atlas + escala não-uniforme) |
| exori hollow | Fenda pequena some no dragon; grande demais cobre o rotworm | Raio da fenda proporcional ao alvo, teto para não cobrir HP/highlight |
| exori mort | Marca some no corpo grande | Marca ancora em ponto visível do alvo e escala com ele; tick reabre maior |
| exevo gran frigo | Placa 3×3 é maior que rotworm (ok) e menor que dragon (some) | Placa vira anel de cristais ao redor de alvo grande em vez de placa sob ele |
| exevo vis hur / lux | Linha fina some contra dragon | Nós maiores e arcos mais grossos quando o caminho cruza alvo grande; cadeia ramifica nele |
| utamo vis / hollow | Constelação/distorção calibradas para o mago, ok nos dois — não mexer | — |
| mas frigo / mas flam | Campo 13×13 funciona nos dois; em dragon o clímax precisa de foco | Ripple converge também para o alvo grande (anéis/frentes fecham nele por último) |

Regra geral: **objeto-assinatura escala com o alvo; área não.** Quem escala é a serpente, a fenda, a marca, o cristal — nunca o campo inteiro.

---

## 9. Sequência de showcase — 3 minutos, celular, cave, rotworm + dragon

Ordem é decisão, não sugestão. Cada passo vende uma frase.

| Tempo | Mostrar | Frase que o sócio conclui |
|---|---|---|
| 0:00 | Cave escura, utevo lux acende, andar até a parede | "Iluminação moderna, luz respeita parede" |
| 0:20 | **Arcanista:** exori tera num rotworm | "A planta brotou e mordeu — isso tem personalidade" |
| 0:35 | exevo frigo hur no corredor, vazando pela porta | "Gelo é matéria sólida e a magia contorna a parede" |
| 0:55 | exevo gran mas vis ligando vários rotworms | "Isso é inteligência: conectou todo mundo" |
| 1:15 | Troca para **Conjurador** (troca visível de vocação) | "Mudou a classe, mudou o comportamento" |
| 1:25 | exevo flam hur alargando nos rotworms | "Serpentes de fogo invadindo — força bruta" |
| 1:45 | Dragon aparece; exevo gran hollow nele | "A fenda sugou a luz ao redor do dragon" |
| 2:10 | exevo gran mas mort sob o dragon | "Sigilo gigante sangrando, mãos agarrando" |
| 2:35 | Volta Arcanista: **exevo gran mas tera** na cave cheia | "Jardim de plantas carnívoras" — imagem final |
| 2:55 | Utevo lux + andar na penumbra, fim | Fecha na iluminação, não no clarão |

- **Primeira magia: exori tera.** Não é a maior — é a mais memorável por segundo. Mandíbula vegetal em 1 cast ensina objeto-assinatura, vocação e elemento de uma vez.
- **Última magia: exevo gran mas tera.** Termina na imagem que fica 1h depois. Nunca terminar em suporte, exura ou mas de clarão.
- **Esconder até refatoração:** utamo hollow (5), exevo mort pluvia (6), exevo gran vis lux (6), utamo vis (6) e exura fora de contexto. Não são ruins — são as que ainda parecem "efeito" e diluem os 3 minutos. Ficam no dock para teste livre, fora do roteiro guiado.
- **Dragon entra só na segunda metade**, com Conjurador: escala grande pede massa, não precisão. Arcanista brilha no rotworm; Conjurador brilha no dragon. Essa é a diferença de vocação demonstrada sem falar uma palavra.

---

## 10. Rankings

### 10.1 As 10 mais memoráveis (protagonistas)
1. **exevo gran mas tera** (10) — jardim de mandíbulas; a imagem do projeto.
2. **exori tera** (9) — mandíbula única; melhor primeiro cast do jogo.
3. **exevo frigo hur** (9) — cadeia de estalagmites que quebra; melhor hur.
4. **exevo flam hur** (9) — serpentes alargando; Conjurador em uma imagem.
5. **exevo gran mas mort** (9) — sigilo gigante que sangra; trailer do Conjurador.
6. **exori frigo** (8) — cristal que rompe no alvo.
7. **exori flam** (8) — serpente envolvendo.
8. **exevo gran mas vis** (8) — circuito ligando o campo.
9. **exevo gran mas frigo** (8) — cristalização em anéis.
10. **exevo gran hollow** (8) — implosão única; hollow quando funciona. (mas hollow e mas flam empatam logo atrás.)

### 10.2 As 10 que ainda parecem apenas efeitos (perdedoras)
1. **utamo hollow** (5) — distorção ao redor ainda lê como "aura roxa" em screenshot.
2. **exura** (4) — função sem objeto; geometria SAN emprestada não cria memória.
3. **utevo lux** (5) — vende luz, não magia; fora do ranking de identidade por design.
4. **exevo mort pluvia** (6) — sigilo médio sangrando é o mas mort em miniatura; sem escala, sem memória.
5. **exevo gran vis lux** (6) — linha de circuito é correta e esquecível; falta clímax.
6. **utamo vis** (6) — constelação bonita, leitura de "buff genérico" em 0,5s.
7. **exevo hollow hur** (6) — rasgadura direcional ainda compete com "onda roxa" na leitura rápida.
8. **exori vis** (7) — nó+arco funciona, mas é a menor silhueta do Arcanista; some em spam.
9. **exori san** (7) — hexágonos corretos, impacto fino demais para celular.
10. **exevo gran frigo** (7) — placa que quebra é boa; perde para o frigo hur em movimento.

Perdedora não significa deletar. Significa: **fora do roteiro, sem investimento antes das protagonistas, simplificar se competir por orçamento.**


---

## 11. As 20 mudanças que mais aumentam a memorabilidade

Ordenadas por impacto no teste do sócio, todas dentro da arquitetura atual.

1. **Roteiro guiado de 3 min como modo demo** — ordem da §9 travada, magias perdedoras fora do caminho. Memorabilidade é curadoria.
2. **Objeto-assinatura 30–50% maior** nas 10 protagonistas (atlas + escala). Silhueta pequena é o inimigo nº 1 no celular.
3. **Primeiro cast sempre completo** — nascimento+intenção inteiros; spam encurta só depois. A primeira imagem é a que fica.
4. **Resíduo mais longo nas de Conjurador** (chamuscado, sangue, escuridão 3–5s). Consequência é metade da memória dele.
5. **Clímax único e legível por magia** — cortar segundo clarão/flash que compete com ruptura/mordida/colapso.
6. **Hit-stop só em mas e gran hollow** — raridade cria peso; uso frequente vira travamento.
7. **Luz com comportamento, não cor** — VIS pulsa em cadeia, SAN concentra, HOLLOW apaga, FLAM tremula, FRIGO é fria e estável.
8. **Escala do objeto por tamanho do alvo** (serpente, fenda, marca, cristal) — prepara dragon sem sistema novo.
9. **Mandíbula vegetal com pose-chave maior** — boca aberta legível em 3 pixels é o logo do showcase.
10. **Sigilo do mas mort como única geometria gigante** — nenhum outro sigilo no jogo pode competir em tamanho.
11. **Fenda hollow sempre assimétrica e deformando** — qualquer frame parado igual ao anterior é regressão; seed + ruído por frame.
12. **Cadeia VIS ligando mob→mob visivelmente** — arco entre mobs é a prova de "conectar"; sem isso VIS vira raio.
13. **Hexágono SAN com contorno grosso e fechamento seco** — precisão precisa ser lida em 0,5s, sem bloom.
14. **Serpente de fogo com cabeça distinguível** — olho/cabeça transforma "língua de chama" em criatura.
15. **Estalagmite com flicker de tensão mais longo** — pausa antes da ruptura é o timing que separa FRIGO de "espinho azul".
16. **Cortar dust de campo restante** — dust só nasce do objeto (rastro, impacto, resíduo), nunca preenche área.
17. **Bloom só no núcleo quente** — teste: brilho baixo não pode mudar a leitura de nenhuma protagonista.
18. **Som de assinatura por objeto** (quando houver áudio): mordida, ruptura, sucção, descarga em cadeia — memória auditiva reforça a visual. *(Fora do escopo atual; registrado como próximo salto, não como sistema novo desta rodada.)*
19. **Screenshot preto-e-branco como critério de aceite** — toda mudança visual passa pelo teste antes de entrar.
20. **Esconder perdedoras do roteiro** (utamo hollow, mort pluvia, vis lux, utamo vis, exura) — menos magia fraca vista = média de memória maior.

## 12. As 10 mudanças que mais aumentam a diferença Arcanista × Conjurador

1. **Arcanista desenha antes, sempre** — nenhum dano dele sem intenção desenhada visível (nó, hexágono, ponto de broto, cristal nascendo).
2. **Conjurador nunca desenha** — remover qualquer diagrama/antecipação geométrica dele; matéria chega direto.
3. **Largura do hur como assinatura** — Arcanista estreito e preciso; Conjurador alarga 1→3→5→7. Nunca inverter.
4. **Resíduo: Arcanista limpa, Conjurador suja** — com TERA como única exceção declarada do Arcanista.
5. **Shake/hit-stop só do Conjurador** (e mas) — tela treme = força bruta; tela estável = precisão.
6. **Simetria × assimetria** — forma do Arcanista simétrica deliberada; forma do Conjurador assimétrica por seed, sempre.
7. **Tempo: Arcanista investe em preparação, Conjurador em consequência** — aplicar a tabela da §7 como regra, não média.
8. **Luz contida × luz que invade/apaga** — Arcanista concentra/pulsa em cadeia; Conjurador expande ou rouba luz.
9. **Corpo do mago** — Arcanista: grimório sobe, gesto de desenho, sem recuo. Conjurador: cajado levanta, recuo, capa reage à liberação.
10. **Troca de vocação como evento** — ao trocar, dock, subtítulo e primeira magia já comunicam a nova gramática; sócio percebe a troca sem ler texto.

---

## 13. Veredito final

- **Vencedoras:** TERA e FRIGO provam a bíblia; FLAM e MORT sustentam o Conjurador; VIS e SAN estão corretos e precisam de escala/clímax, não de redesenho; HOLLOW saiu do PNG estático e virou fenda viva — ainda é o mais frágil em screenshot, e por isso entra no roteiro só no dragon, onde a escala ajuda.
- **Perdedoras:** suportes e miniaturas (utamo hollow, mort pluvia, vis lux, utamo vis, exura) — fora do roteiro, sem investimento prioritário.
- **A frase do showcase:** Arcanista desenha e a realidade obedece; Conjurador libera e o mundo aguenta. Se o sócio sair dizendo isso sem ter ouvido, o showcase venceu.
