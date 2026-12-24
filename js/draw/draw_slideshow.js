'use strict';
/* draw_slideshow.js — 슬라이드쇼 렌더러(켄번즈 + 디졸브).
 *  설계: 지정 이미지를 보여줌.
 *   - 항목에 cols/rows 가 있으면: 시트를 셀로 나눠 켄번즈 + 디졸브 순환.
 *   - 항목에 kb:true 가 있으면(단일 이미지): 한 장 전체에 켄번즈(부드러운 줌·팬) 적용.
 *   - cols/rows·kb 가 둘 다 없으면: 이미지 한 장을 프레임에 맞춰 정적으로 표시(효과 없음).
 *  set_slide(key)로 장면을 교체. 슬라이드쇼가 떠 있는 동안 장면이 바뀌면 이전 프레임에서
 *  새 장면으로 디졸브(crossfade) 전환된다. modal_slideshow가 이 렌더러를 modal 레이어에 올린다.
 *
 *  전용 출력 버퍼에 (0,0) 기준으로 그려 modal_slideshow가 원하는 위치에 blit하게 한다.
 *  시트 정의는 slideshows.json: { root, map:{ key:{file[,cols,rows][,kb]} } }.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { smooth, strokeBox } = C;
  const D = global.GAME_DATA;

  // 뷰포트(슬라이드 표시 영역). modal 안에 들어갈 정사각 영역.
  const VW = 960, VH = 960;

  // 정적 표시(cols/rows 없음) 맞춤 방식: 'contain' = 전체가 보이게(여백 가능), 'cover' = 꽉 채우고 넘침은 잘라냄
  const STATIC_FIT = 'contain';

  const clamp = v => v<0?0:v>1?1:v;
  const ease = t => smooth(t);
  const pick = arr => arr[(Math.random()*arr.length)|0];

  // 켄번즈 파라미터(줌 쌍 + 포커스 이동). 값은 퍼센트(5 = 105%).
  const ZOOM_PAIRS = [[0,0],[5,0],[0,5],[5,5],[5,5],[5,5]];
  // 단일 이미지용: 정지 프레임이 없도록 항상 움직인다.
  const KB_PAIRS_SINGLE = [[0,8],[8,0],[8,8],[8,8],[4,8],[8,4]];
  const FOCUS = [-1,-0.5,0,0.5,1];
  const MIN_FOCUS_DIST = 0.25;
  function randomFocus(){ return { x:pick(FOCUS), y:pick(FOCUS) }; }
  function randomDiffFocus(s){
    let e; do{ e=randomFocus(); }
    while(Math.abs(e.x-s.x)<MIN_FOCUS_DIST && Math.abs(e.y-s.y)<MIN_FOCUS_DIST);
    return e;
  }
  function makeKB(single){
    const [a,b] = pick(single ? KB_PAIRS_SINGLE : ZOOM_PAIRS);
    const z0=1+a/100, z1=1+b/100;
    let rx0=0,ry0=0,rx1=0,ry1=0;
    if(a===0&&b===0){}
    else if(b===0){ let s=randomFocus(); if(s.x===0&&s.y===0) s=pick([{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]); rx0=s.x; ry0=s.y; }
    else if(a===0){ let e=randomFocus(); if(e.x===0&&e.y===0) e=pick([{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]); rx1=e.x; ry1=e.y; }
    else { const s=randomFocus(), e=randomDiffFocus(s); rx0=s.x; ry0=s.y; rx1=e.x; ry1=e.y; }
    const h0=(z0-1)/2, h1=(z1-1)/2;
    return { z0,z1, fx0:0.5+rx0*h0, fy0:0.5+ry0*h0, fx1:0.5+rx1*h1, fy1:0.5+ry1*h1 };
  }

  // 타이밍
  const HOLD=2600, TRANS=1000, CYCLE=HOLD+TRANS, ANIM=CYCLE+TRANS;
  const KB_SINGLE_DUR = 9000;   // 단일 이미지 켄번즈: 0→1(또는 1→0)에 걸리는 시간
  const MULTI_HOLD    = 4800;   // 다중 이미지(files) 랜덤 켄번즈: 한 장을 보여 주는 시간
  const MULTI_XFADE   = 900;    // 다중 이미지 장면 간 디졸브 시간
  const DISSOLVE_MS   = 900;    // 장면 전환 디졸브 시간

  // ── 시트 상태 ──
  let sheetKey=null, sheetImg=null, cols=1, rows=1, count=1, cells=null;
  let kenburns=false;               // cols/rows 가 지정된 시트 항목만 true
  let singleKB=false;               // kb:true 단일 이미지 항목
  let kbCell=null, kbStart=0;
  /* 다중 이미지(files + shuffle + kb): 한 장씩 랜덤 순서로 켄번즈 + 디졸브 */
  let multiKB=false, multiFiles=[], multiOrder=[], multiIdx=0, multiStart=0, multiCell=null, multiNextCell=null, multiNextIdx=-1;
  const imgCache = {};
  let start = 0;

  function shuffleArr(a){
    for(let i=a.length-1;i>0;i--){ const j=(Math.random()*(i+1))|0; const t=a[i]; a[i]=a[j]; a[j]=t; }
    return a;
  }

  // ── 디졸브 상태 ──
  let dissolve = null;              // { snap:<canvas>, t0:number|null }
  let snapBuf = null;
  let renderedKey = null, renderedOk = false;

  function sheetMap(){ return D.masters.slideshows || null; }
  function getImg(map, file){
    if(imgCache[file]) return imgCache[file];
    const im = new Image(); im.src = (map.root||'assets/image/slide/') + file;
    imgCache[file] = im; return im;
  }
  function warmSiblings(map, key){
    // 진행(_progress) 장면이 뜰 때 성공/실패 장면을 미리 받아 둔다 → 전환 순간 깜빡임 방지
    if(!map || !map.map || !key || !/_progress$/.test(key)) return;
    const base = key.slice(0, -'_progress'.length);
    for(const suf of ['_success','_fail']){
      const e = map.map[base + suf];
      if(e && e.file) getImg(map, e.file);
    }
  }
  function resolveSheet(key){
    const map = sheetMap();
    const entry = (map && map.map && key) ? map.map[key] : null;
    if(entry){
      kenburns = (entry.cols != null || entry.rows != null);
      const filesArr = Array.isArray(entry.files) ? entry.files.filter(Boolean) : null;
      multiKB = !kenburns && !!entry.kb && !!filesArr && filesArr.length > 1;
      singleKB = !kenburns && !multiKB && !!entry.kb;
      cols = entry.cols||1; rows = entry.rows||1;
      if(multiKB){
        multiFiles = filesArr.slice();
        multiOrder = (entry.shuffle === false) ? multiFiles.slice() : shuffleArr(multiFiles.slice());
        multiIdx = 0; multiStart = 0; multiCell = null; multiNextCell = null; multiNextIdx = -1;
        multiFiles.forEach(f => getImg(map, f));
        sheetImg = getImg(map, multiOrder[0]);
      } else {
        multiFiles = []; multiOrder = []; multiIdx = 0; multiCell = null; multiNextCell = null; multiNextIdx = -1;
        const file = entry.file || (filesArr && filesArr[0]);
        sheetImg = getImg(map, file);
      }
    } else { kenburns=false; singleKB=false; multiKB=false; cols=1; rows=1; sheetImg=null; multiFiles=[]; multiOrder=[]; multiIdx=0; multiCell=null; multiNextCell=null; multiNextIdx=-1; }
    count = cols*rows;
    cells = null; kbCell = null; kbStart = 0; start = 0;
    warmSiblings(map, key);
  }
  function isSlideshowVisible(){
    const L = global.GAME_LAYERS;
    return !!(L && L.visible && L.visible.modal && L.modalKind === 'slideshow');
  }
  function snapshotOut(){
    if(!snapBuf){ snapBuf = document.createElement('canvas'); snapBuf.width=VW; snapBuf.height=VH; }
    const g = snapBuf.getContext('2d');
    g.setTransform(1,0,0,1,0,0);
    g.clearRect(0,0,VW,VH);
    g.drawImage(out.canvas, 0, 0);
    return snapBuf;
  }
  function setSheet(key){
    if(key===sheetKey) return;
    const hadFrame = !!sheetKey && renderedKey === sheetKey && renderedOk && isSlideshowVisible();
    sheetKey = key;
    dissolve = hadFrame ? { snap: snapshotOut(), t0: null } : null;
    resolveSheet(key);
  }

  function buildCells(){
    const img = sheetImg;
    if(!kenburns || !img || !img.naturalWidth){ cells=null; return; }
    const cw=img.naturalWidth/cols, ch=img.naturalHeight/rows;
    cells=[];
    for(let i=0;i<count;i++){
      const cx=i%cols, cy=(i/cols)|0;
      cells.push(Object.assign({ sx:cx*cw, sy:cy*ch, sw:cw, sh:ch }, makeKB(false)));
    }
  }

  // 정적 표시: 이미지 한 장을 뷰포트에 맞춰 그림(효과 없음)
  function drawStatic(ctx, img){
    ctx.fillStyle='#000'; ctx.fillRect(0,0,VW,VH);
    if(!img || !img.naturalWidth) return;
    const iw=img.naturalWidth, ih=img.naturalHeight;
    const sc = (STATIC_FIT==='cover') ? Math.max(VW/iw, VH/ih) : Math.min(VW/iw, VH/ih);
    const dw=iw*sc, dh=ih*sc;
    ctx.drawImage(img, 0,0,iw,ih, (VW-dw)/2,(VH-dh)/2, dw,dh);
  }

  // 셀/단일 이미지 렌더용 더블버퍼
  let bufA=null,bctxA=null,bufB=null,bctxB=null;
  function ensureBufs(){
    if(bufA) return;
    bufA=document.createElement('canvas'); bufA.width=VW; bufA.height=VH; bctxA=bufA.getContext('2d');
    bufB=document.createElement('canvas'); bufB.width=VW; bufB.height=VH; bctxB=bufB.getContext('2d');
  }
  function paintCell(bctx, cell, prog, img){
    const p=ease(prog);
    const z=cell.z0+(cell.z1-cell.z0)*p;
    const fx=cell.fx0+(cell.fx1-cell.fx0)*p;
    const fy=cell.fy0+(cell.fy1-cell.fy0)*p;
    const base=Math.max(VW/cell.sw, VH/cell.sh), sc=base*z;
    const dw=cell.sw*sc, dh=cell.sh*sc;
    let dx=-(dw-VW)/2-(fx-0.5)*dw, dy=-(dh-VH)/2-(fy-0.5)*dh;
    dx=Math.min(0,Math.max(-(dw-VW),dx)); dy=Math.min(0,Math.max(-(dh-VH),dy));
    bctx.setTransform(1,0,0,1,0,0);
    bctx.clearRect(0,0,VW,VH); bctx.fillStyle='#000'; bctx.fillRect(0,0,VW,VH);
    if(img && img.naturalWidth) bctx.drawImage(img, cell.sx,cell.sy,cell.sw,cell.sh, dx,dy,dw,dh);
  }
  function renderCell(bctx, cell, prog){ paintCell(bctx, cell, prog, sheetImg); }

  // 단일 이미지 켄번즈: 왕복(핑퐁) 진행도로 천천히 줌·팬
  function drawSingleKB(ctx, img){
    if(!img || !img.naturalWidth){ ctx.fillStyle='#000'; ctx.fillRect(0,0,VW,VH); return; }
    if(!kbCell){
      kbCell = Object.assign({ sx:0, sy:0, sw:img.naturalWidth, sh:img.naturalHeight }, makeKB(true));
      kbStart = performance.now();
    }
    if(!kbStart) kbStart = performance.now();
    const t = (performance.now() - kbStart) / KB_SINGLE_DUR;
    const u = t % 2;
    const prog = u <= 1 ? u : 2 - u;          // 0→1→0 왕복
    paintCell(ctx, kbCell, prog, img);
  }

  function makeMultiCell(img){
    if(!img || !img.naturalWidth) return null;
    return Object.assign({ sx:0, sy:0, sw:img.naturalWidth, sh:img.naturalHeight }, makeKB(true));
  }

  /* 다중 이미지 랜덤 켄번즈: 셔플된 순서대로 한 장씩 켄번즈 → 디졸브로 다음 장 → 끝나면 다시 섞어 반복 */
  function renderMulti(ctx){
    const map = sheetMap();
    const now = performance.now();
    if(!multiStart){ multiStart = now; multiCell = makeMultiCell(sheetImg); }
    const PER = MULTI_HOLD + MULTI_XFADE;
    let t = now - multiStart;
    if(t >= PER){
      /* 다음 장으로 교체(진행 중이던 디졸브 도착점과 같은 이미지) */
      multiIdx = (multiIdx + 1) % multiOrder.length;
      sheetImg = getImg(map, multiOrder[multiIdx]);
      multiCell = makeMultiCell(sheetImg); multiNextCell = null; multiNextIdx = -1;
      multiStart += PER; t = now - multiStart;
      /* 한 바퀴 다 돌았으면 현재 장을 첫 자리에 두고 나머지를 다시 섞는다 */
      if(multiIdx === 0 && multiOrder.length > 2){
        const rest = shuffleArr(multiOrder.slice(1));
        multiOrder = [multiOrder[0]].concat(rest);
      }
    }
    ctx.fillStyle='#000'; ctx.fillRect(0,0,VW,VH);
    if(t < MULTI_HOLD){
      if(!multiCell) multiCell = makeMultiCell(sheetImg);
      if(multiCell) paintCell(ctx, multiCell, ease(Math.min(1, t / MULTI_HOLD)), sheetImg);
      return;
    }
    /* 디졸브 구간: 현재 장 끝 프레임 위로 다음 장이 페이드인 */
    ensureBufs();
    const xp = ease(Math.min(1, (t - MULTI_HOLD) / MULTI_XFADE));
    if(!multiCell) multiCell = makeMultiCell(sheetImg);
    if(multiCell) paintCell(bctxA, multiCell, 1, sheetImg);
    ctx.globalAlpha = 1; ctx.drawImage(bufA, 0, 0);
    const nIdx = (multiIdx + 1) % multiOrder.length;
    const nImg = getImg(map, multiOrder[nIdx]);
    if(nIdx !== multiNextIdx || !multiNextCell){ multiNextIdx = nIdx; multiNextCell = makeMultiCell(nImg); }
    if(multiNextCell && nImg && nImg.naturalWidth){
      const np = ease(Math.min(1, (t - MULTI_HOLD) / MULTI_HOLD));
      paintCell(bctxB, multiNextCell, np, nImg);
      ctx.globalAlpha = xp; ctx.drawImage(bufB, 0, 0); ctx.globalAlpha = 1;
    }
  }

  // 출력 버퍼
  const out = new C.Buffer(VW, VH);

  global.DrawSlideshow = {
    color:'rgba(180,220,255,0.9)',
    VW, VH,
    setSheet,
    get sheet(){ return sheetKey; },
    /* 현재 슬라이드 장면 이미지가 로드되었는가 (장면 없음도 true) */
    isReady(){ return !sheetKey || !!(sheetImg && sheetImg.complete && sheetImg.naturalWidth); },

    // (0,0) 기준 출력 버퍼 반환. modal_slideshow가 위치에 blit.
    render(){
      if(!sheetImg && sheetKey) resolveSheet(sheetKey);
      const ctx = out.begin(VW, VH);
      const loaded = !!(sheetImg && sheetImg.naturalWidth);

      // ── 정적 모드: cols/rows·kb 없음 → 한 장을 프레임에 맞춰 표시 ──
      if(!kenburns && !singleKB && !multiKB){
        drawStatic(ctx, sheetImg);
        renderedKey = sheetKey; renderedOk = loaded;
      } else if(multiKB){
        // ── 다중 이미지 랜덤 켄번즈 모드 ──
        renderMulti(ctx);
        renderedKey = sheetKey; renderedOk = !!(sheetImg && sheetImg.naturalWidth);
      } else if(singleKB){
        // ── 단일 이미지 켄번즈 모드 ──
        drawSingleKB(ctx, sheetImg);
        renderedKey = sheetKey; renderedOk = loaded;
      } else {
        // ── 시트 켄번즈 모드: cols/rows 있음 ──
        if(!cells) buildCells();
        if(!cells){   // 시트 미로드 → 검은 뷰포트
          ctx.fillStyle='#000'; ctx.fillRect(0,0,VW,VH);
          renderedKey = sheetKey; renderedOk = false;
        } else {
          ensureBufs();
          if(!start) start = performance.now();
          const t = performance.now()-start;
          const idx = Math.floor(t/CYCLE)%count;
          const nx  = (idx+1)%count;
          const ic  = t%CYCLE;
          const inTrans = ic>=HOLD;
          const tp = inTrans ? (ic-HOLD)/TRANS : 0;
          const curProg = (TRANS+ic)/ANIM;
          const nxProg = inTrans ? (ic-HOLD)/ANIM : 0;

          renderCell(bctxA, cells[idx], curProg);
          if(inTrans) renderCell(bctxB, cells[nx], nxProg);

          ctx.fillStyle='#000'; ctx.fillRect(0,0,VW,VH);
          ctx.globalAlpha=1; ctx.drawImage(bufA, 0, 0);
          if(inTrans){ ctx.globalAlpha=tp; ctx.drawImage(bufB, 0, 0); ctx.globalAlpha=1; }
          renderedKey = sheetKey; renderedOk = true;
        }
      }

      // ── 장면 전환 디졸브: 이전 프레임을 새 장면 위에 페이드아웃 ──
      if(dissolve){
        // 새 이미지가 아직 로드되지 않았으면 이전 프레임을 그대로 유지(검은 깜빡임 방지)
        if(loaded){
          if(dissolve.t0 == null) dissolve.t0 = performance.now();
          const tp = ease(clamp((performance.now() - dissolve.t0) / DISSOLVE_MS));
          if(tp >= 1){
            dissolve = null;
          } else {
            ctx.save();
            ctx.globalAlpha = 1 - tp;
            ctx.drawImage(dissolve.snap, 0, 0);
            ctx.restore();
          }
        } else {
          ctx.save();
          ctx.globalAlpha = 1;
          ctx.drawImage(dissolve.snap, 0, 0);
          ctx.restore();
        }
      }

      strokeBox(ctx, 0, 0, VW, VH, this.color);
      return out.canvas;
    },

    // 디버그/검증용: 현재 전환·켄번즈 상태
    get debugState(){
      return {
        sheetKey, kenburns, singleKB, multiKB, dissolving: !!dissolve,
        dissolveT0: dissolve ? dissolve.t0 : null,
        kbCell: kbCell ? { z0:kbCell.z0, z1:kbCell.z1, fx0:kbCell.fx0, fx1:kbCell.fx1 } : null,
        kbStart,
        multi: multiKB ? { idx: multiIdx, order: multiOrder.slice(), current: multiOrder[multiIdx] || null } : null,
      };
    },
  };
})(window);
