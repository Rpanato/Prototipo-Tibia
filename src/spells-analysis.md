# Análise das spells originais — Baiak/Styller 8.60

Fontes (somente leitura; nenhum executável foi executado):

- `Baiak-New-styller/data/spells/spells.xml` — palavras, nível, mana, exhaustion, alcance/alvo, vocações e caminho do script.
- `Baiak-New-styller/data/spells/scripts/attack/flame strike.lua`
- `Baiak-New-styller/data/spells/scripts/attack/fire wave.lua`
- `Baiak-New-styller/data/spells/scripts/attack/rage of the skies.lua`
- `Baiak-New-styller/data/spells/scripts/healing/light healing.lua`
- `Baiak-New-styller/data/spells/lib/spells.lua` — áreas compartilhadas (`AREA_WAVE4`, `AREADIAGONAL_WAVE4`, `AREA_CROSS6X6`).
- `Baiak-New-styller/data/lib/100-shortcut.lua` — atalhos `setAttackFormula`/`setHealingFormula`.
- `Baiak-New-styller/data/lib/000-constant.lua` — valores numéricos das constantes.
- `Baiak-New-styller/data/XML/vocations.xml` — nomes das vocações neste datapack (IDs deslocados em relação ao Tibia clássico: 1 = Master Sorcerer, 2 = Elder Druid, 3 = Royal Paladin, 4 = Elite Knight, 5–8 = versões “Styller” dessas quatro).

## Tabela-resumo

| Spell | Palavras | Nível | Mana | Exhaustion (grupo) | Alcance / alvo | Área | Tipo | Efeito `CONST_ME_*` | Projétil `CONST_ANI_*` | Vocações (IDs) |
|---|---|---:|---:|---|---|---|---|---|---|---|
| Flame Strike | `exori flam` | 12 | 20 | 2000 ms (`attack`) | `range="3"`, `casterTargetOrDirection="1"`, `blockwalls="1"` — alvo único até 3 sqm, ou na direção do caster | 1 tile (alvo) | `COMBAT_FIREDAMAGE` (8) | `CONST_ME_FIREATTACK` (36) | `CONST_ANI_FIRE` (3) | 1, 2, 5, 6 (sorcerer + druid) |
| Fire Wave | `exevo flam hur` | 18 | 25 | 2000 ms (`attack`) | `direction="1"` — na direção que o caster olha; sem `range` no XML (a área define) | `AREA_WAVE4` / `AREADIAGONAL_WAVE4`: cone de 3 sqm de profundidade, 11 tiles (ortogonal) / 15 tiles (diagonal) | `COMBAT_FIREDAMAGE` (8) | `CONST_ME_HITBYFIRE` (15) | `CONST_ANI_FIRE` (3) — declarado também na wave | 1, 5 (só sorcerer) |
| Rage of the Skies | `exevo gran mas vis` | 55 | 650 | 2000 ms (`attack`) | `selftarget="1"` — ao redor do caster; sem `range` no XML | `AREA_CROSS6X6`: 13×13, raio 6, 84 tiles atingidos + caster no centro | `COMBAT_ENERGYDAMAGE` (2) | `CONST_ME_BIGCLOUDS` (40) | nenhum | 1, 5 (só sorcerer) |
| Light Healing | `exura` | 9 | 20 | 900 ms (`healing`) | `selftarget="1"`, `aggressive="0"` — só no próprio caster | 1 tile (caster) | `COMBAT_HEALING` (128) | `CONST_ME_MAGIC_BLUE` (12) | nenhum | 1–8 (todas) |

Todas têm `needlearn="0"` (não precisam ser aprendidas/compradas). Flame Strike, Rage of the Skies e Light Healing têm `prem="0"` explícito; Fire Wave não declara `prem`.

## Fórmulas de dano/cura

### Como ler a fórmula neste datapack

O código C++ do servidor não está no datapack, então a semântica abaixo é inferida dos scripts + do atalho em `data/lib/100-shortcut.lua`:

```lua
function setAttackFormula(combat, type, minl, maxl, minm, maxm, min, max)
    return setCombatFormula(combat, type, -1, 0, -1, 0, minl, maxl, minm, maxm, -min, -max)
end
function setHealingFormula(combat, type, minl, maxl, minm, maxm, min, max)
    return setCombatFormula(combat, type, 1, 0, 1, 0, minl, maxl, minm, maxm, min, max)
end
```

Ou seja, `setCombatFormula(combat, COMBAT_FORMULA_LEVELMAGIC, sinalMin, constMin, sinalMax, constMax, divLevelMin, divLevelMax, coefMagicMin, coefMagicMax[, constExtraMin, constExtraMax])`, com magnitude sorteada entre:

- mínimo ≈ `level/divLevelMin + magicLevel*coefMagicMin + |constMin|`
- máximo ≈ `level/divLevelMax + magicLevel*coefMagicMax + |constMax|`

Isso bate com as fórmulas clássicas do Tibia presentes no mesmo datapack (ex.: avalanche/GFB `5, 5, 1.4, 2.8, 40, 70` = `level/5 + ml*1.4~2.8 + 40~70`). Para o protótipo, trate os valores abaixo como a faixa bruta antes de defesa/armadura/resistência do alvo e de multiplicadores de vocação (`magDamage`/`magHealingDamage` em `vocations.xml`; ex.: Styller Sorcerer/Druid têm `magDamage="1.1"`).

### Por spell (linha original → faixa interpretada)

| Spell | Linha original | Faixa interpretada (magnitude) |
|---|---|---|
| Flame Strike | `setCombatFormula(combat, COMBAT_FORMULA_LEVELMAGIC, -1, -10, -1, -20, 5, 5, 1.4, 2.1)` | dano de fogo entre `level/5 + ml*1.4 + 10` e `level/5 + ml*2.1 + 20` |
| Fire Wave | `setCombatFormula(combat, COMBAT_FORMULA_LEVELMAGIC, -1, -7, -1, -7, 3, 3, 4, 5)` | dano de fogo entre `level/3 + ml*4 + 7` e `level/3 + ml*5 + 7` |
| Rage of the Skies | `setAttackFormula(combat, COMBAT_FORMULA_LEVELMAGIC, 5, 5, 5, 12)` | dano de energia entre `level/5 + ml*5` e `level/5 + ml*12` (sem constante) |
| Light Healing (`exura`) | `setHealingFormula(combat, COMBAT_FORMULA_LEVELMAGIC, 15, 15, 3, 4)` | cura entre `level/15 + ml*3` e `level/15 + ml*4` (sem constante) |

Observação: a Fire Wave deste Baiak é forte para 25 de mana — usa divisor de level 3 (não 5) e coeficiente de magic level 4–5. É o que está no script (a Ice Wave usa a mesma fórmula); não é erro de leitura.

### Exemplos numéricos (faixa bruta, sem defesa/resistência)

| Caster | `exori flam` | `exevo flam hur` | `exevo gran mas vis` | `exura` (cura) |
|---|---:|---:|---:|---:|
| Level 12, ML 10 | 26–43 | 51–61 | 52–122 *(ainda não pode usar: nível 55)* | 31–41 |
| Level 50, ML 40 | 76–114 | 184–224 | 210–490 *(ainda não pode usar: nível 55)* | 123–163 |
| Level 100, ML 80 | 142–208 | 360–440 | 420–980 | 247–327 |

## Áreas em ASCII

Legenda: `C` = caster (valor `3` na matriz Lua, origem — não é tile atingido), `X` = tile atingido (valor `1`), `.` = fora da área (valor `0`). Norte é para cima.

### Fire Wave — `exevo flam hur` (`AREA_WAVE4`, olhando para o norte)

Matriz original em `data/spells/lib/spells.lua`:

```lua
AREA_WAVE4 = {
    {1, 1, 1, 1, 1},
    {0, 1, 1, 1, 0},
    {0, 1, 1, 1, 0},
    {0, 0, 3, 0, 0}
}
```

```text
XXXXX   <- 3 sqm à frente, largura 5
.XXX.   <- 2 sqm à frente, largura 3
.XXX.   <- 1 sqm à frente, largura 3
..C..   <- caster
```

- 11 tiles atingidos, profundidade 3, largura máxima 5 (só na fileira mais distante).
- O tile do caster não é atingido; nada atrás dele é atingido.
- Para sul/leste/oeste, o servidor rotaciona essa mesma matriz conforme a direção do caster (`direction="1"` no XML).

### Fire Wave diagonal — `AREADIAGONAL_WAVE4` (como desenhada na lib: caster no canto sudeste, wave para noroeste)

```lua
AREADIAGONAL_WAVE4 = {
    {0, 0, 0, 0, 1, 0},
    {0, 0, 0, 1, 1, 0},
    {0, 0, 1, 1, 1, 0},
    {0, 1, 1, 1, 1, 0},
    {1, 1, 1, 1, 1, 0},
    {0, 0, 0, 0, 0, 3}
}
```

```text
....X.
...XX.
..XXX.
.XXXX.
XXXXX.
.....C
```

- 15 tiles atingidos (mais que na ortogonal), em leque diagonal de até 5 sqm no eixo diagonal.
- O script passa as duas matrizes juntas: `createCombatArea(AREA_WAVE4, AREADIAGONAL_WAVE4)` — a segunda é usada quando o caster olha na diagonal, rotacionada/espelhada pelo servidor para as 4 diagonais.

### Rage of the Skies — `exevo gran mas vis` (`AREA_CROSS6X6`, ao redor do caster)

Matriz original em `data/spells/lib/spells.lua` (13×13; `3` no centro):

```text
......X......
.....XXX.....
....XXXXX....
...XXXXXXX...
..XXXXXXXXX..
.XXXXXXXXXXX.
XXXXXXCXXXXXX
.XXXXXXXXXXX.
..XXXXXXXXX..
...XXXXXXX...
....XXXXX....
.....XXX.....
......X......
```

- 84 tiles atingidos + o tile do caster no centro (não atingido).
- Raio 6 nos eixos ortogonais; forma de losango/círculo recortado (larguras por fileira, do topo ao centro: 1, 3, 5, 7, 9, 11, 13 incluindo o caster na fileira central).
- Não depende da direção que o caster olha (`selftarget="1"`, sem `direction`).

## Detalhes por spell

### 1. Flame Strike — `exori flam`

- XML: `lvl="12" mana="20" prem="0" range="3" casterTargetOrDirection="1" blockwalls="1" exhaustion="2000" exhaustedGroup="attack"`, vocações 1, 2, 5, 6, script `attack/flame strike.lua`.
- Script: `COMBAT_FIREDAMAGE`, efeito `CONST_ME_FIREATTACK` (36) no alvo, projétil `CONST_ANI_FIRE` (3) do caster até o alvo, sem área (`createCombatArea` não é chamado) — alvo único.
- `blockwalls="1"`: paredes bloqueiam a linha até o alvo.
- Fórmula: ver tabela acima (`level/5 + ml*1.4~2.1 + 10~20`).

### 2. Fire Wave — `exevo flam hur`

- XML: `lvl="18" mana="25" direction="1" exhaustion="2000" exhaustedGroup="attack"`, vocações 1, 5 (só sorcerer), script `attack/fire wave.lua`. Sem `range`, sem `blockwalls`, sem `prem` declarados.
- Script: `COMBAT_FIREDAMAGE`, efeito `CONST_ME_HITBYFIRE` (15) em cada tile/criatura atingida, `CONST_ANI_FIRE` (3) declarado como distance effect, área compartilhada `createCombatArea(AREA_WAVE4, AREADIAGONAL_WAVE4)` de `data/spells/lib/spells.lua`.
- Fórmula: `level/3 + ml*4~5 + 7`.
- Restrições extras no script (específicas deste servidor, provavelmente ignorar no protótipo): bloqueada dentro da área do “Castle 21h” (`x 19924–20002, y 20085–20169, z=7`) e quando `getPlayerStorageValue(cid, WarConfigs.WarUEDisabled) == 1` (“[Anti-Entrosa]”).

### 3. Rage of the Skies — `exevo gran mas vis`

- XML: `lvl="55" mana="650" selftarget="1" prem="0" exhaustion="2000" exhaustedGroup="attack"`, vocações 1, 5 (só sorcerer), script `attack/rage of the skies.lua`. Sem `range`/`direction`.
- Script: `COMBAT_ENERGYDAMAGE`, efeito `CONST_ME_BIGCLOUDS` (40), **sem projétil** (nenhum `COMBAT_PARAM_DISTANCEEFFECT`), área compartilhada `createCombatArea(AREA_CROSS6X6)` de `data/spells/lib/spells.lua`.
- Fórmula via atalho: `setAttackFormula(combat, COMBAT_FORMULA_LEVELMAGIC, 5, 5, 5, 12)` → `level/5 + ml*5~12`, sem constante. Faixa bem larga (máximo ≈ 2,4× o coeficiente mínimo de ML).
- Mesmas restrições extras da Fire Wave (Castle 21h + Anti-Entrosa).

### 4. Light Healing — `exura` (confirmado)

- XML: `words="exura" lvl="9" mana="20" aggressive="0" selftarget="1" exhaustion="900" exhaustedGroup="healing"`, vocações 1–8 (todas), script `healing/light healing.lua`.
- Script: `COMBAT_HEALING`, efeito `CONST_ME_MAGIC_BLUE` (12) no caster, sem projétil, `COMBAT_PARAM_AGGRESSIVE = false` e `COMBAT_PARAM_DISPEL = CONDITION_PARALYZE` (também remove paralyze).
- Cura: `setHealingFormula(combat, COMBAT_FORMULA_LEVELMAGIC, 15, 15, 3, 4)` → entre `level/15 + ml*3` e `level/15 + ml*4`. Ex.: level 50/ML 40 cura ≈ 123–163 por 20 de mana, com exhaustion de só 900 ms.

## Notas para o protótipo HTML5

- Cooldown: usar o `exhaustion` como cooldown do grupo (`attack` = 2000 ms nas três de ataque; `healing` = 900 ms no `exura`) — no servidor original é exhaustion compartilhada do grupo, não cooldown individual da spell.
- Áreas: implementar `AREA_WAVE4`/`AREADIAGONAL_WAVE4` e `AREA_CROSS6X6` como matrizes de offsets a partir do caster (`3` = origem), rotacionando a wave para as 8 direções.
- Efeitos a reproduzir: fogo no alvo + projétil de fogo (`exori flam`), chamas em cada tile da wave (`exevo flam hur`), nuvens grandes de energia em toda a área sem projétil (`exevo gran mas vis`) e brilho azul no caster (`exura`).
- As restrições de Castle/Anti-Entrosa e os IDs de vocação “Styller” são específicos deste servidor; os números de mana/nível/fórmula acima são os do datapack, mesmo quando diferem do Tibia oficial (ex.: Fire Wave forte, `exura` com divisor 15).
