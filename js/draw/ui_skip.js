'use strict';
/* ui_skip.js — 텀 진행 중에만 뜨는 [건너뛰기] 버튼.
 *  누르면 인터프리터가 남은 10일을 즉시 계산(성공/실패 결과 반영)하고
 *  페이드 아웃/인으로 정산 화면에 도달한다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, SCENE_W, SCENE_H, goldText, TITLE_FONT } = C;

  const W = 320, H = 96;
  const X = SCENE_W - 16 - W;
  const Y = 420;                      // 상단 허브 카드 바로 아래 (항상 시야에 들어오는 위치)

  let visible = false, pressed = false, showAt = 0;

  function t() { return performance.now(); }

  const mod = {
    get visible() { return visible; },
    get rect() { return { x: X, y: Y, w: W, h: H }; },

    show() { visible = true; pressed = false; showAt = t(); },
    hide() { visible = false; pressed = false; },
    setPressed(v) { pressed = !!v; },

    draw(ctx) {
      if (!visible) return;
      const a = Math.min(1, (t() - showAt) / 220);
      ctx.save();
      ctx.globalAlpha = a * (pressed ? 0.78 : 1);

      const img = IMG.btn_long;
      if (img && img.naturalWidth) {
        ctx.drawImage(img, X, Y, W, H);
      } else {
        ctx.fillStyle = 'rgba(193,160,90,0.22)';
        ctx.fillRect(X, Y, W, H);
        ctx.strokeStyle = 'rgba(220,190,110,0.9)';
        ctx.lineWidth = 3;
        ctx.strokeRect(X + 2, Y + 2, W - 4, H - 4);
      }
      goldText(ctx, '건너뛰기 ▶▶', X + W / 2, Y + H / 2, 32, TITLE_FONT,
        { align: 'center', baseline: 'middle', weight: 700 });
      ctx.restore();
    },

    hit(px, py) {
      return visible && px >= X && px <= X + W && py >= Y && py <= Y + H;
    },

    tick() {
      // 노출 조건(대칭): 시스템 변수 _skip_on == 1(텀 진행 중) 이거나 슬라이드 모달이 떠 있을 때만.
      // 어느 쪽도 아니면 자동으로 내린다(이전에는 켜는 조건만 있고 내리는 조건이 없어 잔류했다).
      let skipOn = false;
      try {
        const D = global.GAME_DATA;
        skipOn = Number(D && D.getSystemVar('_skip_on', true)) === 1;
      } catch (e) { skipOn = false; }
      const L = global.GAME_LAYERS;
      const slideOn = !!(L && L.visible && L.visible.modal && L.modalKind === 'slideshow');
      const want = skipOn || slideOn;
      if (want && !visible) { visible = true; pressed = false; showAt = t(); }
      else if (!want && visible) { visible = false; pressed = false; }
    },
    trigger() {
      if (!visible) return false;
      if (global.GAME_INTERP && global.GAME_INTERP.skipTerm) return global.GAME_INTERP.skipTerm();
      return false;
    },
  };

  global.SkipButton = mod;
})(window);
