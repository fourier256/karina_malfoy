'use strict';
/* chip_dialog_box.js — 1048×256 대화 박스.
 *  좌측 256×256 머그샷, 우측에 화자 이름(윗줄) + 대사 본문(타이핑, 아랫줄).
 *  이 칩은 "박스 + 머그샷 + 이름 + 주어진 본문 문자열"만 그린다.
 *  타이핑 진행(몇 글자까지 보일지)과 상태 관리는 draw_dialog 렌더러가 한다.
 *  머그샷 셀 컷팅: images 시트에서 (col,row) 셀을 잘라 그린다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, LAYOUT, goldText, bodyText, GOTHIC_FONT, BODY_FONT, strokeBox } = C;
  const D = global.GAME_DATA;

  const W = LAYOUT.dialogW, H = LAYOUT.dialogH;     // 1048×256
  const MUG = LAYOUT.dialogMugSize;                 // 256

  // 머그샷 시트 정의 조회(slideshows.json과 같은 구조로 images 쪽에 둔다고 가정)
  function mugSheets(){ return (D.masters.config && D.masters.config.mugSheets) || null; }
  const mugCache = {};
  function mugImage(entry){
    if(!entry) return null;
    const sheets = mugSheets();
    const file = entry.file;
    if(mugCache[file]) return mugCache[file];
    const im = new Image();
    im.src = (sheets && sheets.root ? sheets.root : 'assets/image/ui/') + file;
    mugCache[file] = im;
    return im;
  }
  function drawMug(ctx, x, y, mugKey){
    const sheets = mugSheets();
    const entry = sheets && mugKey ? sheets.map[mugKey] : null;
    const cell = (sheets && sheets.cell) || 256;
    const img = mugImage(entry);
    if(entry && img && img.complete && img.naturalWidth){
      ctx.drawImage(img, entry.col*cell, entry.row*cell, cell, cell, x, y, MUG, MUG);
    }
    // 머그샷 없으면 그냥 비워둔다(플레이스홀더 단계).
  }

  global.ChipDialogBox = {
    W, H, MUG,
    // visibleText: 지금 보여줄 본문(타이핑 반영된 부분 문자열). name: 화자. mugKey: 머그샷 키.
    draw(ctx, x, y, name, visibleText, mugKey){
      drawMug(ctx, x+12, y, mugKey);
      ctx.drawImage(IMG.dialog_box, x, y, W, H);
      // 화자 이름 (머그샷 오른쪽, 윗줄)
      const textX = x + MUG + 32;
      goldText(ctx, name||'', textX, y+56, 40, GOTHIC_FONT, {align:'left', baseline:'middle'});
      // 본문 (이름 아래, 마진 두고)
      bodyText(ctx, visibleText||'', textX, y+96, 30, BODY_FONT, W-(MUG+32)-32, 10, true);
      strokeBox(ctx, x, y, W, H, 'rgba(255,160,120,0.9)');
    },
  };
})(window);
