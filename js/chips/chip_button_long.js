'use strict';
/* chip_button_long.js — 512×128 사이 긴 직사각형 텍스트 버튼. 눌림 = 빛나는 피드백.
 *  모달 하단 확인/닫기, 넓은 선택 등에 사용.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, goldText, TITLE_FONT, strokeBox } = C;

  const DEF_W = 512, DEF_H = 128;

  global.ChipButtonLong = {
    DEF_W, DEF_H,
    draw(ctx, x, y, text, pushed, w, h){
      w = w || DEF_W; h = h || DEF_H;
      const base = pushed ? (IMG.btn_long_push || IMG.btn_long) : IMG.btn_long;
      ctx.drawImage(base, x, y, w, h);
      let fs = Math.min(44, h*0.36);
      ctx.save(); ctx.font = `700 ${fs}px ${TITLE_FONT}`;
      const tw = ctx.measureText(text || '').width;
      ctx.restore();
      const maxW = w - 48;
      if(tw > maxW) fs = Math.max(20, Math.floor(fs * maxW / tw));
      goldText(ctx, text||'', x+w/2, y+h/2, fs, TITLE_FONT,
        {align:'center', baseline:'middle', weight:700});
      strokeBox(ctx, x, y, w, h, 'rgba(120,255,120,0.9)');
    },
    hit(px, py, x, y, w, h){
      w = w || DEF_W; h = h || DEF_H;
      return px>=x && px<=x+w && py>=y && py<=y+h;
    },
  };
})(window);
