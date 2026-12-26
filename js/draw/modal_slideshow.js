'use strict';
/* modal_slideshow.js — modal 레이어용 슬라이드쇼 뷰.
 *  DrawSlideshow가 그린 (0,0) 기준 뷰포트 버퍼를 모달 프레임 안 중앙에 blit한다.
 *  수업 등에서 set_slideshow_visible + set_slide로 노출.
 *  프레임 없이 꽉 찬 슬라이드쇼를 원하면 config로 frameless 옵션을 줄 수도 있으나,
 *  일단 모달 프레임 안에 넣는 기본형으로 둔다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { strokeBox } = C;

  const Frame = () => global.ChipModalFrame;
  /* modal_frame.webp 원본(1044×1044)의 테두리 두께 46px 을 그리는 크기(W×H=1048)에 비례 매핑.
   *  슬라이드 버퍼(960×960)를 테두리 안쪽에 정확히 맞춰 그린다. */
  const FRAME_SRC = 1044, FRAME_BORDER_SRC = 46;

  global.ModalSlideshow = {
    color:'rgba(180,220,255,0.9)',
    draw(ctx){
      const o = Frame().origin();
      Frame().draw(ctx, o.x, o.y, false, false);   // 슬라이드쇼는 보통 닫기 버튼 없이 연출 흐름
      const buf = global.DrawSlideshow.render();
      const img = C.IMG && C.IMG.modal_frame;
      const srcW = (img && (img.naturalWidth || img.width)) || FRAME_SRC;
      const k = Frame().W / srcW;                  // 1048 / 1044
      const inset = FRAME_BORDER_SRC * k;          // ≈ 46.18px
      const dw = Frame().W - inset * 2, dh = Frame().H - inset * 2;
      const dx = o.x + inset, dy = o.y + inset;
      ctx.drawImage(buf, dx, dy, dw, dh);
      strokeBox(ctx, o.x, o.y, Frame().W, Frame().H, this.color);
    },
    // 슬라이드쇼는 연출 흐름이 제어하므로 입력 히트는 기본적으로 없음.
    hitClose(){ return false; },
  };
})(window);
