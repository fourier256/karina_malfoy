'use strict';
/* main.js — 부트스트랩·렌더 루프·디버그 툴바. */
(function (global) {
  const C = global.GAME_CORE;
  const D = global.GAME_DATA;
  const L = global.GAME_LAYERS;
  const I = global.GAME_INTERP;
  const F = global.GAME_FSM;
  const SCENE_W = C.SCENE_W, SCENE_H = C.SCENE_H;

  let canvas, stage, ctx;
  const VERSION = 'KM DEV 0.2';
  function log(s){ const el=document.getElementById('log'); if(el) el.textContent = `${VERSION}\n${s}`; }
  log('loading...');

  Promise.all([
    C.loadImages(C.ASSETS),
    C.loadFonts(['700 32px "Cinzel"','600 32px "Cinzel"','400 18px "Noto Sans KR"','400 48px "UnifrakturMaguntia"']),
    D.loadMasters(),
  ]).then(([imgs])=>{
    Object.assign(C.IMG, imgs);
    initCanvas();
    buildToolbar();
    L.resetAll();
    F.start();
    global.addEventListener('resize', fitCanvas);
    global.addEventListener('orientationchange', fitCanvas);
    requestAnimationFrame(loop);
  }).catch(e=>log('부트 실패: ' + e.message));

  function initCanvas(){
    canvas = document.getElementById('cvScene');
    stage  = document.getElementById('stage');
    ctx = canvas.getContext('2d');
    const dpr = Math.min(global.devicePixelRatio||1, 2);
    canvas.width  = Math.round(SCENE_W*dpr);
    canvas.height = Math.round(SCENE_H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.imageSmoothingEnabled = true;
    global.GAME_INPUT.attach(canvas);
    fitCanvas();
  }

  function fitCanvas(){
    requestAnimationFrame(()=>{
      const aw=stage.clientWidth, ah=stage.clientHeight;
      if(aw<=0||ah<=0) return;
      const s=Math.min(aw/SCENE_W, ah/SCENE_H);
      canvas.style.width  = Math.round(SCENE_W*s)+'px';
      canvas.style.height = Math.round(SCENE_H*s)+'px';
    });
  }

  function render(){
    const now = performance.now();
    I.update(now);

    const dpr = Math.min(global.devicePixelRatio||1, 2);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    L.compose(ctx);

    const w = I.waiting ? I.waiting.kind : '-';
    log(`run:${I.running?'Y':'N'} wait:${w}  date:${D.date}  bg:${global.DrawBackground.key}  stand:${global.DrawStand.key}\n`
      + `vis[stand:${L.visible.stand?1:0} hub:${L.visible.hub?1:0} ctrl:${L.visible.control?1:0} `
      + `dialog:${L.visible.dialog?1:0} modal:${L.modalKind||'-'} full:${L.fullModalKind||'-'} crawl:${L.visible.text_crawl?1:0}]  `
      + `fade[bg:${L.filters.bg.alpha.toFixed(1)} fg:${L.filters.fg.alpha.toFixed(1)} all:${L.filters.all.alpha.toFixed(1)}]`);
  }
  function loop(){ render(); requestAnimationFrame(loop); }

  function buildToolbar(){
    const bar = document.getElementById('toolbar'); if(!bar) return; bar.innerHTML='';
    const ids = Object.keys(D.masters.triggers||{});
    const field = document.createElement('span'); field.className='field';
    const lab = document.createElement('label'); lab.textContent='Trigger'; field.appendChild(lab);
    const sel = document.createElement('select');
    for(const id of ids){ const op=document.createElement('option'); op.value=id; op.textContent=id; sel.appendChild(op); }
    field.appendChild(sel);
    const runBtn = document.createElement('button'); runBtn.textContent='Run';
    runBtn.addEventListener('click', ()=> F.runTrigger(sel.value));
    field.appendChild(runBtn);
    bar.appendChild(field);

    const w=document.createElement('span'); w.className='field';
    const cb=document.createElement('input'); cb.type='checkbox'; cb.checked=C.DEBUG_STROKE;
    cb.addEventListener('change', ()=>{ C.DEBUG_STROKE=cb.checked; });
    w.appendChild(cb); w.appendChild(document.createTextNode('Stroke')); bar.appendChild(w);

    const rb=document.createElement('button'); rb.textContent='Reset Save';
    rb.addEventListener('click', ()=>{ D.reset(); location.reload(); });
    bar.appendChild(rb);
  }

  global.GAME = {
    get interp(){ return I; },
    get data(){ return D; },
    get layers(){ return L; },
    run: id=>F.runTrigger(id),
    canvas: ()=>canvas,
  };
})(window);
