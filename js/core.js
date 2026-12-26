'use strict';
/* core.js — 공용 상수·로더·텍스트 렌더 유틸 + 오프스크린 버퍼 헬퍼.
 *  논리 해상도 1080×1920 (세로 스마트폰). 모든 좌표는 이 좌표계 기준.
 *  각 draw 모듈은 전용 오프스크린 캔버스에 (0,0)·alpha=1·offset=0 으로만 그리고
 *  그 캔버스를 반환한다. 애니/위치/알파 합성은 layers/draw 쪽에서만 적용.
 */
(function (global) {
  const SCENE_W = 1080, SCENE_H = 1920;

  // [추가] hub 패널 기준 단위. year 카드 = 12U×6U, status 카드 = 12U×12U.
  //  임시값이므로 year/card 이미지를 등록한 뒤 (이미지 가로 px / 12)로 교체할 것.
  const U = 32;

  // 레이아웃 기준점 (설계 명세 반영)
  const LAYOUT = {
    margin: 16,
    standCenterOffsetY: 128,   // 화면 중앙에서 아래로 128px
    standW: 900, standH: 1600,
    modalCenterOffsetY: -200,  // 화면 중앙에서 위로 200px
    modalW: 1048, modalH: 1048,
    dialogW: 1048, dialogH: 256,
    dialogMugSize: 256,
  };

  // 이미지 에셋 매니페스트. (실제 파일명은 tree.log 기준)
  //  - 원형 버튼: button_circle*.webp / button_circle_pushed.webp
  //  - 그 외 버튼: btn_*.webp / btn_*_push.webp
  const IMG_ROOT = 'assets/image/';
  const ASSETS = {
    // UI 칩
    btn_circle:        'ui/btn_circle.webp',
    btn_circle_push:   'ui/btn_circle_pushed.webp',
    btn_text:          'ui/btn_text.webp',
    btn_text_push:     'ui/btn_text_push.webp',
    button_bottom:      'ui/button_bottom.webp',
    button_bottom_push: 'ui/button_bottom_push.webp',
    btn_long:          'ui/btn_long.webp',
    btn_long_push:     'ui/btn_long_push.webp',
    btn_dialog:        'ui/btn_dialog.webp',
    btn_dialog_push:   'ui/btn_dialog_push.webp',
    modal_frame:       'ui/modal_frame.webp',
    modal_close:       'ui/modal_close.webp',
    dialog_box:        'ui/dialog_box.webp',
    tab:               'ui/tab.webp',
    tab_active:        'ui/tab_active.webp',
    // consol 아이콘 (원형 버튼 안에 올림)
    icon_dialog:       'ui/icon_dialog.webp',
    icon_inventory:    'ui/icon_inventory.webp',
    icon_outing:       'ui/icon_outing.webp',
    icon_social:       'ui/icon_social.webp',
    icon_schedule:     'ui/icon_schedule.webp',
    icon_menu:         'ui/icon_menu.webp',
    // 아이템 시트 (4열 그리드)
    item_sheet:        'item/items_00.webp',
    // [추가] hub 패널 (year 카드 / status 카드 / 머그샷 시트 / 스탯 아이콘 시트)
    //  파일명은 추측값. tree.log 기준 실제 파일명으로 교체할 것.
    year:              'ui/year.webp',
    card:              'ui/card.webp',
    card_small:        'ui/card_small.webp',
    schedule_box:          'ui/schedule_box.webp',            // [추가] 일반 상태
    schedule_box_selected: 'ui/schedule_box_selected.webp',   // [추가] 선택(글로우) 상태
    mug:               'ui/karina_neutral.webp',
    icon:              'ui/icon_status.webp',
        // 인벤토리 셀 / 스크롤바
    inven_cell:            'ui/inven_cell.webp',
    inven_cell_selected:   'ui/inven_cell_selected.webp',
    inven_cell_equiped:    'ui/inven_cell_equiped.webp',   // 파일명 철자(equiped)는 말씀하신 그대로
    scroll_bar:            'ui/scroll_bar.webp',
    scroll_cursor:         'ui/scroll_cursor.webp',
  };

  const IMG = {};

  // 로드 실패 시 눈에 띄는 마젠타/검정 체크무늬 캔버스를 대신 돌려준다.
  // (drawImage는 canvas도 이미지 소스로 받으므로 IMG 사용처는 수정 불필요)
  function makeMissingPlaceholder(){
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#f0f'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#000'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32);
    return c;
  }

  function loadImg(src){
    return new Promise((res)=>{
      const im = new Image();
      im.onload = ()=>res(im);
      im.onerror = ()=>{
        console.error('이미지 로드 실패:', src);
        res(makeMissingPlaceholder());
      };
      im.src = src;
    });
  }
  function loadImages(map){
    const keys = Object.keys(map);
    return Promise.all(keys.map(k=>loadImg(IMG_ROOT + map[k])))
      .then(arr=>{ const o={}; keys.forEach((k,i)=>o[k]=arr[i]); return o; });
  }
  function loadFonts(list){
    if(!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all((list||[]).map(s=>document.fonts.load(s)))
      .then(()=>document.fonts.ready).catch(()=>{});
  }

  const TITLE_FONT = `"Cinzel","Trajan Pro",serif`;
  const BODY_FONT  = `"Noto Sans KR",system-ui,sans-serif`;
  const GOTHIC_FONT= `"UnifrakturMaguntia","Cinzel",serif`;

  // 황금빛 텍스트 (제목·수치용)
  function goldText(ctx, text, x, y, size, font, opts){
    opts = opts || {};
    const align = opts.align||'left', baseline = opts.baseline||'alphabetic';
    let top, bot;
    if(baseline==='middle'){ top=y-size*0.55; bot=y+size*0.55; }
    else { top=y-size*0.85; bot=y+size*0.15; }
    ctx.save();
    ctx.font = `${opts.weight?opts.weight+' ':''}${size}px ${font}`;
    ctx.textAlign = align; ctx.textBaseline = baseline;
    const g = ctx.createLinearGradient(0, top, 0, bot);
    g.addColorStop(0,'#fff3c4'); g.addColorStop(0.35,'#f4d070');
    g.addColorStop(0.70,'#c99a3a'); g.addColorStop(1,'#6e4a16');
    ctx.shadowColor='rgba(0,0,0,0.55)'; ctx.shadowBlur=2; ctx.shadowOffsetY=2;
    ctx.lineJoin='round'; ctx.lineWidth=Math.max(2,size*0.04);
    ctx.strokeStyle='rgba(40,24,0,0.85)'; ctx.strokeText(text,x,y);
    ctx.shadowColor='transparent'; ctx.fillStyle=g; ctx.fillText(text,x,y);
    ctx.restore();
  }

  // 알파 적용 황금 텍스트 (오프스크린 경유로 깔끔한 알파)
  function goldTextAlpha(ctx, text, x, y, size, font, alpha, opts){
    opts = opts || {};
    if(alpha>=1){ goldText(ctx,text,x,y,size,font,opts); return; }
    if(alpha<=0) return;
    const align = opts.align||'left', baseline = opts.baseline||'alphabetic';
    const pad = Math.ceil(size*0.9);
    ctx.save(); ctx.font = `${opts.weight?opts.weight+' ':''}${size}px ${font}`;
    const tw = Math.ceil(ctx.measureText(text).width); ctx.restore();
    const w = tw+pad*2, h = Math.ceil(size*2.2)+pad*2;
    const tmp = document.createElement('canvas'); tmp.width=w; tmp.height=h;
    goldText(tmp.getContext('2d'), text, w/2, h/2, size, font,
      Object.assign({}, opts, {align:'center', baseline:'middle'}));
    let dx = align==='center' ? x-w/2 : align==='right' ? x-w+pad : x-pad;
    let dy = baseline==='middle' ? y-h/2 : baseline==='top' ? y-pad : y-h/2-size*0.35;
    ctx.save(); ctx.globalAlpha=alpha; ctx.drawImage(tmp,dx,dy); ctx.restore();
  }

  // 한글 줄바꿈 금칙: 줄 맨 앞에 오면 안 되는 닫는 괄호·문장부호
  const NO_LINE_START = new Set(Array.from(')]}）】》」』〉”’、。,.!?…·:;%~\'"'));
  // 줄 맨 끝에 오면 안 되는 여는 괄호
  const NO_LINE_END = new Set(Array.from('([{（【《「『〈“‘'));

  // 본문 텍스트 (대사·설명용, 자동 줄바꿈). byChar=true면 글자 단위 래핑(한글).
  //  글자 단위 래핑에서도 닫는 문장부호가 다음 줄 맨 앞으로 떨어지지 않게 금칙 처리를 한다.
  function bodyText(ctx, text, x, y, size, font, maxWidth, lineGap, byChar){
    if(!text) return;
    ctx.save();
    ctx.font = `${size}px ${font}`; ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillStyle='#f2f2f2';
    ctx.shadowColor='rgba(0,0,0,0.6)'; ctx.shadowBlur=2; ctx.shadowOffsetY=1;
    let yy = y;
    // 명시적 개행(\n) 우선 분해 후 각 줄을 폭 기준으로 재래핑
    for(const para of String(text).split('\n')){
      const units = byChar ? Array.from(para) : para.split(' ');
      let line = '';
      for(let i = 0; i < units.length; i++){
        const u = units[i];
        const t = byChar ? (line+u) : (line ? line+' '+u : u);
        if(ctx.measureText(t).width > maxWidth && line){
          let outLine = line, carry = '';
          if(byChar){
            /* 다음 줄 첫 글자가 닫는 문장부호면, 직전 글자(들)를 함께 다음 줄로 넘긴다 */
            if(NO_LINE_START.has(u)){
              let cut = outLine.length;
              while(cut > 2 && NO_LINE_START.has(outLine[cut-1])) cut--;
              if(cut > 1){ carry = outLine.slice(cut-1); outLine = outLine.slice(0, cut-1); }
            } else if(outLine.length > 1 && NO_LINE_END.has(outLine[outLine.length-1])){
              carry = outLine[outLine.length-1]; outLine = outLine.slice(0, -1);
            }
          }
          ctx.fillText(outLine, x, yy); yy += size+lineGap; line = carry + u;
        } else line = t;
      }
      ctx.fillText(line, x, yy); yy += size+lineGap;
    }
    ctx.restore();
    return yy; // 다음 줄 y
  }

  // ── 오프스크린 버퍼 헬퍼 ──
  function Buffer(w, h){
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.w = 0; this.h = 0;
    if(w && h) this.resize(w, h);
  }
  Buffer.prototype.resize = function(w, h){
    w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
    if(this.w===w && this.h===h) return;
    this.w=w; this.h=h; this.canvas.width=w; this.canvas.height=h;
  };
  Buffer.prototype.begin = function(w, h){
    if(w && h) this.resize(w, h);
    this.ctx.setTransform(1,0,0,1,0,0);
    this.ctx.clearRect(0,0,this.w,this.h);
    return this.ctx;
  };

  const smooth = t => { t=t<0?0:t>1?1:t; return t*t*(3-2*t); };
  const clamp01 = t => t<0?0:t>1?1:t;

  const CORE = {
    SCENE_W, SCENE_H, LAYOUT, IMG_ROOT, ASSETS, IMG,
    U,   // [추가]
    loadImg, loadImages, loadFonts,
    goldText, goldTextAlpha, bodyText,
    TITLE_FONT, BODY_FONT, GOTHIC_FONT,
    Buffer, smooth, clamp01,
    DEBUG_STROKE: false,
  };

  function strokeBox(ctx, x, y, w, h, color){
    if(!CORE.DEBUG_STROKE) return;
    ctx.save(); ctx.strokeStyle=color||'rgba(255,60,60,0.9)';
    ctx.lineWidth=2; ctx.strokeRect(x+1,y+1,w-2,h-2); ctx.restore();
  }
  CORE.strokeBox = strokeBox;

  global.GAME_CORE = CORE;
})(window);
