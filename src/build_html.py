from area_maps import build_areas
import base64, json, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
sheet_b64 = base64.b64encode(open('sheet.png','rb').read()).decode() if os.path.exists('sheet.png') else open('sheet.png.b64').read().strip()
voc_b64 = base64.b64encode(open('vocacao-sheet.png','rb').read()).decode() if os.path.exists('vocacao-sheet.png') else open('vocacao-sheet.png.b64').read().strip()
voc_meta = open('vocacao-sheet.json').read()
mob_b64 = base64.b64encode(open('mob-sheet.png','rb').read()).decode() if os.path.exists('mob-sheet.png') else open('mob-sheet.png.b64').read().strip()
map_data = open('map-data.json').read()
game_js = open('game.js').read()
cinematic_js = open('cinematic-vfx.js').read()
cinematic_atlas = open('cinematic-atlas.webp.b64').read().strip()
cinematic_rects = open('cinematic-atlas.json').read()
forest_js = open('forest.js').read()
pixelfx_js = ''  # efeitos próprios + shader de bloom; bundle Pixel VFX fora (peso/performance)

html = f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<title>Protótipo Tibia — Arcanista × Conjurador × Knight × Paladin</title>
<style>
  :root{{--view-w:15;--view-h:11}}
  *{{box-sizing:border-box;-webkit-tap-highlight-color:transparent}}
  html,body{{height:100%}}
  body{{margin:0;background:#0d0906;color:#f3e5c3;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;letter-spacing:.01em;
    display:flex;flex-direction:column;align-items:center;padding:0;gap:0;overflow:hidden}}
  #wrap{{width:100%;display:flex;flex-direction:column;align-items:center;min-height:0}}
  /* TELA DE JOGO MAIOR: palco ocupa a largura toda e toda a altura que sobra
     acima da HUD de magias + barra do Muse (104px). A câmera retrato 13x19
     (game.js) faz o aspecto casar com o celular em pé. */
  #stage{{width:min(100vw,calc((100dvh - 210px - env(safe-area-inset-bottom)) * var(--view-w) / var(--view-h)));flex:none;margin:0 auto;position:relative;
    border-bottom:1px solid #4a341c;overflow:hidden;background:#000}}
  canvas#game{{width:100%;aspect-ratio:var(--view-w)/var(--view-h);display:block;
    background:#000;image-rendering:auto;touch-action:none}}
  canvas#bloom{{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;
    mix-blend-mode:plus-lighter}}
  /* HUD estilo ARPG sobreposta ao jogo: HP/mana, alvo e botão de menu.
     pointer-events só nos controles: o resto do toque anda/trava no canvas. */
  .hud-top{{position:absolute;top:6px;left:6px;right:6px;display:flex;flex-direction:column;gap:4px;pointer-events:none;z-index:5}}
  .hud-row{{display:flex;gap:6px;align-items:flex-start;pointer-events:none}}
  .hud-row>*{{pointer-events:auto}}
  /* BARRA DE TAREFAS SUPERIOR: seleção de personagem em 2 ícones grandes,
     cada um meio a meio nas cores das branches. Mago: azul Arcanista /
     vermelho Conjurador (toque na metade). Knight: STEAL permanente
     nas duas metades (tons de aço indicam o estilo; gelo é só ativa
     liga/desliga no Suporte), toque alterna Dual Wield -> Guardian ->
     Executioner. Sobreposta ao jogo:
     a tela de jogo não encolhe. */
  .char-bar{{display:flex;justify-content:center;gap:8px;pointer-events:none}}
  .char-bar>*{{pointer-events:auto}}
  .char-icon{{width:118px;height:48px;min-height:48px;max-height:48px;flex:none;display:flex;padding:0;
    border-radius:12px;overflow:hidden;position:relative;background:#000;border:1px solid #6e5126}}
  .char-icon.active{{outline:2px solid #d9b96a;outline-offset:-1px;box-shadow:0 0 14px #d9b96a66}}
  .char-half{{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;
    min-height:0;height:100%;padding:2px 0;border:none;border-radius:0;font-size:8px;font-weight:900;
    letter-spacing:.02em;color:#fff;text-shadow:0 1px 2px #000;cursor:pointer;
    filter:saturate(.62) brightness(.78);transition:filter .15s}}
  .char-half svg{{width:20px;height:20px;flex:none}}
  .char-half.active{{filter:none;box-shadow:inset 0 0 0 2px #ffffff88,inset 0 -10px 18px #ffffff33}}
  .char-half.arc{{background:linear-gradient(160deg,#2b5fc7,#122a5e)}}
  .char-half.conj{{background:linear-gradient(160deg,#c73a2b,#5e1712)}}
  .char-half.steel-light{{background:linear-gradient(160deg,#c7d2dc,#66727e);color:#10161c;text-shadow:none}}
  .char-half.steel-dark{{background:linear-gradient(160deg,#59636e,#171b20)}}
  #btn-knight .char-half{{justify-content:center}}
  /* Gelo é só ativa: brilho azul discreto no ícone STEAL quando ligada. */
  #btn-knight.ice-on{{border-color:#7fd4ff;box-shadow:0 0 12px #7fd4ff88,inset 0 0 0 1px #7fd4ff66}}
  #btn-knight.ice-on .char-label{{border-color:#7fd4ff;color:#dff4ff}}
  .char-label{{position:absolute;left:50%;top:2px;transform:translateX(-50%);z-index:2;pointer-events:none;
    background:#000c;border:1px solid #c7d2dc88;border-radius:999px;padding:0 7px;
    font-size:9px;font-weight:900;line-height:14px;color:#eef4f8;white-space:nowrap}}
  .orbs{{display:flex;flex-direction:column;gap:4px;width:132px;flex:none}}
  .bar{{height:16px;background:#000a;border:1px solid #6e5126;border-radius:999px;overflow:hidden;position:relative}}
  .bar>div{{height:100%;transition:width .15s}}
  #hpbar{{background:linear-gradient(180deg,#e05252,#8e1f1f)}} #mpbar{{background:linear-gradient(180deg,#4aa3df,#1c4d75)}}
  .bar span{{position:absolute;inset:0;text-align:center;line-height:16px;font-weight:800;font-size:10.5px;
    text-shadow:0 1px 2px #000;color:#fff}}
  .target{{flex:1;min-width:0;display:grid;grid-template-columns:1fr auto auto;gap:4px;align-items:stretch}}
  #target-info{{font-size:11px;line-height:1.1;white-space:normal;overflow-wrap:break-word;min-width:0;font-weight:800;color:#ffd76b;background:#120c07d9;border:1px solid #8a6428;
    border-radius:8px;padding:3px 7px;display:flex;align-items:center;height:32px;overflow:hidden}}
  .target button{{height:32px;min-height:32px;font-size:10.5px;padding:3px 6px;white-space:nowrap;background:#120c07d9}}
  #btn-menu{{flex:none;height:32px;min-height:32px;padding:3px 12px;font-size:12px;background:#2a1a0ce6;border-color:#d9b96a;color:#ffd76b}}
  #msg{{position:absolute;left:50%;transform:translateX(-50%);bottom:6px;max-width:94%;z-index:5;pointer-events:none;
    overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;font-weight:700;color:#ffe9b8;font-size:11.5px;
    background:#000a;border-radius:999px;padding:3px 12px}}
  #msg:empty{{display:none}}
  /* ONLINE: indicador discreto + chat (Enter ou botão no celular) */
  #online-status{{position:absolute;left:6px;bottom:6px;z-index:6;pointer-events:none;
    font-size:10.5px;font-weight:800;color:#cdb98f;background:#000a;border:1px solid #6e5126;
    border-radius:999px;padding:3px 9px}}
  #online-status.on{{color:#9fe8a8;border-color:#3f7a4a}}
  #btn-chat{{position:absolute;right:6px;bottom:6px;z-index:6;height:32px;min-height:32px;
    padding:3px 12px;font-size:12px;background:#2a1a0ce6;border-color:#d9b96a;color:#ffd76b}}
  #chat-bar{{display:none;position:fixed;left:8px;right:8px;z-index:60;max-width:560px;margin:0 auto;
    bottom:calc(118px + env(safe-area-inset-bottom));background:#17100af5;border:1px solid #d9b96a;
    border-radius:12px;padding:8px;gap:6px;box-shadow:0 18px 50px #000d}}
  #chat-bar.open{{display:flex}}
  #chat-input{{flex:1;min-width:0;height:40px;border-radius:9px;border:1px solid #8a6428;
    background:#0d0906;color:#ffe9b8;font-size:15px;padding:4px 10px;outline:none}}
  #btn-chat-send{{height:40px;min-height:40px;padding:3px 14px;font-size:13px}}
  .online-row{{display:grid;grid-template-columns:1fr auto;gap:6px}}
  .online-row input{{min-width:0;height:38px;border-radius:9px;border:1px solid #8a6428;
    background:#0d0906;color:#ffe9b8;font-size:14px;padding:4px 10px;outline:none}}
  .online-row button{{height:38px;min-height:38px;font-size:12px;padding:2px 10px}}
  #online-room-label{{font-size:12px;font-weight:800;color:#9fe8a8}}
  /* MENU PRÓPRIO: weapon do knight/ajustes/info (vocação e estilo
     ficam na barra superior). Fechado não ocupa a tela; aberto é painel
     no topo, com rolagem própria. */
  #menu-panel{{display:none;position:fixed;top:8px;left:8px;right:8px;max-width:560px;margin:0 auto;z-index:30;
    max-height:calc(100dvh - 124px);overflow-y:auto;background:#17100af5;border:1px solid #8a6428;border-radius:12px;
    padding:10px;box-shadow:0 18px 50px #000d}}
  #menu-panel.open{{display:flex;flex-direction:column;gap:8px}}
  .menu-head{{display:flex;justify-content:space-between;align-items:center;font-weight:900;color:#ffd76b;font-size:14px}}
  #btn-menu-close{{height:32px;min-height:32px;padding:3px 12px;font-size:12px}}
  .menu-label{{font-size:10.5px;font-weight:800;letter-spacing:.08em;color:#cdb98f;text-transform:uppercase}}
  .settings{{display:none;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;align-items:start}}
  .settings.open{{display:grid}}
  .controls{{display:grid;grid-template-columns:1fr 1fr;gap:6px}}
  .controls button{{height:38px;min-height:38px;max-height:38px;font-size:12px;padding:2px 6px;background:#241809;border-color:#8a6428;color:#ffe9b8}}
  .settings button{{height:38px;min-height:38px;max-height:38px;font-size:10.5px;line-height:1.15;padding:2px 3px;
    white-space:normal;overflow:hidden}}
  @media (max-width:480px){{
    .settings{{grid-template-columns:minmax(0,1.25fr) minmax(0,1.1fr) minmax(0,1fr) minmax(0,.95fr);gap:4px}}
    .settings button{{font-size:9.5px;line-height:1.1;padding:2px 1px}}
    .char-icon{{width:min(148px,44vw);height:46px;min-height:46px;max-height:46px}} .char-half svg{{width:18px;height:18px}}
    .orbs{{width:88px}} .bar span{{font-size:9.5px}}
    .hud-top{{gap:5px}}
    #target-info{{font-size:10px;line-height:1.05;padding:2px 5px}}
    .target{{gap:3px}} .target button{{font-size:10px;padding:3px 4px}}
    #btn-menu{{padding:3px 8px}}
  }}
  @media (max-width:340px){{ .settings button{{font-size:8.8px}} }}
  #knight-controls{{display:none;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}}
  #knight-controls button{{height:38px;min-height:38px;max-height:38px;font-size:11px;line-height:1.1;
    padding:2px 1px;background:#232a31;border-color:#66727e;color:#e8edf2;white-space:nowrap;overflow:hidden}}
  #knight-controls button.active{{outline:2px solid #c7d2dc;outline-offset:-2px;color:#fff}}
  #btn-exhaust,#btn-quality,#btn-shake,#btn-light{{border-color:#8a6428;background:#2a1a0c}}
  #btn-light.active{{outline:3px solid #7dff8a;color:#7dff8a}}
  #btn-exhaust.active{{outline:3px solid #7dff8a;color:#7dff8a}}
  #path-info{{text-align:center;font-size:11px;line-height:1.3;white-space:pre-line;color:#ffd76b;font-weight:700}}
  body.knight #path-info{{color:#d7e3ee}}
  /* HUD DE MAGIAS (dock): abas compactas + grade 4 colunas de botões grandes
     de polegar, cooldown varrendo o botão. padding-bottom generoso: tudo
     ACIMA da barra inferior do Muse/Instagram/WhatsApp. */
  #dock{{position:fixed;left:0;right:0;bottom:0;z-index:10;background:#120c07f2;
    border-top:1px solid #43301a;padding:6px 8px calc(104px + env(safe-area-inset-bottom))}}
  #dock-inner{{width:min(100%,720px);margin:0 auto;display:flex;flex-direction:column;gap:4px}}
  #tabs{{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}}
  #tabs button{{height:28px;min-height:28px;font-size:12px;background:#2a1a0c;padding:2px}}
  #tabs button.active{{background:#3a2812;outline:1px solid #d9b96a;outline-offset:-1px;color:#ffd76b}}
  .spells{{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}}
  button{{min-height:44px;border-radius:9px;border:1px solid #6e5126;background:#241809;color:#ffe9b8;
    font-size:14px;font-weight:800;padding:5px;cursor:pointer;position:relative;overflow:hidden}}
  button:active{{background:#5a3d1e}}
  button small{{display:block;font-weight:600;font-size:10.5px;opacity:.8;position:relative;z-index:1}}
  .spell-btn{{height:68px;min-height:68px;max-height:68px;font-size:11.5px;line-height:1.12;padding:4px 3px;
    border-radius:12px;background:linear-gradient(180deg,#2e1f0e,#1c1207)}}
  .spell-btn small{{font-size:8.5px;line-height:1.1;margin-top:2px}}
  .spell-btn .cd-sweep{{position:absolute;left:0;right:0;top:0;height:0;background:#000a;z-index:0;
    pointer-events:none;transition:height .08s linear}}
  .spell-btn.on-cd{{color:#9c8a68}}

  /* SELECT OUTFIT (Tibia original): preview, rotação, addons, cores */
  #longpress-ring{{display:none;position:fixed;width:52px;height:52px;border-radius:50%;z-index:40;
    pointer-events:none;-webkit-mask:radial-gradient(circle,transparent 58%,#000 60%);
    mask:radial-gradient(circle,transparent 58%,#000 60%)}}
  #outfit-panel{{display:none;position:fixed;inset:8px;max-width:520px;margin:0 auto;z-index:50;
    max-height:calc(100dvh - 124px);overflow-y:auto;background:#3c3c40f8;border:2px solid #19191c;
    border-radius:8px;padding:10px;box-shadow:0 18px 50px #000d;color:#e8e8ea}}
  #outfit-panel.open{{display:flex;flex-direction:column;gap:8px}}
  .outfit-title{{text-align:center;font-weight:900;font-size:15px;color:#fff}}
  .outfit-cols{{display:grid;grid-template-columns:128px 1fr;gap:10px}}
  @media (max-width:400px){{ .outfit-cols{{grid-template-columns:112px 1fr}} }}
  .outfit-checks{{display:flex;flex-direction:column;gap:5px;font-size:12px}}
  .outfit-checks label{{display:flex;gap:6px;align-items:center;background:#2c2c30;border:1px solid #555;
    border-radius:4px;padding:5px 6px;cursor:pointer}}
  .outfit-checks input{{width:16px;height:16px;flex:none}}
  .outfit-checks label span{{min-width:0;overflow-wrap:anywhere}}
  .outfit-sex{{display:none;gap:5px;align-items:center;min-width:0}}
  .outfit-sex>span{{flex:none;font-size:12px}}
  .outfit-sex button{{flex:1;min-width:0;height:30px;min-height:30px;padding:2px 1px;
    font-size:11.5px;background:#2c2c30;border-color:#666;color:#ddd;white-space:nowrap;overflow:hidden}}
  .outfit-sex button.active{{background:#55565c;color:#fff;outline:1px solid #fff;outline-offset:-1px}}
  .outfit-preview-wrap{{position:relative}}
  #outfit-preview{{width:100%;aspect-ratio:1;display:block;border:2px solid #19191c;background:#8d8d94}}
  .outfit-rot{{position:absolute;bottom:4px;width:34px;height:30px;min-height:30px;font-size:15px;
    background:#2c2c30cc;border-color:#777;color:#fff;padding:0}}
  #outfit-rot-left{{left:4px}} #outfit-rot-right{{right:4px}}
  .outfit-selector{{display:grid;grid-template-columns:36px 1fr 36px;gap:5px;align-items:center}}
  .outfit-selector button{{height:34px;min-height:34px;background:#2c2c30;border-color:#777;color:#fff}}
  .outfit-name{{text-align:center;font-weight:800;font-size:13px;background:#2c2c30;border:1px solid #555;
    border-radius:4px;padding:7px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}
  .outfit-elements{{display:flex;flex-wrap:wrap;gap:4px;align-items:center}}
  .outfit-elements .menu-label{{flex:none}}
  .outfit-element{{height:28px;min-height:28px;padding:2px 9px;font-size:11px;
    background:#2c2c30;border-color:#666;color:#ddd;border-radius:999px}}
  .outfit-element.active{{background:#55565c;color:#fff;outline:1px solid #fff;outline-offset:-1px}}
  .outfit-tabs{{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}}
  .outfit-tabs button{{height:30px;min-height:30px;font-size:11px;background:#2c2c30;border-color:#666;color:#ddd}}
  .outfit-tabs button.active{{background:#55565c;color:#fff;outline:1px solid #fff;outline-offset:-1px}}
  #outfit-colors{{display:grid;grid-template-columns:repeat(19,1fr);gap:2px}}
  .outfit-swatch{{height:16px;min-height:16px;padding:0;border-radius:2px;border:1px solid #222}}
  .outfit-swatch.sel{{outline:2px solid #fff;outline-offset:-1px}}
  .outfit-actions{{display:grid;grid-template-columns:1fr 1fr;gap:8px}}
  .outfit-actions button{{height:40px;min-height:40px;background:#2c2c30;border-color:#888;color:#fff}}
  .outfit-note{{font-size:10.5px;color:#c9c9cf;text-align:center}}
  @media (orientation:landscape) and (max-height:500px){{
    #stage{{width:min(calc(100vw - 308px),calc((100dvh - 4px) * var(--view-w) / var(--view-h)));margin:0 auto 0 0}}
    #dock{{left:auto;width:300px;border-left:2px solid #5a3d1e;border-top:none;
      top:0;display:flex;align-items:flex-end;padding-bottom:calc(14px + env(safe-area-inset-bottom))}}
    .spells{{grid-template-columns:1fr 1fr}}
    .spell-btn{{height:56px;min-height:56px;max-height:56px}}
  }}
</style>
</head>
<body>
<div id="wrap">
  <div id="stage">
    <canvas id="game" width="960" height="704"></canvas><canvas id="bloom" width="480" height="352"></canvas>
    <div class="hud-top">
      <div class="hud-row">
        <div class="orbs">
          <div class="bar"><div id="hpbar"></div><span id="hptext"></span></div>
          <div class="bar"><div id="mpbar"></div><span id="mptext"></span></div>
        </div>
        <div class="target">
          <div id="target-info">Sem alvo travado</div>
          <button id="btn-cycle" title="Trocar alvo">Alvo</button>
          <button id="btn-unlock" title="Destravar alvo">Soltar</button>
        </div>
        <button id="btn-menu" aria-expanded="false">Menu</button>
      </div>
      <div class="char-bar" role="group" aria-label="Seleção de personagem">
        <div class="char-icon" id="char-mage">
          <button class="char-half arc" id="btn-arc" title="Arcanista" aria-label="Arcanista"><svg viewBox="0 0 24 24" fill="none" stroke="#eaf2ff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2z"/><path d="M12 6v14"/></svg><span>ARCANISTA</span></button>
          <button class="char-half conj" id="btn-conj" title="Conjurador" aria-label="Conjurador"><svg viewBox="0 0 24 24" fill="none" stroke="#ffe9e0" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="15" cy="6" r="3.2"/><path d="M13.2 8.6 6 21"/><path d="M19.5 2.5v2M21.5 6h-2M18.8 10l1.4 1.4"/></svg><span>CONJURADOR</span></button>
        </div>
        <button class="char-icon" id="btn-paladin" title="Paladin" aria-label="Paladin" style="width:74px"><span class="char-half" style="background:linear-gradient(160deg,#f3e5c3,#b8860b);color:#241809"><svg viewBox="0 0 24 24" fill="none" stroke="#241809" stroke-width="1.8" stroke-linecap="round"><path d="M6 3c6 3 6 15 0 18M6 3v18M6 12h13M15 8l4 4-4 4"/></svg><span>PALADIN</span></span></button>
        <button class="char-icon" id="btn-knight" title="Knight STEAL — toque alterna o estilo" aria-label="Knight STEAL, toque alterna o estilo">
          <span class="char-half steel-light" id="knight-half-steel-light"><svg viewBox="0 0 24 24" fill="none" stroke="#10161c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19 16.5 7.5M14 4l6 6-3.5.5L14 8zM4 16l4 4M7.5 13.5l3 3"/></svg></span>
          <span class="char-half steel-dark" id="knight-half-steel-dark"><svg viewBox="0 0 24 24" fill="none" stroke="#e8edf2" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 2.5V12c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V5.5z"/><path d="M12 3v18"/></svg></span>
          <span class="char-label" id="knight-style-label">STEAL · Guardian</span>
        </button>
      </div>
    </div>
    <div id="msg"></div>
    <div id="online-status">○ 1/4 online</div>
    <button id="btn-chat" title="Chat (Enter)">Chat</button>
  </div>
</div>
<div id="menu-panel" role="dialog" aria-label="Menu do protótipo">
  <div class="menu-head"><span>Menu</span><button id="btn-menu-close">Fechar</button></div>
  <div class="menu-label" id="knight-menu-label">Knight · weapon skill</div>
  <div id="knight-controls">
    <button id="btn-weapon-sword">Sword · crítico</button>
    <button id="btn-weapon-axe">Axe · sangra</button>
    <button id="btn-weapon-club">Club · fratura</button>
  </div>
  <div id="path-info"></div>
  <div class="menu-label">Online · sala com até 4 jogadores</div>
  <div id="online-room-label">Sala: …</div>
  <div class="online-row">
    <input id="online-name" maxlength="16" placeholder="Seu nome" aria-label="Seu nome">
    <button id="btn-copy-room">Copiar link da sala</button>
  </div>
  <div class="online-row">
    <input id="online-join-code" maxlength="24" placeholder="Código de outra sala" aria-label="Código de outra sala">
    <button id="btn-join-room">Entrar</button>
  </div>
  <div class="controls">
    <button id="btn-new-room">Criar nova sala</button>
  </div>
  <label class="menu-label" for="area-map">Mapa · reinicia a sessão</label>
  <select id="area-map" style="width:100%;padding:9px;background:#281c12;color:#ffe3ac;border:1px solid #936731;border-radius:6px;font-size:16px">
    <option value="">Cave original</option>
    <option value="clusterA_z8">Galeria A · Z8</option>
    <option value="clusterA_z9">Galeria A · Z9</option>
    <option value="clusterB_z8">Galeria B · Z8</option>
    <option value="forest_z7">Floresta Styller · dia</option>
  </select>
  <div class="menu-label">Teste e ajustes</div>
  <div class="controls">
    <button id="btn-settings" aria-expanded="false">Ajustes</button>
    <button id="btn-vfx-gallery">Galeria de magias</button>
  </div>
  <div class="settings" id="settings-panel">
    <button id="btn-exhaust">Exaustão: ON</button>
    <button id="btn-quality">Brilho: ALTO</button>
    <button id="btn-shake">Shake: ON</button>
    <button id="btn-light">Luz: ON</button>
  </div>
</div>

<div id="vfx-gallery" hidden style="position:fixed;z-index:30;bottom:128px;left:50%;transform:translateX(-50%);width:min(95vw,480px);background:#231b18ef;border:1px solid #ac8b58;padding:8px;border-radius:9px">
  <select id="vfx-spell" aria-label="Magia para visualizar" style="width:100%;padding:8px;background:#292117;color:#ffe6b5;font-size:16px"></select>
  <div class="controls"><button id="btn-vfx-play">Reproduzir</button><button id="btn-vfx-repeat">Repetir: OFF</button><button id="btn-vfx-close">Fechar</button></div>
</div>
<div id="longpress-ring"></div>
<div id="outfit-panel" role="dialog" aria-label="Select Outfit">
  <div class="outfit-title">Select Outfit</div>
  <div class="outfit-cols">
    <div class="outfit-checks">
      <div class="menu-label">Preview:</div>
      <label><input type="checkbox" id="outfit-movement"> Movement</label>
      <label><input type="checkbox" id="outfit-show" checked> Show Outfit</label>
      <label><input type="checkbox" id="outfit-floor" checked> Show Floor</label>
      <div class="menu-label">Filter:</div>
      <label><input type="checkbox" id="outfit-only-mine"> Only my Outfits</label>
      <label><input type="checkbox" id="outfit-only-mounts"> Only my Mounts</label>
      <div class="menu-label">Configure:</div>
      <label><input type="checkbox" id="outfit-addon1"> <span id="outfit-addon1-label">Addon 1</span></label>
      <label><input type="checkbox" id="outfit-addon2"> <span id="outfit-addon2-label">Addon 2</span></label>
      <label id="outfit-addon3-row" style="display:none"><input type="checkbox" id="outfit-addon3"> <span id="outfit-addon3-label">Addon 3</span></label>
      <div class="outfit-sex" id="outfit-sex-row">
        <span>Sexo:</span>
        <button type="button" id="outfit-sex-m" aria-pressed="true">♂ Masc</button>
        <button type="button" id="outfit-sex-f" aria-pressed="false">♀ Fem</button>
      </div>
      <label><input type="checkbox" id="outfit-mount" disabled> Mount</label>
    </div>
    <div>
      <div class="outfit-preview-wrap">
        <canvas id="outfit-preview" width="256" height="256"></canvas>
        <button class="outfit-rot" id="outfit-rot-left" aria-label="Girar para a esquerda">↩</button>
        <button class="outfit-rot" id="outfit-rot-right" aria-label="Girar para a direita">↪</button>
      </div>
      <div class="outfit-selector" style="margin-top:6px">
        <button id="outfit-prev" aria-label="Outfit anterior">◀</button>
        <div class="outfit-name" id="outfit-name">Outfit</div>
        <button id="outfit-next" aria-label="Próximo outfit">▶</button>
      </div>
      <div class="outfit-selector" style="margin-top:5px">
        <button id="outfit-mount-prev" disabled aria-label="Mount anterior">◀</button>
        <div class="outfit-name" style="font-size:11px;white-space:normal;line-height:1.15" title="Sem mount no protótipo">None (sem mount)</div>
        <button id="outfit-mount-next" disabled aria-label="Próxima mount">▶</button>
      </div>
    </div>
  </div>
  <div class="outfit-elements" id="outfit-elements" role="group" aria-label="Skin por elemento"><span class="menu-label">Elemento:</span></div>
  <div class="outfit-tabs">
    <button id="outfit-tab-head">Head</button>
    <button id="outfit-tab-primary">Primary</button>
    <button id="outfit-tab-secondary">Secondary</button>
    <button id="outfit-tab-detail">Detail</button>
  </div>
  <div id="outfit-colors"></div>
  <div class="outfit-actions">
    <button id="outfit-ok">Ok</button>
    <button id="outfit-cancel">Cancel</button>
  </div>
  <div class="outfit-note">Segure o clique/toque no personagem para abrir esta tela. Chip de elemento aplica a paleta da skin; cores continuam livres nas abas.</div>
</div>
<div id="chat-bar" role="dialog" aria-label="Chat">
  <input id="chat-input" maxlength="120" placeholder="Falar… (Enter envia, Esc cancela)" aria-label="Mensagem de chat">
  <button id="btn-chat-send">Enviar</button>
</div>
<div id="dock"><div id="dock-inner">
  <div id="tabs"></div>
  <div class="spells" id="spells"></div>
</div></div>
<script>
window.MAP_DATA = {map_data};
window.SPELL_CINEMATIC_ATLAS = "data:image/webp;base64,{cinematic_atlas}";
window.SPELL_CINEMATIC_RECTS = {cinematic_rects};
window.AREA_MAPS = {build_areas()};
window.SHEET_DATA_URI = "data:image/png;base64,{sheet_b64}";
window.VOC_SHEET_DATA_URI = "data:image/png;base64,{voc_b64}";
window.VOC_SPRITES = {voc_meta};
window.MOB_SHEET_DATA_URI = "data:image/png;base64,{mob_b64}";
</script>
<script>
{pixelfx_js}
</script>
<script>
{forest_js}
{cinematic_js}
</script>
<script>
{game_js}
</script>
</body>
</html>
"""
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'index.html')
os.makedirs(os.path.dirname(out), exist_ok=True)
open(out, 'w').write(html)
print(out, len(html), 'bytes', 'pixelfx bundle:', len(pixelfx_js))
