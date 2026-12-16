# VFX procedural em tempo real

As 42 spells usam geometria, linhas emissivas e partículas calculadas durante
a animação. `src/cinematic-vfx.js` mantém os tempos, origens e áreas recebidas
do combate. `src/procedural-vfx.js` desenha os efeitos e aplica refração
ao terreno de MAS Hollow com WebGL2 ou Canvas2D quando o WebGL2 está indisponível.

MAS Tera cresce a partir dos SQMs alcançados pela magia. Os galhos escolhem
vizinhos mais próximos da origem e respeitam as quinas fechadas. As raízes
são compostas antes dos objetos altos do mapa. As criaturas e o HUD são
desenhados após a refração, então a lente afeta os pixels do terreno.

A galeria reproduz qualquer magia no mapa atual, com repetição automática.
Ela usa a iluminação dinâmica e dispensa dano, cooldown e tráfego online.

## Floresta Styller
Recorte da superfície do `mapa-original/Styller.otbm` remontado das partes
base64: x 1188–1223, y 2100–2127, z7. O arquivo `src/forest-area.json` guarda
a topologia extraída do mapa (vegetação, grama, chão e terreno rochoso), com
colisão adaptada e spawns de teste em terreno conectado. As texturas novas
são pixel art original renderizada em 32px (árvores ocupam mais de um SQM),
não os sprites de terreno do arquivo OTBM, que contém IDs e não imagens.
Iluminação solar fixa, sem tochas ou goteiras, mantém as fontes de luz das
magias e a refração de Hollow. A cave e demais recortes mantêm a iluminação antiga.
