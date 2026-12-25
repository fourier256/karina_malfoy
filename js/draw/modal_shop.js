'use strict';
/* modal_shop.js — 단일 공용 상점 모달.
 *  아이템 셀을 선택하면 _shop_selected_item / _shop_selected_price / _shop_mode 를 설정하고
 *  sys_shop_on_item_click 트리거를 실행하여 카리나 브리핑 + [응]/[아니] 확인 절차를 거친다.
 *
 *  [에셋] 셀: IMG.inven_cell / IMG.inven_cell_selected, 스크롤바: IMG.scroll_bar + IMG.scroll_cursor
 *  [표시] 셀 안에 아이콘 → 아이템 이름 → 가격 순으로 표기한다. 품절이면 SOLD 표시.
 *  [탭]   탭 폭 = 셀 폭(CELL), 같은 열 위치에 놓는다. 높이는 탭 이미지의 원본 비율로 정한다.
 *         구매/판매 2개만 그리고 오른쪽은 비워 둔다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, goldText, TITLE_FONT, BODY_FONT, strokeBox } = C;
  const D = global.GAME_DATA;

  const Frame = () => global.ChipModalFrame;

  const TABS = ['buy','sell'];
  const TAB_LABELS = { buy:'구매', sell:'판매' };
  const COLS = 4;
  const PAD = 56, TAB_H = 96;          // TAB_H: 탭 이미지를 못 읽었을 때만 쓰는 기본 높이
  const TAB_GAP_BELOW = 20;            // 탭과 그리드 사이 간격
  const CELL = 210, CELL_GAP = 12;
  const GRID_W = COLS * CELL + (COLS - 1) * CELL_GAP;   // 876

  // ── 스크롤바 (modal_inventory.js 와 같은 값. SRC 값은 원본 이미지 픽셀 기준) ──
  const BAR_CAP_SRC   = 64;   // scroll_bar 위/아래 화살촉 장식의 높이
  const BAR_INNER_PAD = 4;    // 커서가 화살촉에 닿지 않게 두는 여백 (화면 px)
  const CUR_CAP_SRC   = 12;   // scroll_cursor 위/아래 둥근 끝의 높이
  const CUR_MIN_H     = 48;   // 커서 최소 높이 (화면 px)
  const SB_MARGIN     = 8;    // 그리드와 스크롤바 사이 최소 간격 (화면 px)

  let tab = 'buy', selected = null, scrollY = 0;

  function isOwned(id){
    if(id == null) return false;
    const key = String(id);
    for(const t of D.INV_TABS){
      const arr = D.invTab(t) || [];
      for(let i = 0; i < arr.length; i++) if(arr[i] != null && String(arr[i]) === key) return true;
    }
    return false;
  }
  function entries(){
    // 포션·소모품은 이미 보유 중이어도 다시 살 수 있다(수량은 가방의 별도 칸으로 쌓인다).
    // 장비·의상·주문서·유물 등 비소모품은 기존대로 중복 보유 시 구매 목록에서 숨긴다.
    if(tab === 'buy') return (D.shopItems || []).filter(e => D.isConsumableItem(e.itemId) || !isOwned(e.itemId));
    const inv = D.invTab('valuable');
    const list = [];
    inv.forEach((id, slot)=>{
      if(id != null){
        const it = D.itemById(id);
        const sellPrice = it && it.sellPrice != null ? Number(it.sellPrice) : Math.floor(((it && it.price) || 100) * 0.5);
        list.push({ itemId:id, price:sellPrice, fromSlot:slot });
      }
    });
    return list;
  }

  // ── 탭: 폭은 CELL 로 고정, 높이는 이미지 원본 비율 ──
  // (이미지는 로드가 끝나야 크기를 알 수 있으므로 상수가 아니라 함수로 매번 계산한다)
  function tabImg(active){ return active ? (IMG.tab_active || IMG.tab) : IMG.tab; }
  function tabHeightOf(im){
    if(!(im instanceof HTMLImageElement) || !im.naturalWidth) return TAB_H;   // 미로드/플레이스홀더
    return Math.round(CELL * im.naturalHeight / im.naturalWidth);
  }
  // 탭 줄 전체 높이 = 일반/활성 탭 중 높은 쪽 (탭을 바꿔도 그리드 위치가 흔들리지 않게)
  function tabRowH(){
    return Math.max(tabHeightOf(IMG.tab), tabHeightOf(tabImg(true)));
  }
  function gridTop(){ return PAD + tabRowH() + TAB_GAP_BELOW; }

  // 탭 i 는 그리드의 i 번째 열과 같은 x 에 놓인다. 탭 줄의 아래쪽에 맞춰 정렬한다.
  function tabRect(o, i){
    const h = tabHeightOf(tabImg(TABS[i] === tab));
    return {
      x: o.x + PAD + i*(CELL + CELL_GAP),
      y: o.y + PAD + tabRowH() - h,
      w: CELL,
      h,
    };
  }

  // 하단 푸터가 없어졌으므로 뷰포트는 모달 하단 PAD 까지 쓴다
  function gridViewport(o){
    return { x:o.x+PAD, y:o.y+gridTop(), w:Frame().W-PAD*2, h:Frame().H-gridTop()-PAD };
  }
  function cellRect(o, idx){
    const col = idx % COLS, row = (idx / COLS) | 0;
    return { x:o.x+PAD + col*(CELL+CELL_GAP), y:o.y+gridTop() + row*(CELL+CELL_GAP) - scrollY, w:CELL, h:CELL };
  }

  // 스크롤 범위 (draw / scrollBy 공용). 목록 길이가 바뀌면(판매 후 등) 범위도 달라진다.
  function contentHeight(count){
    const rows = Math.max(1, Math.ceil(count / COLS));
    return rows*(CELL+CELL_GAP) - CELL_GAP;
  }
  function maxScrollOf(vp, count){ return Math.max(0, contentHeight(count) - vp.h); }

  function img(ctx, im, x, y, w, h){
    if(im) ctx.drawImage(im, x, y, w, h);   // 에셋 키가 없어도 렌더 루프가 죽지 않게
  }
  const natW = im => im.naturalWidth  || im.width;
  const natH = im => im.naturalHeight || im.height;

  // 세로 3분할: 위 끝(capSrc) / 늘어나는 가운데 / 아래 끝(capSrc). scale 은 가로 배율.
  function sliceV(ctx, im, x, y, w, h, capSrc, scale){
    if(!im) return;
    const iw = natW(im), ih = natH(im);
    const cap = Math.round(capSrc * scale);
    if(ih <= capSrc*2 || h <= cap*2){ ctx.drawImage(im, x, y, w, h); return; }
    ctx.drawImage(im, 0, 0,             iw, capSrc,            x, y,           w, cap);
    ctx.drawImage(im, 0, capSrc,        iw, ih - capSrc*2,     x, y + cap,     w, h - cap*2);
    ctx.drawImage(im, 0, ih - capSrc,   iw, capSrc,            x, y + h - cap, w, cap);
  }

  /* 아이템 개별 아이콘(icon 필드, assets/image 기준 상대경로) 지연 로딩 캐시 */
  const iconCache = new Map();
  function itemIconImg(rel){
    if(!rel) return null;
    const key = String(rel);
    let rec = iconCache.get(key);
    if(!rec){
      rec = { im: new Image(), ok: false };
      iconCache.set(key, rec);
      rec.im.onload = () => { rec.ok = true; };
      rec.im.src = C.IMG_ROOT + key;
    }
    return rec.ok ? rec.im : null;
  }
  function itemIcon(ctx, itemId, r, dim){
    if(itemId == null) return;
    const it = D.itemById(itemId);
    const box = 118;
    const bx = r.x + (r.w - box)/2, by = r.y + 8;
    ctx.save(); if(dim) ctx.globalAlpha = 0.35;
    // 개별 투명 PNG 아이콘(icon 필드) 우선 — 없으면 기존 4열 시트(sheetIndex) 폴백
    const ic = (it && it.icon) ? itemIconImg(it.icon) : null;
    if(ic && ic.naturalWidth){
      ctx.drawImage(ic, bx, by, box, box);
    } else {
      const si = (it && it.sheetIndex != null) ? it.sheetIndex : (Number.isInteger(Number(itemId)) ? Number(itemId) : 0);
      ctx.drawImage(IMG.item_sheet, (si%4)*256, Math.floor(si/4)*256, 256, 256, bx, by, box, box);
    }
    ctx.restore();
  }
  function itemName(itemId){
    const it = D.itemById(itemId);
    return (it && it.name) ? String(it.name) : (itemId == null ? '' : String(itemId));
  }
  // 셀 하단(가격 위)에 아이템 이름을 1~2줄로 배치. 긴 이름은 폰트를 줄여 너비에 맞춘다.
  function layoutName(ctx, text, maxW){
    const s = String(text || '').trim();
    if(!s) return { lines: [], size: 16 };
    const words = s.split(/\s+/);
    const cands = [];
    const push = arr => { const a = arr.filter(Boolean); if(a.length) cands.push(a); };
    push([s]);
    if(words.length >= 2){
      push([words[0], words.slice(1).join(' ')]);
      if(words.length >= 3){
        const mid = Math.ceil(words.length / 2);
        push([words.slice(0, mid).join(' '), words.slice(mid).join(' ')]);
      }
    }
    const sizes = [18,17,16,15,14,13,12,11];
    let best = null;
    for(const lines of cands){
      if(lines.length > 2) continue;
      for(const size of sizes){
        ctx.save();
        ctx.font = `600 ${size}px ${BODY_FONT}`;
        const fits = lines.every(l => ctx.measureText(l).width <= maxW);
        ctx.restore();
        if(fits){
          if(!best || size > best.size || (size === best.size && lines.length < best.lines.length)) best = { lines, size };
          break;
        }
      }
    }
    return best || { lines: [s], size: 10 };
  }
  function drawItemName(ctx, name, r){
    const maxW = r.w - 18;
    const { lines, size } = layoutName(ctx, name, maxW);
    if(!lines.length) return;
    const lineH = size + 2;
    const lastCenter = r.y + r.h - 46 - size/2;
    let y = lastCenter - (lines.length - 1) * lineH;
    ctx.save();
    ctx.font = `600 ${size}px ${BODY_FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,6,2,0.92)';
    const grad = ctx.createLinearGradient(0, y - size/2, 0, lastCenter + size/2);
    grad.addColorStop(0, '#fff3c4'); grad.addColorStop(0.55, '#f0d489'); grad.addColorStop(1, '#c39b48');
    for(const ln of lines){
      ctx.strokeText(ln, r.x + r.w/2, y);
      ctx.fillStyle = grad; ctx.fillText(ln, r.x + r.w/2, y);
      y += lineH;
    }
    ctx.restore();
  }

  function drawScrollbar(ctx, vp, count){
    const maxScroll = maxScrollOf(vp, count);
    if(maxScroll <= 0) return;                         // 스크롤할 내용이 없으면 표시하지 않음
    const bar = IMG.scroll_bar, cur = IMG.scroll_cursor;
    if(!bar || !cur) return;

    // 가로: 원본 폭을 쓰되, 그리드 오른쪽 여백에 안 들어가면 비율을 유지한 채 줄인다
    const margin = vp.w - GRID_W;                      // 그리드 오른쪽 남는 폭 (936 - 876 = 60)
    const barW = Math.min(natW(bar), margin - SB_MARGIN);
    const s = barW / natW(bar);                        // 트랙·커서 공통 배율
    const barX = vp.x + GRID_W + Math.round((margin - barW) / 2);

    sliceV(ctx, bar, barX, vp.y, barW, vp.h, BAR_CAP_SRC, s);

    const capH   = Math.round(BAR_CAP_SRC * s);
    const innerY = vp.y + capH + BAR_INNER_PAD;
    const innerH = vp.h - capH*2 - BAR_INNER_PAD*2;

    const curW = Math.round(natW(cur) * s);
    const curX = barX + Math.round((barW - curW) / 2);
    const thumbH = Math.min(innerH, Math.max(CUR_MIN_H, Math.round(innerH * vp.h / contentHeight(count))));
    const thumbY = innerY + Math.round((innerH - thumbH) * (scrollY / maxScroll));
    sliceV(ctx, cur, curX, thumbY, curW, thumbH, CUR_CAP_SRC, s);
  }

  /* 상품 선택 시 가격·효과·착용 나이 제한을 한 줄로 요약 — 대사 끝에 자동 부착된다 (_shop_selected_spec) */
  const STAT_KO = {
    magic:'마법', intellect:'지능', int:'지능', stamina:'체력', sta:'체력',
    charisma:'카리스마', cha:'카리스마', charm:'매력', chm:'매력', morality:'도덕성', mor:'도덕성',
    stress:'스트레스', fatigue:'피로도', affection:'호감도', madness:'광기',
  };
  function itemSpecText(itemId, price, mode){
    const it = D.itemById(itemId);
    const parts = [];
    parts.push((mode === 'sell' ? '판매가 ' : '가격 ') + price + ' G');
    const mods = (it && it.modifiers) || {};
    const eff = Object.keys(mods).filter(k => Number(mods[k]))
      .map(k => (STAT_KO[k] || k) + ' ' + (Number(mods[k]) > 0 ? '+' : '') + Number(mods[k]));
    if(eff.length) parts.push('효과: ' + eff.join(', '));
    else if(it && it.desc) parts.push(String(it.desc));
    const g = it && it.ageGate;
    if(g){
      if(g.max != null && g.min != null) parts.push(g.min + '~' + g.max + '세만 착용');
      else if(g.max != null) parts.push(g.max + '세 이하만 착용');
      else if(g.min != null) parts.push(g.min + '세 이상 착용');
    }
    return '[' + parts.join(' · ') + ']';
  }

  global.ModalShop = {
    color:'rgba(193,160,90,0.9)',
    open(){ tab = 'buy'; selected = null; scrollY = 0; },
    setTab(t){
      if(TABS.includes(t)){
        tab = t; selected = null; scrollY = 0;
        D.setSystemVar('_shop_mode', tab);
        D.setSystemVar('_shop_selected_item', '');
        D.setSystemVar('_shop_selected_price', 0);
        D.setSystemVar('_shop_selected_spec', '');
        const trig = D.trigger('sys_shop_tab_switch') ? 'sys_shop_tab_switch'
          : (D.trigger('sys_shop_idle_buttons') ? 'sys_shop_idle_buttons' : null);
        if(trig){
          global.DrawCustomButtons.clear();
          global.GAME_INTERP.run(trig);
        }
      }
    },
    get tab(){ return tab; },
    get selectedEntry(){
      const e = entries();
      return (selected != null && e[selected]) ? e[selected] : null;
    },

    draw(ctx){
      const o = Frame().origin();
      Frame().draw(ctx, o.x, o.y, true, false);

      // 탭 바 (폭 = 셀 폭, 원본 비율 유지, 오른쪽은 비움)
      for(let i = 0; i < TABS.length; i++){
        const r = tabRect(o, i); const active = TABS[i] === tab;
        img(ctx, tabImg(active), r.x, r.y, r.w, r.h);
        goldText(ctx, TAB_LABELS[TABS[i]], r.x+r.w/2, r.y+r.h/2, 34, TITLE_FONT,
          {align:'center', baseline:'middle', weight:active?700:500});
      }

      // 그리드
      const vp = gridViewport(o);
      const list = entries();
      scrollY = Math.min(scrollY, maxScrollOf(vp, list.length));   // 목록이 줄어든 경우(판매 직후 등) 보정
      ctx.save();
      ctx.beginPath(); ctx.rect(vp.x, vp.y, vp.w, vp.h); ctx.clip();
      for(let i = 0; i < list.length; i++){
        const r = cellRect(o, i), e = list[i];
        if(r.y + r.h < vp.y || r.y > vp.y + vp.h) continue;   // 화면 밖 셀은 건너뜀
        const soldOut = tab === 'buy' && e.qty != null && e.qty <= 0;
        img(ctx, selected === i ? IMG.inven_cell_selected : IMG.inven_cell, r.x, r.y, r.w, r.h);
        itemIcon(ctx, e.itemId, r, soldOut);
        drawItemName(ctx, itemName(e.itemId), r);
        goldText(ctx, String(e.price) + 'G', r.x+r.w/2, r.y+r.h-22, 24, TITLE_FONT,
          {align:'center', baseline:'middle', weight:700});
        if(soldOut){
          ctx.save(); ctx.font = `24px ${TITLE_FONT}`; ctx.fillStyle = '#8a3a3a';
          ctx.textAlign = 'center'; ctx.fillText('SOLD', r.x+r.w/2, r.y+30); ctx.restore();
        }
      }
      /* 빈 목록 안내 — 판매할 귀중품이 없거나 진열 상품이 전부 품절일 때 */
      if(list.length === 0){
        const msg = (tab === 'sell') ? '판매할 수 있는 귀중품이 없습니다.' : '진열된 상품이 없습니다.';
        goldText(ctx, msg, vp.x + vp.w/2, vp.y + vp.h/2, 30, TITLE_FONT,
          {align:'center', baseline:'middle', weight:500});
      }
      ctx.restore();

      // 스크롤바 (현재 위치 표시)
      drawScrollbar(ctx, vp, list.length);

      strokeBox(ctx, o.x, o.y, Frame().W, Frame().H, this.color);
    },

    hitClose(px, py){ return Frame().hitClose(px, py); },
    onClose(){
      if(D.trigger('sys_shop_exit_to_street')) global.GAME_INTERP.chooseButton('sys_shop_exit_to_street');
      else global.GAME_LAYERS.showModal(null);
    },
    hitTab(px, py){
      const o = Frame().origin();
      for(let i = 0; i < TABS.length; i++){
        const r = tabRect(o, i);
        if(px>=r.x && px<=r.x+r.w && py>=r.y && py<=r.y+r.h) return i;
      }
      return -1;
    },
    hitCell(px, py){
      const o = Frame().origin();
      const vp = gridViewport(o);
      if(px<vp.x || px>vp.x+vp.w || py<vp.y || py>vp.y+vp.h) return -1;
      const list = entries();
      for(let i = 0; i < list.length; i++){
        const r = cellRect(o, i);
        if(px>=r.x && px<=r.x+r.w && py>=r.y && py<=r.y+r.h) return i;
      }
      return -1;
    },
    selectCell(i){
      const list = entries();
      const e = list[i];
      if(!e) return;
      if(tab === 'buy' && e.qty != null && e.qty <= 0){
        /* 품절 안내는 sys_shop_sold_out 트리거가 담당 */
        if(D.trigger('sys_shop_sold_out')) global.GAME_INTERP.chooseButton('sys_shop_sold_out');
        return;
      }
      selected = i;
      D.setSystemVar('_shop_mode', tab);
      D.setSystemVar('_shop_selected_item', e.itemId);
      D.setSystemVar('_shop_selected_price', e.price);
      D.setSystemVar('_shop_selected_spec', itemSpecText(e.itemId, e.price, tab));
      if(D.trigger('sys_shop_on_item_click')){
        global.GAME_INTERP.chooseButton('sys_shop_on_item_click');
      }
    },
    selectTabIndex(i){ if(i>=0 && i<TABS.length) this.setTab(TABS[i]); },
    scrollBy(dy){
      const vp = gridViewport(Frame().origin());
      scrollY = Math.max(0, Math.min(maxScrollOf(vp, entries().length), scrollY + dy));
    },
  };
})(window);
