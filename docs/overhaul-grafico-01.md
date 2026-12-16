# Overhaul Gráfico 01 — protótipo experimental isolado

## Escopo
Extensão opt-in em `src/graphics-enhanced.js`, carregada depois do jogo existente. O HTML oficial e `src/game.js` são preservados; nenhum algoritmo de combate, movimento, colisão, atributos, cooldown, loot, save ou rede é substituído. Não altera as artes-fonte. A extensão utiliza apenas os recursos do protótipo de origem.

## Teste rápido
```sh
python3 prototypes/build_graphics_01.py
```
Abra `prototypes/RPG_Overhaul_Grafico_01.html` em navegador com WebGL 2. Para uso via servidor local, execute `python3 -m http.server 8000` na raiz e abra `http://localhost:8000/prototypes/RPG_Overhaul_Grafico_01.html`. O seletor aparece no palco; alternar preserva o estado em execução. A escolha visual é salva em chave separada. O FPS exibido é medição da própria sessão, não benchmark.

| Perfil | Efeitos |
|---|---|
| Original | Pipeline original, sem pós-processamento novo |
| Enhanced | Luz por pixel, normal/relevo inferido, materiais aproximados, AO, sombras de contato/projetadas suaves, poças e reflexos aproximados, tonemapping e AA |
| Cinematic | Mais luzes direcionais, névoa reforçada, refração cromática no gelo, distorção térmica localizada, grão discreto, resolução interna mais elevada |

O shader trabalha em cor linear com tonemapping ACES aproximado, preserva emissão de magia e deixa a interface depois do passe. Usa a iluminação BFS existente como fonte complementar; luzes negativas continuam atenuando. Os mapas de material são procedurais: paredes, rugosidade, umidade e máscaras de silhueta; a componente metálica é inferida da luminosidade/colorimetria, não PBR autorado. Névoa, sombras, reflexos, refração e oclusão são aproximações 2.5D. O pós-processo é suavização de arestas baseada em contraste (FXAA-like), não FXAA oficial. A resolução do passe é adaptativa, não super-resolução neural. Sem DLSS, ray tracing, HDR de saída ou reconstrução temporal real.

Sem WebGL 2, a extensão mantém a luz original e usa uma alternativa Canvas2D mais simples; o seletor informa o backend. O controle existente de luz continua funcional. Qualidade/performance adaptativa não altera regras de jogo, porém a taxa real de simulação depende do navegador. Não incluir no main antes da avaliação visual e de desempenho em hardware real.

## Validação proposta
1. Alternar três modos em idle, movimento, troca de outfit e durante cast sem reiniciar.
2. Testar iluminação ligada/desligada, gelo, fogo, Hollow e Utevo Lux, alvos/HP/dano legíveis.
3. Testar retrato e paisagem, browsers Chromium/Safari e troca de contexto GPU.
4. Comparar FPS com original, Enhanced e Cinematic no mesmo aparelho, mesma cena. Testar multiplayer e carga de partículas.
5. Revisar especialmente as máscaras de material em armaduras e criaturas, reflexos nas poças e possíveis vazamentos de luz.

## Validação disponível nesta entrega
Troca dos três modos e retorno ao Original foram validados em Node com Canvas/DOM simulados e verificação de posição, HP, vocação e quantidade de mobs. Sintaxe JavaScript e compilação/link dos dois passes GLSL em Mesa GLES 3 foram validados. Chromium local estava sem binário; não houve teste visual de uma sessão browser real nem benchmark de FPS. Estado: experimental, sujeito a aprovação de Rafael.
