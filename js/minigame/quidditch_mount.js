'use strict';
/* quidditch_mount.js — 퀴디치 미니게임을 본편 위에 DOM 오버레이(Shadow DOM)로 올린다.
 *  사용: QuidditchGame.open({ onDone(win) })  / QuidditchGame.close()
 *  데이터: assets/json/quidditch.json  (엔진: js/minigame/quidditch_core.js)
 */
(function (global) {
  const CSS = String.raw`:host{display:none;position:fixed;inset:0;z-index:2147483000;background:#030806}


*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
:host{height:100%;background:#030806;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif;color:#e8f2ec}
#app{position:relative;width:100%;max-width:480px;height:100vh;height:100dvh;margin:0 auto;overflow:hidden;background:#07120d}
.screen{position:absolute;inset:0;display:none;flex-direction:column}
.screen.active{display:flex}
#fader{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .45s ease;z-index:100}
#fader.on{opacity:1;pointer-events:all}

/* ---------- 선택 화면 ---------- */
.sel-top{height:52%;padding:8px 8px 4px;position:relative}
.pitch{position:relative;width:100%;height:100%;border-radius:16px;overflow:hidden;
  background:#0a2016 url("assets/image/ui/quidditch/quidditch_pitch_lineup.webp") center/cover no-repeat;
  border:1.5px solid #8a6b2c;box-shadow:inset 0 0 46px rgba(0,0,0,.5),0 2px 14px rgba(0,0,0,.55)}
.pitch::after{content:'';position:absolute;inset:0;pointer-events:none;border-radius:15px;
  box-shadow:inset 0 0 58px rgba(0,0,0,.42);background:radial-gradient(ellipse at 50% 45%,transparent 55%,rgba(0,0,0,.32) 100%)}
.pitch .dir{position:absolute;right:9px;top:50%;transform:translateY(-50%);font-size:10px;font-weight:700;opacity:.8;writing-mode:vertical-rl;color:#f3e2b4;text-shadow:0 1px 3px #000;letter-spacing:1px}
.slot{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;width:88px;cursor:pointer;z-index:2}
.ring{width:54px;height:54px;border-radius:50%;background:rgba(4,18,12,.72);border:2px dashed rgba(243,215,150,.75);display:flex;align-items:center;justify-content:center;position:relative;transition:transform .15s;box-shadow:0 2px 8px rgba(0,0,0,.45)}
.ring .ri{width:30px;height:30px}
.ring .rf{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:50%;object-fit:cover;object-position:50% 22%;display:none;pointer-events:none}
.slot.filled .ring .ri{display:none}
.slot.filled .ring .rf{display:block}
.slot:active .ring{transform:scale(.92)}
.slot.filled .ring{border:2.5px solid #e8c16a;background:radial-gradient(circle at 35% 30%,#2f8f5f,#0f4a2d 60%,#072417);box-shadow:0 0 0 2px rgba(0,0,0,.35),0 2px 9px rgba(0,0,0,.55)}
.slot.sel .ring{border:2.5px solid #ffe6a3;box-shadow:0 0 0 4px rgba(255,214,120,.3),0 0 20px #ffd56a;animation:pulse 1s infinite}
@keyframes pulse{50%{transform:scale(1.08)}}
.num{position:absolute;top:-5px;left:-5px;width:21px;height:21px;border-radius:50%;background:#17130a;border:1.5px solid #e8c16a;color:#ffe9b0;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,.6)}
.sname{display:flex;align-items:center;gap:4px;margin-top:4px;font-size:10.5px;font-weight:800;white-space:nowrap;background:rgba(4,12,8,.72);padding:2px 8px;border-radius:9px;border:1px solid rgba(232,193,106,.35);text-shadow:0 1px 2px #000;color:#f6efdc;line-height:1.3}
.slot.filled .sname{background:rgba(8,36,22,.92);color:#fff;border-color:rgba(232,193,106,.6)}
.sname .rl{font-size:8.5px;font-weight:700;color:#f3d999;letter-spacing:0}
.sname .rl:empty{display:none}

.sel-bot{height:48%;display:flex;flex-direction:column;background:linear-gradient(#0c2017,#050d09);border-top:1px solid #1f4a33}
.sel-head{display:flex;align-items:center;justify-content:space-between;padding:8px 14px 2px;gap:8px}
#hint{font-size:13px;font-weight:700;color:#e2f4e8;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* ---------- 본 게임 버튼 에셋(btn_long / btn_text / btn_dialog / modal_close) ---------- */
.gbtn{position:relative;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;margin:0;padding:0;background-color:transparent;border-style:solid;border-color:transparent;border-width:0;cursor:pointer;font-family:"Cinzel","Trajan Pro","Noto Serif KR","Noto Sans KR",serif;font-weight:700;line-height:1;letter-spacing:.4px;white-space:nowrap;-webkit-tap-highlight-color:transparent;touch-action:manipulation;user-select:none;outline:none}
.gbtn .lbl{display:block;pointer-events:none;background:linear-gradient(180deg,#fff3c4 0%,#f4d070 34%,#c99a3a 70%,#6e4a16 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.8));padding:0 2px 1px}
.gbtn:focus-visible{outline:2px solid rgba(244,208,112,.75);outline-offset:2px}
.gbtn:active:not(:disabled){transform:scale(.985)}
.gbtn:disabled{cursor:default}
/* 긴 버튼: btn_long 512×128 — 9-slice(border-image)로 폭이 달라져도 모서리 장식이 찌그러지지 않는다 */
.btn-long{border-width:12px;border-image-source:url("assets/image/ui/btn_long.webp");border-image-slice:26 fill;border-image-width:12px;border-image-repeat:stretch}
.btn-long:active:not(:disabled){border-image-source:url("assets/image/ui/btn_long_push.webp");transform:scale(.985)}
.btn-long:disabled{border-image-source:url("assets/image/ui/btn_long.webp");filter:grayscale(.55) brightness(.68);opacity:.82}
.btn-long:disabled .lbl{background:none;-webkit-text-fill-color:#9fb2a6;color:#9fb2a6;filter:none}
/* 텍스트 버튼: btn_text 262×128 */
.btn-text{border-width:9px;border-image-source:url("assets/image/ui/btn_text.webp");border-image-slice:26 fill;border-image-width:9px;border-image-repeat:stretch}
.btn-text:active:not(:disabled){border-image-source:url("assets/image/ui/btn_text_push.webp")}
/* 대화형 버튼: btn_dialog 1048×96 (좌우가 흐려지는 검은 띠 + 금색 텍스트) */
.btn-dialog{background:url("assets/image/ui/btn_dialog.webp") center/100% 100% no-repeat;border-radius:10px}
.btn-dialog:active:not(:disabled){background-image:url("assets/image/ui/btn_dialog_push.webp");filter:brightness(1.06)}
/* 닫기 버튼: modal_close 64×64 */
.btn-close{width:30px;height:30px;flex:0 0 auto;border:none;border-radius:4px;background:url("assets/image/ui/modal_close.webp") center/100% 100% no-repeat;padding:0;cursor:pointer;font-size:0;line-height:0;color:transparent;overflow:hidden;-webkit-tap-highlight-color:transparent;transition:transform .08s ease,filter .1s ease}
.btn-close:active{transform:scale(.9);filter:brightness(1.25)}
.btn-s{flex:0 0 auto;width:92px;height:42px;font-size:12.5px;letter-spacing:0}
#cards{flex:1;min-height:0;display:flex;align-items:center;gap:10px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;padding:4px 16px 6px;-webkit-overflow-scrolling:touch;scrollbar-width:none}
#cards::-webkit-scrollbar{display:none}
.pcard{flex:0 0 44%;aspect-ratio:4/5;max-height:100%;scroll-snap-align:center;border-radius:12px;position:relative;cursor:pointer;
  background:#0a1a12 url("assets/image/ui/quidditch/card_house_S.webp") center/100% 100% no-repeat;
  display:flex;flex-direction:column;align-items:center;justify-content:center;padding:14px 24px 16px;gap:4px;transition:transform .12s,filter .2s;box-shadow:0 3px 10px rgba(0,0,0,.5)}
.pcard:active{transform:scale(.96)}
.pcard.assigned{filter:brightness(.76) saturate(.82)}
.pc-face{flex:0 0 auto;width:64px;height:64px;border-radius:50%;overflow:hidden;border:2px solid #e8c16a;background:#0a1a12;position:relative;box-shadow:0 2px 8px rgba(0,0,0,.55)}
.pc-face .pc-pic{width:100%;height:100%;object-fit:cover;object-position:50% 20%;display:block}
.pc-face .pc-pic.noimg{display:none}
.pc-face .pc-ri{position:absolute;right:0;bottom:0;width:19px;height:19px;border-radius:50%;background:rgba(8,8,6,.88);border:1.5px solid #e8c16a;display:flex;align-items:center;justify-content:center;pointer-events:none}
.pc-face .pc-ri img{width:13px;height:13px;display:block}
.pc-name{font-size:13px;font-weight:900;color:#fff;line-height:1.15;text-align:center;word-break:keep-all;text-shadow:0 1px 3px #000}
.pc-top{width:100%;display:flex;align-items:center;gap:4px;font-size:9.5px;font-weight:700;color:#cdb98a;line-height:1.25;min-height:14px}
.pc-pref{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pc-slot{margin-left:auto;font-style:normal;background:linear-gradient(#f6d98b,#c99a3a);color:#241a05;border-radius:8px;padding:0 6px;font-size:9.5px;font-weight:900;line-height:1.45;box-shadow:0 1px 3px rgba(0,0,0,.5)}
.pc-slot:empty{display:none}
.pc-stats{width:100%;display:flex;flex-direction:column;gap:4px;margin-top:1px}
.st{display:flex;align-items:center;gap:4px;font-size:9.5px;color:#dfd4b8}
.st label{width:22px;color:#c9b98f;font-weight:700;flex:0 0 auto}
.st .bar{flex:1;height:6px;background:rgba(0,0,0,.55);border-radius:3px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}
.st .bar i{display:block;height:100%;border-radius:3px}
.st b{width:30px;text-align:right;font-size:9.5px;color:#f4ead2;flex:0 0 auto}
.sel-foot{display:flex;align-items:center;gap:10px;padding:8px 14px calc(10px + env(safe-area-inset-bottom))}
#startBtn{flex:1 1 auto;min-width:0;height:60px;font-size:17px;letter-spacing:1px}
#toast{position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);background:rgba(0,0,0,.85);padding:9px 16px;border-radius:12px;font-size:13px;opacity:0;pointer-events:none;transition:opacity .25s;z-index:60;white-space:nowrap}
#toast.on{opacity:1}

/* ---------- 경기 화면 ---------- */
.cardrow{display:flex;gap:4px;padding:5px;flex:0 0 auto;height:76px}
#myCards{padding-bottom:calc(5px + env(safe-area-inset-bottom));height:calc(76px + env(safe-area-inset-bottom))}
.mc{flex:1;min-width:0;position:relative;border-radius:8px;background-color:#0a1a12;background-position:center;background-size:100% 100%;background-repeat:no-repeat;
  display:flex;flex-direction:column;align-items:center;overflow:hidden;color:#fff}
.mc-num{position:absolute;top:2px;left:3px;font-size:9px;font-weight:900;z-index:2;color:#ffe9b0;background:rgba(0,0,0,.6);border-radius:5px;padding:0 2.5px;line-height:1.35;text-shadow:0 1px 2px #000}
.mc-face{position:relative;width:30px;height:30px;margin-top:9px;border-radius:8px;overflow:hidden;border:1.5px solid #e8c16a;background:#0a1a12;flex:0 0 auto;box-shadow:0 1px 4px rgba(0,0,0,.55)}
.mc-face .mc-pic{width:100%;height:100%;object-fit:cover;object-position:50% 20%;display:block}
.mc-face .mc-ri{position:absolute;right:0;bottom:0;width:12px;height:12px;background:rgba(0,0,0,.66);border-radius:50%;padding:1px;display:block}
.mc-face .mc-pic.noimg{display:none}
.mc-face.noface{width:22px;height:22px;margin-top:11px;border:none;background:transparent;box-shadow:none;overflow:visible}
.mc-face.noface .mc-ri{position:static;width:22px;height:22px;background:none;padding:0}
.mc-name{font-size:9.5px;font-weight:800;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:88%;padding:0 2px;margin-top:2px;color:#fff;text-shadow:0 1px 2px #000}
.mc-bar{position:absolute;left:7px;right:7px;bottom:5px;height:3px;background:rgba(0,0,0,.55);border-radius:2px;overflow:hidden}
.mc-bar i{display:block;height:100%;width:100%;background:#8dffbf}
.mc-ball{position:absolute;top:3px;right:3px;width:12px;height:12px;border-radius:50%;
  background:radial-gradient(circle at 35% 35%,#ffb3a6,#ff2a1a 60%,#a00);box-shadow:0 0 8px #ff4a2a;transform:scale(0);transition:transform .15s}
.mc.has .mc-ball{transform:scale(1)}
.mc.has{box-shadow:0 0 0 2px #ff5a3a,0 0 12px rgba(255,80,40,.8)}
.mc.stun img{opacity:.45}
.mc.stun .mc-bar i{background:#ff6b5b}
.mc::after{content:'';position:absolute;inset:0;background:#ff1a1a;opacity:0;pointer-events:none}
.mc.hit{animation:shake .65s}
.mc.hit::after{animation:redA .9s}
.mc.bump{animation:shake2 .35s}
.mc.bump::after{animation:orgA .45s}
@keyframes redA{0%{opacity:.95}35%{opacity:.75}100%{opacity:0}}
@keyframes orgA{0%{opacity:.45;background:#ffa040}100%{opacity:0;background:#ffa040}}
@keyframes shake{0%,100%{transform:none}10%{transform:translate(-3px,1px) rotate(-5deg)}20%{transform:translate(3px,-1px) rotate(5deg)}30%{transform:translate(-3px,0) rotate(-4deg)}40%{transform:translate(3px,1px) rotate(4deg)}50%{transform:translate(-2px,-1px) rotate(-3deg)}60%{transform:translate(2px,0) rotate(2deg)}70%{transform:translate(-1px,0) rotate(-1deg)}80%{transform:translate(1px,0)}}
@keyframes shake2{0%,100%{transform:none}25%{transform:translate(-2px,0)}50%{transform:translate(2px,0)}75%{transform:translate(-1px,0)}}

#scorebar{flex:0 0 auto;height:34px;display:flex;align-items:center;justify-content:space-between;padding:0 8px;background:linear-gradient(90deg,#0d3b24,#0a0f0c 50%,var(--oppdk,#3a0e0b));font-weight:800;font-size:13px;gap:6px}
.sbt{display:flex;align-items:center;gap:6px;flex:1}
.sbt.opp{justify-content:flex-end}
.sbt b{font-size:18px;min-width:30px;text-align:center}
.sbt .dot{width:9px;height:9px;border-radius:50%}
#clock{font-variant-numeric:tabular-nums;font-size:12px;opacity:.85;min-width:42px;text-align:center}
#snInd{color:#ffd84a;font-size:14px;opacity:.2;transition:opacity .3s;text-shadow:0 0 8px #ffd84a}
#snInd.on{opacity:1;animation:pulse .6s infinite}
#fieldWrap{flex:1;min-height:0;position:relative;background:#06100b}
#cv{position:absolute;inset:0;width:100%;height:100%;display:block}
#result{position:absolute;inset:0;background:rgba(0,0,0,.68);display:none;flex-direction:column;align-items:center;justify-content:center;gap:12px;z-index:20}
#result.on{display:flex;animation:fadeIn .5s}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
#resTitle{font-size:40px;font-weight:900;text-shadow:0 0 20px rgba(80,255,160,.6)}
#resScore{font-size:20px;font-weight:800}
#resSub{font-size:13px;opacity:.8}
.rbtns{display:flex;flex-direction:column;align-items:center;gap:9px;margin-top:10px;width:100%}
.rbtns button{width:min(330px,84vw);height:46px;font-size:15.5px;letter-spacing:.5px}
#backBtn{order:1}
#seriesQuitBtn{order:2}

/* ---------- 하단 버튼 ---------- */
/* 선수 배치 화면의 기권 버튼도 경기 시작 버튼과 높이 60px 로 동일하게 맞춘다 */
.ks-exit{flex:0 0 auto;width:92px;height:60px;font-size:12.5px;letter-spacing:0}

/* ---------- 전투불능(다운) 상태 카드: 어둡게 + 회복 게이지가 천천히 차오름 ---------- */
.mc.down img{opacity:.3;filter:grayscale(1)}
.mc.down{filter:brightness(.62) saturate(.55)}
.mc.down .mc-bar{height:5px;bottom:4px;background:rgba(0,0,0,.72);box-shadow:inset 0 0 0 1px rgba(255,179,91,.4),0 0 6px rgba(255,150,60,.35)}
.mc.down .mc-bar i{background:linear-gradient(90deg,#ff7a1a,#ffb347);transition:width .12s linear;animation:recGlow 1.1s ease-in-out infinite}
.mc.down .mc-bar::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.26),transparent);transform:translateX(-100%);animation:recSweep 1.6s linear infinite;pointer-events:none}
.mc.down::before{content:none;display:none}
.mc-rec{position:absolute;left:0;right:0;bottom:12px;display:none;justify-content:center;font-size:8.5px;font-weight:900;letter-spacing:.2px;color:#ffd08a;text-shadow:0 1px 3px #000;font-variant-numeric:tabular-nums;z-index:2}
.mc.down .mc-rec{display:flex}
.mc.down .mc-name{opacity:0}
@keyframes recGlow{0%,100%{filter:brightness(1)}50%{filter:brightness(1.35)}}
@keyframes recSweep{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}

/* ---------- 골 연출용 필드 페이드 ---------- */
#fader.goal{transition:opacity .45s ease}

`;
  const HTML = String.raw`
  <div id="app">

    <!-- 포지션 선택 -->
    <div id="select" class="screen active">
      <div class="sel-top">
        <div class="pitch" id="pitch">
          <div class="dir">▲ 공격 방향</div>
        </div>
      </div>
      <div class="sel-bot">
        <div class="sel-head">
          <div id="hint">경기장의 자리를 눌러 선택하세요</div>
          <button class="gbtn btn-text btn-s" id="autoBtn"><span class="lbl">자동 배치</span></button>
        </div>
        <div id="cards"></div>
        <div class="sel-foot"><button class="gbtn btn-text ks-exit" id="exitSelBtn"><span class="lbl">기권</span></button><button class="gbtn btn-long" id="startBtn" disabled><span class="lbl">경기 시작 ▶</span></button></div>
      </div>
      <div id="toast"></div>
    </div>

    <!-- 경기 -->
    <div id="match" class="screen">
      <div id="oppCards" class="cardrow"></div>
      <div id="scorebar">
        <button class="btn-close" id="exitBtn" aria-label="닫기">✕</button>
        <div class="sbt"><span class="dot" style="background:#1f9d5f"></span>슬리데린<b id="s0">0</b></div>
        <div id="clock">00:00</div><div id="snInd">✦</div>
        <div class="sbt opp"><b id="s1">0</b><span id="oppName">상대</span><span class="dot" id="oppDot"></span></div>
      </div>
      <div id="fieldWrap"><canvas id="cv"></canvas>
        <div id="result">
          <div id="resTitle">승리!</div>
          <div id="resScore">0 : 0</div>
          <div id="resSub"></div>
          <div class="rbtns"><button class="gbtn btn-dialog rbtn" id="backBtn"><span class="lbl">본편으로</span></button><button class="gbtn btn-dialog rbtn alt" id="seriesQuitBtn" style="display:none"><span class="lbl">기권</span></button></div>
        </div>
      </div>
      <div id="myCards" class="cardrow"></div>
    </div>

    <div id="fader"></div>
  </div>

`;

  let host = null, rootEl = null, booted = false, api = null, cfgCache = null;
  /* 결과는 getter(global.QuidditchGame.lastResult)에서도 읽어야 하므로 bootUI 밖 IIFE 스코프에 둔다 */
  let lastResult = null;
  /* 시리즈(3판 2선승) 상태 스냅샷 — 결과 화면 버튼 라벨/노출 제어용 */
  let seriesInfo = null;
  let finishCb = null, busy = false, pendingOpp = null, pendingBoost = 1;

  function ensureDom() {
    if (host) return;
    host = document.createElement('div');
    host.id = 'qdHost';
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:none';
    const sh = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    const st = document.createElement('style');
    st.textContent = CSS;
    const wrap = document.createElement('div');
    wrap.id = 'qdRoot';
    wrap.innerHTML = HTML;
    sh.appendChild(st); sh.appendChild(wrap);
    rootEl = wrap;
    /* 퀴디치 UI 버튼 클릭음 (모든 <button> 공통) */
    wrap.addEventListener('click', function (e) {
      try {
        var t = e.target;
        if (t && t.closest && t.closest('button') && global.GameAudio) global.GameAudio.playSfx('ui_click');
      } catch (err) {}
    });
    document.body.appendChild(host);
  }

  function loadCfg() {
    if (cfgCache) return Promise.resolve(cfgCache);
    return fetch('assets/json/quidditch.json', { cache: 'no-cache' })
      .then(r => r.json())
      .then(j => (cfgCache = j));
  }

  function bootUI(cfg) {
    const $ = s => rootEl.querySelector(s);
    const root = rootEl;
    const mkc = t => document.createElement(t);
    /* win === 'forfeit' → 현재 3판 2선승제 매치업 기권(패배) 신호를 그대로 넘긴다 — 시리즈 기권 패배 처리와 _quididch_result=0 은 fullmodal 이 맡는다 */
    const finish = win => {
      busy = false;
      const cb = finishCb;
      close();
      if (cb) cb(win === 'forfeit' ? 'forfeit' : win === null ? null : !!win);
    };

  const QD = global.GAME_QD;

  // QD.data는 init()에서 생성되므로 구조 분해보다 먼저 초기화해야 한다.
  QD.init(cfg, {
    fader(on) { const f = $('#fader'); if (f) f.classList.toggle('on', !!on); },
    onEnd(r) { showResult(r); },
  });
  const { ROLE_NAME, SLOT_ROLES, SLOT_POS, POOL, HOUSES } = QD.data;

  // 아이콘 생성
  const ICON = QD.makeIcons(() => mkc('canvas'));

  // 선수 얼굴 이미지 — assets/image/ui/quidditch/player_<id>.webp (256×256)
  const FACE_DIR = 'assets/image/ui/quidditch/';
  const faceOf = id => (id ? FACE_DIR + 'player_' + id + '.webp' : '');
  // 4기숙사 금장 카드 배경 — assets/image/ui/quidditch/card_house_{S,G,R,H}.webp
  const cardOf = hk => FACE_DIR + 'card_house_' + (hk || 'S') + '.webp';
  const shortOf = d => d.short || d.name.split(' ').pop();

  // ── 선택 화면 ──
  let lineup = [null, null, null, null, null, null, null], selSlot = null;
  const slotEls = [], pcardEls = [];

  function statRow(lb, v, pct, col, unit) {
    unit = unit || '';
    return `<div class="st"><label>${lb}</label><div class="bar"><i style="width:${Math.max(4, Math.min(100, pct))}%;background:${col}"></i></div><b>${v}${unit}</b></div>`;
  }
  /* 카리나도 일반 선수와 동일하게 선수 풀(POOL, id='karina')에 포함한다.
   * 본편 스탯(체력·지능·카리스마)에서 나오는 보정 계수를 그대로 카리나의 4행 능력치로 환산해 넣고,
   * 팀 보정 계산(QD.setKarina/computeBuff)은 cfg.karina 로 따로 유지한다 — 카리나가 벤치든 필드든 똑같이 적용. */
  function syncKarinaPool() {
    const k = cfg.karina || {};
    const b = QD.setKarina(+k.sta || 30, +k.int || 30, +k.cha || 30);
    const kp = POOL.find(p => p.id === 'karina');
    if (kp) {
      const sta = Math.max(1, Math.min(100, Math.round(+k.sta || 30)));
      let tr = 0;
      try { const G = global.GAME_DATA; if (G) tr = Math.max(0, Number(G.getVar('qd_trained')) || 0); } catch (e) {}
      const g = v => Math.max(1, Math.min(99, Math.round(v + tr * 0.8)));
      kp.spd = g(58 * b.move);
      kp.wgt = Math.round(45 + sta * 0.55);
      kp.stb = g(55 * b.staMax);
      kp.skl = g(62 * b.skill);
    }
    return b;
  }
  function buildSelect() {
    const pitch = $('#pitch');
    SLOT_ROLES.forEach((r, i) => {
      const el = mkc('div');
      el.className = 'slot';
      el.style.left = SLOT_POS[i][0] + '%';
      el.style.top = SLOT_POS[i][1] + '%';
      el.innerHTML = `<div class="ring"><img class="ri" src="${ICON[r]}"><img class="rf" alt=""><span class="num">${i + 1}</span></div><div class="sname"><span class="nm">${ROLE_NAME[r]}</span><span class="rl"></span></div>`;
      el.onclick = () => { selSlot = (selSlot === i) ? null : i; refreshSelect(); if (selSlot != null) focusRole(r); };
      pitch.appendChild(el); slotEls.push(el);
    });
    const wrap = $('#cards');
    POOL.forEach((d, i) => {
      const el = mkc('div');
      el.className = 'pcard';
      el.dataset.id = d.id || '';
      el.innerHTML = `<div class="pc-face">${d.id ? `<img class="pc-pic" src="${faceOf(d.id)}" alt="" onerror="this.classList.add('noimg')">` : ''}<span class="pc-ri"><img src="${ICON[d.pos]}" alt=""></span></div>
        <div class="pc-name">${d.name}</div>
        <div class="pc-top"><span class="pc-pref">적성 · ${ROLE_NAME[d.pos]}</span><em class="pc-slot"></em></div>
        <div class="pc-stats">
        ${statRow('속도', d.spd, (d.spd - 40) / 60 * 100, '#5ad1ff')}
        ${statRow('체급', d.wgt, (d.wgt - 45) / 75 * 100, '#ffb35a', 'kg')}
        ${statRow('안정', d.stb, d.stb, '#9dff8a')}
        ${statRow('기술', d.skl, d.skl, '#e59cff')}
        </div>`;
      el.onclick = () => pickCard(i);
      wrap.appendChild(el); pcardEls.push(el);
    });
    $('#autoBtn').onclick = autoFill;
    $('#startBtn').onclick = () => { if (lineup.every(v => v != null)) fadeTo(startMatch); };
    refreshSelect();
  }
  function focusRole(role) {
    const wrap = $('#cards');
    let idx = POOL.findIndex((d, i) => d.pos === role && lineup.indexOf(i) < 0);
    if (idx < 0) idx = POOL.findIndex(d => d.pos === role);
    const el = pcardEls[idx]; if (!el) return;
    wrap.scrollTo({ left: el.offsetLeft - (wrap.clientWidth - el.clientWidth) / 2, behavior: 'smooth' });
  }
  function pickCard(i) {
    if (selSlot == null) { toast('먼저 경기장의 자리를 눌러 선택하세요'); return; }
    const cur = lineup[selSlot];        // 이 자리에 원래 있던 선수
    const prev = lineup.indexOf(i);     // 누른 선수의 이전 자리
    if (prev === selSlot) { lineup[selSlot] = null; refreshSelect(); return; }
    const slotNo = selSlot + 1, slotRole = SLOT_ROLES[selSlot];
    /* 자유 포지션: 모든 선수를 모든 자리에. 다른 자리 선수를 누르면 서로 스왑 */
    if (prev >= 0) lineup[prev] = cur;
    lineup[selSlot] = i;
    toast(`${shortOf(POOL[i])} → ${slotNo}번 ${ROLE_NAME[slotRole]}`);
    let nx = null;
    for (let k = 1; k <= 7; k++) { const j = (selSlot + k) % 7; if (lineup[j] == null) { nx = j; break; } }
    selSlot = nx; refreshSelect(); if (nx != null) focusRole(SLOT_ROLES[nx]);
  }
  /* 자동 배치 — 포지션별 요구 능력치 가중합이 가장 높은 선수부터 채운다.
   *  추격꾼: 속도·기술 / 몰이꾼: 안정·체급 / 파수꾼: 기술·안정 / 수색꾼: 속도·기술 */
  const ROLE_W = {
    C: { spd: 0.45, skl: 0.35, stb: 0.20, wgt: 0.00 },
    B: { spd: 0.25, skl: 0.10, stb: 0.40, wgt: 0.25 },
    K: { spd: 0.20, skl: 0.50, stb: 0.30, wgt: 0.00 },
    S: { spd: 0.55, skl: 0.40, stb: 0.05, wgt: 0.00 },
  };
  function roleScore(d, role) {
    const w = ROLE_W[role] || ROLE_W.C;
    return d.spd * w.spd + d.skl * w.skl + d.stb * w.stb + d.wgt * w.wgt;
  }
  function autoFill() {
    const order = SLOT_ROLES.map((r, i) => ({ r, i }));
    order.sort((a, b) => (a.r === 'S' ? -1 : b.r === 'S' ? 1 : 0));
    SLOT_ROLES.forEach((r, s) => {
      if (lineup[s] != null) return;
      let best = -1, bs = -Infinity;
      POOL.forEach((d, i) => {
        if (lineup.indexOf(i) >= 0) return;
        const sc = roleScore(d, r);
        if (sc > bs) { bs = sc; best = i; }
      });
      if (best < 0) POOL.forEach((d, i) => { if (best < 0 && lineup.indexOf(i) < 0) best = i; });
      lineup[s] = best;
    });
    selSlot = null; refreshSelect();
    toast('요구 능력치 순으로 자동 배치했어요');
  }
  function refreshSelect() {
    slotEls.forEach((el, i) => {
      const pi = lineup[i];
      el.classList.toggle('sel', selSlot === i);
      el.classList.toggle('filled', pi != null);
      el.querySelector('.sname .nm').textContent = pi != null ? shortOf(POOL[pi]) : ROLE_NAME[SLOT_ROLES[i]];
      const rl = el.querySelector('.sname .rl');
      if (rl) rl.textContent = pi != null ? ROLE_NAME[SLOT_ROLES[i]] : '';
      const rf = el.querySelector('.rf');
      if (rf) {
        if (pi != null) {
          const src = faceOf(POOL[pi].id);
          if (rf.getAttribute('src') !== src) rf.src = src;
          rf.alt = POOL[pi].name;
        } else if (rf.getAttribute('src')) { rf.removeAttribute('src'); rf.alt = ''; }
      }
    });
    pcardEls.forEach((el, i) => {
      const s = lineup.indexOf(i);
      el.classList.toggle('assigned', s >= 0);
      el.querySelector('.pc-slot').textContent = s >= 0 ? (s + 1) + '번' : '';
    });
    const full = lineup.every(v => v != null);
    $('#startBtn').disabled = !full;
    $('#hint').textContent = selSlot != null
      ? `${selSlot + 1}번 ${ROLE_NAME[SLOT_ROLES[selSlot]]} 자리 — 선수 카드를 누르세요`
      : (full ? '준비 완료! 경기를 시작하세요' : '경기장의 자리를 눌러 선택하세요');
  }
  let toastT = 0;
  function toast(m) {
    const t = $('#toast'); t.textContent = m; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1300);
  }

  // ── 화면 전환 ──
  function showScreen(id) { root.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }
  function fadeTo(fn) {
    const f = $('#fader'); f.classList.add('on');
    setTimeout(() => {
      fn();
      requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on')));
    }, 470);
  }

  // ── 경기 ──
  let cardEls = [[], []], running = false, rafId = 0, lastT = 0, resultTimer = 0;

  function buildMatchCards() {
    [[0, '#myCards'], [1, '#oppCards']].forEach(([t, sel]) => {
      const row = $(sel); row.innerHTML = ''; cardEls[t] = [];
      const Hh = QD.state().HOUSE[t];
      QD.state().teams[t].forEach((p, i) => {
        const el = mkc('div');
        el.className = 'mc';
        el.style.setProperty('--c1', Hh.c1); el.style.setProperty('--c2', Hh.c2);
        el.style.setProperty('--dk', Hh.dk); el.style.setProperty('--tx', Hh.tx);
        el.style.backgroundImage = `url("${cardOf(Hh.key || (t === 0 ? 'S' : 'G'))}")`;
        const fid = p.d && p.d.id;
        el.innerHTML = `<div class="mc-num">${i + 1}</div><div class="mc-face${fid ? '' : ' noface'}">${fid ? `<img class="mc-pic" src="${faceOf(fid)}" alt="" onerror="this.classList.add('noimg');this.parentNode.classList.add('noface')">` : ''}<img class="mc-ri" src="${ICON[p.role]}"></div><div class="mc-name">${p.short}</div><div class="mc-rec"></div><div class="mc-bar"><i></i></div><div class="mc-ball"></div>`;
        row.appendChild(el);
        cardEls[t].push({ el, bar: el.querySelector('.mc-bar i'), rec: el.querySelector('.mc-rec'), ball: false, down: false });
      });
    });
    const H = QD.state().HOUSE;
    $('#oppName').textContent = H[1].name;
    $('#oppDot').style.background = H[1].c1;
    $('#scorebar').style.setProperty('--oppdk', H[1].dk);
  }
  function updateScore() {
    const s = QD.state().score;
    $('#s0').textContent = s[0]; $('#s1').textContent = s[1];
  }

  function startMatch() {
    lastResult = null;          // 이전 경기 결과가 다음 포기 판정에 새지 않게
    showScreen('match');
    $('#result').classList.remove('on');
    clearTimeout(resultTimer);
    if (QD.setOppBoost) QD.setOppBoost(pendingBoost || 1);
    QD.startMatch(lineup.slice(), pendingOpp || undefined);
    buildMatchCards();
    updateScore();
    resize();
    cancelAnimationFrame(rafId);
    running = true; lastT = 0;
    rafId = requestAnimationFrame(loop);
  }

  const cv = $('#cv'), ctx = cv.getContext('2d');
  let SC = 1, OX = 0, OY = 0;
  function resize() {
    const w = $('#fieldWrap');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = w.clientWidth, ch = w.clientHeight;
    if (!cw || !ch) return;
    cv.width = cw * dpr; cv.height = ch * dpr;
    SC = Math.min(cw / QD.W(), ch / QD.H()) * dpr * .98;
    OX = (cv.width - QD.W() * SC) / 2;
    OY = (cv.height - QD.H() * SC) / 2;
  }
  window.addEventListener('resize', () => { if (running) resize(); });

  function updCards() {
    const rows = QD.cards();
    for (let t = 0; t < 2; t++) {
      rows[t].forEach((c, i) => {
        const cell = cardEls[t][i]; if (!cell) return;
        if (c.hasBall !== cell.ball) { cell.ball = c.hasBall; cell.el.classList.toggle('has', c.hasBall); }
        if (c.down !== cell.down) { cell.down = c.down; cell.el.classList.toggle('down', c.down); }
        cell.el.classList.toggle('stun', !c.down && c.ctrl < .6);
        // 다운 상태에서도 회복 게이지가 천천히 차오르게 (0으로 고정하지 않음)
        cell.bar.style.width = c.stPct + '%';
        if (c.down) cell.rec.textContent = `회복 ${c.rec.toFixed(1)}s`;
        else if (cell.rec.textContent) cell.rec.textContent = '';
      });
    }
    const S = QD.state();
    $('#clock').textContent = QD.fmt(S.gtime);
    $('#snInd').classList.toggle('on', !!(S.SN.visible && !S.SN.caught));
    updateScore();
  }

  function loop(ts) {
    if (!running) return;
    rafId = requestAnimationFrame(loop);
    const dt = lastT ? Math.min(.05, (ts - lastT) / 1000) : .016;
    lastT = ts;
    QD.step(dt / 2); QD.step(dt / 2);
    QD.draw(ctx, SC, OX, OY);
    updCards();
  }

  // 결과 표시 (함수 선언 호이스팅으로 hooks에서 참조 가능)
  function showResult(r) {
    lastResult = r;
    resultTimer = setTimeout(() => {
      /* 시리즈 진행 중이면 1차 버튼은 '다음 경기', 아니면 '본편으로' */
      const more = !!(seriesInfo && seriesInfo.active);
      const backLbl = $('#backBtn') && $('#backBtn').querySelector('.lbl');
      if (backLbl) backLbl.textContent = more ? '다음 경기 ▶' : '본편으로';
      if ($('#seriesQuitBtn')) $('#seriesQuitBtn').style.display = more ? '' : 'none';
      $('#resTitle').textContent = r.win > 0 ? '승리!' : r.win < 0 ? '패배' : '무승부';
      $('#resScore').textContent = `슬리데린 ${r.score[0]} : ${r.score[1]} ${r.house[1].name}`;
      $('#resSub').textContent = `${r.s.name}(${r.house[r.s.team].name}) 스니치 포획 · ${QD.fmt(r.time)}`;
      $('#result').classList.add('on');
    }, 1800);
  }

  $('#exitBtn').onclick = () => fadeTo(() => { running = false; cancelAnimationFrame(rafId); showScreen('select'); });
  /* 실제 경기 결과를 넘긴다 — 시리즈 기록/다음 경기 진행은 fullmodal 이 판단한다 */
  $('#backBtn').onclick = () => { running = false; cancelAnimationFrame(rafId); finish(lastResult ? lastResult.win > 0 : null); };
  /* 기권(패배): 현재 3판 2선승제 매치업 1회만 기권 패배로 종료한다 — 이미 이긴 판이 있어도 매치업 최종 결과는 패배 */
  $('#seriesQuitBtn').onclick = () => { running = false; cancelAnimationFrame(rafId); finish('forfeit'); };
  /* 선수 배치 화면의 기권도 현재 3판 2선승제 매치업 기권(패배): 본편에는 _quididch_result=0(패)으로 돌려보낸다 */
  $('#exitSelBtn').onclick = () => fadeTo(() => { running = false; cancelAnimationFrame(rafId); finish('forfeit'); });

  syncKarinaPool();
  buildSelect();

  // 일러스트 경기장 배경 로드 — 성공하면 코어가 통짜 이미지를 깔고, 실패하면 도형 경기장으로 fallback
  (function loadPitch() {
    const im = new Image();
    im.onload = () => QD.setPitchImage(im);
    im.onerror = () => QD.setPitchImage(null);
    im.src = FACE_DIR + 'quidditch_pitch.webp';
  })();

  api = {
    show(){ showScreen('select'); },
    reset(){
      running = false; cancelAnimationFrame(rafId);
      lastResult = null;          // 새 시리즈에서 이전 경기 결과가 포기 판정에 새지 않게
      seriesInfo = null;
      $('#result').classList.remove('on'); clearTimeout(resultTimer);
      showScreen('select');
    },
    stop(){ running = false; cancelAnimationFrame(rafId); },
    backToSelect(){ $('#result').classList.remove('on'); showScreen('select'); },
    lineup(){ return lineup.slice(); },
    pickLineup(arr){ lineup = arr.slice(0, 7); refreshSelect(); },
  };

    booted = true;
    return api;
  }

  function close() {
    if (!host) return;
    if (api && api.stop) api.stop();
    host.style.display = 'none';
  }

  function open(opts) {
    ensureDom();
    finishCb = (opts && opts.onDone) || null;
    pendingOpp = (opts && opts.opp) || null;
    pendingBoost = (opts && opts.boost) || 1;
    host.style.display = 'block';
    /* seriesInfo 는 api.reset() "뒤"에 세워야 한다 — reset() 이 seriesInfo = null 로 지워버린다 */
    if (api && api.reset) api.reset();
    seriesInfo = (opts && opts.series) || null;
    return loadCfg().then(cfg => {
      if (!booted) api = bootUI(cfg);
      else if (api && api.reset) api.reset();
      seriesInfo = (opts && opts.series) || null;
      return true;
    }).catch(e => {
      document.title = 'QD LOAD ERR: ' + e.message;
      close();
      throw e;
    });
  }

  global.QuidditchGame = {
    open,
    close,
    get isOpen() { return !!host && host.style.display !== 'none'; },
    get lastResult() { return lastResult; },
  };
})(window);
