# Animação das spells de mago — leitura das referências novas

**Estado:** análise para aprovação. Nada aqui foi implementado.
**Escopo:** Arcanista e Conjurador do protótipo atual. Knight fica fora, exceto quando o material de gelo ajuda a separar o frigo do mago do gelo da Vanguarda.
**Referências lidas:** Nature/Earth, Ice, Dark, Fire, Singularity, Energy (Vis) e Holy (San).

## Resumo da decisão visual

As referências não pedem “mais partículas”. Elas pedem uma gramática mais clara:

1. **Um objeto-herói por cast.** Folha-lâmina, cristal-lança, garra de sombra, língua de fogo ou núcleo negro. O jogador reconhece a spell pela silhueta antes de reconhecer a cor.
2. **Material com comportamento próprio.** Tera cresce e agarra; frigo cristaliza e rompe; mort corrompe e reabre; flam consome e se alimenta; hollow deforma e suga; vis ramifica, conecta e salta; san alinha, converge e sela com a cruz-lente.
3. **Movimento desenhado, não nuvem genérica.** As boards usam fitas, espirais, anéis, leques, selos e trajetórias legíveis. Partícula entra como resíduo do material — folha solta, lasca, cinza, gota, faísca — nunca como substituto da forma.
4. **Arcanista desenha a intenção; Conjurador ocupa o espaço.** Arcanista: geometria, selo pequeno, trajetória limpa, impacto preciso, pouco resíduo. Conjurador: massa, onda, resíduo, shake/hit-stop curto, terreno marcado por mais tempo.
5. **O board é linguagem, não lista de spells.** Dash, Wall, Orbs e Ultimate não viram spells novas automaticamente. Eles fornecem manifestações equivalentes para exori, hur, gran, mas e suporte que já existem.

### Regras que continuam valendo

- Vocação antes do elemento: primeiro lê-se Arcanista ou Conjurador, depois o elemento.
- Elemento é família. Exori, hur, gran, mas e suporte não podem ser o mesmo desenho em tamanhos diferentes.
- Teste do preto e branco: sem cor, ainda precisa dar para distinguir folha/raiz, cristal, garra/marca, chama, núcleo deformado, raio ramificado com nós e cruz-lente convergindo.
- Nada de pintar o sqm inteiro, quadrado ou triângulo genérico. A forma ocupa o sqm de modo orgânico e irregular; vizinhos não repetem o mesmo desenho.
- Canalização nasce do **centro do personagem**. Efeito preso ao mago acompanha o mago.
- Exori mantém hover: nasce do centro, forma o objeto ao lado do mago, cresce/paira e só então dispara no alvo travado; trocar de alvo durante o hover corrige a rota.
- Spam vira continuação: primeira abertura completa; repetições rápidas entram já formadas, menores e sem reiniciar selo, pose longa ou shake.
- Bloom só na camada de magia. Mapa, sprite, HP, alvo, dano e UI ficam fora.
- Flash reduzido fixo. Nenhuma spell depende de clarão de tela para parecer forte.
- Área e luz respeitam parede e propagam por sqm caminhável/BFS, com atraso atrás de porta/corredor.
- Orçamento de partículas continua mandando: decoração corta primeiro; objeto-herói e leitura do impacto nunca cortam.

### Leitura em retrato 13×19

- O objeto-herói precisa caber mentalmente em **0,7–1,4 sqm** no exori, mesmo quando o rastro é maior.
- HP do alvo e highlight azul do lock ficam acima do efeito. Nenhuma forma opaca cobre a cabeça/barra do mob por mais de ~120 ms.
- Mas pode tomar a tela, mas em camadas: chão primeiro, objeto-herói depois, resíduo por último e mais transparente nas bordas.
- O centro da ação não pode ficar atrás da HUD superior nem da grade de magias. Efeito grande cresce para os lados e para baixo do personagem, não para cima da barra do Dragon.
- Em spam, reduzir altura e opacidade antes de reduzir a silhueta. O jogador precisa continuar sabendo qual spell está saindo.

## 1. Leitura board a board

### 1.1 Nature/Earth — tera

**Material:** duas matérias irmãs, não uma só. Verde vivo é planta: folha-lâmina, cipó, raiz, esporo, lótus. Marrom/dourado é pedra: placa, lança de rocha, queda de blocos. A board acerta ao misturar as duas sem virar “terra marrom com enfeite verde”.

**Silhueta:** folha longa e curva como lâmina; cipó em S; raiz que abraça em espiral; pedra facetada e pesada. O projétil principal é uma seta de folhas com cipós torcidos atrás — nasce vegetal, não é uma bola verde.

**Movimento:** crescer, torcer, agarrar, florescer. Nada de tera “explodir” como fogo. Mesmo o impacto precisa parecer que algo nasceu rápido demais e prendeu.

**Assinatura para copiar como linguagem:**

- Nature Cast: selo oval vertical com folha central — bom modelo de canalização do Arcanista, pequeno e legível.
- Projétil: ponta de folhas + cipós helicoidais + folhas soltas no rastro.
- Nature Convergence: emblema vegetal alto no centro e folhas subindo ao redor — modelo de mas sem desenhar círculo no chão.
- Earth Wall/Rockfall/Earth Lance: pedra facetada com veios luminosos verdes na base; útil para gran/mas quando tera precisa de peso.
- Root Bind: raízes em espiral ao redor do corpo do alvo; é a leitura mais clara de “agarrou”.
- Living Seal/World Bloom: selo vivo e árvore; servem como teto de escala para mas, não como spell nova.

**Não copiar literalmente:**

- Verdant Dash não cria dash de mago. Vira linguagem de rastro para hur/marcha de efeito, se um dia houver mobilidade; hoje fica fora.
- Earth Wall não cria parede bloqueante. Vira fileira de placas de pedra dentro de uma área que já existe.
- Spore Orbs não cria orbes orbitais novas. Vira manifestação de suporte/hover apenas se couber numa spell atual.
- World Bloom não vira ultimate. É referência de escala e de “jardim que toma o campo” para o gran mas tera.

**Risco no sqm pequeno:** folha demais vira confete verde. Cada cast precisa de 1 folha-herói ou 1 raiz-herói; folhas soltas são no máximo tempero.

### 1.2 Ice — frigo

**Material:** cristal translúcido azul, núcleo branco, aresta luminosa, lasca e névoa fria. A board é mais “vidro cortante” do que neve. Isso combina com o pipeline de gelo já feito para o Knight, mas o mago precisa de outra assinatura: **cristal desenhado/geometria**, não erupção bruta de guerra.

**Silhueta:** lança facetada, dente triangular irregular, floco/selo, anel de dentes, chuva de estacas. Frost Cast usa selo oval com floco; Glacial Convergence usa uma cruz/lâmina de gelo alta no centro.

**Movimento:** cristalizar de baixo para cima, travar, rachar e romper. Gelo não “voa mole”: ele nasce, endurece e quebra.

**Assinatura para copiar:**

- Projétil-lança com fitas de gelo torcidas atrás e lascas acompanhando.
- Ice Wall: leque de lâminas de alturas diferentes, nunca fileira uniforme.
- Icicle Rain: estacas diagonais caindo e cravando, com base de fragmentos.
- Frost Nova: anel de dentes ao redor do mago, centro livre para o personagem continuar legível.
- Frozen Seal: selo no chão + cristais verticais finos; bom para suporte/gran contido.
- Glacial Ascension: erupção simétrica grande; teto visual para mas, com cuidado para não cobrir a tela inteira.

**Não copiar literalmente:**

- Ice Dash não cria dash.
- Ice Wall não bloqueia passagem.
- Frost Orbs não cria orbes novos; pode inspirar hover do exori frigo: cristal pequeno orbitando uma vez antes de disparar.
- Glacial Ascension não vira ultimate do mago.

**Separação do Knight:** Knight = gelo de guerra, erupção pesada, metal, escudo, corpo. Arcanista frigo = cristal fino, selo, geometria, ruptura limpa. Se os dois ficarem iguais, o frigo do mago perde a vocação.

### 1.3 Dark — mort

**Material:** sombra negra com borda vermelha viva, fumaça roxa/cinza, sangue, corrente e sigilo. A board não é “roxo genérico”: o preto é a massa, o vermelho é a ferida/corte de luz.

**Silhueta:** garra, asa de fumaça, espinho negro, corrente em espiral, eclipse/sigilo. O projétil é uma seta de sombra rasgada com núcleo vermelho.

**Movimento:** corromper, marcar, apertar, reabrir. Mort não deve parecer fogo vermelho nem hollow roxo. Ele é orgânico e cruel: entra, fica, volta a sangrar.

**Assinatura para copiar:**

- Shadow Cast: selo oval vermelho com estrela de quatro pontas; canalização do Conjurador quando mort precisa de intenção, mas maior e mais suja que a do Arcanista.
- Blood Convergence: sigilo alto, espinhos negros no chão e fumaça; modelo do mas mort sem depender só do sigilo gigante.
- Curse Sigil: círculo de runas atrás do alvo com correntes; bom para marca do exori/gran, desde que não vire alvo de tiro limpo demais.
- Rending Spikes: espinhos negros com veio vermelho; manifestação de área rente ao chão.
- Shadow Bind: correntes vermelhas em espiral ao redor do corpo; leitura de controle/corrupção.
- Eclipse Cataclysm: disco negro com coroa vermelha; cuidado máximo para não confundir com hollow. Em mort, o disco é eclipse/sigilo; em hollow, o núcleo deforma o espaço ao redor.

**Não copiar literalmente:**

- Dark Dash não cria dash.
- Umbral Orbs não cria orbes novos; pode virar hover do exori mort: esfera negra pequena com anel vermelho, mas sem virar mini-hollow.
- Eclipse Cataclysm não vira ultimate.

**Risco:** vermelho + preto pode virar “fogo do mal”. Para evitar: mort quase não sobe como chama; ele escorre, agarra, crava e sangra. Fumaça é baixa e pesada.

### 1.4 Fire — flam

**Material:** chama viva com núcleo branco-amarelo, corpo laranja, ponta vermelha, brasa e cinza. A board usa fitas de fogo torcidas, não bolas com cauda reta.

**Silhueta:** língua de chama, serpente, asa de fênix, parede irregular, meteoro com cauda longa. O projétil principal é uma cabeça de fogo com duas fitas helicoidais atrás.

**Movimento:** expandir, lamber, consumir, subir. Fogo nunca fica parado sem tremular; mesmo o resíduo precisa respirar.

**Assinatura para copiar:**

- Ignite: selo oval de fogo; canalização curta, mas Conjurador não deve ficar geométrico demais — o selo dele pode nascer torto e ser engolido pela chama.
- Projétil: cabeça-brasa com fitas torcidas e brasas soltas; base do exori flam inteligente.
- Wall of Flames: línguas de alturas diferentes; linguagem para hur quando alarga.
- Meteor Storm: queda diagonal com cauda e impacto no chão; útil para resíduo/área, sem inventar chuva de meteoros como spell nova.
- Flame Nova: anel de fogo com centro livre; modelo de área ao redor sem pintar sqm.
- Phoenix Ascension: asa grande; teto de escala para mas flam, não ultimate novo.

**Não copiar literalmente:**

- Flame Dash não cria dash.
- Ember Orbs não cria orbes novos; pode inspirar hover: brasa orbitando o cajado/centro antes de sair.
- Phoenix Ascension não vira ultimate; asa só aparece como silhueta breve no pico do mas, se não cobrir alvo/HP.

**Risco:** fogo é o elemento mais fácil de virar ruído laranja. Cada spell precisa de uma forma: brasa que morde, serpente que avança, incêndio de terreno. Se tudo for “chama subindo”, falhou.

### 1.5 Singularity — hollow

**Material:** ausência. Núcleo negro, borda roxa/violeta, anel de acreção fino com brilho branco e franjas cromáticas discretas, detritos orbitando e espaço entortando ao redor. A board acerta porque o preto não é uma bola pintada: ele parece um buraco que puxa a luz da borda.

**Silhueta:** disco negro pequeno com anel inclinado; fitas de luz torcidas; órbitas elípticas; selo orbital; esfera final grande com anel horizontal. A silhueta muda com o ângulo do anel — isso é essencial para não virar círculo perfeito.

**Movimento:** sugar, orbitar, comprimir, colapsar. Hollow não explode para fora como fogo; ele puxa para dentro e depois devolve como falha. Mesmo o dano grande precisa ter um instante de silêncio visual antes do colapso.

**Assinatura para copiar:**

- Void Cast: portal oval vertical ao lado do mago, anéis concêntricos tortos; canalização perfeita do Conjurador hollow.
- Projétil: núcleo negro à frente, fitas roxas/cromáticas torcidas atrás, detritos sendo puxados.
- Singularity Convergence: esfera suspensa, anéis orbitais grandes, chão rachando e pedras levitando; modelo do mas.
- Event Horizon: domo/anel ao redor do alvo; modelo de implosão localizada.
- Void Orbits/Gravitational Prison: órbitas elípticas ao redor do corpo; modelo de suporte/controle visual.
- Voidfall: esferas caindo com rastro curvo; cuidado para não virar chuva genérica.
- Singularity Seal: órbitas verticais com nós negros; suporte/utamo.
- Singularity Lance: contas negras alinhadas crescendo até a esfera no alvo; beam sem ser raio reto.
- Absolute Collapse: esfera enorme com anel e detritos; teto de escala do mas, nunca desenho padrão de toda spell.

**Não copiar literalmente:**

- Gravitic Dash não cria dash.
- Absolute Collapse não vira ultimate separado; é o pico do gran mas hollow.
- Event Horizon não cria prisão mecânica nova; é a forma do gran hollow ao redor do alvo.

**Risco central:** em sqm pequeno, núcleo negro + anel roxo pode virar “olho”, “portal de desenho animado” ou PNG com aberração cromática. A seção 4 trata disso em detalhe.

### 1.6 Energy (Vis) — vis

**Material:** descarga elétrica roxo-violeta com núcleo branco, raio ramificado, nó de carga e faísca curta. A board acerta porque o raio nunca é uma linha: ele quebra, bifurca, procura caminho e salta. O branco é o fio quente; o roxo é a descarga ao redor; não há fumaça nem resíduo pesado.

**Silhueta:** seta de raio curta (Bolt), feixe com ramificações laterais (Beam/Great Beam), leque de três arcos (Wave), cadeia em zigue-zague entre corpos (Chain Lightning), esfera de raios entrelaçados (Lightning Orb), colunas verticais irregulares (Static Field/Energy Storm), gaiola de arcos (Energy Prison) e núcleo de tempestade com anel de descarga (Storm Core).

**Movimento:** carregar, ramificar, conectar, saltar, descarregar e desconectar. Vis se move **para fora** e procura o próximo ponto; cada salto é mais rápido que o olho, mas o caminho fica desenhado por instantes para o jogador ler por onde passou.

**Assinatura para copiar como linguagem:**

- Energy Bolt: raio curto ramificado com ponta em seta — modelo do exori vis em voo, sem virar projétil comum.
- Energy Beam/Great Beam: feixe principal com raminhos laterais morrendo no ar — modelo do exevo gran vis lux; a diferença entre os dois é escala/intensidade, não desenho novo.
- Energy Wave: três arcos divergindo da mão — linguagem do exevo vis hur quando alarga; arcos nascem juntos, mas cada um quebra em caminho próprio.
- Chain Lightning: salto corpo a corpo com arco em V — usar onde a spell real já atinge vários alvos/área (mas vis, e leitura de conexão no hur); não inventar chain como spell nova.
- Lightning Orb: esfera de raios entrelaçados sem núcleo sólido — manifestação de hover/utamo vis, nunca bola roxa cheia.
- Static Field/Energy Storm: colunas de descarga subindo do chão e raios caindo em pontos — linguagem por sqm do mas vis, com alturas e tempos irregulares.
- Overcharge: arcos abraçando o corpo do mago — buff/utamo, descarga corporal sem cúpula.
- Energy Prison: gaiola de arcos verticais — só linguagem visual de contenção no impacto do mas/gran quando couber; não cria prisão mecânica.
- Storm Core: núcleo escuro cercado de descarga — **cuidado máximo**: é o painel mais perto do hollow. Só como pico breve do mas vis, e mesmo assim o centro precisa estar cheio de raios, nunca negro e sugando.

**Não copiar literalmente:**

- Chain Lightning não vira spell nova de salto entre alvos; é como a rede do mas vis e as conexões do hur se desenham.
- Lightning Orb não cria orbe orbital novo; vira hover do exori e nós do utamo.
- Energy Prison não prende ninguém mecanicamente.
- Storm Core não vira ultimate; no máximo o pico do gran mas vis.
- Rodapé sprite Tibia-like: referência de escala e leitura em sqm pequeno (personagem roxo, bolt/beam/orb/burst em poucos pixels), sem copiar asset nem paleta de outfit.

**Separação vis × hollow (risco real de cor):** os dois são roxos, então a separação não pode depender de matiz. **Vis é roxo elétrico que ramifica para fora**: núcleo branco, fios quebrados, nós que acendem, faísca que salta e some, chão com pontos de descarga. **Hollow é roxo gravitacional que suga para dentro**: núcleo negro, anel inclinado, fitas torcidas, detrito orbitando e poeira entrando. Regra prática: se a partícula sai do centro procurando alvo, é vis; se a partícula nasce ao redor e é puxada para o centro, é hollow. Vis nunca tem núcleo negro; hollow nunca tem fio branco ramificado. Em preto e branco, vis lê como diagrama de raios; hollow lê como buraco com órbita.

**Risco no sqm pequeno:** raio ramificado demais vira rabisco roxo. Cada cast tem 1 fio-herói legível; raminhos são curtos, morrem rápido e nunca competem com o fio principal.

### 1.7 Holy (San) — san

**Material:** luz dourada quente com núcleo branco-amarelo, feixe limpo, lente anelar na origem e a **cruz luminosa como assinatura dominante**. A board é explícita: Divine Bolt, Beam, Wave, Chain, Orb, Field, Nova, Storm, Protection, Prison e Sanctification todos desenham a cruz. Ignorar isso seria fingir que a referência não disse o que disse; repetir a cruz chapada em todo sqm seria transformar assinatura em carimbo.

**Silhueta:** cruz de luz com braços proporcionais e halo, feixe horizontal com lente oval na origem, cruzes crescendo em sequência (Wave), cruz pequena saltando entre corpos (Chain Holy), esfera com anéis orbitais e cruz no centro (Holy Orb), cruzes erguendo do chão em alturas diferentes (San Field), cruzes caindo em feixes verticais (Divine Storm), cúpula translúcida (Divine Protection), fileira de cruzes como grade (Holy Prison) e cruz gigante dentro de esfera com anéis (Sanctification).

**Movimento:** alinhar, convergir, selar, erguer e fechar. San não ramifica nem explode: a luz se organiza numa forma sagrada, atinge e fecha como íris. Mesmo a área é ordem, não caos dourado.

**Como usar a cruz sem virar ícone chapado:**

- **Uma cruz-herói por cast**, no ponto que importa: ponta do exori, centro do impacto, corpo do mago no suporte. Cruz-herói tem profundidade: núcleo branco, halo dourado, leve inclinação/escala viva e feixe/lente que a sustenta; nunca é um “+” plano colado.
- **Cruzes secundárias são ecos, não cópias:** menores, mais transparentes, ângulo e altura variando por seed, algumas só como feixe vertical com travessa curta. Em área, a maioria dos sqms recebe feixe/mota; só pontos fortes recebem cruz desenhada.
- **Escala conta a hierarquia:** exori cruz de 0,6–0,9 sqm; suporte cruz pequena e suave atrás/acima do mago; mas/área futura cruz-herói só no centro. Se toda cruz tiver o mesmo tamanho, virou textura.
- **A cruz nasce e morre:** abre a partir de um ponto/lente, braços crescem, halo respira uma vez e fecha para dentro. Cruz que aparece pronta e some pronta é ícone; cruz que se forma é magia.
- **Hexágono anterior vira secundário:** sai como assinatura principal do exori san e fica, no máximo, como geometria discreta da lente/selo de canalização do Arcanista — a moldura que organiza a luz antes da cruz se formar. Se competir com a cruz, sai de vez.

**Assinatura para copiar como linguagem:**

- Divine Bolt/Beam/Great Beam: lente anelar vertical na origem + feixe limpo + cruz na ponta. A lente é a marca do Arcanista san: ele foca a luz antes de disparar.
- Holy Wave: cruzes crescendo em sequência dentro de um arco — linguagem de área/hur san se um dia existir; hoje empresta a ideia de ecos crescendo no impacto.
- Chain Holy: cruz pequena saltando entre corpos por fio de luz — não cria chain nova; serve para ler conexão se uma área san futura atingir vários alvos.
- Holy Orb: esfera translúcida com anéis orbitais e cruz central — teto visual de suporte, sem virar orbe novo.
- San Field/Holy Nova/Divine Storm: cruzes erguendo do chão, nova com cruz central alta e cruzes caindo em feixes — linguagem por sqm de área san futura e do pico de suporte, com alturas irregulares.
- Divine Protection: cúpula dourada translúcida com cruz atrás do mago — referência de buff, com cuidado para não virar bolha opaca nem esconder o personagem.
- Holy Prison: grade de cruzes verticais — só linguagem visual; não cria prisão mecânica.
- Sanctification: cruz gigante em esfera com anéis — teto de escala, nunca desenho padrão.
- Rodapé sprite Tibia-like: referência de escala/leitura (cruz pequena, média e grande em poucos pixels), sem copiar asset.

**Não copiar literalmente:**

- Holy Wave/Chain/Field/Storm não criam spells san novas; hoje san real é exori san + exura, e o resto é linguagem guardada.
- Divine Protection não vira escudo novo; empresta cúpula/lente para exura/utamo quando couber, sem mudar mecânica.
- Holy Prison não prende; Sanctification não vira ultimate.

**Separação san × exura × utevo lux:** exori san é **cruz-herói ofensiva** com lente e feixe, nasce do centro, voa e sela no alvo. Exura é **cura corporal suave**: anel harmônico e motas subindo, cruz no máximo como eco pequeno e transparente atrás do mago, nunca feixe nem impacto. Utevo lux é **só luz utilitária**: halo quente no mapa, sem cruz, sem lente, sem desenho no tile. Se utevo ganhar cruz, vira spell sagrada; se exura ganhar feixe, vira ataque.

**Risco no sqm pequeno:** cruz dourada em todo lugar vira enfeite de igreja e cobre HP/alvo. Halo contido, uma cruz-herói, ecos transparentes e fim rápido fechando para dentro.

## 2. Gramática comum de animação

### 2.1 Beats padrão

Toda spell segue, com tempos ajustados por arquétipo:

1. **Antecipação/canalização — 0–180 ms.** Nasce do centro do personagem. Arcanista: selo pequeno, páginas/runas, partículas convergindo em linhas limpas. Conjurador: massa se junta, cajado/centro puxa material do ar/chão, leve recuo do corpo.
2. **Nascimento — 120–320 ms.** O objeto-herói ganha silhueta. Exori entra em hover ao lado do mago; hur nasce rente ao chão na direção; mas nasce no centro e propaga por BFS.
3. **Viagem/expansão — 200–700 ms.** Exori voa corrigindo rota; hur avança sqm a sqm com atraso; mas abre em anéis/ondas de propagação, não tudo ao mesmo tempo.
4. **Impacto — 60–160 ms.** Hit-stop curto só em Conjurador/gran/mas. Arcanista usa corte limpo: flash contido no ponto, forma abre e fecha rápido.
5. **Resíduo — 400–1.600 ms.** Folha caindo, lasca, cinza, sangue, cristal rachado, detrito orbitando. Resíduo conta o que aconteceu, mas não compete com o próximo cast.
6. **Fim.** Material some pelo verbo do elemento: tera murcha/recolhe, frigo racha e vira pó, mort escorre e apaga, flam consome até cinza, hollow colapsa para dentro, vis desconecta, san fecha como íris.

### 2.2 Spam

- Primeira cast: abertura completa.
- Repetições em janela curta: sem selo longo, sem pose nova, objeto-herói já nasce formado no hover/origem, rastro mais curto, resíduo anterior é reaproveitado em vez de somar outra camada igual.
- Shake só na abertura de gran/mas. Nunca em exori spam.
- Se o jogador alterna spells, cada uma volta a ter abertura curta, porque a leitura muda.

### 2.3 Luz e som sugerido

- Luz nasce com o objeto-herói, não com o clique. Exori ilumina pouco; hur ilumina o caminho; mas ilumina a área propagada, respeitando parede.
- Som, quando houver: Arcanista = papel, cristal, sino curto, clique de runa, estalo elétrico curto no vis, sino/lente no san. Conjurador = sopro grave, madeira/pedra, chama, corrente, sucção. Hollow = queda de pitch e silêncio curto antes do colapso, nunca “explosão espacial” genérica.
- Nenhum som pode atrasar a leitura visual. Impacto visual e dano continuam sincronizados como hoje.


## 3. Spell a spell — animação, partículas, mapa e sqm

**Como ler os números:** quantidades são teto visual em qualidade alta, antes do corte por orçamento. Em qualidade média/baixa ou origem “outro jogador”, cortar primeiro partículas de resíduo, depois rastro, nunca o objeto-herói. Tamanhos em fração de sqm. Tempos são do cast visual; dano/cooldown continuam os atuais.

### 3.1 Arcanista — grimório, runas, intenção legível

Assinatura do caminho: partículas nascem do centro do personagem e do grimório, convergem em linhas limpas, formam geometria pequena e disparam. Pouca fumaça, pouco resíduo, nenhum shake em exori/hur. O jogador lê: “ele calculou, desenhou e acertou”.

#### exori vis — bolt ramificado que conecta no alvo

- **Beats:** 0–140 ms carga junta no centro/grimório e 5–7 pontos roxos acendem ao redor; 140–300 ms os pontos colapsam num nó de descarga em hover ao lado do mago, com 3–4 raminhos curtos quebrando e morrendo; 300–500 ms o nó dispara como Energy Bolt: fio-herói branco-roxo em zigue-zague curto até o alvo, raminhos laterais abrindo no caminho; impacto 500–640 ms o fio se ramifica no corpo do mob em 4–6 galhos, salta uma faísca para o chão e desconecta.
- **Partículas:** 12–18 faíscas de 0,03–0,07 sqm nascem do centro/grimório, trajetória espiral curta para o nó, vida 160–260 ms, morrem ao entrar na carga. No voo, 10–16 faíscas de rastro nascem dos raminhos, caem pouco e apagam em 120–220 ms; nenhuma partícula é sugada para o centro depois do disparo — vis vai para fora. Impacto: 8–14 faíscas curtas saltando do corpo do mob para fora/baixo, vida 150–300 ms.
- **Mapa/camada:** nó e fio na altura do corpo; ponto de descarga no chão do alvo por ~250 ms. Luz roxo-branca pequena no nó e no impacto, raio ~1,4 sqm, flicker curto sem flash de tela. Rastro atravessa tiles acima do chão, sem desenho permanente no caminho.
- **Por sqm:** só o sqm do alvo recebe ramificação e ponto de descarga; sqms do caminho só veem o fio passar. Se o alvo muda no hover, o nó corrige a rota e o fio nasce já apontando para o novo alvo, sem reiniciar a carga. Seed muda onde o fio quebra; dois casts seguidos não têm o mesmo zigue-zague.
- **Spam:** nó já nasce carregado, carga inicial some; fio-herói continua ramificado, raminhos caem pela metade. Nunca virar linha reta roxa nem bola de raios.

#### exori frigo — cristal que cresce no alvo e rompe

- **Beats:** 0–160 ms floco/selo oval fino no centro; 160–340 ms cristal-lança pequeno cresce em hover, ponta para o alvo; 340–560 ms voa com fitas de gelo torcidas; impacto crava no alvo, cresce mais 20% por 120 ms, racha e rompe em lascas.
- **Partículas:** 8–12 lascas de 0,03–0,07 sqm orbitam o cristal no hover, vida 220 ms; no voo, 10–16 fragmentos atrás, trajetória helicoidal, caem e somem em 300–500 ms. Impacto: 14–20 lascas curtas para fora e para baixo, névoa fria baixa por 500 ms.
- **Mapa/camada:** cristal na altura do corpo; névoa e fragmentos no chão do sqm do alvo. Luz azul-branca raio ~1,5 sqm no impacto. Sombra de contato só da névoa, sem pintar o tile.
- **Por sqm:** caminho sem resíduo; sqm do alvo ganha 3–5 dentes pequenos ao redor dos pés do mob, alturas diferentes por seed, derretem em 700 ms. Vizinhos não ganham gelo.
- **Spam:** cristal nasce já com ponta formada; menos lascas de hover; ruptura continua igual porque é a assinatura.

#### exori tera — raízes que agarram

- **Beats:** 0–180 ms folha central do selo acende e 5 folhas pequenas giram ao redor do grimório; 180–380 ms cipó-herói cresce em hover como seta de folhas; 380–620 ms voa torcendo até o alvo; impacto raízes sobem dos pés do mob, abraçam em espiral e apertam por 350 ms.
- **Partículas:** 8–12 folhas de 0,06–0,12 sqm nascem do centro, espiral para o cipó, vida 300 ms; rastro com 10 folhas soltas caindo devagar, vida 600–900 ms. Impacto: 6–10 folhas e 4 esporos verdes subindo, depois caem.
- **Mapa/camada:** cipó na altura do corpo; raízes desenhadas do chão até a cintura do mob, atrás e na frente em camadas para parecer abraço. Luz verde suave raio ~1,3 sqm, mais no impacto que no voo.
- **Por sqm:** só sqm do alvo tem raiz; desenho não ocupa o tile inteiro, nasce em 3 pontos irregulares dos pés. Se o mob anda durante o aperto, raízes acompanham o mob, não ficam presas ao tile antigo.
- **Spam:** cipó nasce formado, folhas de rastro caem pela metade; aperto encurta para 220 ms, mas a espiral continua legível.

#### exori san — cruz-lente que sela no alvo

- **Beats:** 0–160 ms lente anelar dourada fina abre na frente do centro/grimório, hexágono discreto só como moldura da lente; 160–340 ms a luz converge atrás da lente e a cruz-herói se forma em hover ao lado do mago, braços crescendo a partir do núcleo branco; 340–540 ms dispara como Divine Bolt: feixe limpo curto atrás, cruz na ponta com halo contido; impacto 540–700 ms a cruz sela no alvo, halo respira uma vez, 3–5 ecos menores abrem ao redor e tudo fecha para dentro como íris.
- **Partículas:** quase nenhuma partícula solta: 6–10 motas douradas de 0,03–0,05 sqm orbitam a lente e são puxadas para o núcleo da cruz, vida 250–450 ms, morrem ao entrar na forma. No voo, rastro é feixe limpo com 4–6 reflexos de travessa curta, vida 120–200 ms, sem cair. Impacto: 8–12 raios curtos simétricos e motas subindo devagar, somem em 300–500 ms.
- **Mapa/camada:** lente, feixe e cruz na altura do corpo; nenhum resíduo no chão além de brilho quente breve nos pés do alvo (~300 ms). Luz quente raio ~1,5 sqm, estável, sem flicker elétrico. É a spell mais limpa do jogo, mas agora lê pela cruz, não pelo hexágono.
- **Por sqm:** nenhum sqm guarda desenho; só o alvo recebe a cruz-herói de 0,6–0,9 sqm, sem cobrir cabeça/HP por mais de ~120 ms. Ecos variam ângulo/escala por seed e nunca repetem a cruz-herói em tamanho. Em preto e branco lê como cruz de luz se formando e fechando, diferente do raio ramificado de vis e do anel de exura.
- **Spam:** lente já aberta e cruz já formada em hover menor; feixe encurta, ecos caem para 2–3. Nunca virar “+” chapado voando nem raio amarelo genérico.

#### exevo vis hur — três arcos ramificando sqm a sqm

- **Beats:** 0–150 ms carga acende no centro e desce para a frente do mago; depois três arcos divergem na direção (Energy Wave), cada arco quebra em caminho próprio sqm a sqm, nós de descarga acendem onde o arco toca o chão; pico quando as pontas chegam ao fim da área; desconecta de trás para frente, pontas por último.
- **Partículas:** por sqm, 4–7 faíscas sobem do ponto de toque e 2–3 raminhos curtos morrem no ar, vida 140–260 ms; entre sqms, 2 pontos de carga viajam pelo fio. Total típico 35–65 partículas, nunca todas no mesmo frame. Faísca nasce do fio/chão e apaga para fora; nada é sugado.
- **Mapa/camada:** arcos na altura da cintura com nós descendo ao chão; desenho atravessa tiles seguindo a área atual, parede corta o arco e a descarga bate na base da parede sem atravessar. Luz roxa acompanha as pontas, mais forte nos nós, sem pintar o tile.
- **Por sqm:** atraso de 50–75 ms por sqm de distância; sqm central recebe fio-herói e nó maior, bordas só raminho e faísca; seed muda onde cada arco quebra e quantos raminhos abre, vizinhos nunca têm o mesmo desenho. Atrás de parede não acende; atrás de porta o arco reaparece atrasado e mais fino pelo BFS. Sqm com mob ganha ramificação curta ao redor do corpo e ponto de descarga nos pés; vazio só nó e fio. Resíduo: ponto de luz apagando em 250–450 ms.
- **Spam:** arcos já nascem abertos no primeiro sqm; raminhos diminuem, fio-herói continua quebrando. Se virar três linhas retas, falhou.

#### exevo frigo hur — estalagmites em cadeia

- **Beats:** 0–160 ms frio junta no centro e desce para os pés; estalagmites sobem em cadeia na direção, cada uma cresce rápido, treme/flicker curto e racha; última da fileira é a maior.
- **Partículas:** por sqm, 5–8 lascas e névoa baixa; total 35–60. Lascas nascem da base do cristal, sobem 0,2–0,5 sqm e caem, vida 350–600 ms.
- **Mapa/camada:** cristais do chão até 0,6–1,1 sqm de altura, camada do corpo na frente e atrás conforme profundidade. Luz azul no chão de cada sqm ativo, sem pintar o tile.
- **Por sqm:** atraso 60–90 ms por sqm; altura varia por seed, nunca fileira uniforme; borda da área tem dentes menores. Parede bloqueia crescimento e luz; porta deixa passar com atraso. Mob no sqm fica com lascas nos pés e névoa na barra de HP sem cobri-la.
- **Spam:** cadeia começa no segundo sqm; cristais menores, ruptura igual. Não virar parede de gelo do Knight: aqui é fino, geométrico, em cadeia.

#### exevo gran vis lux — beam ramificado de 6 sqm

- **Beats:** 0–200 ms carga grande junta no centro e um nó de descarga acende na frente do mago; 200–430 ms o beam dispara em linha até 6 sqm como Energy Beam: fio-herói branco-roxo quase reto, mas quebrando em micro-zigue-zague, raminhos laterais abrindo e morrendo ao longo do caminho; nós pulsam do mago para a ponta; fim desconecta da ponta para o mago, com última faísca na ponta.
- **Partículas:** 22–36 faíscas alinhadas ao feixe, trajetória para fora com desvio curto, vida 130–240 ms; raminhos laterais 8–14, vida ainda menor. Sem fumaça, sem resíduo no chão além de ponto de descarga por nó por ~300 ms.
- **Mapa/camada:** beam na altura da cintura/peito, nós como pequenas esferas de raios entrelaçados sem núcleo sólido; atravessa tiles e para em parede, com descarga batendo na parede. Luz roxo-branca estreita ao longo da linha, mais forte nos nós e na ponta.
- **Por sqm:** cada sqm da linha tem 1 nó e 1–3 raminhos por seed; atraso de pulso 30–45 ms por sqm para ler como descarga viajando, não linha acendendo inteira. Sqm com mob recebe ramificação extra até o corpo; vazio só nó e raminho. Atrás de parede nada acende.
- **Spam:** nó inicial já carregado; só o beam e o pulso viajam, raminhos reduzidos. Great Beam é só escala: se um dia houver versão maior, mesmo desenho com fio mais grosso e mais raminhos, não spell nova.

#### exevo gran frigo — placa de gelo 3×3 que quebra junto

- **Beats:** 0–220 ms selo de floco e frio desce ao chão ao redor do alvo/área; 220–520 ms placa cristalina cresce irregular nos 3×3, dentes sobem mais no centro; 520–700 ms placa racha em linhas brancas; ruptura simultânea em lascas e névoa.
- **Partículas:** 45–75 lascas no total, maioria na ruptura; tamanhos 0,04–0,14 sqm, trajetória para fora e para baixo, vida 400–800 ms. Névoa baixa 700 ms, transparente nas bordas.
- **Mapa/camada:** placa no chão, dentes até 0,8 sqm; desenho orgânico dentro dos 3×3, sem quadrado perfeito. Luz azul forte no centro, fraca nas bordas. Mobs ficam acima da placa, HP legível.
- **Por sqm:** centro cresce primeiro e mais alto; anel externo atrasa 70–120 ms e é mais baixo; cantos só lasca e névoa. Seed muda orientação dos dentes. Sqm bloqueado por parede não cristaliza; o desenho contorna a forma real da área.
- **Spam:** placa nasce já rachando; menos névoa. A leitura é “congelou e quebrou junto”, não chuva de gelo.

#### utamo vis — órbita de nós de descarga

- **Beats:** 0–250 ms 5 nós de descarga acendem ao redor do centro; entram em órbita inclinada ao redor do mago, arcos curtos saltando entre nós vizinhos a cada ~700–1.000 ms; Overcharge discreto: de vez em quando um arco abraça o corpo do mago sem formar cúpula; ao acabar, nós descarregam um a um e apagam.
- **Partículas:** 5 nós-herói (mini Lightning Orbs sem núcleo sólido) + 12–20 faíscas orbitais pequenas recicladas enquanto durar o buff, vida 200–400 ms, morrem apagando para fora. Sem rastro no chão além de ponto de descarga ocasional quando um nó passa baixo.
- **Mapa/camada:** altura do corpo, acompanha o mago em qualquer tile; metade de trás da órbita atrás do sprite, frente na altura da cintura para não cobrir rosto/HP. Luz roxo-branca pequena raio ~1,6 sqm, flicker mínimo.
- **Por sqm:** nenhum sqm guarda efeito; é buff corporal. Perto de parede, órbita achata visualmente do lado da parede e arcos não atravessam a parede.
- **Spam/recast:** nós só repulsam e recarregam; não somam segunda órbita. Nunca virar esfera roxa cheia nem escudo de raios opaco.

#### exevo gran mas vis — tempestade conectando o campo 13×13

- **Beats:** 0–300 ms carga grande no centro e nós principais acendem ao redor do mago; descarga propaga por BFS em ondas: cada onda ramifica para sqms novos, salta entre mobs próximos como Chain Lightning e levanta colunas curtas de Static Field nos pontos fortes; pico é o campo inteiro conectado por fios quebrados, com núcleo de tempestade breve acima do mago só se não cobrir leitura; apaga das bordas para o centro, última descarga no centro.
- **Partículas:** 140–220 faíscas ao longo da spell em qualidade alta, distribuídas no tempo; por sqm 1 nó pequeno + 0–4 faíscas/raminhos, vida 160–400 ms, recicladas por onda. Raios caindo de Energy Storm só em pontos fortes do centro/meio, nunca chuva uniforme em todo sqm.
- **Mapa/camada:** nós no chão elevados ~0,2 sqm, fios e saltos acima do chão na altura do corpo, colunas curtas do chão até 0,7 sqm nos pontos fortes. Mobs recebem salto vertical curto e ramificação ao redor do corpo; HP/lock acima de tudo. Luz roxa em rede com flicker por onda, não clarão uniforme; centro mais brilhante, bordas fracas.
- **Por sqm:** atraso por distância BFS, ~40–65 ms por anel; centro tem nós maiores, colunas e mais raminhos; meio tem fio + nó; borda só ponto de descarga e um raminho morrendo. Seed muda ramificação e altura das colunas; vizinhos nunca têm o mesmo desenho de galhos. Sqm atrás de parede fica fora; atrás de porta entra atrasado, com fio passando pela abertura. Sqm com mob vira ponto de salto da cadeia; vazio só nó. Resíduo: pontos de descarga apagando em 400–800 ms, sem marca permanente no chão.
- **Spam:** mas não é spam fino; recast rápido entra com rede já parcialmente acesa e menos faíscas, sem shake. Storm Core só como pico curto e cheio de raios; centro negro sugando é hollow, não vis.

#### exevo gran mas frigo — cristalização que rompe em anéis

- **Beats:** 0–320 ms frio se espalha do centro; cristalização avança em anéis BFS; cada anel cresce, trava e racha; ruptura vem em ondas do centro para fora; névoa fria fica por último.
- **Partículas:** 140–220 lascas no total ao longo da spell, 6–12 por sqm ativo no pico local; névoa baixa por sqm, vida 800–1.400 ms. Lascas caem e viram pó branco no chão.
- **Mapa/camada:** cristais do chão, alturas 0,4–1,2 sqm no centro e 0,2–0,6 nas bordas; camada de corpo para dentes altos. Luz azul forte nos anéis que estão rompendo, não em tudo ao mesmo tempo.
- **Por sqm:** centro cristaliza primeiro e rompe primeiro; anéis externos atrasam 80–130 ms por distância; cantos só névoa e dentes baixos. Parede corta a cristalização; porta atrasa. Mob no sqm ganha dentes ao redor dos pés, sem cobrir HP. Resíduo de pó/neblina 1–1,6 s nas bordas, menos no centro para não esconder o mago.
- **Spam:** entra já no segundo anel; menos névoa. Nunca virar “tudo azul”: precisa ler anéis quebrando.

#### exevo gran mas tera — jardim agressivo tomando a área

- **Beats:** 0–350 ms selo de folha e cipós saem do centro pelo chão; jardim propaga por BFS: primeiro cipó, depois folha, depois planta carnívora/placa de pedra nos pontos fortes; pico é o campo vivo mordendo; fim murcha das bordas para o centro.
- **Partículas:** 100–170 folhas/esporos no total; por sqm 2–5 folhas caindo/subindo, vida 700–1.400 ms. Esporos verdes sobem devagar e apagam; folhas caem e ficam 600 ms no chão antes de sumir.
- **Mapa/camada:** cipós e folhas no chão; plantas carnívoras e pedras até 0,9 sqm na camada do corpo. Luz verde viva no centro, mais fraca e amarelada nas bordas. Mago fica em clareira visual pequena para continuar legível.
- **Por sqm:** centro tem planta-herói ou pedra grande; meio tem cipó + folhas; borda só cipó fino e folha solta. Atraso BFS 70–110 ms por anel; parede bloqueia raiz e luz; porta deixa cipó passar atrasado. Sqm com mob: raiz abraça os pés; vazio: folha abre. Seed decide folha/pedra/esporo; vizinhos não repetem a mesma planta. Resíduo: folhas no chão 1–1,8 s.
- **Spam:** jardim já nasce com cipós no centro; menos esporos. A leitura é “a natureza tomou o campo”, não explosão verde.

### 3.2 Conjurador — cajado, ondas, volume e resíduo

Assinatura do caminho: partículas nascem do centro/cajado e também do chão ao redor; material tem massa, empurra, deixa resíduo e pode tremer a tela por instantes em gran/mas. O jogador lê: “ele invocou uma força e ela ocupou o lugar”.

#### exori flam — brasa inteligente que morde

- **Beats:** 0–150 ms brasas juntam no centro/cajado; 150–330 ms coração de brasa forma em hover com duas fitas de chama torcidas; 330–580 ms voa em arco corrigindo rota; impacto morde: abre como boca de fogo por 120 ms, consome e apaga em cinza.
- **Partículas:** 16–24 brasas de 0,03–0,09 sqm convergem em espiral para o hover, vida 200–350 ms; rastro com 14–20 brasas e 4 línguas curtas, vida 250–500 ms, sobem e apagam. Impacto: 18–28 brasas para fora, cinza caindo por 700 ms.
- **Mapa/camada:** brasa na altura do corpo; cinza e brasa residual no chão do alvo. Luz laranja raio ~1,8 sqm no impacto, menor no voo. Sombra quente breve sob o projétil.
- **Por sqm:** caminho só rastro; sqm do alvo ganha 3–6 pontos de brasa no chão por 600–1.000 ms, irregulares. Se trocar de alvo no hover, fitas torcem para a nova direção sem reiniciar.
- **Spam:** brasa nasce formada e menor; fitas mais curtas; mordida continua. Sem shake.

#### exori mort — marca que corrompe e reabre

- **Beats:** 0–180 ms fumaça negra junta no centro e um anel vermelho fino acende; 180–380 ms esfera/marca negra paira ao lado do mago, pulsando; 380–620 ms voa baixo, quase rente ao chão, com fita de sombra; impacto grava marca no alvo: garra/sigilo pequeno abre, fecha e reabre sangrando no tick seguinte.
- **Partículas:** 12–18 partículas de fumaça negra/roxa sobem devagar e são sugadas para a marca, vida 350–600 ms; rastro com 8–12 gotas vermelhas caindo, vida 400 ms. Impacto: 10–16 gotas e 5 fios de sombra ao redor do corpo do mob.
- **Mapa/camada:** marca na altura do corpo, fita de sombra rente ao chão; sangue/resíduo no tile do alvo por 900 ms. Luz vermelha baixa, raio ~1,4 sqm, sem iluminar como fogo.
- **Por sqm:** só alvo recebe marca; caminho ganha manchas escuras passageiras que somem em 300 ms. Marca acompanha o mob se ele andar.
- **Spam:** marca nasce pulsando, sem fumaça inicial longa; reabertura continua porque é a identidade de mort.

#### exori hollow — ruptura dimensional no alvo

Detalhado também na seção 4. Resumo operacional:

- **Beats:** 0–200 ms luz ao redor do centro entorta para dentro e um núcleo negro pequeno nasce em hover; anel de acreção inclinado acende; 200–420 ms núcleo paira sugando poeira; 420–640 ms dispara com fitas roxas torcidas; impacto não explode: comprime no alvo por 140 ms, detritos orbitam e colapsa para dentro.
- **Partículas:** 14–22 motes roxos/brancos nascem ao redor do mago e são sugados em espiral para o núcleo, vida 250–450 ms; rastro com 10–16 detritos pequenos orbitando a trajetória. Impacto: partículas primeiro vão para dentro, depois 8–12 fragmentos são cuspidos em órbita curta e somem sugados de novo.
- **Mapa/camada:** núcleo na altura do corpo; distorção local ao redor dele e do alvo; chão do alvo ganha sombra oval irregular e poeira sendo puxada. Luz roxa só na borda do anel, centro negro não ilumina.
- **Por sqm:** caminho sem resíduo permanente; sqm do alvo tem sucção de poeira por 500 ms. Nenhum círculo perfeito no chão.
- **Spam:** núcleo nasce menor e já com anel; sucção inicial some; colapso continua. Nunca virar bola roxa com cauda.

#### exevo flam hur — serpentes de fogo alargando

- **Beats:** 0–180 ms fogo junta nos pés/centro e desce para o chão; serpentes avançam na direção, estreitas perto do mago e largas no fim; cada sqm acende, lambe para cima e deixa brasa; fim consome de trás para frente.
- **Partículas:** por sqm 8–14 brasas/línguas; total 60–110 conforme largura. Nascem do chão, sobem 0,4–1,0 sqm torcendo, vida 350–700 ms; cinza cai depois, vida 800 ms.
- **Mapa/camada:** corpo da serpente no chão com línguas na camada do corpo; atravessa tiles seguindo a área atual, parede bloqueia e faz a chama bater e subir na parede sem atravessar. Luz laranja forte no caminho, mais no fim largo.
- **Por sqm:** atraso 50–75 ms por sqm; perto do mago 1 serpente fina, meio 2, fim 3 línguas irregulares; bordas têm chama baixa e brasa, centro tem língua alta. Seed muda direção das línguas. Mob no sqm fica com fogo nos pés e brasas subindo ao redor, HP acima do efeito. Resíduo de brasa no chão 700–1.200 ms, mais no fim.
- **Spam:** serpente já nasce no segundo sqm, menos cinza; largura final continua legível.

#### exevo hollow hur — rasgo avançando pelo espaço

- **Beats:** 0–200 ms fenda fina abre ao lado do mago, torta, com borda roxa; rasgo avança sqm a sqm como tecido rasgando; cada sqm entorta, suga poeira e fecha atrás; ponta final colapsa.
- **Partículas:** por sqm 6–10 motes/detritos são sugados para a fenda, trajetória curva para dentro, vida 250–450 ms; poucos fragmentos orbitam a borda. Total 40–75, sem explosão.
- **Mapa/camada:** fenda vertical irregular na altura do corpo, sombra/distorção no chão; atravessa tiles, parede interrompe o rasgo e a borda bate sem atravessar. Luz roxa só nas bordas da fenda.
- **Por sqm:** atraso 65–95 ms por sqm; centro do rasgo é mais aberto e negro, bordas são só distorção e poeira sugada. Sqm atrás de parede não rasga; atrás de porta o rasgo reaparece atrasado, menor. Mob no sqm tem detritos orbitando o corpo por 400 ms. Resíduo: poeira assentando 500 ms, nenhum desenho permanente.
- **Spam:** fenda já nasce aberta; menos sucção inicial. Nunca virar feixe roxo reto.

#### exevo mort hur — sangue pesado e garras rente ao chão

- **Beats:** 0–190 ms sombra e sangue juntam nos pés; onda baixa avança com garras negras saindo do chão; cada sqm crava, arrasta e sangra; fim escorre e apaga.
- **Partículas:** por sqm 7–12 gotas/fios de sombra; total 50–90. Gotas nascem da garra, arco curto para frente, caem no chão, vida 400–700 ms; fumaça baixa vida 800 ms.
- **Mapa/camada:** garras do chão até 0,7 sqm, onda rente ao solo; parede bloqueia e a garra crava na base da parede. Luz vermelha baixa ao longo do caminho, sem brilho de fogo.
- **Por sqm:** atraso 55–85 ms por sqm; centro tem garra maior e mais sangue, bordas só fio de sombra e gota. Seed muda número de dedos da garra. Mob no sqm ganha fios ao redor das pernas; vazio só mancha. Resíduo de sangue/sombra 900–1.400 ms, irregular, nunca tile pintado inteiro.
- **Spam:** onda já nasce no segundo sqm; menos fumaça; garras continuam.

#### exevo gran hollow — implosão localizada no alvo

- **Beats:** 0–260 ms portal oval abre ao lado do mago e núcleo cresce em hover; 260–520 ms núcleo vai ao alvo ou nasce sobre ele sugando detritos; 520–760 ms Event Horizon: anel/domínio ao redor do alvo, tudo puxa para dentro; colapso final com silêncio visual de 80 ms e cuspida curta de fragmentos.
- **Partículas:** 35–55 motes/detritos em espiral para o núcleo, vida 300–700 ms; no colapso, 16–24 fragmentos orbitam rápido e somem sugados. Poeira do chão entra em redemoinho.
- **Mapa/camada:** núcleo na altura do corpo do alvo; anel inclinado ao redor, distorção no chão em oval irregular. Luz roxa na borda, centro negro. HP do alvo acima do anel.
- **Por sqm:** centro é o sqm do alvo; vizinhos imediatos têm poeira sugada e detrito orbitando, sem núcleo próprio. Parede perto corta a distorção visual do lado bloqueado. Resíduo: poeira assentando 600 ms.
- **Spam:** núcleo menor, anel aparece mais cedo; colapso continua. Shake só na abertura, nunca no spam.

#### exevo mort pluvia — ferida espiritual sobre 5×5

- **Beats:** 0–300 ms sigilo/marca abre acima da área, torto e sangrando; 300–800 ms chuva pesada de gotas negras/vermelhas e fios de sombra cai sobre 5×5; chão recebe garras pequenas e manchas; fim sigilo fecha e sangue escorre.
- **Partículas:** 80–130 gotas/fios no total; nascem acima da área, queda quase vertical com leve curva para o centro, vida 450–800 ms; ao bater no chão viram mancha/respingo. Fumaça baixa 1 s.
- **Mapa/camada:** sigilo acima do corpo, chuva atravessa altura do corpo, manchas no chão. Luz vermelha difusa sobre a área, mais forte no centro. Mobs legíveis entre as gotas; nada de cortina opaca.
- **Por sqm:** centro recebe mais gotas e garra maior; anel externo menos e mais espaçado; cantos só gota ocasional e mancha. Atraso pequeno por distância do centro, 30–60 ms por anel, para ler como ferida abrindo. Parede bloqueia chuva no sqm coberto; porta deixa entrar atrasado. Resíduo de sangue 1,2–1,8 s, irregular.
- **Spam:** sigilo já aberto; chuva começa direto, menos fumaça.

#### utamo hollow — espaço deformado orbitando o mago

- **Beats:** 0–300 ms três fragmentos de espaço deformado nascem do centro e entram em órbita inclinada; cada fragmento tem mini-borda roxa e suga poeira ao passar; pulso de distorção quando um fragmento cruza a frente do mago; fim fragmentos colapsam um a um para dentro.
- **Partículas:** 3 fragmentos-herói + 12–20 motes sugados em órbita, reciclados enquanto durar. Sem resíduo no chão além de poeira ocasional sendo puxada.
- **Mapa/camada:** altura do corpo, acompanha o mago; metade de trás da órbita atrás do sprite, frente na altura da cintura para não cobrir rosto/HP. Luz roxa mínima nas bordas.
- **Por sqm:** buff corporal, nenhum sqm guarda desenho. Perto de parede, órbita achata visualmente do lado da parede.
- **Spam/recast:** fragmentos repulsam; não somam segunda órbita. Nunca virar escudo esférico roxo.

#### exevo gran mas flam — incêndio consumindo o terreno 13×13

- **Beats:** 0–350 ms fogo junta no centro e desce; incêndio propaga por BFS em ondas; cada sqm acende, lambe alto no pico e vira brasa; centro pode mostrar silhueta breve de asa de fênix só no pico, se não cobrir mobs; fim consome das bordas para o centro e deixa cinza.
- **Partículas:** 160–260 brasas/línguas ao longo da spell; por sqm 6–12 no pico local, vida 400–900 ms; cinza cai depois por 1–1,6 s. Fumaça só nas bordas e transparente.
- **Mapa/camada:** chamas do chão à camada do corpo; centro mais alto, bordas baixas. Luz laranja forte propagando com a onda, parede bloqueia fogo e luz; porta deixa chama passar atrasada e menor. HP/dano acima das chamas.
- **Por sqm:** atraso BFS 55–85 ms por anel; centro língua alta e brasa densa; meio serpentes/línguas médias; borda só brasa e chama baixa. Seed muda altura e direção; vizinhos não têm a mesma língua. Mob no sqm tem fogo nos pés e brasas ao redor; vazio só terreno queimando. Resíduo de brasa/cinza 1,2–2 s, mais no centro.
- **Spam:** entra com centro já aceso; menos fumaça/cinza. Shake só na primeira abertura.

#### exevo gran mas hollow — falha consumindo a área 13×13

Detalhado na seção 4. Resumo operacional:

- **Beats:** 0–400 ms núcleo nasce acima/ao lado do mago e anéis orbitais abrem; falha propaga por BFS como distorção, não como explosão; detritos levitam e orbitam; pico é esfera grande com anel e chão rachando/sendo sugado; colapso final puxa tudo para o centro e apaga em silêncio curto.
- **Partículas:** 120–200 motes/detritos ao longo da spell; trajetória em espiral para núcleos locais e para o centro; vida 400–1.000 ms; quase nada cai para fora — a maioria é sugada.
- **Mapa/camada:** núcleo principal acima do corpo, distorção no chão, detritos em órbita; bordas só entortam e sugam poeira. Luz roxa nas bordas dos anéis; centro negro não ilumina. Mobs/HP acima da distorção.
- **Por sqm:** centro tem núcleo/anel; anéis internos têm fendas pequenas e detritos; bordas só poeira sugada e sombra oval irregular. Atraso BFS 70–110 ms por anel; parede corta a falha; porta atrasa e reduz. Seed muda inclinação dos anéis locais; nenhum sqm repete o mesmo desenho. Resíduo: poeira assentando 700–1.200 ms.
- **Spam:** núcleo já formado, menos detritos; colapso continua. Nunca virar cúpula roxa transparente sobre a área.

#### exevo gran mas mort — sigilo gigante que sangra 13×13

- **Beats:** 0–400 ms sigilo vermelho abre no chão ao redor do mago, torto e incompleto; linhas do sigilo propagam por BFS e acendem por anéis; espinhos negros e garras sobem nos pontos fortes; pico sigilo sangra e fecha como ferida; fim escorre das bordas para o centro.
- **Partículas:** 130–210 gotas/fios/fumaça ao longo da spell; gotas sobem do sigilo e caem de volta, vida 500–1.000 ms; fumaça baixa nas bordas. Sangue/resíduo fica no chão.
- **Mapa/camada:** sigilo no chão, espinhos até 0,9 sqm, fumaça baixa; centro mais denso, bordas só linha e mancha. Luz vermelha no sigilo, não clarão uniforme. Mobs acima das linhas, HP legível.
- **Por sqm:** centro tem cruzamento do sigilo e espinho maior; meio tem linha + garra pequena; borda só trecho de linha e mancha. Atraso BFS 60–95 ms por anel; parede interrompe a linha; porta deixa a linha passar atrasada pela abertura. Seed muda rachaduras e gotas; vizinhos não repetem o mesmo trecho. Resíduo de sangue/sombra 1,4–2,2 s.
- **Spam:** sigilo já parcialmente aberto; menos fumaça; sangramento final continua.

### 3.3 Suporte comum

#### exura — anel harmônico san (cura, não cruz de ataque)

- **Beats:** 0–180 ms motas douradas sobem do centro; 180–520 ms anel harmônico fino gira ao redor do corpo e fecha para dentro, com eco de cruz pequeno e transparente atrás/acima do mago só se não competir com o rosto/HP; fim motas apagam subindo. Sem lente, sem feixe, sem impacto — cruz aqui é bênção suave, não selo ofensivo.
- **Partículas:** 14–22 motas de 0,03–0,06 sqm, trajetória helicoidal para cima, vida 500–800 ms, morrem apagando. Sem resíduo no chão.
- **Mapa/camada:** altura do corpo, acompanha o mago; luz quente pequena raio ~1,6 sqm. Não cobre HP: anel passa na cintura/peito, não no rosto.
- **Por sqm:** buff/cura corporal; nenhum sqm guarda desenho.
- **Spam:** anel já formado, menos motas, eco de cruz some primeiro. Nunca virar coluna de luz genérica nem Divine Bolt de cura.

#### utevo lux — luz utilitária

- **Beats:** 0–250 ms luz quente acende ao redor do mago como respiração; mantém halo estável por 25 s com flicker mínimo; recast só repulsa; fim apaga em 2 s.
- **Partículas:** quase nenhuma: 4–8 motas de poeira iluminadas ocasionalmente dentro do raio, vida 1–2 s. O efeito é luz, não enfeite. Sem cruz, sem lente, sem anel desenhado: utevo lux não é spell san, é iluminação utilitária.
- **Mapa/camada:** luz no mapa raio ~6,8 sqm, respeita parede e vaza por porta; nenhum desenho no tile. Personagem continua legível, sem selo.
- **Por sqm:** intensidade cai com distância e oclusão; sqm atrás de parede fica escuro; atrás de porta recebe luz atrasada/menor conforme propagação. Nenhum resíduo.
- **Spam/recast:** renova tempo e repulsa suave; não soma brilho.

## 4. Hollow / Singularity — cuidado redobrado

Hollow é o elemento mais fácil de estragar. A referência é linda em board grande; em sqm de celular, o mesmo desenho pode virar círculo preto com contorno roxo, olho, portal ou PNG colado. As regras abaixo são para impedir isso.

### 4.1 O que hollow é e o que não é

- **É:** ausência que deforma o entorno. O núcleo negro só funciona se poeira, detrito, luz da borda e sombra do chão reagirem a ele.
- **Não é:** bola roxa, esfera com gradiente, círculo perfeito, anel de Saturno fixo, aberração cromática estática, fenda igual em toda spell.
- **Verbo:** sugar → orbitar → comprimir → colapsar. Se a animação só “explode para fora”, virou flam roxo.
- **Cor:** preto no centro, violeta/roxo na borda, branco só no fio mais quente do anel. Franja cromática é tempero de 1–2 px na borda em movimento, nunca o efeito principal.
- **Som sugerido:** sucção grave, pitch caindo, silêncio curto no colapso. Sem som de laser.

### 4.2 Anatomia do núcleo

Todo núcleo hollow tem 5 partes, em proporção variável por spell:

1. **Núcleo negro irregular:** nunca círculo perfeito. Borda com micro-variação viva, como se a forma estivesse sendo puxada. Em exori, núcleo de 0,35–0,55 sqm; gran 0,7–1,0 sqm; mas principal 1,4–2,2 sqm no pico, sem cobrir HP dos mobs.
2. **Anel de acreção inclinado:** elipse fina, inclinação muda devagar durante a vida do núcleo. Não fica sempre horizontal. Brilho maior num lado, apagado no outro, para ler rotação.
3. **Fitas de luz torcidas:** 2–3 fitas roxas/brancas saindo do anel e torcendo para trás ou ao redor. São elas que dão movimento; sem fita, vira ícone.
4. **Detritos orbitando:** pedrinhas/poeira em órbitas elípticas diferentes, velocidades diferentes. Alguns são sugados, outros escapam por pouco.
5. **Reação do chão:** sombra oval irregular, poeira deslizando para o centro, rachadura fina em gran/mas. Sem isso, o núcleo flutua como adesivo.

### 4.3 Regra do anel: quando aparece e quando some

- **Exori:** anel aparece no hover, fino e inclinado; durante o voo, anel achata e vira quase uma linha brilhante atrás do núcleo; no impacto, anel abre ao redor do alvo por 150–250 ms e colapsa. Não fica girando o tempo todo como enfeite.
- **Hur:** não há núcleo com anel viajando. Há fenda/rasgo; anel só aparece como borda torta nos pontos onde o rasgo abre mais. Se hur ganhar esfera com anel, vira exori grande.
- **Gran:** anel é o protagonista no alvo — Event Horizon. Aparece depois da sucção inicial, inclina, aperta e colapsa. Antes do anel, precisa haver poeira sendo puxada; depois, fragmentos orbitando e sumindo.
- **Mas:** anel principal grande só no pico, por ~600–900 ms. Antes disso, anéis locais pequenos e incompletos nos sqms internos; bordas não têm anel, só distorção. Anel grande o tempo todo cobre a tela e mata a leitura.
- **Utamo:** fragmentos orbitais têm mini-bordas, não um anel único ao redor do mago. Anel único vira escudo esférico.
- **Spam:** anel nasce já inclinado e some mais cedo. A sucção inicial é cortada; o colapso nunca é cortado, porque é a assinatura.

### 4.4 Leitura de cada painel da referência e risco em sqm pequeno

- **Void Cast:** portal oval vertical ao lado do mago. Usar na canalização do gran/mas e, menor, no hover do exori. Risco: virar “porta” desenhada. Evitar com anéis concêntricos tortos, fitas saindo e poeira entrando; portal nunca fica parado.
- **Projétil com núcleo e fitas:** modelo do exori. Risco: cauda reta de cometa. Evitar com fitas helicoidais e detritos orbitando a trajetória, não só atrás.
- **Gravitic Dash:** fora do escopo como dash. Só empresta a ideia de rastro curvo e esferas pequenas no chão para resíduo breve do hur, se necessário.
- **Singularity Convergence:** modelo do mas. Esfera suspensa, anéis grandes, chão rachando, pedras levitando. Risco: cobrir a área inteira e esconder mobs. Evitar com pico curto, bordas só distorcendo e HP acima de tudo.
- **Event Horizon:** modelo do gran. Domo/anel ao redor do alvo. Risco: virar bolha transparente. Evitar sem preenchimento de cúpula: só anel inclinado, detritos orbitando e chão sendo sugado.
- **Void Orbits:** modelo do utamo e do hover. Risco: orbes bonitinhas demais. Evitar com órbitas elípticas irregulares e sucção de poeira; orbe hollow não brilha como bola de cristal.
- **Voidfall:** esferas caindo. Não criar chuva de hollow como spell nova. Pode emprestar queda curva de detritos no mas, em quantidade pequena. Risco: virar mort pluvia roxa. Por isso, no mas hollow, detrito orbita e é sugado; não chove em linha reta.
- **Gravitational Prison:** órbitas ao redor do mob. Usar no impacto do gran/exori quando precisa mostrar “prendeu no campo”. Risco: parecer corrente de mort. Evitar sem elos: são órbitas de luz/detrito, não corrente.
- **Singularity Seal:** órbitas verticais com nós negros. Modelo do utamo. Risco: geometria limpa demais, cara de Arcanista. Evitar com nós irregulares, inclinação mudando e poeira sendo puxada.
- **Singularity Lance:** contas negras crescendo até a esfera. Não há beam hollow atual equivalente; não inventar spell. Pode inspirar o voo do exori quando o alvo está longe: núcleo deixa contas menores atrás que são sugadas de volta. Risco: virar linha pontilhada. Usar só em distância longa e com contas orbitando, não alinhadas perfeitas.
- **Absolute Collapse:** teto do mas. Esfera enorme, anel horizontal, detritos, chão rachando. Risco máximo de tela coberta e flash roxo. Usar só no pico, com centro negro sem luz, borda contida, flash reduzido e colapso rápido para dentro.

### 4.5 Partículas hollow em detalhe

- **Nascimento:** motes nascem ao redor do mago/alvo, não do núcleo. Hollow puxa o ambiente; partícula que nasce do centro e sai para fora conta a história errada.
- **Trajetória:** espiral para dentro, com aceleração perto do núcleo. Algumas partículas erram a órbita e escapam, para não virar redemoinho perfeito.
- **Quantidade/tamanho:** exori 14–22 motes de 0,03–0,08 sqm; gran 35–55; mas 120–200 ao longo da spell, nunca todos visíveis ao mesmo tempo no mesmo sqm. Detritos maiores são poucos: 3–6 no exori/gran, 12–20 no mas.
- **Vida/morte:** mote vive 250–700 ms e morre ao ser sugado, apagando na borda do núcleo. Fragmento do colapso vive 200–400 ms em órbita e some sugado de novo. Quase nada cai no chão como resíduo; resíduo hollow é poeira assentando.
- **Spam:** menos motes de sucção, mesmo colapso. Se spam virar só núcleo piscando, cortar tamanho do núcleo antes de cortar o colapso.

### 4.6 Desenho no mapa e por sqm

- **Camada:** núcleo e anel na altura do corpo/acima; sombra e sucção no chão; detritos entre os dois. HP, lock azul e dano sempre acima.
- **Parede:** distorção não atravessa parede. Fenda para, anel corta do lado bloqueado, luz roxa não vaza. Atrás de porta, efeito reaparece menor e atrasado conforme BFS.
- **Centro vs borda:** centro tem núcleo/anel; anel interno tem fenda pequena e detrito; borda só poeira deslizando e sombra oval. Se a borda ganhar núcleo próprio, a área vira vários exoris.
- **Sqm com mob:** detritos orbitam o corpo do mob e a sombra aperta nos pés; mob não some dentro do preto. Núcleo nunca cobre a cabeça/barra por mais de ~120 ms.
- **Sqm vazio:** poeira, rachadura fina em gran/mas e sombra irregular. Sem desenho permanente.
- **Seed:** inclinação do anel, lado mais brilhante, órbitas dos detritos e forma da sombra variam por cast e por sqm. Dois casts seguidos não podem ter o mesmo anel congelado.

### 4.7 Teste de aprovação do hollow

Antes de aceitar qualquer implementação, olhar 4 frames: hover, voo, impacto e colapso.

- Se tirar a cor, ainda parece algo sugando o entorno? Se não, falhou.
- Se congelar um frame, parece PNG colado? Se sim, falta reação do chão/detrito/fita.
- Se o anel estiver sempre igual, falhou.
- Se o centro preto cobrir mob/HP, falhou.
- Se parecer fogo roxo, mort ou portal de desenho, falhou.

## 5. Vis × hollow e san × exura/utevo — separações críticas

Com os boards novos, vis e san deixam de ser proposta provisória. O risco muda: não é mais “inventar linguagem”, é não confundir elementos vizinhos.

### Vis roxo elétrico × hollow roxo gravitacional

- **Direção do movimento:** vis ramifica e salta **para fora**, procurando o próximo nó/alvo. Hollow suga **para dentro**, puxando poeira e detrito para o núcleo. Essa é a separação principal, antes da cor.
- **Centro:** vis tem núcleo branco quente ou nó de descarga sem massa. Hollow tem núcleo negro irregular. Centro negro em vis só no pico breve do Storm Core do mas, e mesmo assim cheio de raios; se sugar, virou hollow.
- **Fio:** vis quebra em raminhos finos que morrem rápido. Hollow usa fitas torcidas contínuas ao redor do anel. Raminho elétrico em hollow e fita orbital em vis são proibidos.
- **Chão:** vis deixa ponto de descarga que apaga. Hollow deixa sombra oval e poeira deslizando para o centro. Resíduo conta o elemento.
- **Som sugerido:** vis = estalo, zumbido curto, descarga. Hollow = sucção grave e silêncio no colapso. Nunca o mesmo som roxo.
- **Teste:** congelar 1 frame de exori vis e exori hollow sem cor. Vis precisa ler como raio procurando caminho; hollow, como buraco puxando o entorno. Se os dois lerem como “orbe roxa”, falhou.

### San cruz-herói × exura × utevo lux

- **Exori san:** cruz-herói ofensiva, lente anelar na origem, feixe limpo, selo no alvo, ecos menores fechando para dentro. Hexágono só como moldura discreta da lente, ou sai.
- **Exura:** cura corporal, anel harmônico e motas subindo; cruz só como eco pequeno/transparente, sem lente/feixe/impacto. Se exura parecer ataque dourado, falhou.
- **Utevo lux:** só luz no mapa, sem cruz/lente/anel desenhado. É utilidade, não assinatura sagrada.
- **Área san futura (não existe hoje):** se um dia houver hur/mas san, usar San Field/Divine Storm como linguagem — cruzes erguendo/caindo em alturas irregulares, uma cruz-herói no centro, maioria dos sqms só com feixe vertical/mota, ecos transparentes por seed. Não criar essas spells a partir do board sem decisão de design.
- **Teste:** em retrato, exori san precisa ser reconhecido pela cruz se formando; exura, pelo anel subindo no corpo; utevo, só pelo mapa mais claro. Se os três forem “luz dourada”, falhou.

## 6. Ordem de implementação sugerida

### Prioridade 1 — linguagem e exoris

Maior impacto por esforço, porque exori é o cast mais repetido e onde hover/objeto-herói aparece.

1. Objeto-herói + hover por elemento: vis nó de descarga/bolt ramificado, frigo cristal-lança, tera cipó de folhas, san cruz-lente, flam brasa com fitas, mort marca negra, hollow núcleo com anel inclinado.
2. Partículas de nascimento/convergência e rastro por material, com spam virando continuação.
3. Impacto e resíduo por elemento no sqm do alvo.

**Validar com Rafael:** silhueta de cada exori em retrato, principalmente hollow × mort, vis × hollow (dois roxos) e san cruz-herói sem virar ícone chapado.

### Prioridade 2 — hur como desenho no mapa

Hur é onde “comportamento em cada sqm” mais aparece.

1. Propagação sqm a sqm com atraso, centro vs borda e seed por tile.
2. Parede/porta cortando ou atrasando desenho e luz.
3. Resíduo por sqm com tempo próprio.

**Validar:** leitura da direção e da largura sem pintar tile; flam hur alargando, hollow hur como rasgo, frigo hur sem virar Knight.

### Prioridade 3 — gran e suporte

1. Gran frigo placa 3×3, gran hollow Event Horizon, mort pluvia 5×5.
2. Utamo vis órbita de nós de descarga, utamo hollow fragmentos orbitais, exura anel harmônico com eco de cruz discreto, utevo lux só luz sem cruz.

**Validar:** gran hollow sem bolha; suporte sem cobrir rosto/HP; utevo lux sem enfeite.

### Prioridade 4 — mas como campo vivo

Mas é o mais caro e o mais fácil de virar ruído.

1. Propagação BFS em anéis com centro/borda bem diferentes.
2. Pico curto com objeto-herói grande só onde couber: tempestade conectada vis (Storm Core breve e cheio de raios), anéis frigo, jardim tera, incêndio flam, falha hollow, sigilo mort.
3. Resíduo e apagamento das bordas para o centro.

**Validar:** mas em retrato 13×19 com Dragon e rotworms: HP legível, alvo visível, tela não vira massa de uma cor só. Hollow mas é o último a aprovar, depois do exori/gran hollow aprovados.

## 7. O que validar com Rafael antes de codar

1. **Hollow:** núcleo com anel inclinado mudando de ângulo está certo, ou ele quer anel mais presente/mais discreto? Absolute Collapse só como pico do mas está certo?
2. **Mort vs hollow:** mort preto/vermelho orgânico e hollow preto/roxo gravitacional estão separados o bastante?
3. **Frigo mago vs Knight:** cristal fino/geometria do Arcanista versus erupção de guerra do Knight está certo?
4. **Tera pedra:** placa/lança de pedra entra no gran/mas tera, ou tera fica só planta/raiz?
5. **Flam fênix:** silhueta breve de asa no pico do mas flam é bem-vinda ou vira ultimate disfarçado?
6. **Vis × hollow:** raio roxo ramificando para fora versus núcleo negro sugando para dentro separa o bastante, ou vis precisa puxar mais para azul-branco elétrico?
7. **San cruz:** cruz-herói dominante com ecos menores e hexágono só como moldura da lente está certo, ou a cruz deve ser ainda mais presente/discreta?
8. **Exura/utevo:** exura com eco de cruz discreto e utevo lux sem cruz nenhuma está certo?
9. **Dash/Wall/Orbs/Prison/Ultimate das boards:** confirmado fora do escopo como spell nova, só linguagem visual?
10. **Spam:** abertura completa só no primeiro cast e continuação nas repetições continua sendo a regra?

## Fechamento

A mudança não é trocar a cor das partículas. É trocar a pergunta de cada spell: qual é o objeto-herói, de que material ele é, como ele se move, o que ele faz em cada sqm e como ele morre. Se essas cinco respostas estiverem claras, a spell lê no celular, em preto e branco e no meio do spam. Hollow só entra quando o entorno reagir ao núcleo; sem sucção, detrito, fita e chão, não é hollow — é um círculo preto. Vis só entra ramificando para fora; san só entra com a cruz se formando, não carimbada.
