# VFX cinematográfico — revisão 2

Escopo: as 42 spells existentes, sem novas vocações, itens ou fórmulas de dano.
O atlas original ilustrado de 48 recortes WebP transparentes foi criado para esta
revisão. O movimento é animado em tempo real em camadas: antecipação, impacto,
partículas, expansão e dissipação. Não são 48 sequências frame a frame.
O módulo `src/cinematic-vfx.js` associa um perfil a cada ID real de spell e
acompanha os eventos de combate existentes. As magias continuam na grade de
32px, com efeitos de área em proporção aos SQMs e propagação de dano do jogo.
Hollow usa refração do cenário, flare horizontal e áudio sintetizado original;
não contém áudio ou assets de anime. Existe fallback para os efeitos anteriores
se o atlas não estiver disponível. Bloom permanece isolado das criaturas/HUD.

No menu, **Galeria de magias** permite visualizar qualquer perfil sem dano,
cooldown ou tráfego online, com repetição automática.

## Floresta Styller
Recorte da superfície do `mapa-original/Styller.otbm` remontado das partes
base64: x 1188–1223, y 2100–2127, z7. O arquivo `src/forest-area.json` guarda
a topologia extraída do mapa (vegetação, grama, chão e terreno rochoso), com
colisão adaptada e spawns de teste em terreno conectado. As texturas novas
são pixel art original renderizada em 32px (árvores ocupam mais de um SQM),
não os sprites de terreno do arquivo OTBM, que contém IDs e não imagens.
Iluminação solar fixa, sem tochas ou goteiras, mantém as fontes de luz das
magias e a refração de Hollow. A cave e demais recortes mantêm a iluminação antiga.
