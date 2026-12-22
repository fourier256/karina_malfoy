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
.sel-top{height:50%;padding:8px 8px 6px;position:relative}
.pitch{position:relative;width:100%;height:100%;border-radius:42%/20%;overflow:hidden;
  background:repeating-linear-gradient(0deg,#2b6a3b 0 24px,#2f7442 24px 48px);
  border:2px solid rgba(255,255,255,.28);box-shadow:inset 0 0 50px rgba(0,0,0,.55)}
.pitch .mid{position:absolute;left:0;right:0;top:50%;height:1px;background:rgba(255,255,255,.28)}
.pitch .cc{position:absolute;left:50%;top:50%;width:70px;height:70px;border:1px solid rgba(255,255,255,.28);border-radius:50%;transform:translate(-50%,-50%)}
.pitch .hoops{position:absolute;left:50%;top:5px;transform:translateX(-50%);display:flex;gap:12px}
.pitch .hoops i{width:11px;height:11px;border:2px solid #f3c74a;border-radius:50%;display:block}
.pitch .dir{position:absolute;right:10px;top:50%;transform:translateY(-50%);font-size:10px;opacity:.55;writing-mode:vertical-rl}
.pitch .crest{position:absolute;left:10px;bottom:10px;font-size:10px;font-weight:800;letter-spacing:1px;color:#c9d1d3;opacity:.7}
.slot{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;width:86px;cursor:pointer}
.ring{width:52px;height:52px;border-radius:50%;background:rgba(8,24,16,.78);border:2px dashed rgba(255,255,255,.55);display:flex;align-items:center;justify-content:center;position:relative;transition:transform .15s}
.ring img{width:30px;height:30px}
.slot:active .ring{transform:scale(.92)}
.slot.filled .ring{border:2.5px solid #d6dde0;background:radial-gradient(circle at 35% 30%,#5fe39d,#1f9d5f 55%,#0b4a2b)}
.slot.sel .ring{border:2.5px solid #9dffc8;box-shadow:0 0 0 4px rgba(125,255,181,.3),0 0 20px #3dff9a;animation:pulse 1s infinite}
@keyframes pulse{50%{transform:scale(1.08)}}
.num{position:absolute;top:-5px;left:-5px;width:20px;height:20px;border-radius:50%;background:#0b0b0b;border:1.5px solid #d6dde0;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center}
.warn{position:absolute;top:-5px;right:-5px;width:17px;height:17px;border-radius:50%;background:#ffb020;color:#000;font-size:11px;font-weight:900;display:none;align-items:center;justify-content:center}
.slot.mis .warn{display:flex}
.sname{margin-top:4px;font-size:11px;font-weight:700;white-space:nowrap;background:rgba(0,0,0,.5);padding:2px 7px;border-radius:9px;text-shadow:0 1px 2px #000}
.slot.filled .sname{background:rgba(15,80,48,.85);color:#fff}

.sel-bot{height:50%;display:flex;flex-direction:column;background:linear-gradient(#0c2017,#050d09);border-top:1px solid #1f4a33}
.sel-head{display:flex;align-items:center;justify-content:space-between;padding:9px 14px 4px;gap:8px}
#hint{font-size:13px;font-weight:600;color:#bfe9d0}
.btn-s{flex:0 0 auto;font-size:12px;font-weight:700;color:#d6f5e3;background:#143a27;border:1px solid #2d6b4b;border-radius:14px;padding:5px 11px}
#cards{flex:1;min-height:0;display:flex;gap:10px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;padding:6px 16px 8px;-webkit-overflow-scrolling:touch;scrollbar-width:none}
#cards::-webkit-scrollbar{display:none}
.pcard{flex:0 0 44%;scroll-snap-align:center;border-radius:14px;padding:10px 10px 8px;position:relative;cursor:pointer;
  background:linear-gradient(165deg,#1c4a33,#0d2519 60%,#0a1a12);border:1.5px solid #3c7a5a;display:flex;flex-direction:column;gap:4px;transition:transform .12s,opacity .2s}
.pcard:active{transform:scale(.96)}
.pcard.rec{border-color:#9dffc8;box-shadow:0 0 14px rgba(80,255,160,.35)}
.pcard.assigned{opacity:.55;border-style:dashed}
.pc-top{display:flex;align-items:center;gap:5px;font-size:11px;font-weight:700;color:#a9d8bd}
.pc-top img{width:20px;height:20px}
.pc-slot{margin-left:auto;font-style:normal;background:#d6dde0;color:#0b2a1a;border-radius:8px;padding:0 6px;font-size:10px;font-weight:900}
.pc-slot:empty{display:none}
.pc-name{font-size:15px;font-weight:900;color:#fff;line-height:1.15;min-height:36px;display:flex;align-items:center}
.st{display:flex;align-items:center;gap:5px;font-size:10px}
.st label{width:26px;color:#9fc3ae}
.st .bar{flex:1;height:5px;background:rgba(0,0,0,.45);border-radius:3px;overflow:hidden}
.st .bar i{display:block;height:100%;border-radius:3px}
.st b{width:34px;text-align:right;font-size:10px}
.sel-foot{padding:6px 14px calc(10px + env(safe-area-inset-bottom))}
#startBtn{width:100%;height:48px;border:none;border-radius:14px;font-size:17px;font-weight:900;letter-spacing:1px;color:#fff;
  background:linear-gradient(90deg,#167a48,#22b56b);box-shadow:0 4px 18px rgba(34,181,107,.35)}
#startBtn:disabled{background:#26332c;color:#6b7d72;box-shadow:none}
#toast{position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);background:rgba(0,0,0,.85);padding:9px 16px;border-radius:12px;font-size:13px;opacity:0;pointer-events:none;transition:opacity .25s;z-index:60;white-space:nowrap}
#toast.on{opacity:1}

/* ---------- 경기 화면 ---------- */
.cardrow{display:flex;gap:4px;padding:5px 5px;flex:0 0 auto;height:74px}
#myCards{padding-bottom:calc(5px + env(safe-area-inset-bottom));height:calc(74px + env(safe-area-inset-bottom))}
.mc{flex:1;min-width:0;position:relative;border-radius:9px;background:linear-gradient(160deg,var(--c1),var(--dk));border:1.5px solid var(--c2);
  display:flex;flex-direction:column;align-items:center;overflow:hidden;color:var(--tx)}
.mc-num{position:absolute;top:2px;left:4px;font-size:12px;font-weight:900}
.mc img{width:22px;height:22px;margin-top:9px;filter:drop-shadow(0 1px 1px rgba(0,0,0,.6))}
.mc-name{font-size:10px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;padding:0 2px;margin-top:3px}
.mc-bar{position:absolute;left:5px;right:5px;bottom:5px;height:3px;background:rgba(0,0,0,.45);border-radius:2px;overflow:hidden}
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
#exitBtn{width:26px;height:26px;border-radius:50%;border:1px solid rgba(255,255,255,.3);background:rgba(0,0,0,.35);color:#fff;font-size:12px}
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
.rbtns{display:flex;gap:10px;margin-top:8px}
.rbtns button{height:44px;padding:0 20px;border-radius:12px;border:none;font-size:15px;font-weight:800;color:#fff;background:#1c8f55}
.rbtns button.alt{background:#2b3a33}

/* ---------- 복장/수정 반영분: 카리나 능력치 패널 ---------- */
#kstat{display:flex;flex-direction:column;gap:3px;margin:4px 14px 0;padding:7px 10px 6px;border-radius:12px;border:1px solid #2d6b4b;background:linear-gradient(180deg,rgba(31,157,95,.16),rgba(0,0,0,.34));font-size:10px;color:#a9d8bd;pointer-events:none}
#kstat .pc-top{justify-content:space-between;margin-bottom:2px}
#kstat .kname{font-size:12px;font-weight:900;color:#eafff2}
.sel-foot{display:flex;gap:8px}
#startBtn{flex:1}
.ks-exit{flex:0 0 auto;height:44px;padding:0 16px;border-radius:12px;border:1px solid #2d6b4b;background:rgba(0,0,0,.38);color:#a9d8bd;font-size:13px;font-weight:800}
#kstat .ks{display:flex;align-items:center;gap:5px;flex:1;min-width:0}
#kstat .ks label{white-space:nowrap;font-weight:700;color:#8fc9a8}
#kstat input[type=range]{flex:1;min-width:0;height:16px;-webkit-appearance:none;appearance:none;background:transparent}
#kstat input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:rgba(255,255,255,.22)}
#kstat input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;margin-top:-5px;border-radius:50%;background:#5fe39d;box-shadow:0 0 6px rgba(95,227,157,.7)}
#kstat input[type=range]::-moz-range-track{height:4px;border-radius:2px;background:rgba(255,255,255,.22)}
#kstat input[type=range]::-moz-range-thumb{width:14px;height:14px;border:none;border-radius:50%;background:#5fe39d}
#kstat b{min-width:26px;text-align:right;font-variant-numeric:tabular-nums;color:#eafff2}
#buffHint{flex:0 0 auto;font-weight:800;color:#9dffc8;background:rgba(31,157,95,.22);border:1px solid #2d6b4b;border-radius:9px;padding:2px 7px}

/* ---------- 전투불능(다운) 상태 카드: 어둡게 + 회복 게이지가 천천히 차오름 ---------- */
.mc.down img{opacity:.3;filter:grayscale(1)}
.mc.down{filter:brightness(.62) saturate(.55)}
.mc.down .mc-bar{height:5px;bottom:4px;background:rgba(0,0,0,.72);box-shadow:inset 0 0 0 1px rgba(255,179,91,.4),0 0 6px rgba(255,150,60,.35)}
.mc.down .mc-bar i{background:linear-gradient(90deg,#ff7a1a,#ffb347);transition:width .12s linear;animation:recGlow 1.1s ease-in-out infinite}
.mc.down .mc-bar::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.26),transparent);transform:translateX(-100%);animation:recSweep 1.6s linear infinite;pointer-events:none}
.mc.down::before{content:none;display:none}
.mc-rec{position:absolute;left:0;right:0;bottom:12px;display:none;justify-content:center;font-size:8.5px;font-weight:900;letter-spacing:.2px;color:#ffd08a;text-shadow:0 1px 3px #000;font-variant-numeric:tabular-nums;z-index:2}
.mc.down .mc-rec{display:flex}
.mc.down .mc-name{opacity:.5}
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
          <div class="mid"></div><div class="cc"></div>
          <div class="hoops"><i></i><i></i><i></i></div>
          <div class="dir">▲ 공격 방향</div>
          <div class="crest">SLYTHERIN</div>
        </div>
      </div>
      <div class="sel-bot">
        <div class="sel-head">
          <div id="hint">포지션 원을 눌러 선택하세요</div>
          <button class="btn-s" id="autoBtn">자동 배치</button>
        </div>
        <div id="kstat">
          <div class="pc-top"><span class="kname">카리나 말포이</span><em id="buffHint">팀 보정 +0%</em></div>
          <div id="kstatRows"></div>
        </div>
        <div id="cards"></div>
        <div class="sel-foot"><button class="ks-exit" id="exitSelBtn">나가기</button><button id="startBtn" disabled>경기 시작 ▶</button></div>
      </div>
      <div id="toast"></div>
    </div>

    <!-- 경기 -->
    <div id="match" class="screen">
      <div id="oppCards" class="cardrow"></div>
      <div id="scorebar">
        <button id="exitBtn">✕</button>
        <div class="sbt"><span class="dot" style="background:#1f9d5f"></span>슬리데린<b id="s0">0</b></div>
        <div id="clock">00:00</div><div id="snInd">✦</div>
        <div class="sbt opp"><b id="s1">0</b><span id="oppName">상대</span><span class="dot" id="oppDot"></span></div>
      </div>
      <div id="fieldWrap"><canvas id="cv"></canvas>
        <div id="result">
          <div id="resTitle">승리!</div>
          <div id="resScore">0 : 0</div>
          <div id="resSub"></div>
          <div class="rbtns"><button id="againBtn">재경기</button><button id="backBtn">본편으로</button><button class="alt" id="seriesQuitBtn" style="display:none">시리즈 그만두기</button></div>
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
    /* win === null → 중도 포기(포기 시점까지의 시리즈 전적으로 판정) */
    const finish = win => {
      busy = false;
      const cb = finishCb;
      close();
      if (cb) cb(win === null ? null : !!win);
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

  // ── 선택 화면 ──
  let lineup = [null, null, null, null, null, null, null], selSlot = 0;
  const slotEls = [], pcardEls = [];

  function statRow(lb, v, pct, col, unit) {
    unit = unit || '';
    return `<div class="st"><label>${lb}</label><div class="bar"><i style="width:${Math.max(4, Math.min(100, pct))}%;background:${col}"></i></div><b>${v}${unit}</b></div>`;
  }
  function buildSelect() {
    const pitch = $('#pitch');
    SLOT_ROLES.forEach((r, i) => {
      const el = mkc('div');
      el.className = 'slot';
      el.style.left = SLOT_POS[i][0] + '%';
      el.style.top = SLOT_POS[i][1] + '%';
      el.innerHTML = `<div class="ring"><img src="${ICON[r]}"><span class="num">${i + 1}</span><span class="warn">!</span></div><div class="sname">${ROLE_NAME[r]}</div>`;
      el.onclick = () => { selSlot = (selSlot === i) ? null : i; refreshSelect(); if (selSlot != null) focusRole(r); };
      pitch.appendChild(el); slotEls.push(el);
    });
    const wrap = $('#cards');
    POOL.forEach((d, i) => {
      const el = mkc('div');
      el.className = 'pcard';
      el.innerHTML = `<div class="pc-top"><img src="${ICON[d.pos]}"><span>${ROLE_NAME[d.pos]}</span><em class="pc-slot"></em></div>
        <div class="pc-name">${d.name}</div>
        ${statRow('속도', d.spd, (d.spd - 40) / 60 * 100, '#5ad1ff')}
        ${statRow('체급', d.wgt, (d.wgt - 45) / 75 * 100, '#ffb35a', 'kg')}
        ${statRow('안정', d.stb, d.stb, '#9dff8a')}
        ${statRow('기술', d.skl, d.skl, '#e59cff')}`;
      el.onclick = () => pickCard(i);
      wrap.appendChild(el); pcardEls.push(el);
    });
    $('#autoBtn').onclick = autoFill;
    $('#startBtn').onclick = () => { if (lineup.every(v => v != null)) fadeTo(startMatch); };

    // 카리나 능력치 — 본편 스탯에서 그대로 넘어온다(편집 불가, 표시 전용)
    const k = cfg.karina || {};
    /* 본편 능력치(1~100)는 선수 카드와 눈금이 달라 그대로 쓰면 비교가 안 된다.
     * 실제 팀 보정 계수(buffInfo)로 환산해 다른 선수와 같은 4행(속도/체급/안정/기술)으로 표기한다. */
    const sync = () => {
      const b = QD.setKarina(+k.sta || 30, +k.int || 30, +k.cha || 30);
      const sta = Math.max(1, Math.min(100, Math.round(+k.sta || 30)));
      const spd = Math.round(58 * b.move);
      const wgt = Math.round(45 + sta * 0.55);
      const stb = Math.round(55 * b.staMax);
      const skl = Math.round(62 * b.skill);
      const R = $('#kstatRows');
      if (R) R.innerHTML =
        statRow('속도', spd, (spd - 40) / 60 * 100, '#5ad1ff') +
        statRow('체급', wgt, (wgt - 45) / 75 * 100, '#ffb35a', 'kg') +
        statRow('안정', stb, stb, '#9dff8a') +
        statRow('기술', skl, skl, '#e59cff');
      const H = $('#buffHint');
      if (H) H.textContent = `팀 보정 속도 +${b.pct}%`;
    };
    sync();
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
    if (selSlot == null) { toast('먼저 위쪽 포지션 원을 눌러주세요'); return; }
    const prev = lineup.indexOf(i);
    if (prev === selSlot) { lineup[selSlot] = null; refreshSelect(); return; }
    if (prev >= 0) lineup[prev] = null;
    lineup[selSlot] = i;
    /* 배치는 완전 자유 — 적성은 표시만 하고 점수 감점은 두지 않는다 */
    if (POOL[i].pos !== SLOT_ROLES[selSlot]) toast('적성 외 배치 — 자유 배치라 불이익은 없어요');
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
      el.classList.toggle('mis', pi != null && POOL[pi].pos !== SLOT_ROLES[i]);
      el.querySelector('.sname').textContent = pi != null ? POOL[pi].name.split(' ').pop() : ROLE_NAME[SLOT_ROLES[i]];
    });
    pcardEls.forEach((el, i) => {
      const s = lineup.indexOf(i);
      el.classList.toggle('assigned', s >= 0);
      el.querySelector('.pc-slot').textContent = s >= 0 ? (s + 1) + '번' : '';
      el.classList.toggle('rec', selSlot != null && POOL[i].pos === SLOT_ROLES[selSlot] && s < 0);
    });
    const full = lineup.every(v => v != null);
    $('#startBtn').disabled = !full;
    $('#hint').textContent = selSlot != null
      ? `${selSlot + 1}번 ${ROLE_NAME[SLOT_ROLES[selSlot]]} — 선수 카드를 누르세요`
      : (full ? '준비 완료! 경기를 시작하세요' : '포지션 원을 눌러 선택하세요');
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
        el.innerHTML = `<div class="mc-num">${i + 1}</div><img src="${ICON[p.role]}"><div class="mc-name">${p.short}</div><div class="mc-rec"></div><div class="mc-bar"><i></i></div><div class="mc-ball"></div>`;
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
      if ($('#backBtn')) $('#backBtn').textContent = more ? '다음 경기 ▶' : '본편으로';
      if ($('#seriesQuitBtn')) $('#seriesQuitBtn').style.display = more ? '' : 'none';
      $('#resTitle').textContent = r.win > 0 ? '승리!' : r.win < 0 ? '패배' : '무승부';
      $('#resScore').textContent = `슬리데린 ${r.score[0]} : ${r.score[1]} ${r.house[1].name}`;
      $('#resSub').textContent = `${r.s.name}(${r.house[r.s.team].name}) 스니치 포획 · ${QD.fmt(r.time)}`;
      $('#result').classList.add('on');
    }, 1800);
  }

  $('#exitBtn').onclick = () => fadeTo(() => { running = false; cancelAnimationFrame(rafId); showScreen('select'); });
  $('#againBtn').onclick = () => fadeTo(startMatch);
  /* 실제 경기 결과를 넘긴다 — 시리즈 기록/다음 경기 진행은 fullmodal 이 판단한다 */
  $('#backBtn').onclick = () => { running = false; cancelAnimationFrame(rafId); finish(lastResult ? lastResult.win > 0 : null); };
  /* 시리즈 중도 포기: 방금 끝난 경기까지는 전적에 남기고 시리즈를 접는다 */
  $('#seriesQuitBtn').onclick = () => { running = false; cancelAnimationFrame(rafId); finish(null); };
  $('#exitSelBtn').onclick = () => fadeTo(() => { running = false; cancelAnimationFrame(rafId); finish(null); });

  buildSelect();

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
