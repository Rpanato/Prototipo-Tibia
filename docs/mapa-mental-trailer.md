# Trailer estilo Steam — Protótipo Tibia (orders)

Mapa mental das cenas · 62s · 1280×720 · gameplay real capturado do snapshot publicado
(`game-snapshot.html`, versão do GitHub Pages), casts reais via API interna do jogo,
trilha e efeitos sintetizados em código. Trailer honesto de protótipo: sem prometer
lançamento nem MMORPG.

## Estrutura (clássica de Steam)

```
TRAILER 62s
├─ 1. ABERTURA / LOGO (0–3s)
│   ├─ cave escura, utevo lux acendendo ao redor do Arcanista
│   ├─ câmera fixa, fade-in lento
│   ├─ texto: "PROTÓTIPO TIBIA" + "orders · jogável no navegador"
│   └─ som: drone grave + sino distante
├─ 2. GANCHO — SPELL ÉPICA (3–7,5s)
│   ├─ Conjurador: exevo gran mas flam, fênix de fogo abre as asas
│   ├─ corte seco da logo direto pro clímax
│   ├─ texto: "Spells épicas, com som e animação"
│   └─ som: riser + impacto grave + fogo
├─ 3. VOCAÇÕES (7,5–17,5s) — 4 cortes de 2,5s
│   ├─ Arcanista: exevo gran mas vis (tempestade de raios) — "Arcanista · grimório e runas"
│   ├─ Conjurador: exevo gran hollow (implosão) — "Conjurador · cajado e ondas"
│   ├─ Knight: Impacto Glacial — "Knight · a muralha de Krimhorn"
│   └─ Paladin: exevo mas san (cruz dourada) — "Paladin · luz à distância"
│   └─ som: um impacto por corte, no ritmo da batida
├─ 4. ELEMENTOS COMO FAMÍLIA (17,5–27,5s) — 4 cortes de 2,5s
│   ├─ frigo: exevo gran mas frigo (cristalização)
│   ├─ tera: exevo gran mas tera (World Bloom, raízes)
│   ├─ mort: exevo gran mas mort (sigilo de sangue)
│   ├─ hollow: exevo gran mas hollow (núcleo negro, anel de acreção)
│   ├─ texto: "Cada elemento, uma família" / "não é só a cor que muda"
│   └─ som: gelo quebrando, raízes, sino invertido, sucção
├─ 5. KNIGHT STEAL (27,5–33,5s)
│   ├─ ativa de gelo ligada (brilho azul) + Última Muralha: estátua glacial explode
│   ├─ texto: "Knight STEAL" / "o gelo rouba vida"
│   └─ som: cristal crescendo + explosão de gelo
├─ 6. SKINS E ADDONS (33,5–39,5s)
│   ├─ Select Outfit do Knight: Recruta → Veterano, addons 1/2/3, cores
│   ├─ texto: "Skins e addons" / "segure no personagem"
│   └─ som: batida leve, cliques de UI
├─ 7. ONLINE + PK (39,5–46,5s)
│   ├─ sala com 4 personagens, balões de chat, caveira PK ativa
│   ├─ texto: "Online com os amigos" / "4 slots · chat · PK"
│   └─ som: batida volta, vozes de chat (blips)
├─ 8. BOSS / DEBUG (46,5–53,5s)
│   ├─ /debug sumona Demon e Dragon Lord (sprites reais), mas vis em cima
│   ├─ texto: "Bosses de verdade" / "debug só pelo chat: /debug"
│   └─ som: rugido sintetizado + trovão
└─ 9. FECHAMENTO (53,5–62s)
    ├─ exevo gran mas mort/hollow em câmera lenta visual, fade pra logo
    ├─ texto: "PROTÓTIPO TIBIA" + "rpanato.github.io/Prototipo-Tibia"
    └─ som: impacto final + cauda do drone
```

## Regras de honestidade
- Só features presentes no snapshot publicado (vocações, elementos, STEAL, skins,
  online 4 slots, chat, PK, debug, bosses).
- Jogadores remotos da cena online são injetados localmente para a captura
  (a feature online é real; a cena é encenada para o trailer).
- Sem música protegida: trilha 100% sintetizada.
