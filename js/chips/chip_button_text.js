'use strict';
/* chip_button_text.js — 262×128 사이 직사각형 텍스트 버튼. 눌림 = 빛나는 피드백.
 *  탭/일반 버튼 등 중간 크기 액션에 사용.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, goldText, TITLE_FONT, strokeBox } = C;

  const DEF_W = 262, DEF_H = 128;

  global.ChipButtonText = {
    DEF_W, DEF_H,
    draw(ctx, x, y, text, pushed, w, h, imgKey){
      w = w || DEF_W; h = h || DEF_H;
      const base = imgKey === 'button_bottom'
        ? (pushed ? (IMG.button_bottom_push || IMG.button_bottom || IMG.btn_text) : (IMG.button_bottom || IMG.btn_text))
        : (pushed ? (IMG.btn_text_push || IMG.btn_text) : IMG.btn_text);
      ctx.drawImage(base, x, y, w, h);
      let fs = Math.min(40, h*0.34);
      ctx.save(); ctx.font = `700 ${fs}px ${TITLE_FONT}`;
      const tw = ctx.measureText(text || '').width;
      ctx.restore();
      const maxW = w - 28;
      if(tw > maxW) fs = Math.max(18, Math.floor(fs * maxW / tw));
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
