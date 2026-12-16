# Auditoria de Polimento Premium — Vertical Slice

**Decisão:** o projeto já tem identidade de magia e personagem aprovado. O que ainda entrega “protótipo” não é falta de efeito. É **interface de ferramenta, leitura visual sem hierarquia, morte/respawn sem cerimônia, câmera colada no personagem, luz em grade grossa e excesso de camadas simultâneas**. A semana antes dos sócios gasta em apresentação, não em sistema.

**Regra de corte:** se o sócio não percebe em 30 segundos, não entra. Se só adiciona partícula, não entra. Se não vira memória uma hora depois, não recebe prioridade máxima.

---

## 1. Veredito por sistema

### Iluminação — maior alavanca, já é premium na ideia, datada na resolução

**Premium, manter e enfatizar**
- Luz propaga por BFS em SQM caminhável, acende face da parede, não atravessa, vaza pela abertura (`computeLightGrid`). Isso é direção de arte, não truque.
- Hollow com intensidade negativa apaga o entorno (`collectLightSources`, orbs/rifts). É o momento mais “produto” da engine: luz como comportamento.
- HP, alvo e dano depois da escuridão, fora do bloom. Leitura preservada.
- Utevo lux grande, quente, com fade. Abre o showcase certo.

**Datado**
- Grade de luz de **19×15** ampliada com smoothing: halo vira mancha bilinear, borda da luz denuncia tile. É o teto visual atual.
- Ambiente fixo `[0.36,0.33,0.42]` em toda a cave: penumbra uniforme, sem profundidade por distância nem variação por sala.
- `fieldLights` amostra até ~8 pontos do campo: mas grande clareia em pontos discretos, não como onda.
- Tocha: chama do atlas desenhada no canvas principal depois da luz, sem bloom, com suporte de 2 retângulos. A fonte mais visível é a menos acabada.
- Flicker de utevo/tocha por seno puro: barato de ler em vídeo curto.

**Retorno baixo, parar de investir**
- Mais fontes de luz. O teto é resolução e falloff, não quantidade. Cap atual de 28 fontes no alto já sobra.
- Tint aditivo a 0,38 sobre multiply: lava a cor do sprite original. Reduzir tint e confiar no multiply.

**Faça:** grade de luz em meia-tile (38×30) com o mesmo BFS, falloff com joelho suave, ambiente mais escuro longe do jogador, tocha dentro da camada de magia para receber bloom contido. Nada de shader novo.

### Mapa — profundidade existe, composição não

**Evidência:** `drawMapDetail` aplica 1 de 14 variantes em todo chão com alpha 0,85; `drawWallShading` gradiente idêntico em toda parede e sombra sul fixa de 15px; render em 2 passes sem oclusão de primeiro plano; câmera centrada no jogador sem lookahead; fora do mapa é preto puro.

**Faça**
- Detalhe de chão raro e agrupado: 70% dos tiles limpos, manchas em clusters por ruído de baixa frequência. Hoje o grão uniforme vira ruído de TV e achata o sprite original.
- AO de canto: escurecer canto interno onde duas paredes se encontram e base de parede conforme vizinhos. Barato, muda o print inteiro.
- Parede sul com face mais alta/escura que parede norte: hierarquia de altura legível.
- Primeiro plano: topo de parede ao sul do jogador com alpha reduzido quando oculta personagem/mob. Sem isso, cave parece planta baixa.
- Câmera com lookahead suave na direção do movimento e do alvo travado, deadzone pequena. Câmera viva é metade da sensação premium em GIF.
- Vinheta de borda do mundo em vez de preto duro nas extremidades do recorte.

**Não faça:** mais variantes de grão, mais rachadura, mais pedrinha. O mapa já tem detalhe demais distribuído errado.

### Personagem — aprovado, próximo nível é contato com o chão

**Evidência:** walk animado só para sul (`path_walk_*` só com `dir===2`); outras direções usam sprite parado com bob/capa. Capa é polígono chapado de 2 camadas sem contorno nem gradiente. Cajado do Conjurador termina em orbe com glow radial genérico — exatamente o objeto proibido pela bíblia, na mão do protagonista.

**Faça**
- Poeira de passo discreta e sombra que encolhe com o bob: contato. É o detalhe que separa sprite colado de criatura no mundo.
- Capa com gradiente vertical, borda escura e ponta mais escura; cor por vocação mantida.
- Cajado sem orbe-glow: ponta de matéria por elemento conjurado por último, ou brasa com forma. Grimório já está certo.
- Respiração da luz própria do jogador sincronizada com idle, amplitude mínima.
- Virada de direção com leve antecipação do corpo antes do sprite trocar.

**Não faça:** redesenhar outfit, adicionar addon, trocar sprite. Aprovado é aprovado.

### Rotworm — apresentação fraca para a criatura que abre o jogo

**Evidência:** fatias horizontais ondulam igual em qualquer direção; hit é `radialGlow` branco genérico; morte é desaparecimento instantâneo + float “morreu”; respawn é pop no home; barra de HP de todos sempre visível.

**Faça**
- Morte com corpo: achata, escurece, afunda no chão em 0,6s, deixa mancha/resíduo breve. Sem float “morreu”.
- Nascimento/respawn emergindo do chão com terra levantando, nunca pop.
- HP só do alvo travado e de quem tomou dano nos últimos 3s. Tela limpa = produto caro.
- Hit sem glow branco: flash na silhueta por recorte do sprite e recuo na direção do golpe.
- Olho/brilho de cabeça e rastro de terra ao andar: criatura importante é criatura com presença no chão.

### Dragon — hoje é rotworm grande, precisa virar evento

**Evidência:** mesmo `updateRotworm`, melee genérico, sprite 64×64 escalado 1,42, respiração de 1,5%, barra de HP igual à do rotworm, morte/respawn iguais, sem entrada em cena.

**Faça**
- Entrada: escurece a sala, poeira cai, dragon surge da penumbra com luz própria quente fraca. Uma vez, no roteiro.
- Nome e barra de chefe discretos no topo do palco quando travado, sem UI nova gigante.
- Sombra maior e mais suave, poeira nos passos, asas com deslocamento de ar nas partículas existentes ao virar.
- Morte lenta: cai de lado com squash, poeira, luz da sala volta. Respawn fora de vista ou emergindo.
- Rugido visual: anel de poeira no chão + shake curto do Conjurador, sem sistema de som.

**Não faça:** sopro de fogo como sistema novo antes da apresentação. Evento é encenação, não mecânica.

### Magias — identidade definida, poluição é o problema

**Evidência:** um mas dispara tileFx + flow + partículas + fieldLights + resíduo + flash + shake + hit-stop ao mesmo tempo; código morto de nuvem/raio/tempestade/orbe continua no arquivo (`spawnCloud` cortado, `drawClouds/drawBolts` chamados com arrays vazios, atlas com sprites aposentados); floats de dano em monospace 11px todos iguais; mensagem de texto narra o óbvio.

**Faça**
- Um protagonista por cast: objeto-assinatura em escala cheia, todo o resto a 50% ou menos. Cortar flow onde tileFx já conta a história e vice-versa.
- Dano com hierarquia: número maior e com pop só em hit de mas/área, pequeno e rápido em exori, crítico visual raro. Fonte do jogo, contorno, sem monospace.
- Remover narração redundante da linha de mensagem durante o roteiro. Silêncio visual é premium.
- Deletar código morto e sprites aposentados do atlas: menos download, menos risco, mesma tela.
- Spam com continuação mais limpa que a abertura, nunca mais poluída.

**Não faça:** nova magia, novo elemento, mais partícula por cast, bloom maior.

### Interface — o maior delator de protótipo

**Evidência:** `build_html.py` usa system-ui, emojis nos botões, marrom chapado, 5 botões de ajuste sempre visíveis, barras HP/MP genéricas, título e textos de instrução. O jogo parece produto; a moldura parece ferramenta interna.

**Faça**
- Esconder ajustes atrás de um único botão discreto; no showcase, tela é palco e dock de magias.
- Tirar emoji de botão de magia/ajuste; ícone é o objeto-assinatura desenhado ou inicial tipográfica limpa.
- Tipografia única, pesos e espaçamento consistentes, bordas finas, fundo quase preto quente. Menos marrom, menos borda grossa.
- Botão de magia com cooldown legível e estado ativo por vocação, sem outline amarelo gritando fora do roteiro.
- Primeira tela já em cena: sem título explicativo, roteiro começa na cave escura com utevo.

Isso custa pouco e muda o print mais que qualquer efeito novo.

### Performance percebida — fluidez é qualidade

**Evidência:** `computeLightGrid` roda BFS por fonte a cada frame com `Map`, arrays e `Float32Array` novos; gradiente de vinheta recriado por frame; gradiente por parede por frame; `updateHud` e `updateCooldownUI` escrevem no DOM todo frame; `collectLightSources` ordena todo frame.

**Faça:** cache de gradientes, reutilizar buffers da grade, atualizar HUD só quando valor muda, BFS de luz com fila reutilizável. Não é otimização invisível: é FPS estável no iPhone durante mas, que o sócio percebe como qualidade.

---

## 2. Testes

**Print — “parece caro”:** cave escura com AO de canto, utevo aceso, dragon na penumbra com luz quente, mas tera com mandíbulas, interface mínima sem emoji. Três mudanças decidem: AO/profundidade, interface limpa, dragon encenado.

**GIF de 10s — “acima de OT”:** câmera com lookahead seguindo, capa ondulando, poeira de passo, vis conectando mob a mob, hollow apagando a luz, morte do rotworm afundando. Movimento e consequência, não explosão.

**Terraria reproduzível aqui:** objeto desenhado protagonista, dust com física própria nascendo do objeto, luz como consequência do objeto, resíduo como memória, silhueta legível pequena, spam limpo. Tudo já existe; falta hierarquia e corte.

---

## 3. TOP 50 — impacto visual ÷ custo

Nota = impacto (0–10) ÷ custo em horas, ajustada pelos filtros de 30s, memória e identidade. Arquivo padrão: `game.js`; UI em `build_html.py`.

| # | Melhoria | Sistema | Arquivo | Custo | Impacto | Risco | Percepção | Classe | Nota |
|---|---|---|---|---:|---:|---|---|---|---:|
|1|Esconder 5 ajustes atrás de 1 botão; showcase sem ferramenta visível|UI|build_html.py|2h|10|Baixo|Produto, não demo|S|5,0|
|2|Tirar emojis e padronizar tipografia/bordas do dock|UI|build_html.py|2h|9|Baixo|Acabamento caro|S|4,5|
|3|HP só de alvo e de quem apanhou há <3s|Leitura|game.js|1h|9|Baixo|Tela limpa|S|9,0|
|4|Morte do rotworm afundando com mancha, sem “morreu”|Criatura|game.js|2h|9|Baixo|Consequência viva|S|4,5|
|5|AO de canto e base de parede por vizinhos|Mapa|game.js|3h|10|Baixo|Profundidade no print|S|3,3|
|6|Câmera com lookahead e deadzone|Câmera|game.js|2h|9|Médio|GIF profissional|S|4,5|
|7|Grade de luz meia-tile 38×30, mesmo BFS|Iluminação|game.js|4h|10|Médio|Luz premium|S|2,5|
|8|Detalhe de chão agrupado e raro, 70% limpo|Mapa|game.js|2h|8|Baixo|Sprite original respira|S|4,0|
|9|Poeira de passo + sombra reagindo ao bob|Personagem|game.js|2h|8|Baixo|Contato com o mundo|S|4,0|
|10|Entrada encenada do dragon no roteiro|Dragon|game.js|3h|10|Médio|Evento memorável|S|3,3|
|11|Dano com hierarquia, fonte do jogo, sem monospace|Leitura|game.js|2h|8|Baixo|Combate caro|S|4,0|
|12|Um protagonista por cast: suporte a ≤50%|Magias|game.js|3h|9|Médio|Identidade legível|S|3,0|
|13|Cajado sem orbe-glow genérico|Personagem|game.js|1h|7|Baixo|Coerência com a bíblia|S|7,0|
|14|Tocha na camada de magia com bloom contido|Iluminação|game.js|2h|8|Baixo|Fonte de luz acabada|A|4,0|
|15|Ambiente mais escuro longe do jogador|Iluminação|game.js|2h|8|Baixo|Penumbra com profundidade|A|4,0|
|16|Respawn emergindo do chão, nunca pop|Criatura|game.js|2h|7|Baixo|Mundo contínuo|A|3,5|
|17|Hit na silhueta, sem glow branco|Criatura|game.js|2h|7|Baixo|Impacto material|A|3,5|
|18|Barra/nome de chefe do dragon ao travar|Dragon|game.js|2h|8|Baixo|Evento, não mob grande|A|4,0|
|19|Morte lenta do dragon com poeira e luz voltando|Dragon|game.js|3h|9|Médio|Clímax do showcase|A|3,0|
|20|Parede sul oculta com alpha ao cobrir criatura|Mapa|game.js|3h|8|Médio|Cave de verdade|A|2,7|
|21|Capa com gradiente, borda e ponta escura|Personagem|game.js|2h|7|Baixo|Silhueta rica|A|3,5|
|22|Silenciar narração redundante no roteiro|UI|game.js|1h|6|Baixo|Confiança de produto|A|6,0|
|23|Primeira tela em cena, sem título explicativo|UI|build_html.py|1h|7|Baixo|Imersão imediata|A|7,0|
|24|Cache de gradientes e buffers; HUD só ao mudar|Performance|game.js|3h|8|Médio|FPS estável no mas|A|2,7|
|25|fieldLights como onda seguindo propagação|Iluminação|game.js|3h|8|Médio|Área clareia como fluxo|A|2,7|
|26|Reduzir tint aditivo, confiar no multiply|Iluminação|game.js|1h|6|Baixo|Cor original preservada|A|6,0|
|27|Rastro de terra do rotworm ao andar|Rotworm|game.js|2h|6|Baixo|Criatura presente|A|3,0|
|28|Poeira nos passos e virada do dragon|Dragon|game.js|2h|7|Baixo|Massa|A|3,5|
|29|Spam mais limpo que a abertura|Magias|game.js|2h|7|Baixo|Endgame legível|A|3,5|
|30|Deletar código morto nuvem/raio/orbe e sprites|Engine|game.js|2h|5|Médio|Arquivo menor, menos risco|B|2,5|
|31|Flicker de tocha/utevo por ruído, não seno|Iluminação|game.js|1h|5|Baixo|Luz orgânica|B|5,0|
|32|Face de parede sul mais alta/escura que norte|Mapa|game.js|2h|6|Baixo|Altura legível|B|3,0|
|33|Borda do mundo sem preto duro|Mapa|game.js|1h|5|Baixo|Acabamento|B|5,0|
|34|Luz própria respirando com idle|Personagem|game.js|1h|5|Baixo|Vida sutil|B|5,0|
|35|Antecipação corporal na virada de direção|Personagem|game.js|2h|6|Baixo|Fluidez|B|3,0|
|36|Olho/brilho de cabeça do rotworm|Rotworm|game.js|1h|5|Baixo|Foco na criatura|B|5,0|
|37|Rugido visual: anel de poeira + shake curto|Dragon|game.js|2h|7|Baixo|Presença|B|3,5|
|38|Ícone de magia = objeto-assinatura|UI|build_html.py|4h|8|Médio|Dock memorável|B|2,0|
|39|Cooldown e estado ativo por vocação no dock|UI|build_html.py|2h|6|Baixo|Leitura rápida|B|3,0|
|40|Resíduo como única memória pós-mas|Magias|game.js|2h|6|Baixo|Consequência|B|3,0|
|41|Sombras direcionais pela fonte mais forte|Iluminação|game.js|6h|8|Alto|Salto AAA|B|1,3|
|42|Walk procedural nas 4 direções por deformação|Personagem|game.js|6h|8|Alto|Fim do sprite parado|B|1,3|
|43|Partículas de ambiente: poeira na luz da tocha|Mapa|game.js|3h|6|Baixo|Ar vivo|B|2,0|
|44|Água/umidade refletindo cor da magia próxima|Mapa|game.js|4h|7|Médio|Material reage|B|1,8|
|45|Transição de vocação com pose e luz próprias|Personagem|game.js|3h|6|Baixo|Troca vira momento|B|2,0|
|46|Modo foto: esconder dock com um toque|UI|build_html.py|2h|5|Baixo|Print limpo|C|2,5|
|47|Variação de tom por sala da cave|Mapa|game.js|4h|6|Médio|Lugar com identidade|C|1,5|
|48|Pegadas temporárias do jogador|Personagem|game.js|3h|5|Baixo|Rastro|C|1,7|
|49|Ecos visuais de magia na parede próxima|Iluminação|game.js|5h|6|Alto|Refino fino|C|1,2|
|50|Atlas de objeto em resolução maior|Magias|game.js|6h|6|Médio|Nitidez|C|1,0|

---

## 4. Orçamento

### 20 horas — faça exatamente isto
Interface limpa sem emoji e ajustes escondidos (4h), HP seletivo (1h), morte/respawn do rotworm (4h), AO de canto (3h), câmera lookahead (2h), detalhe de chão agrupado (2h), poeira de passo (2h), cajado sem orbe (1h), silenciar narração (1h). **Resultado:** print caro e GIF acima de OT.

### 40 horas — adicione
Grade de luz meia-tile (4h), entrada e morte do dragon (6h), protagonista por cast (3h), dano hierárquico (2h), tocha com bloom (2h), ambiente por distância (2h), cache de performance (3h) menos folga de teste no iPhone (2h, descontada do total com reaproveitamento). **Resultado:** vertical slice apresentável sem pedir desculpa.

### 80 horas — adicione
Oclusão de parede sul (3h), ícone-objeto no dock (4h), sombras direcionais (6h), walk nas 4 direções (6h), poeira de ambiente (3h), umidade reativa (4h), variação por sala (4h), modo foto (2h) e rodada completa de teste/ajuste fino no aparelho (8h). **Resultado:** showcase premium. Nada além disso antes dos sócios.

---

## 5. Uma semana antes dos sócios

**Implemente nesta ordem:**
1. Interface: ajustes escondidos, sem emoji, primeira tela em cena.
2. Leitura: HP seletivo, dano hierárquico, narração silenciada.
3. Mapa: AO de canto, chão agrupado, câmera lookahead.
4. Criaturas: morte/respawn do rotworm, entrada/morte do dragon, barra de chefe.
5. Luz: grade meia-tile, tocha com bloom, ambiente por distância, tint reduzido.
6. Personagem: poeira de passo, capa acabada, cajado sem orbe.
7. Magias: um protagonista por cast, spam limpo, código morto deletado.
8. Performance: caches e HUD sob demanda; teste final no iPhone com roteiro completo, duas vezes.

**Não faça de jeito nenhum:**
- Nova magia, novo elemento, nova mecânica, sopro do dragon como sistema.
- Mais partícula, bloom maior, flash maior, shake maior.
- Trocar sprite, redesenhar outfit, novo asset.
- Reescrever engine, shader novo, biblioteca nova.
- Mostrar ajuste de ferramenta na tela do sócio.
- Gastar um dia em detalhe que só aparece parado olhando.

**Frase de decisão:** o showcase ganha quando a moldura some, a cave ganha profundidade, a criatura morre como criatura e o dragon entra como evento. O resto é suporte.
