# Mapa original Baiak

`Styller.otbm` original (85.464.668 bytes), comprimido, dividido e codificado em base64 para caber no GitHub.

Para remontar:

```bash
cat Styller.otbm.gz.part-*.b64 | base64 -d > Styller.otbm.gz
gzip -d Styller.otbm.gz
```

Complementos do mapa, nesta mesma pasta:

- `styller-spawn.xml` — onde nascem os monstros
- `styller-house.xml` — casas
- `items.xml` — dicionário de itens (nome/ID)
- `items.otb.b64` — `items.otb` em base64; remontar com `base64 -d items.otb.b64 > items.otb`

O protótipo não lê estes arquivos direto; ele usa os dados extraídos em `src/map-data.json` e `src/areas.json`. Use o mapa original e os complementos só para extrair dados novos.

Spawn: `cat styller-spawn.xml.gz.part-*.b64 | base64 -d | gzip -d > styller-spawn.xml`
