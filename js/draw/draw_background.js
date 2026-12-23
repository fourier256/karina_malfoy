'use strict';
/* draw_background.js — background 레이어. cover 방식, 화면 전체.
 *  배경 키 → backgrounds.json의 파일 매핑으로 이미지 로드(지연 캐시).
 *  컷씬 전체화면 일러스트도 이 레이어를 쓴다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { SCENE_W, SCENE_H, IMG_ROOT, strokeBox } = C;
  const D = global.GAME_DATA;

  let curKey = 'black';
  const cache = {};

  function resolveFile(key){
    const map = D.masters.backgrounds || {};
    const root = map.root || 'assets/image/background/';
    const file = (map.map ? map.map[key] : map[key]) || null;
    return file ? (root + file) : null;
  }

  function imageFor(key){
    if(key === 'black' || key === 'white') return null;  // 단색은 fillRect로 처리
    if(cache[key]) return cache[key];
    const file = resolveFile(key);
    if(!file){ return null; }
    const im = new Image();
    im.src = file;
    cache[key] = im;
    return im;
  }

  global.DrawBackground = {
    color:'rgba(120,200,255,0.9)',
    setKey(key){ curKey = key || 'black'; imageFor(curKey); },
    get key(){ return curKey; },
    /* 지금 배경이 화면에 그릴 수 있을 만큼 로드되었는가 (단색·파일 없음은 즉시 true) */
    isLoaded(key){
      const k = (key == null) ? curKey : key;
      if(k === 'black' || k === 'white') return true;
      if(!resolveFile(k)) return true;
      const im = imageFor(k);
      return !!(im && im.complete && im.naturalWidth);
    },

    draw(ctx){
      // 단색 배경 처리
      if(curKey === 'black'){ ctx.fillStyle='#000'; ctx.fillRect(0,0,SCENE_W,SCENE_H); return; }
      if(curKey === 'white'){ ctx.fillStyle='#fff'; ctx.fillRect(0,0,SCENE_W,SCENE_H); return; }

      const img = imageFor(curKey);
      if(!img || !img.complete || !img.naturalWidth){
        // 아직 로드 안 됨 → 검은 화면으로 채움(깜빡임 방지)
        ctx.fillStyle='#000'; ctx.fillRect(0,0,SCENE_W,SCENE_H);
        return;
      }
      const iw = img.naturalWidth, ih = img.naturalHeight;
      // 브리핑/튜토리얼 이미지(tutorial_*)는 하단 대화창(y 1324~1580)에 핵심 정보가 가리지 않도록
      // y 0~1324 영역 안에 상단 정렬로 그린다(폭을 채우고 1324 아래는 잘라낸다).
      if(curKey.indexOf('tutorial_') === 0){
        const TOP_H = 1324;
        const s = SCENE_W / iw;
        const dw = iw * s, dh = ih * s;
        const dx = (SCENE_W - dw) / 2;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, SCENE_W, TOP_H); ctx.clip();
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, SCENE_W, SCENE_H);
        ctx.drawImage(img, dx, 0, dw, dh);
        ctx.restore();
        strokeBox(ctx, 0, 0, SCENE_W, SCENE_H, this.color);
        return;
      }
      // cover 중앙 정렬
      const s = Math.max(SCENE_W/iw, SCENE_H/ih);
      const dw = iw*s, dh = ih*s;
      const dx = (SCENE_W-dw)/2, dy = (SCENE_H-dh)/2;
      ctx.save();
      ctx.beginPath(); ctx.rect(0,0,SCENE_W,SCENE_H); ctx.clip();
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
      strokeBox(ctx, 0, 0, SCENE_W, SCENE_H, this.color);
    },
  };
})(window);
