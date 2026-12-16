# Percepção de Qualidade — Vida Ambiental

**Decisão:** o protótipo já impressiona conjurando. Ele entrega "demo" quando ninguém conjura. Entre um cast e outro, a cave é um diorama iluminado: tocha oscila por seno, rotworm passeia por sorteio, detalhe de chão é hash congelado e nada no mundo reage a nada. Produto premium não é o pico do efeito. É o mundo continuar vivo no silêncio entre os picos.

**Tese desta rodada:** vida ambiental não é adicionar bichinhos nem partícula de enfeite. É **cadeia de reação**: a luz revela poeira, a criatura perturba o chão, a magia perturba a tocha, o silêncio volta diferente do que era. Cada comportamento pequeno precisa responder a alguma coisa que já existe — luz, vento implícito, passo, cast, morte. Comportamento que não reage a nada é papel de parede animado e deve ser descartado.

**Regra de corte:** se o sócio não percebe em 30 segundos, rebaixa. Se só adiciona partícula, rejeita. Se aproxima de MMO/Diablo genérico e afasta de Tibia/Terraria, descarta. Memória > complexidade. Vida > efeito. Percepção > quantidade.

---

## 1. Diagnóstico com evidência do código

O que o código realmente faz hoje, fora do combate:

- **Nenhum emissor ambiental.** `particles` só nasce de magia (`spawnParticle`, `burstParticles`, `fieldParticles`, `suckParticles`, fluxo). Não existe poeira no ar, gota, fagulha de tocha ou qualquer partícula que exista sem cast. Parou de conjurar, o ar morre.
- **Tocha é relógio, não fogo.** Em `collectLightSources`, o flicker é `sin(now/90 + x*7.3 + y*3.1)`; em `drawLighting`, a chama troca frame por `floor(now/110)` e inclina por `sin(now/140)`. Nenhuma tocha sabe que o jogador passou, que um mas explodiu ao lado ou que um hollow sugou o ar. Oito tochas, oito metrônomos.
- **Ambiente é constante.** `amb=[0.36,0.33,0.42]` fixo em toda a cave, vinheta radial fixa recriada por frame. A penumbra não respira, não varia por sala, não escurece com a distância. É cor, não lugar.
- **Chão detalhado e morto.** `drawMapDetail` escolhe 1 de 14 variantes por `hash2(x,y)` com alpha 0,85 em todo tile caminhável. O brilho úmido desenhado no sprite é tinta: não reflete a tocha ao lado, não muda quando a magia passa. Detalhe uniforme e estático achata o sprite original em vez de dar vida.
- **Criatura sem vida própria.** `updateRotworm`: aggro persegue, fora de aggro sorteia destino a cada 2–5s e anda até 4 tiles. Não há pausa de farejar, mergulho, reação à luz, reação a vizinho morrendo. Morte é sumir + float "morreu"; respawn é pop no home com HP cheio. O rotworm é um alvo que se move, não uma criatura que mora ali.
- **Dragon é rotworm escalado.** Mesmo `updateRotworm`, `breathe=1+sin(animT*2.3)*0.015`, HP bar igual, morte igual. Nada no ambiente sabe que há um dragon na sala: poeira não cai, tocha não treme, chão não registra passo.
- **Personagem vivo, mundo surdo.** Capa, lean, squash, respiração e grimório existem (`drawCapeAndStaff`, `Creature.update`). Mas o passo não levanta poeira, a capa não conversa com a chama da tocha, o cast não empurra o ar. O protagonista vive num palco que não responde.
- **Resíduo é a única memória.** `residues` dura 1,5–4,4s e some. Depois do mas, a cave volta exatamente ao estado anterior, como se nada tivesse acontecido. Mundo premium lembra: mancha que seca devagar, brasa que apaga, terra remexida onde o rotworm morreu.
- **Sem som nenhum.** Nenhuma linha de áudio no arquivo. Não é pedido de trilha: é que gota, passo e rugido visual sem nenhum apoio sonoro deixam a demo muda de um jeito que o sócio sente sem saber nomear. (Item de orçamento, não de urgência: ver §8.)
- **Interface de ferramenta continua sendo o maior delator** — já auditado na rodada anterior e não repetido aqui, exceto onde cruza com vida: emoji e ajuste visível quebram a cena que a vida ambiental tenta construir.

**Conclusão do diagnóstico:** não falta sistema. Falta **reação entre sistemas que já existem**: luz ↔ poeira, passo ↔ chão, cast ↔ tocha, morte ↔ terra, dragon ↔ sala. Isso é barato porque reaproveita `particles`, `dynLights`, `residues`, `hash2`, `fbm/flowAngle` e o orçamento de qualidade atual.

---

## 2. Vida ambiental — o foco

### O que falta para o mundo parecer vivo

Três coisas, nesta ordem:

1. **Ar visível onde há luz.** Poeira suspensa só existe de verdade dentro do feixe: motes lentos que aparecem ao cruzar o halo da tocha/utevo e somem na penumbra. Reaproveita `particles` com orçamento reservado pequeno (12–20 motes) e o grid de luz já calculado para modular alpha. É a técnica Terraria mais barata que existe: o ambiente ganha volume sem um sprite novo. Sem luz, sem poeira — é isso que vende.
2. **Perturbação.** Tudo que se move empurra o mundo um pouco: passo levanta poeira rente ao chão, rotworm deixa terra remexida, dragon faz poeira cair do teto ao andar, mas faz as tochas próximas deitarem por um instante, hollow puxa os motes para a fenda (o `suckParticles` já faz isso com partícula de magia; falta fazer com a poeira do ambiente — aí o sócio entende a sucção sem legenda).
3. **Memória curta do lugar.** Resíduo que evolui: sangue seca e escurece, brasa esfria em pontos, gelo vira poça que reflete a tocha, terra do rotworm morto fica remexida por 20–30s. O mundo depois do cast não é o mundo antes do cast. Isso é percepção de produção, não efeito.

### Pequenos comportamentos de enorme impacto (cave atual)

- **Goteira com endereço fixo.** 3–4 pontos de gota escolhidos por hash em teto de parede: gota cai, faz anel no chão e um brilho breve que pega a cor da luz mais próxima. Custo mínimo, memória alta: sócio lembra "a cave pingava". Gota sem anel e sem brilho é partícula genérica — rejeitar essa versão.
- **Tocha que reage.** Chama inclina para longe do jogador que passa perto, deita com o sopro de hur/mas próximo, treme quando o dragon anda na sala, apaga um instante e reacende perto de hollow. Mesmo sprite, mesmo flicker — só a inclinação e a intensidade passam a responder ao mundo. É a diferença entre fogo e relógio.
- **Rotworm que mora.** Pausa de farejar (para, levanta a cabeça com squash, decide), mergulho parcial quando idle longe do jogador e emergência com terra ao ser aggroado, fuga curta da luz forte do utevo recém-conjurado. Nada disso muda IA de combate: é apresentação sobre os estados que já existem (`wanderT`, aggro, home).
- **Vizinho que percebe a morte.** Rotworm a até 4 tiles de um que morreu pausa e vira a cabeça para o ponto por 0,5s. Um `faceAngle` emprestado, zero sistema. O sócio lê "ecossistema" onde só há encenação.
- **Dragon que pesa.** Poeira cai do teto nos passos dele, tochas da sala tremem no ritmo do passo, respiração empurra os motes para longe do focinho. A sala denuncia o dragon antes de ele aparecer na tela — isso é evento sem boss system.
- **Silêncio depois do mas.** Por 1,5s após um mas, motes param, tochas ficam deitadas e voltam devagar, resíduo é a única coisa se movendo. Contraste é acabamento: quem só adiciona movimento não sabe fazer silêncio.

### Cidade futura e áreas externas — princípios, não conteúdo

Não construir cidade agora. Registrar as regras para quando existir, porque vida ambiental se decide na arquitetura de reação, não no asset:

- **Um vento só.** Capa, chama de tocha/lamparina, bandeira, grama e fumaça de chaminé leem o mesmo campo (`flowAngle`/`fbm` já existem). Vento coerente é a assinatura de vida do Terraria; cada objeto com seu seno é o delator de protótipo.
- **Janela com dono.** Luz de janela acende/apaga em ciclos dessincronizados por hash da casa, nunca todas juntas. Cidade viva é assincronia.
- **Água que responde.** Reflexo é a cor da luz mais próxima tremendo na superfície, não textura animada em loop. Se a magia clareia a margem, a água clareia junto — mesmo truque da poça de gelo derretido na cave.
- **Externo respira devagar.** Nuvem de sombra passando (multiply lento em baixa frequência), pássaro distante como silhueta de 3 pixels cruzando raramente. Raridade é o ponto: evento ambiental a cada 20–40s, não chuva de enfeite.

---

## 3. Auditoria por área

### Iluminação
**Premium:** BFS que acende face de parede e vaza pela porta (`computeLightGrid`), hollow com luz negativa, HP/dano fora do bloom e da escuridão, utevo como abertura de showcase. Isso já é direção de arte.
**Protótipo:** grade 19×15 com smoothing bilinear denunciando tile; ambiente constante; flicker senoidal; `fieldLights` amostrado em ~8 pontos discretos; tocha desenhada depois da luz, sem bloom, suporte de dois retângulos.
**Maior retorno:** meia-tile (38×30) com o mesmo BFS + poeira só dentro da luz. A grade fina melhora o print; a poeira melhora o vídeo. Juntas, a luz vira matéria. Depois: ambiente que escurece com distância do jogador e varia levemente por sala via hash de região; tint aditivo de 0,38 reduzido para não lavar o sprite original.

### Mapa
**Profundidade sem trocar sprite:** AO de canto e base de parede por vizinhos, face sul mais escura que norte, parede sul com alpha quando oculta criatura, vinheta de borda em vez de preto duro. Já auditado; o avanço desta rodada é **chão que muda**: detalhe raro e agrupado (70% limpo), brilho úmido reagindo à luz mais próxima em vez de tinta fixa, terra remexida onde rotworm passou/morreu, poça de derretimento refletindo. Mapa vivo é mapa com memória, não mapa com mais grão.

### Personagem
Aprovado, não redesenhar. Premium é contato e coerência: poeira de passo rente ao chão, sombra que encolhe com o bob, capa lendo o mesmo vento que deita a tocha, cajado sem orbe-glow genérico (objeto proibido pela bíblia na mão do protagonista), luz própria respirando com o idle. O personagem já vive; falta o mundo responder a ele.

### Rotworm
Vivo sem tocar IA: farejar, mergulhar/emergir, terra remexida no rastro, morte afundando com mancha, respawn emergindo, HP só de alvo e de quem apanhou, hit na silhueta sem glow branco. Rotworm importante é rotworm com presença no chão e rotina própria quando ninguém está olhando.

### Dragon
Evento sem boss system: sala escurece e poeira cai na entrada do roteiro, tochas tremem no passo, respiração empurra motes, nome/barra de chefe discretos ao travar, morte lenta com poeira e luz da sala voltando. Encenação sobre `updateRotworm` e `dynLights` existentes. Sopro como sistema novo: descartado antes da apresentação.

### Magias
Identidade resolvida; qualidade percebida é hierarquia e consequência: um protagonista por cast com suporte a ≤50%, spam mais limpo que a abertura, dano com hierarquia tipográfica, resíduo evoluindo (seca, esfria, derrete, reflete) em vez de fade uniforme, e o ambiente reagindo — tocha deita, motes são sugados, poeira levanta na borda do mas. Magia premium é magia que o mundo percebe.

---

## 4. Testes

**Sócio, 3 minutos, memória em 1 hora:** ele lembra da mandíbula do mas tera, da fenda apagando a luz, do dragon na penumbra — e, com esta rodada, de três coisas novas: a cave pingava, a tocha deitou quando ele conjurou, o rotworm afundou quando morreu. Memória ambiental é memória de lugar; é o que separa "vi uma demo" de "estive num lugar".

**Screenshot "parece caro":** AO de canto + grade de luz fina + interface mínima + dragon encenado. Poeira não aparece em print parado; quem decide print é profundidade e moldura.

**Vídeo de 15s "acima de OT":** câmera com lookahead, motes atravessando o halo da tocha, capa e chama no mesmo vento, vis conectando, hollow sugando a poeira do ar, silêncio de 1,5s depois do mas. Movimento com causa, não explosão.

**Terraria reproduzível aqui:** objeto protagonista, dust com física nascendo do objeto, luz como consequência, resíduo como memória, vento único, assincronia. Tudo com sistemas atuais. O que Terraria faz e não cabe: bioma inteiro reagindo e som ambiente em camadas — registrar, não imitar mal.

---

## 5. TOP 50 — percepções, ordenadas por impacto ÷ custo

Nota = impacto (0–10) ÷ custo em horas, ajustada pelos filtros de 30s, memória, identidade e vida. Arquivo padrão `game.js`; UI em `build_html.py`. Itens herdados da auditoria anterior só entram com avanço de vida/percepção, marcados com †.

| # | Percepção entregue | Sistema | Arquivo | Esforço | Impacto | Risco | Percepção gerada | Classe | Nota |
|---|---|---|---|---:|---:|---|---|---|---:|
|1|Poeira suspensa só dentro da luz da tocha/utevo|Vida/Luz|game.js|3h|10|Baixo|Ar com volume, cave real|S|3,3|
|2|Tocha deita com sopro de hur/mas e passagem do jogador|Vida/Luz|game.js|2h|9|Baixo|Fogo de verdade, não relógio|S|4,5|
|3|Hollow suga a poeira do ambiente, não só partícula de magia|Vida/Magia|game.js|1h|9|Baixo|Sucção entendida sem legenda|S|9,0|
|4|Morte do rotworm afundando com terra remexida persistente †|Criatura|game.js|2h|9|Baixo|Consequência e memória do lugar|S|4,5|
|5|Goteira fixa com anel no chão e brilho da luz próxima|Vida|game.js|2h|8|Baixo|"A cave pingava"|S|4,0|
|6|HP só de alvo e de quem apanhou †|Leitura|game.js|1h|9|Baixo|Tela limpa, produto caro|S|9,0|
|7|Interface sem ferramenta: ajustes escondidos, sem emoji †|UI|build_html.py|3h|10|Baixo|Palco, não demo|S|3,3|
|8|AO de canto e base de parede por vizinhos †|Mapa|game.js|3h|10|Baixo|Profundidade no print|S|3,3|
|9|Grade de luz meia-tile 38×30, mesmo BFS †|Iluminação|game.js|4h|10|Médio|Luz premium|S|2,5|
|10|Câmera com lookahead e deadzone †|Câmera|game.js|2h|9|Médio|Vídeo profissional|S|4,5|
|11|Silêncio ambiental de 1,5s após mas (motes param, tocha volta devagar)|Vida/Magia|game.js|2h|8|Baixo|Contraste de produção|S|4,0|
|12|Respawn do rotworm emergindo com terra, nunca pop †|Criatura|game.js|2h|8|Baixo|Mundo contínuo|S|4,0|
|13|Poeira de passo + sombra reagindo ao bob †|Personagem|game.js|2h|8|Baixo|Contato com o mundo|S|4,0|
|14|Entrada do dragon: sala escurece, poeira cai, tochas tremem †|Dragon|game.js|3h|10|Médio|Evento memorável|S|3,3|
|15|Um vento só: capa, chama e motes leem o mesmo campo|Vida|game.js|2h|8|Baixo|Coerência de mundo vivo|S|4,0|
|16|Rotworm fareja: pausa, levanta cabeça, decide|Rotworm|game.js|2h|7|Baixo|Criatura com rotina|A|3,5|
|17|Vizinho vira a cabeça para a morte ao lado|Rotworm|game.js|1h|7|Baixo|Ecossistema encenado|A|7,0|
|18|Resíduo evolui: sangue seca, brasa esfria, gelo vira poça|Magia/Vida|game.js|3h|8|Baixo|Mundo lembra do cast|A|2,7|
|19|Poça de derretimento reflete a cor da luz próxima|Mapa/Luz|game.js|2h|7|Baixo|Material reage|A|3,5|
|20|Detalhe de chão raro e agrupado, 70% limpo †|Mapa|game.js|2h|8|Baixo|Sprite original respira|A|4,0|
|21|Brilho úmido do chão reage à luz, não é tinta fixa|Mapa/Luz|game.js|2h|7|Médio|Chão molhado de verdade|A|3,5|
|22|Um protagonista por cast, suporte a ≤50% †|Magias|game.js|3h|9|Médio|Identidade legível|A|3,0|
|23|Dano com hierarquia, sem monospace †|Leitura|game.js|2h|8|Baixo|Combate caro|A|4,0|
|24|Dragon: respiração empurra motes, passo treme tocha|Dragon/Vida|game.js|2h|8|Baixo|Massa e presença|A|4,0|
|25|Morte lenta do dragon, luz da sala volta †|Dragon|game.js|3h|9|Médio|Clímax|A|3,0|
|26|Barra/nome de chefe discretos ao travar no dragon †|Dragon|game.js|2h|8|Baixo|Evento, não mob grande|A|4,0|
|27|Ambiente escurece com distância e varia por sala|Iluminação|game.js|2h|8|Baixo|Penumbra com lugar|A|4,0|
|28|Tocha na camada de magia com bloom contido †|Iluminação|game.js|2h|8|Baixo|Fonte acabada|A|4,0|
|29|Cajado sem orbe-glow; ponta de matéria do último elemento †|Personagem|game.js|1h|7|Baixo|Coerência com a bíblia|A|7,0|
|30|Rotworm mergulha idle e emerge ao aggroar|Rotworm|game.js|3h|7|Médio|Criatura que mora ali|A|2,3|
|31|Terra remexida no rastro do rotworm, some devagar|Rotworm/Mapa|game.js|2h|6|Baixo|Presença no chão|A|3,0|
|32|Spam mais limpo que a abertura †|Magias|game.js|2h|7|Baixo|Endgame legível|A|3,5|
|33|Parede sul com alpha ao ocultar criatura †|Mapa|game.js|3h|8|Médio|Cave de verdade, não planta|A|2,7|
|34|Flicker por ruído dessincronizado, não seno|Iluminação|game.js|1h|6|Baixo|Luz orgânica|B|6,0|
|35|fieldLights como onda seguindo a propagação †|Iluminação|game.js|3h|8|Médio|Área clareia como fluxo|B|2,7|
|36|Tint aditivo reduzido, multiply manda †|Iluminação|game.js|1h|6|Baixo|Cor original preservada|B|6,0|
|37|Capa com gradiente, borda e ponta escura †|Personagem|game.js|2h|7|Baixo|Silhueta rica|B|3,5|
|38|Hit na silhueta, sem glow branco †|Criatura|game.js|2h|7|Baixo|Impacto material|B|3,5|
|39|Fagulha rara subindo da tocha e apagando no ar|Vida|game.js|1h|5|Baixo|Fogo com resíduo|B|5,0|
|40|Morcego distante cruzando a penumbra a cada ~30s|Vida|game.js|3h|6|Baixo|Evento ambiental raro|B|2,0|
|41|Cache de gradientes/buffers, HUD só ao mudar †|Performance|game.js|3h|8|Médio|FPS estável no mas|B|2,7|
|42|Ícone de magia = objeto-assinatura no dock †|UI|build_html.py|4h|8|Médio|Dock memorável|B|2,0|
|43|Som mínimo: gota, passo, cast, morte (WebAudio, sem asset)|Vida|game.js|6h|8|Médio|Demo deixa de ser muda|B|1,3|
|44|Sombras direcionais pela fonte mais forte †|Iluminação|game.js|6h|8|Alto|Salto AAA|B|1,3|
|45|Walk procedural nas 4 direções por deformação †|Personagem|game.js|6h|8|Alto|Fim do sprite parado|B|1,3|
|46|Pegadas temporárias que a poeira apaga|Personagem/Mapa|game.js|3h|5|Baixo|Rastro com memória|C|1,7|
|47|Modo foto: esconder dock com um toque †|UI|build_html.py|2h|5|Baixo|Print limpo|C|2,5|
|48|Variação de tom por sala da cave †|Mapa|game.js|4h|6|Médio|Lugar com identidade|C|1,5|
|49|Ecos de luz de magia na parede próxima †|Iluminação|game.js|5h|6|Alto|Refino fino|C|1,2|
|50|Atlas de objeto em resolução maior †|Magias|game.js|6h|6|Médio|Nitidez|C|1,0|

---

## 6. Orçamento

### 20 horas — vida primeiro, moldura junto
Poeira na luz (3h), tocha que reage (2h), hollow sugando ambiente (1h), goteira (2h), silêncio pós-mas (2h), morte/respawn do rotworm (4h), HP seletivo (1h), interface limpa (3h), vizinho percebe morte (1h), cajado sem orbe (1h). **Resultado:** a cave vive entre casts; o vídeo de 15s muda de categoria.

### 40 horas — adicione
Grade de luz meia-tile (4h), AO de canto (3h), câmera lookahead (2h), entrada/morte do dragon (6h), protagonista por cast (3h), resíduo que evolui (3h) menos folga de teste no iPhone (1h reaproveitada). **Resultado:** vertical slice que não pede desculpa.

### 80 horas — adicione
Oclusão de parede sul (3h), som mínimo (6h), ícone-objeto no dock (4h), sombras direcionais (6h), walk 4 direções (6h), morcego raro (3h), poça reflexiva completa (2h), rodada de ajuste fino no aparelho (8h) e reserva para regressão (2h). **Resultado:** showcase premium. Nada além disso antes dos sócios.

---

## 7. Plano final — uma semana antes da apresentação

**Primeiro, nesta ordem:**
1. Vida que reage: poeira na luz, tocha que deita, hollow sugando ambiente, goteira, silêncio pós-mas. É o que muda o vídeo.
2. Moldura que some: interface sem ferramenta, HP seletivo, dano hierárquico.
3. Profundidade de print: AO de canto, chão agrupado, câmera lookahead, grade de luz fina.
4. Criatura com cerimônia: rotworm afunda/emerge/fareja, dragon entra como evento e morre devagar.
5. Consequência: resíduo que seca/esfria/derrete, um protagonista por cast, spam limpo.
6. Performance e teste: caches, HUD sob demanda, roteiro completo no iPhone duas vezes, corrigir só regressão.

**Depois (só se sobrar semana de verdade):** som mínimo, ícone-objeto, oclusão de parede sul, morcego raro, modo foto.

**Descartar completamente:**
- Nova magia, elemento, vocação, mecânica, sopro do dragon como sistema, cidade jogável.
- Partícula ambiental que não reage a luz/vento/cast — enfeite é o novo genérico.
- Mais bloom, flash, shake ou partícula por cast.
- Trocar sprite, redesenhar outfit, asset grande novo, biblioteca, engine nova.
- NPC complexo, economia, loot, progressão — showcase não é MMORPG.
- Qualquer detalhe que só aparece parado olhando: sócio tem 3 minutos, não 30.

**Frase de decisão:** o showcase ganha quando a cave continua viva depois que a magia acaba — poeira na luz, tocha que deita, terra que lembra. O resto é suporte.
