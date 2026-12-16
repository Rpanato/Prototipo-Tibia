# Mapa original Baiak

`Styller.otbm` original (85.464.668 bytes), comprimido, dividido e codificado em base64 para caber no GitHub.

Para remontar:

```bash
cat Styller.otbm.gz.part-*.b64 | base64 -d > Styller.otbm.gz
gzip -d Styller.otbm.gz
```

O protótipo não lê este arquivo direto; ele usa os dados extraídos em `src/map-data.json` e `src/areas.json`.
