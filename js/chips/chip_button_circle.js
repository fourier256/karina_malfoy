'use strict';
/* chip_button_circle.js — 원형 버튼. 안에 아이콘을 올린다. consol이 6개 배열해 쓴다.
 *  눌린 상태 = 빛나는 피드백(pushed 이미지 교체 + 글로우).
 *  칩은 (x,y) 좌상단 기준으로 ctx에 직접 그린다. 히트영역은 원(cx,cy,r)으로 보고.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, strokeBox } = C;

  global.ChipButtonCircle = {
    // size: 버튼 지름(기본 148). icon: IMG 키. pushed: 눌림 여부.
    draw(ctx, x, y, size, iconKey, pushed){
      const base = pushed ? (IMG.btn_circle_push || IMG.btn_circle) : IMG.btn_circle;
      ctx.drawImage(base, x, y, size, size);
      const icon = iconKey ? IMG[iconKey] : null;
      if(icon){
        const pad = size * 0.24;
        const isz = size - pad*2;
        ctx.drawImage(icon, x+pad, y+pad, isz, isz);
      }
      strokeBox(ctx, x, y, size, size, 'rgba(120,180,255,0.9)');
    },
    // 원형 히트테스트.
    hit(px, py, x, y, size){
      const cx = x + size/2, cy = y + size/2, r = size/2;
      return Math.hypot(px-cx, py-cy) <= r;
    },
  };
})(window);
