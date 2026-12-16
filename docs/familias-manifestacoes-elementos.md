# Famílias e Manifestações dos Elementos — Revisão de Design

## Decisão

**Elemento não é objeto. Elemento é família.**

Objeto-assinatura continua existindo, mas passa a ser **assinatura de uma magia**, não sinônimo do elemento inteiro. A família é reconhecida por material, verbo, comportamento e consequência compartilhados; cada arquétipo escolhe uma manifestação diferente dessa família.

Regra de aprovação:

> Exori, hur, gran, mas e suporte do mesmo elemento devem parecer parentes, nunca a mesma magia em tamanhos diferentes.

Isso corrige a leitura atual do código. Em `game.js`, `SIGNATURE` ainda define um objeto principal por elemento — serpente de fogo, cristal, nó + arco, hexágono, mandíbula vegetal, sigilo que sangra e fenda viva — e os arquétipos tendem a escalar esse objeto. A nova tabela abaixo substitui essa lógica conceitual sem exigir magia nova desnecessária: primeiro redistribui as fantasias das magias existentes; lacunas reais ficam marcadas como lacunas.

## Como ler este documento

- **Identidade principal:** a fantasia-mãe da família.
- **Material principal:** do que as manifestações são feitas.
- **Verbo principal:** o que a família faz no mundo.
- **Manifestações:** pelo menos oito formas legítimas da família. Nenhuma domina o elemento inteiro.
- **Exori / Hur / Gran / Mas / Suporte:** uma manifestação diferente por arquétipo.
- **Mapa atual:** magia real do protótipo, vocação e troca necessária quando o objeto está repetido.
- **Não existe:** arquétipo ausente no protótipo. A manifestação fica definida para não contaminar as existentes, mas não é ordem para criar magia nova.

Vocações atuais preservadas:

- **Arcanista:** VIS, FRIGO, TERA e SAN — desenha antes, precisão, trajetória legível.
- **Conjurador:** FLAM, HOLLOW e MORT — materializa, invade, deixa consequência.
- **Comuns:** `exura` usa linguagem SAN; `utevo lux` é função de luz, não identidade elemental.

---

# 1. Tabela completa — elemento → família e manifestações

| Elemento | Identidade principal | Material principal | Verbo principal | Manifestações possíveis (mínimo 8) |
|---|---|---|---|---|
| **FLAM** | Fogo vivo que caça, consome e continua existindo | Chama, brasa, carvão vivo, cinza quente, fumaça de combustão | **Expandir** | 1. brasa inteligente perseguindo; 2. serpente de fogo; 3. línguas de chama lambendo o chão; 4. brasas comprimidas explodindo; 5. incêndio consumindo terreno; 6. aura de carvão vivo; 7. rastro de combustível aceso; 8. coração de fornalha pulsando; 9. fagulhas que procuram matéria; 10. parede breve de chamas inclinadas pelo vento |
| **FRIGO** | Cristalização sólida que cresce, prende e rompe | Gelo translúcido, vidro congelado, geada estrutural, estilhaço | **Cristalizar** | 1. cristal crescendo no alvo; 2. estalagmites em cadeia; 3. placa de gelo aprisionando; 4. tempestade de cristalização; 5. camada translúcida sobre o corpo; 6. flores de geada se ramificando; 7. ponte/lâmina fina de gelo; 8. prisão de cristais convergentes; 9. chuva curta de estilhaços; 10. véu de névoa fria apenas como consequência, nunca protagonista |
| **VIS** | Inteligência arcana que liga pontos e propaga decisão | Nós, arcos, linhas de circuito, constelações, geometria elétrica | **Conectar** | 1. nó arcano; 2. circuito avançando; 3. constelação fechando sobre o alvo; 4. rede conectando o campo; 5. órbita de nós; 6. linha reta de circuito; 7. cadeia mob a mob; 8. grade de pontos que acendem em sequência; 9. arco que salta para o ponto mais próximo; 10. mapa de estrelas desenhado no chão |
| **SAN** | Ordem sagrada que concentra tudo num ponto perfeito | Luz limpa, hexágonos, anéis, lâminas alinhadas, selos geométricos | **Convergir** | 1. hexágonos convergindo; 2. lâminas de luz alinhadas; 3. selo perfeito no alvo; 4. catedral geométrica de luz; 5. anel harmônico; 6. feixe vertical fino; 7. cruz de luz construída por linhas; 8. escudo de placas hexagonais; 9. prisma que ordena raios; 10. círculo de pontos equidistantes fechando em sincronia |
| **TERA** | Natureza agressiva que nasce do solo e toma o corpo/espaço | Raiz, espinho, madeira, galho, cipó, casca, broto, fungo, veneno vegetal | **Brotar** | 1. raiz agarrando; 2. espinhos emergindo em sequência; 3. cipós esmagando; 4. jardim agressivo tomando a área; 5. casca viva protegendo; 6. galho perfurando; 7. broto explodindo; 8. mandíbula vegetal devorando; 9. fungo contaminando; 10. rede de raízes sob o chão revelada por pulsos |
| **MORT** | Corrupção espiritual que marca, infecta e deixa ferida no mundo | Sangue, cinza, garra, marca, sigilo, sombra parasita, osso | **Corromper** | 1. marca amaldiçoada; 2. garras e sangue avançando; 3. ferida espiritual abrindo; 4. sigilo gigante sangrando; 5. sombras parasitas; 6. mão esquelética agarrando; 7. chuva pesada de sangue; 8. costura negra fechando sobre o alvo; 9. cinzas que aderem e apodrecem; 10. poça que continua pulsando depois do impacto |
| **HOLLOW** | Falha na realidade que absorve, dobra e deforma o espaço | Vácuo, ferro líquido negro, ruptura, distorção, poeira convergindo | **Distorcer** | 1. pequena ruptura dimensional; 2. rasgo avançando pelo espaço; 3. implosão localizada; 4. falha consumindo a área; 5. espaço deformado orbitando; 6. dobra que desloca a imagem do alvo; 7. anel irregular de ferro líquido; 8. costura do espaço se abrindo e fechando; 9. sombra que não acompanha o corpo; 10. sucção de luz e poeira para um ponto ausente |

## O que amarra cada família

A semelhança entre manifestações não vem de repetir o desenho. Vem de quatro constantes:

| Elemento | Constante de material | Constante de movimento | Constante de impacto | Constante de consequência |
|---|---|---|---|---|
| FLAM | chama/brasa com núcleo quente | cresce, procura, consome | envolve ou devora matéria | chão chamuscado, brasa esfriando |
| FRIGO | sólido translúcido facetado | cresce rápido e trava | ruptura ou aprisionamento | estilhaço, derretimento |
| VIS | nó + linha | propaga por pontos em ordem legível | circuito fecha | marcas finas nos nós |
| SAN | geometria limpa de luz | alinha e fecha com precisão | convergência num ponto | forma fina apagando sem sujeira |
| TERA | matéria vegetal viva | nasce do solo e agarra/cresce | perfura, esmaga ou morde | raiz, poça, terra remexida |
| MORT | sangue/cinza/marca | invade devagar e reabre | ferida gravada | sangue secando, cinza, corrupção |
| HOLLOW | ausência com borda de ferro líquido | instável, suga e deforma | colapso para dentro | distorção breve, luz apagada |

---

# 2. Tabela completa — elemento → Exori / Hur / Gran / Mas / Suporte

Cada linha usa cinco fantasias diferentes. O objeto de um arquétipo não pode ser apenas ampliado no arquétipo seguinte.

| Elemento | EXORI | HUR | GRAN | MAS | SUPORTE |
|---|---|---|---|---|---|
| **FLAM** | **Brasa inteligente perseguindo** — um coração de brasa com cauda curta caça o alvo e morde ao chegar | **Serpentes de fogo** — corpos de chama avançam alargando e consumindo | **Explosão de brasas comprimidas** — massa incandescente compacta rompe para fora no alvo/área | **Incêndio consumindo o terreno** — frentes de fogo se propagam e deixam o campo queimando | **Aura de carvão vivo** — placas de carvão rachado respiram calor ao redor do mago |
| **FRIGO** | **Cristal crescendo no alvo** — um cristal único nasce no corpo, segura e rompe | **Estalagmites em cadeia** — espinhos sólidos surgem em sequência direcional | **Placa de gelo aprisionando** — uma laje facetada fecha sobre a área e quebra junto | **Tempestade de cristalização** — ondas de crescimento e ruptura tomam o campo em anéis | **Camada de gelo translúcido** — placas finas se formam sobre o corpo e estalam ao absorver |
| **VIS** | **Nó arcano** — um ponto inteligente marca o alvo e fecha um arco curto | **Circuito avançando** — nós acendem SQM a SQM na direção | **Constelação fechando sobre o alvo** — pontos ao redor se ligam e colapsam numa geometria | **Rede conectando todo o campo** — mobs e pontos do terreno viram uma malha viva | **Órbita de nós** — nós defensivos circulam e ligam arcos entre si |
| **SAN** | **Hexágonos convergindo** — formas limpas fecham num ponto perfeito | **Lâminas de luz alinhadas** — fileiras de lâminas geométricas avançam em ordem | **Selo perfeito no alvo** — anéis e hexágonos travam sobre o alvo antes do feixe | **Catedral geométrica de luz** — arcos, pilares finos e hexágonos ordenam o campo | **Anel harmônico** — um anel limpo pulsa em sincronia ao redor do mago |
| **TERA** | **Raízes agarrando o alvo** — raízes sobem, prendem e apertam | **Espinhos surgindo em sequência** — uma fileira agressiva perfura o caminho | **Cipós esmagando o alvo** — cipós grossos enrolam e comprimem a área | **Jardim agressivo tomando a área** — brotos, raízes, espinhos e mandíbulas ocupam o campo como ecossistema | **Casca viva protegendo o corpo** — placas de casca e madeira crescem sobre o mago |
| **MORT** | **Marca amaldiçoada** — um sinal gravado no alvo reabre como ferida | **Garras e sangue avançando** — garras rasgam rente ao chão deixando sangue | **Ferida espiritual abrindo** — uma abertura negra/vermelha se rasga sobre a área e sangra | **Sigilo gigante sangrando** — um único sigilo enorme domina o campo e mãos surgem nos vértices | **Sombras parasitas** — sombras aderem ao mago, alimentam-se do dano e se desprendem em garras |
| **HOLLOW** | **Pequena ruptura dimensional** — um corte curto no espaço suga o alvo e fecha | **Rasgo avançando pelo espaço** — uma fenda alongada viaja e deforma o caminho | **Implosão localizada** — o espaço ao redor do alvo colapsa para um ponto ausente | **Falha consumindo a área** — a realidade do campo dobra, apaga luz e puxa tudo para dentro | **Espaço deformado orbitando** — fragmentos de espaço errado circulam e desviam impacto |

## Leitura por arquétipo

Para a família não virar escala, cada arquétipo também tem uma função de fantasia:

| Arquétipo | Pergunta que a manifestação responde | Erro proibido |
|---|---|---|
| **Exori** | Qual é o gesto preciso contra um alvo? | Miniatura do mas |
| **Hur** | Como a família viaja e ocupa direção? | Exori esticado |
| **Gran** | Como a família concentra força numa área-alvo? | Hur em círculo |
| **Mas** | Como a família transforma o campo inteiro? | Um objeto gigante sem ecossistema/comportamento de campo |
| **Suporte** | Como a família mora no corpo do mago? | Bolha genérica recolorida |

---

# 3. Mapa para as magias reais do protótipo

## 3.1 Arcanista

| Magia atual | Elemento / arquétipo | Manifestação decidida | Estado atual e troca necessária |
|---|---|---|---|
| `exori vis` | VIS / Exori | **Nó arcano** | Hoje já usa elo mago→alvo e circuito para mobs próximos. Manter o nó como protagonista; reduzir a sensação de “rede completa” no exori para não antecipar o mas. |
| `exevo vis hur` | VIS / Hur | **Circuito avançando** | Hoje liga tiles em cadeia. Correto. Deve parecer caminho sendo desenhado, não rede de campo. |
| `exevo gran vis lux` | VIS / Gran direcional | **Constelação fechando** é a fantasia do gran; o lux atual é **linha de circuito** | Não inventar magia nova: tratar lux como variante direcional do gran, com nós ao longo da linha fechando no ponto final. Não usar a mesma rede do mas. |
| `exevo gran mas vis` | VIS / Mas | **Rede conectando todo o campo** | Hoje usa duas cadeias de elos pelo campo. Correto como família, desde que nós do terreno e mobs formem malha; evitar repetir apenas o circuito do hur em escala maior. |
| `utamo vis` | VIS / Suporte | **Órbita de nós** | Hoje é constelação defensiva. Ajustar leitura para órbita corporal, diferente da constelação que fecha sobre alvo e da rede do campo. |
| `exori frigo` | FRIGO / Exori | **Cristal crescendo no alvo** | Hoje cristaliza no mob e rompe. Correto; um cristal protagonista, não vários espinhos de hur em miniatura. |
| `exevo frigo hur` | FRIGO / Hur | **Estalagmites em cadeia** | Hoje é a manifestação mais correta da família. Preservar. |
| `exevo gran frigo` | FRIGO / Gran | **Placa de gelo aprisionando** | Hoje a área 3×3 cresce e quebra junto. Enfatizar placa única facetada; não desenhar nove cristais iguais. |
| `exevo gran mas frigo` | FRIGO / Mas | **Tempestade de cristalização** | Hoje onda de cristalização com ruptura em anéis. Correto se o campo inteiro parecer clima sólido; não repetir estalagmites do hur apenas em mais tiles. |
| FRIGO / Suporte | FRIGO / Suporte | **Camada de gelo translúcido** | **Não existe** no protótipo. Não criar agora só para completar tabela. |
| `exori tera` | TERA / Exori | **Raízes agarrando o alvo** | Hoje raiz + mandíbula brotam juntas. **Trocar:** retirar a mandíbula do exori; raízes agarrando são a fantasia. |
| TERA / Hur | TERA / Hur | **Espinhos surgindo em sequência** | **Não existe** no protótipo. Não criar agora; espinhos ficam reservados e não devem vazar para exori/mas como objeto principal. |
| TERA / Gran | TERA / Gran | **Cipós esmagando o alvo** | **Não existe** no protótipo. Não criar agora; cipó esmagando não deve ser usado como enfeite dominante do mas. |
| `exevo gran mas tera` | TERA / Mas | **Jardim agressivo tomando a área** | Hoje plantas carnívoras mordem no campo. Manter mandíbulas como uma espécie do jardim, junto de raízes, brotos e espinhos secundários; o protagonista é o ecossistema, não uma planta repetida. |
| TERA / Suporte | TERA / Suporte | **Casca viva protegendo** | **Não existe** no protótipo. Não criar agora. |
| `exori san` | SAN / Exori | **Hexágonos convergindo** | Hoje hexágonos fecham e feixe fino cai. Correto. |
| SAN / Hur | SAN / Hur | **Lâminas de luz alinhadas** | **Não existe** no protótipo. Não criar agora; lâminas não devem virar enfeite do exori. |
| SAN / Gran | SAN / Gran | **Selo perfeito no alvo** | **Não existe** como magia SAN separada. Não criar agora. |
| SAN / Mas | SAN / Mas | **Catedral geométrica de luz** | **Não existe** no protótipo. Não criar agora; não transformar exura/exori em catedral em miniatura. |
| `exura` | SAN / Suporte comum | **Anel harmônico** como linguagem de suporte | Hoje cura geométrica SAN com aura. Aproximar de anel harmônico corporal; não usar hexágonos convergindo do exori como protagonista. |

## 3.2 Conjurador

| Magia atual | Elemento / arquétipo | Manifestação decidida | Estado atual e troca necessária |
|---|---|---|---|
| `exori flam` | FLAM / Exori | **Brasa inteligente perseguindo** | Hoje uma serpente envolve o alvo. **Trocar:** serpente sai do exori; brasa com comportamento de caça entra. |
| `exevo flam hur` | FLAM / Hur | **Serpentes de fogo** | Hoje três serpentes alargam. Correto e exclusivo do hur. |
| FLAM / Gran | FLAM / Gran | **Explosão de brasas comprimidas** | **Não existe** no protótipo. Não criar agora; não usar explosão de brasas como clímax genérico do hur/mas. |
| `exevo gran mas flam` | FLAM / Mas | **Incêndio consumindo o terreno** | Hoje cinco serpentes se propagam. **Trocar:** remover serpentes protagonistas do mas; frentes de incêndio, combustível e resíduo dominam. |
| FLAM / Suporte | FLAM / Suporte | **Aura de carvão vivo** | **Não existe** no protótipo. Não criar agora. |
| `exori mort` | MORT / Exori | **Marca amaldiçoada** | Hoje marca, garra, sangue e tick que reabre; abertura ainda usa sigilo. **Trocar:** sigilo sai da abertura do exori; marca gravada é protagonista, garra só consequência breve. |
| `exevo mort hur` | MORT / Hur | **Garras e sangue avançando** | Hoje sangue pesado, garras e sigilo de abertura. **Trocar:** sigilo sai do hur; garras rente ao chão e rastro de sangue dominam. |
| `exevo mort pluvia` | MORT / Gran de área | **Ferida espiritual abrindo** | Hoje sigilo sangra sobre 5×5 com gotas. **Trocar:** sigilo sai do gran; uma ferida espiritual aberta sobre a área sangra para baixo. Nome `pluvia` pode permanecer, fantasia muda. |
| `exevo gran mas mort` | MORT / Mas | **Sigilo gigante sangrando** | Hoje um sigilo gigante com mãos nos vértices. Correto e exclusivo do mas. |
| MORT / Suporte | MORT / Suporte | **Sombras parasitas** | **Não existe** no protótipo. Não criar agora; sombra parasita não deve virar aura genérica das outras magias. |
| `exori hollow` | HOLLOW / Exori | **Pequena ruptura dimensional** | Hoje fenda viva colapsa no alvo. Refinar para corte curto e preciso; não é a mesma fenda do hur/mas em escala menor. |
| `exevo hollow hur` | HOLLOW / Hur | **Rasgo avançando pelo espaço** | Hoje uma rasgadura alongada suga à frente. Correto; movimento de viagem é a diferença. |
| `exevo gran hollow` | HOLLOW / Gran | **Implosão localizada** | Hoje fenda única no alvo com sucção. **Trocar leitura:** menos “fenda desenhada”, mais espaço ao redor colapsando para um ponto ausente. |
| `exevo gran mas hollow` | HOLLOW / Mas | **Falha consumindo a área** | Hoje uma falha grande engole o campo. Correto se luz, poeira e bordas do campo dobrarem; não apenas fenda maior no centro. |
| `utamo hollow` | HOLLOW / Suporte | **Espaço deformado orbitando** | Hoje espaço errado ao redor. Correto; fragmentos orbitais, sem fenda central nem bolha. |

## 3.3 Comum sem elemento dominante

| Magia atual | Decisão |
|---|---|
| `utevo lux` | Função de iluminação compartilhada. Não entra na tabela de famílias e não deve roubar manifestação de SAN, VIS ou FLAM. Luz quente ao redor do mago é utilidade, não aura de carvão, anel harmônico ou órbita de nós. |

---

# 4. Onde o protótipo atual reutiliza objeto

Diagnóstico baseado em `SPELLS`, `IDENTITY`, `SIGNATURE`, `castStrike`, `castHur`, `castArea` e `castMas` em `game.js`.

| Família | Reutilização atual | Gravidade | Correção de design |
|---|---|---|---|
| **FLAM** | Serpente no exori, três serpentes no hur, cinco serpentes no mas | **Alta** — é o exemplo mais claro de mesma magia em tamanhos diferentes | Exori vira brasa inteligente; hur fica com serpentes; mas vira incêndio de terreno |
| **HOLLOW** | Fenda/rasgadura no exori, hur, gran e mas, mudando escala/alongamento | **Alta** | Separar corte curto, rasgo viajante, implosão e falha de campo por comportamento, não só tamanho |
| **MORT** | Sigilo na abertura do exori/hur, no gran pluvia e gigante no mas | **Alta** | Sigilo vira exclusividade do mas; marca, garras/sangue e ferida assumem os outros arquétipos |
| **TERA** | Mandíbula no exori e plantas carnívoras protagonistas no mas | **Média-alta** | Exori vira raízes agarrando; mas vira jardim/ecossistema, mandíbula é só uma espécie |
| **VIS** | Nó/elo em exori, hur, lux, mas e suporte | **Média** — material é correto, risco é virar só “linha ligando” em tudo | Diferenciar nó único, circuito viajante, constelação que fecha, rede de campo e órbita corporal |
| **FRIGO** | Cristal/estalagmite via tileFx em exori, hur, gran e mas | **Média** | Um cristal no alvo, cadeia direcional, placa única e tempestade de campo precisam silhuetas distintas |
| **SAN** | Hexágono no exori e geometria SAN no exura | **Baixa-média** — poucas magias, mas suporte pode virar exori corporal | Exori converge hexágonos; exura usa anel harmônico |

## Nova leitura para `SIGNATURE`

A tabela conceitual `SIGNATURE.main` deve deixar de significar “objeto do elemento”. O substituto de design é:

```text
FAMÍLIA = identidade + material + verbo
MANIFESTAÇÃO = fantasia específica de cada arquétipo
ASSINATURA = objeto protagonista daquela magia
```

Exemplo:

```text
FLAM = fogo vivo / chama-brasa-carvão / expandir
  exori   = brasa inteligente
  hur     = serpentes de fogo
  gran    = brasas comprimidas
  mas     = incêndio de terreno
  suporte = aura de carvão vivo
```

Isso preserva o aprendizado anterior — objeto protagonista vence partícula genérica — sem transformar o objeto em prisão da família.

---

# 5. Teste da família

Uma família passa quando as cinco respostas abaixo são verdadeiras ao olhar exori, hur, gran, mas e suporte lado a lado:

1. **Parentesco:** material e verbo são reconhecíveis sem depender só da cor.
2. **Fantasia diferente:** cada arquétipo tem um objeto/comportamento que não aparece como protagonista nos outros.
3. **Escala não é a ideia:** remover números de área/dano ainda deixa cinco magias diferentes.
4. **Silhueta diferente:** em preto e branco, exori não parece hur pequeno, gran não parece mas contido, suporte não parece bolha do elemento.
5. **Consequência coerente:** resíduos pertencem à mesma família, mas não são cópias do mesmo desenho.

## Aplicação rápida

| Família | Passa hoje? | Motivo |
|---|---|---|
| FLAM | **Não** | Serpente domina três arquétipos |
| FRIGO | **Parcial** | Materiais certos, silhuetas ainda próximas demais |
| VIS | **Parcial** | Nó/elo é família, mas precisa separar gesto por arquétipo |
| SAN | **Parcial** | Poucas magias atuais; exori e suporte precisam não compartilhar protagonista |
| TERA | **Não** | Mandíbula domina exori e mas |
| MORT | **Não** | Sigilo aparece em arquétipos demais |
| HOLLOW | **Não** | Fenda muda de escala mais do que de fantasia |

## Frase de decisão

**A família é o sobrenome. A manifestação é o nome próprio. Nenhuma magia deve ser só o sobrenome em tamanho maior.**
