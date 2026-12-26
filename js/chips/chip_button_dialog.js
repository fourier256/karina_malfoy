'use strict';
/* chip_button_dialog.js — 1048×96 선택지 버튼.
 *  검은 반투명 사각형, 좌우 끝으로 갈수록 흐려지는 블렌딩 이미지(btn_dialog.webp).
 *  눌린 상태 = 빛나는 피드백. dialog 렌더러가 선택지 개수만큼 세로 균등 배치.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, goldText, TITLE_FONT, strokeBox } = C;

  const W = 1048, H = 96;

  function rr(ctx, x, y, w, h, r){
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r);
    ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r);
    ctx.arcTo(x, y, x+w, y, r);
    ctx.closePath();
  }

  global.ChipButtonDialog = {
    W, H,
    draw(ctx, x, y, text, pushed, disabled){
      /* 시인성 보강: 까만 화면 위에서도 버튼으로 보이도록 반투명 둥근 배경 + 얇은 금테를 깐다.
       * (btn_dialog.webp 는 양끝이 투명하게 사라지는 검은 그라데이션 이미지라 테두리가 없음) */
      ctx.save();
      rr(ctx, x + 6, y + 4, W - 12, H - 8, 16);
      ctx.fillStyle = disabled ? 'rgba(8,8,8,0.42)' : (pushed ? 'rgba(52,40,16,0.66)' : 'rgba(8,12,10,0.56)');
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = disabled ? 'rgba(120,108,80,0.35)' : (pushed ? 'rgba(255,232,160,0.95)' : 'rgba(212,175,95,0.62)');
      ctx.stroke();
      ctx.restore();
      const base = (pushed && !disabled) ? (IMG.btn_dialog_push || IMG.btn_dialog) : IMG.btn_dialog;
      ctx.save();
      if(disabled) ctx.filter = 'saturate(0.10) brightness(0.42)';
      ctx.drawImage(base, x, y, W, H);
      ctx.restore();
      /* 버튼 폭을 넘는 긴 선택지는 폰트를 줄여 프레임 밖으로 넘치지 않게 한다 */
      let fs = 40;
      ctx.save(); ctx.font = `700 ${fs}px ${TITLE_FONT}`;
      const tw = ctx.measureText(text || '').width;
      ctx.restore();
      const maxW = W - 96;
      if(tw > maxW) fs = Math.max(22, Math.floor(fs * maxW / tw));
      if(disabled){
        // 잔액 부족 등 비활성 선택지: 흐린 회색 글씨 + (잔액 부족) 표시
        ctx.save();
        ctx.font = `700 ${fs}px ${TITLE_FONT}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#5a5444';
        ctx.fillText((text || '') + '  (잔액 부족)', x + W/2, y + H/2);
        ctx.restore();
      } else {
        goldText(ctx, text||'', x+W/2, y+H/2, fs, TITLE_FONT,
          {align:'center', baseline:'middle', weight:700});
      }
      strokeBox(ctx, x, y, W, H, 'rgba(255,220,120,0.9)');
    },
    hit(px, py, x, y){
      return px>=x && px<=x+W && py>=y && py<=y+H;
    },
  };
})(window);
