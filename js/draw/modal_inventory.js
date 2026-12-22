'use strict';
/* modal_inventory.js — 인벤토리 모달. 4열 그리드 + 의상/마법/유물/귀중품 탭.
 *  아이템 셀을 선택하면 _inv_tab / _inv_selected_slot / _inv_selected_item / _inv_selected_equipped 를 설정하고
 *  inv_on_item_click 트리거(script_item.json)를 실행하여 카리나 브리핑 + [응]/[아니] 확인 절차를 거친다.
 *
 *  [마법 탭]
 *   - 고정 24칸이 아니라 '게임에 존재하는 모든 주문' 카탈로그(전투 cards.json 83종 + 이벤트로 얻는 마법 카드 20종 + 마법서)
 *     를 티어(1→4→인피니툼) 순서로 늘어세운다.
 *   - 보유 주문은 아이콘·이름을, 아직 습득하지 못한 주문은 같은 자리에 '?' 칸을 그린다.
 *   - 인피니툼 형태는 원본 3·4티어 주문을 습득하면 함께 열린다(전투 엔진의 registerCodex 와 같은 규칙).
 *   - 다른 탭(cloth / relic / valuable)은 기존 4×6(INV_SIZE=24) 슬롯 동작을 그대로 유지한다.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, goldText, TITLE_FONT, BODY_FONT, strokeBox, IMG_ROOT } = C;
  const D = global.GAME_DATA;

  const Frame = () => global.ChipModalFrame;

  const TABS = D.INV_TABS;
  const TAB_LABELS = { cloth:'의상', magic:'마법', relic:'유물', valuable:'귀중품' };
  const COLS = 4;

  const PAD = 56;
  const TAB_H = 96;
  const TAB_GAP_BELOW = 20;
  const CELL = 210;
  const CELL_GAP = 12;
  const GRID_W = COLS * CELL + (COLS - 1) * CELL_GAP; // 876
  const TIER_HEAD_H = 58;
  // 셀 안 구성: 위쪽 아이콘 박스 + 아래쪽 이름(1~2줄, 자동 축소)
  const ITEM_ICON = 146;
  const SPELL_ICON = 126;

  const BOTH_SELECTED_ALPHA = 0.5;

  const BAR_CAP_SRC   = 64;
  const BAR_INNER_PAD = 4;
  const CUR_CAP_SRC   = 12;
  const CUR_MIN_H     = 48;
  const SB_MARGIN     = 8;

  const TIER_LABEL = { 1:'1티어', 2:'2티어', 3:'3티어', 4:'4티어', 5:'인피니툼' };
  const FALLBACK_STARTERS = ['defend','strike','confusion','salvio','depulso'];

  let tab = TABS[0];
  let selected = null;
  let scrollY = 0;

  /* ── 주문 아이콘(아이템 icon 필드: assets/image 기준 상대경로) 지연 로딩 ── */
  const iconCache = new Map();
  function iconImg(rel){
    if(!rel) return null;
    const key = String(rel);
    let rec = iconCache.get(key);
    if(!rec){
      rec = { im: new Image(), ok: false, failed: false };
      iconCache.set(key, rec);
      rec.im.onload = () => { rec.ok = true; };
      rec.im.onerror = () => { rec.failed = true; };
      rec.im.src = IMG_ROOT + key;
    }
    return rec.ok ? rec.im : null;
  }
  /* 아이콘 파일이 아예 없거나 로드 실패 → 문자 기호 폴백 (로딩 중에만 빈 육각형 유지) */
  function iconFailed(rel){
    const rec = rel ? iconCache.get(String(rel)) : null;
    return !!(rec && rec.failed);
  }

  /* ── 전체 주문 카탈로그 (티어 순) ─────────────────────────────── */
  let catalogCache = null;
  function buildCatalog(){
    const cardsDoc = (D.masters && D.masters.cards) || {};
    const cards = Array.isArray(cardsDoc.cards) ? cardsDoc.cards : [];
    const tips = ((D.masters && D.masters.cardTips && D.masters.cardTips.cards) || {});
    const schools = cardsDoc.schools || {};
    const itMasters = (D.masters && D.masters.items) || {};
    const items = Array.isArray(itMasters) ? itMasters : (itMasters.items || []);

    const sig = cards.length + '|' + items.length + '|' + (cards[0] ? cards[0].id : '');
    if(catalogCache && catalogCache.sig === sig) return catalogCache;

    const itemByKey = {};
    items.forEach(x => { if(x && x.id != null) itemByKey[String(x.id)] = x; });

    const starterList = Array.isArray(cardsDoc.starterCodex) ? cardsDoc.starterCodex : FALLBACK_STARTERS;
    const starterSet = {};
    starterList.forEach(id => { starterSet[String(id)] = true; });

    const seen = {};
    const groups = { 1:[], 2:[], 3:[], 4:[], 5:[] };
    const tierOfSymbol = sym => {
      const s = String(sym || '');
      if(s.indexOf('!') >= 0) return 5;              // 인피니툼
      return Math.max(1, Math.min(4, s.length));      // R/T/C=1 … RRRC/TTTC=4
    };

    // 1) 전투 카드(83종): 파일 순서를 티어 안 정렬 순서로 쓴다.
    cards.forEach(c => {
      const id = String(c.id);
      if(seen[id]) return;
      seen[id] = true;
      const it = itemByKey[id] || null;
      const tt = tips[id] || {};
      const tier = tierOfSymbol(c.symbol);
      const isInf = tier === 5;
      const baseId = isInf ? id.replace(/_inf$/, '') : null;
      const baseItem = isInf && baseId ? itemByKey[baseId] : null;
      groups[tier].push({
        id,
        name: (it && it.name) || c.name || tt.name || id,
        tier,
        symbol: c.symbol || '',
        school: c.school || (it && it.school) || 'charm',
        desc: tt.tooltip || (it && it.desc) || c.tooltip || '',
        icon: (it && it.icon) || (baseItem && baseItem.infIcon) || null,
        starter: !!starterSet[id],
        inf: isInf,
        baseId,
        item: !!it,
      });
    });

    // 2) cards.json에 없는 마법 탭 아이템(이벤트 보상 마법 카드 20종 + 마법서): items.json tier 로 편입.
    items.forEach(x => {
      if(!x || x.tab !== 'magic') return;
      const id = String(x.id);
      if(seen[id]) return;
      seen[id] = true;
      const tier = Math.max(1, Math.min(5, Number(x.tier) || 1));
      groups[tier].push({
        id,
        name: x.name || id,
        tier,
        symbol: x.symbol || '',
        school: x.school || 'charm',
        desc: x.desc || '',
        icon: x.icon || null,
        starter: !!starterSet[id],
        inf: false,
        baseId: null,
        item: true,
      });
    });

    const list = [];
    for(let t = 1; t <= 5; t++) groups[t].forEach(e => list.push(e));
    list.forEach(e => { if(e.icon) iconImg(e.icon); });
    catalogCache = { sig, list, schools };
    return catalogCache;
  }

  /* 티어 헤더 + 4열 행 좌표를 담은 레이아웃(뷰포트 로컬 좌표) */
  let layoutCache = null;
  let layoutCacheCat = null;
  function magicLayout(){
    const cat = buildCatalog();
    if(layoutCache && layoutCacheCat === cat) return layoutCache;
    const list = cat.list;
    const cells = new Array(list.length);
    const rows = [];
    let y = 0, bottom = 0, idx = 0;
    for(let t = 1; t <= 5; t++){
      const tierIdx = [];
      while(idx < list.length && list[idx].tier === t){ tierIdx.push(idx); idx++; }
      if(!tierIdx.length) continue;
      rows.push({ type:'header', tier:t, label:TIER_LABEL[t] || (t + '티어'), count:tierIdx.length, y, h:TIER_HEAD_H });
      bottom = Math.max(bottom, y + TIER_HEAD_H);
      y += TIER_HEAD_H;
      for(let i = 0; i < tierIdx.length; i += COLS){
        rows.push({ type:'row', y, h:CELL });
        for(let c = 0; c < COLS && i + c < tierIdx.length; c++){
          const ci = tierIdx[i + c];
          cells[ci] = { x: c * (CELL + CELL_GAP), y, w: CELL, h: CELL };
        }
        bottom = Math.max(bottom, y + CELL);
        y += CELL + CELL_GAP;
      }
      y += 8;   // 티어 묶음 사이 여백
    }
    layoutCache = { list, cells, rows, height: Math.max(1, bottom) };
    layoutCacheCat = cat;
    return layoutCache;
  }

  function tierText(t){ return TIER_LABEL[t] || (t + '티어'); }

  function learnedSet(){
    const set = new Set();
    const arr = D.invTab('magic');
    for(let i = 0; i < arr.length; i++){ if(arr[i] != null) set.add(String(arr[i])); }
    return set;
  }
  function isLearned(e, set){
    if(set.has(e.id)) return true;
    if(e.inf && e.baseId && set.has(e.baseId)) return true;
    return false;
  }

  function tabImg(active){ return active ? (IMG.tab_active || IMG.tab) : IMG.tab; }
  function tabHeightOf(im){
    if(!(im instanceof HTMLImageElement) || !im.naturalWidth) return TAB_H;
    return Math.round(CELL * im.naturalHeight / im.naturalWidth);
  }
  function tabRowH(){
    return Math.max(tabHeightOf(IMG.tab), tabHeightOf(tabImg(true)));
  }
  function gridTop(){ return PAD + tabRowH() + TAB_GAP_BELOW; }

  function tabRect(o, i){
    const h = tabHeightOf(tabImg(TABS[i] === tab));
    return {
      x: o.x + PAD + i*(CELL + CELL_GAP),
      y: o.y + PAD + tabRowH() - h,
      w: CELL,
      h,
    };
  }

  function gridViewport(o){
    return { x:o.x+PAD, y:o.y+gridTop(), w:Frame().W-PAD*2, h:Frame().H-gridTop()-PAD };
  }
  function cellRect(o, slot){
    const col = slot % COLS, row = (slot / COLS) | 0;
    return {
      x: o.x + PAD + col*(CELL+CELL_GAP),
      y: o.y + gridTop() + row*(CELL+CELL_GAP) - scrollY,
      w: CELL, h: CELL,
    };
  }
  function magicCellRect(o, idx){
    const c = magicLayout().cells[idx];
    if(!c) return null;
    return { x: o.x + PAD + c.x, y: o.y + gridTop() + c.y - scrollY, w: c.w, h: c.h };
  }

  function contentHeight(){
    if(tab === 'magic') return magicLayout().height;
    const rows = Math.ceil(D.INV_SIZE / COLS);
    return rows*(CELL+CELL_GAP) - CELL_GAP;
  }
  function maxScrollOf(vp){ return Math.max(0, contentHeight() - vp.h); }

  function img(ctx, im, x, y, w, h){
    if(im) ctx.drawImage(im, x, y, w, h);
  }
  const natW = im => im.naturalWidth  || im.width;
  const natH = im => im.naturalHeight || im.height;

  function sliceV(ctx, im, x, y, w, h, capSrc, scale){
    if(!im) return;
    const iw = natW(im), ih = natH(im);
    const cap = Math.round(capSrc * scale);
    if(ih <= capSrc*2 || h <= cap*2){ ctx.drawImage(im, x, y, w, h); return; }
    ctx.drawImage(im, 0, 0,             iw, capSrc,            x, y,           w, cap);
    ctx.drawImage(im, 0, capSrc,        iw, ih - capSrc*2,     x, y + cap,     w, h - cap*2);
    ctx.drawImage(im, 0, ih - capSrc,   iw, capSrc,            x, y + h - cap, w, cap);
  }

  function itemIcon(ctx, itemId, r){
    if(itemId == null) return;
    const it = D.itemById(itemId);
    const bx = r.x + (r.w - ITEM_ICON)/2, by = r.y + 8;
    // 개별 투명 PNG 아이콘(icon 필드) 우선 — 없으면 기존 4열 시트(sheetIndex) 폴백
    const ic = (it && it.icon) ? iconImg(it.icon) : null;
    if(ic && ic.naturalWidth){
      ctx.drawImage(ic, bx, by, ITEM_ICON, ITEM_ICON);
      return;
    }
    const si = (it && it.sheetIndex != null) ? it.sheetIndex : (Number.isInteger(Number(itemId)) ? Number(itemId) : 0);
    ctx.drawImage(IMG.item_sheet, (si%4)*256, Math.floor(si/4)*256, 256, 256, bx, by, ITEM_ICON, ITEM_ICON);
  }
  function itemName(itemId){
    const it = D.itemById(itemId);
    return (it && it.name) ? String(it.name) : (itemId == null ? '' : String(itemId));
  }

  function drawCell(ctx, r, isSelected, isEquipped){
    if(isEquipped){
      img(ctx, IMG.inven_cell_equiped, r.x, r.y, r.w, r.h);
      if(isSelected){
        ctx.save();
        ctx.globalAlpha = BOTH_SELECTED_ALPHA;
        img(ctx, IMG.inven_cell_selected, r.x, r.y, r.w, r.h);
        ctx.restore();
      }
    } else if(isSelected){
      img(ctx, IMG.inven_cell_selected, r.x, r.y, r.w, r.h);
    } else {
      img(ctx, IMG.inven_cell, r.x, r.y, r.w, r.h);
    }
  }

  /* ── 마법 탭 전용 그리기 ───────────────────────────────────── */
  function hexPath(ctx, cx, cy, r){
    ctx.beginPath();
    for(let i = 0; i < 6; i++){
      const a = -Math.PI/2 + i * Math.PI/3;
      const px = cx + Math.cos(a)*r, py = cy + Math.sin(a)*r;
      if(i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.closePath();
  }
  function schoolColor(schools, sc){
    const s = schools && schools[sc];
    return (s && s.css) || '#c9d2de';
  }

  function drawSpellIcon(ctx, entry, r, schools){
    const box = SPELL_ICON;
    const cx = r.x + r.w/2, cy = r.y + 10 + box/2;
    const ic = iconImg(entry.icon);
    if(ic && ic.naturalWidth){
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
      ctx.drawImage(ic, cx - box/2, cy - box/2, box, box);
      ctx.restore();
      return;
    }
    const col = schoolColor(schools, entry.school);
    const R = 55;
    ctx.save();
    ctx.shadowColor = col; ctx.shadowBlur = 14;
    hexPath(ctx, cx, cy, R);
    const g = ctx.createLinearGradient(0, cy - R, 0, cy + R);
    g.addColorStop(0, '#242c37');
    g.addColorStop(1, '#11151b');
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();

    ctx.save();
    hexPath(ctx, cx, cy, R);
    ctx.globalAlpha = 0.22; ctx.fillStyle = col; ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 4; ctx.strokeStyle = '#e8c67a'; ctx.stroke();
    hexPath(ctx, cx, cy, R - 6);
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(240,220,160,0.5)'; ctx.stroke();
    ctx.restore();

    /* 로딩 중에는 빈 육각형 유지, 로드에 실패한 아이콘은 문자 기호로 폴백 */
    if(entry.icon && !iconFailed(entry.icon)) return;

    const sym = entry.symbol || '✦';
    const fs = sym.length > 4 ? 22 : sym.length > 2 ? 28 : sym.length === 2 ? 32 : 38;
    ctx.save();
    ctx.font = `700 ${fs}px ${TITLE_FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(18,10,0,0.9)';
    ctx.strokeText(sym, cx, cy + 2);
    const tg = ctx.createLinearGradient(0, cy - 22, 0, cy + 24);
    tg.addColorStop(0, '#fff3c4'); tg.addColorStop(0.5, '#f0cf7a'); tg.addColorStop(1, '#b98a34');
    ctx.fillStyle = tg; ctx.fillText(sym, cx, cy + 2);
    ctx.restore();
  }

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
        const last = words[words.length - 1];
        if(last === '인피니툼') push([words.slice(0, -1).join(' '), last]);
        const mid = Math.ceil(words.length / 2);
        push([words.slice(0, mid).join(' '), words.slice(mid).join(' ')]);
      }
    }
    const sizes = [21,20,19,18,17,16,15,14,13,12];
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
    return best || { lines: [s], size: 11 };
  }

  function drawCellName(ctx, name, r){
    const maxW = r.w - 20;
    const { lines, size } = layoutName(ctx, name, maxW);
    if(!lines.length) return;
    ctx.save();
    ctx.font = `600 ${size}px ${BODY_FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,6,2,0.92)';
    const lineH = size + 3;
    const lastCenter = r.y + r.h - 12 - size/2;
    let y = lastCenter - (lines.length - 1) * lineH;
    const grad = ctx.createLinearGradient(0, y - size/2, 0, lastCenter + size/2);
    grad.addColorStop(0, '#fff3c4'); grad.addColorStop(0.55, '#f0d489'); grad.addColorStop(1, '#c39b48');
    for(const ln of lines){
      ctx.strokeText(ln, r.x + r.w/2, y);
      ctx.fillStyle = grad; ctx.fillText(ln, r.x + r.w/2, y);
      y += lineH;
    }
    ctx.restore();
  }

  function drawLockedCell(ctx, r, isSelected){
    if(isSelected) img(ctx, IMG.inven_cell_selected, r.x, r.y, r.w, r.h);
    else img(ctx, IMG.inven_cell, r.x, r.y, r.w, r.h);
    ctx.save();
    ctx.fillStyle = 'rgba(6,8,12,0.5)';
    ctx.fillRect(r.x + 10, r.y + 10, r.w - 20, r.h - 20);
    const cx = r.x + r.w/2, cy = r.y + r.h/2;
    hexPath(ctx, cx, cy, 54);
    ctx.fillStyle = 'rgba(16,20,26,0.72)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(214,186,120,0.35)'; ctx.stroke();
    ctx.font = `700 68px ${TITLE_FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
    ctx.fillStyle = 'rgba(226,198,132,0.82)';
    ctx.fillText('?', cx, cy + 3);
    ctx.restore();
  }

  function drawTierHeader(ctx, x, y, w, h, label, count){
    ctx.save();
    const midY = y + h/2 + 2;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(232,198,122,0.95)');
    g.addColorStop(0.35, 'rgba(232,198,122,0.35)');
    g.addColorStop(1, 'rgba(232,198,122,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, midY + 18, w, 2);
    const dx = x + 8, dy = midY + 19;
    ctx.save(); ctx.translate(dx, dy); ctx.rotate(Math.PI/4); ctx.fillStyle = '#e8c67a'; ctx.fillRect(-5, -5, 10, 10); ctx.restore();
    goldText(ctx, label, x + 24, midY - 2, 30, TITLE_FONT, { align:'left', baseline:'middle', weight:700 });
    ctx.font = `700 30px ${TITLE_FONT}`;
    const lw = ctx.measureText(label).width;
    ctx.font = `500 20px ${BODY_FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(214,196,150,0.78)';
    ctx.fillText('· ' + count + '종', x + 24 + lw + 14, midY + 2);
    ctx.restore();
  }

  function drawMagicTab(ctx, o, vp){
    const L = magicLayout();
    const schools = buildCatalog().schools;
    const learned = learnedSet();
    const eqId = D.equippedInTab('magic');

    for(const row of L.rows){
      if(row.type !== 'header') continue;
      const hy = o.y + gridTop() + row.y - scrollY;
      if(hy + row.h < vp.y || hy > vp.y + vp.h) continue;
      drawTierHeader(ctx, vp.x, hy, vp.w - 48, row.h, row.label, row.count);
    }
    for(let i = 0; i < L.list.length; i++){
      const r = magicCellRect(o, i);
      if(!r) continue;
      if(r.y + r.h < vp.y || r.y > vp.y + vp.h) continue;
      const e = L.list[i];
      if(isLearned(e, learned)){
        const isEq = !!(e.item && eqId != null && String(eqId) === e.id);
        drawCell(ctx, r, selected === i, isEq);
        drawSpellIcon(ctx, e, r, schools);
        drawCellName(ctx, e.name, r);
      } else {
        drawLockedCell(ctx, r, selected === i);
      }
    }
  }

  function drawScrollbar(ctx, vp){
    const maxScroll = maxScrollOf(vp);
    if(maxScroll <= 0) return;
    const bar = IMG.scroll_bar, cur = IMG.scroll_cursor;
    if(!bar || !cur) return;

    const margin = vp.w - GRID_W;
    const barW = Math.min(natW(bar), margin - SB_MARGIN);
    const s = barW / natW(bar);
    const barX = vp.x + GRID_W + Math.round((margin - barW) / 2);

    sliceV(ctx, bar, barX, vp.y, barW, vp.h, BAR_CAP_SRC, s);

    const capH   = Math.round(BAR_CAP_SRC * s);
    const innerY = vp.y + capH + BAR_INNER_PAD;
    const innerH = vp.h - capH*2 - BAR_INNER_PAD*2;

    const curW = Math.round(natW(cur) * s);
    const curX = barX + Math.round((barW - curW) / 2);
    const thumbH = Math.min(innerH, Math.max(CUR_MIN_H, Math.round(innerH * vp.h / contentHeight())));
    const thumbY = innerY + Math.round((innerH - thumbH) * (scrollY / maxScroll));
    sliceV(ctx, cur, curX, thumbY, curW, thumbH, CUR_CAP_SRC, s);
  }

  function isSameItem(a, b){
    if(a == null || b == null) return false;
    return a === b || String(a) === String(b);
  }

  function syncSelectionVars(slotIdx, itemId){
    const eqId = D.equippedInTab(tab);
    const isEq = (itemId != null && isSameItem(eqId, itemId)) ? 1 : 0;
    D.setSystemVar('_inv_tab', tab);
    D.setSystemVar('_inv_selected_slot', slotIdx == null ? -1 : slotIdx);
    D.setSystemVar('_inv_selected_item', itemId);
    D.setSystemVar('_inv_selected_equipped', isEq);
  }

  function spellLineOf(e){
    const tail = e.desc ? (' ' + e.desc) : '';
    return '「' + e.name + '」 — ' + tierText(e.tier) + '.' + tail;
  }
  /* modal_inventory.js 내 syncSpellVars / syncLockedVars / selectCell 교체 부분 */
  function syncSpellVars(e){
    const arr = D.invTab('magic');
    const slotIdx = arr.findIndex(v => v != null && String(v) === e.id);
    const eqId = D.equippedInTab('magic');
    const isEq = (e.item && eqId != null && String(eqId) === e.id) ? 1 : 0;
    D.setSystemVar('_inv_tab', 'magic');
    D.setSystemVar('_inv_selected_slot', slotIdx);
    D.setSystemVar('_inv_selected_item', e.id);
    D.setSystemVar('_inv_selected_equipped', isEq);
    D.setVar('inv_spell_name', e.name);
    D.setVar('inv_spell_tier', tierText(e.tier));
  }

  function syncLockedVars(e){
    D.setSystemVar('_inv_tab', 'magic');
    D.setSystemVar('_inv_selected_slot', -1);
    D.setSystemVar('_inv_selected_item', null);
    D.setSystemVar('_inv_selected_equipped', 0);
  }

  global.ModalInventory = {
    color:'rgba(193,160,90,0.9)',
    open(){
      tab = TABS[0];
      selected = null;
      scrollY = 0;
      syncSelectionVars(-1, null);
    },
    setTab(t, fromScript){
      if(TABS.includes(t)){
        tab = t;
        selected = null;
        scrollY = 0;
        syncSelectionVars(-1, null);
        if(!fromScript && D.trigger('inv_on_tab_change')){
          global.DrawCustomButtons.clear();
          global.GAME_INTERP.run('inv_on_tab_change');
        }
      }
    },
    clearSelection(){
      selected = null;
      syncSelectionVars(-1, null);
    },
    get tab(){ return tab; },
    get selected(){ return selected; },
    get catalog(){ return magicLayout().list; },
    get scrollY(){ return scrollY; },
    get maxScroll(){ const vp = gridViewport(Frame().origin()); return maxScrollOf(vp); },
    // 디버그/검증용: 현재 탭의 i 번째 셀 중심(씬 좌표)과 사각형
    cellRect(i){
      const o = Frame().origin();
      return tab === 'magic' ? magicCellRect(o, i) : cellRect(o, i);
    },
    viewport(){ return gridViewport(Frame().origin()); },
    get selectedItemId(){
      if(selected == null) return null;
      if(tab === 'magic'){
        const e = magicLayout().list[selected];
        return (e && isLearned(e, learnedSet())) ? e.id : null;
      }
      const slots = D.invTab(tab);
      return slots[selected] ?? null;
    },

    draw(ctx){
      const o = Frame().origin();
      Frame().draw(ctx, o.x, o.y, true, false);

      for(let i = 0; i < TABS.length; i++){
        const r = tabRect(o, i);
        const active = TABS[i] === tab;
        img(ctx, tabImg(active), r.x, r.y, r.w, r.h);
        goldText(ctx, TAB_LABELS[TABS[i]]||TABS[i], r.x+r.w/2, r.y+r.h/2, 34, TITLE_FONT,
          {align:'center', baseline:'middle', weight:active?700:500});
      }

      const vp = gridViewport(o);
      scrollY = Math.min(scrollY, maxScrollOf(vp));
      ctx.save();
      ctx.beginPath();
      ctx.rect(vp.x, vp.y, vp.w, vp.h);
      ctx.clip();
      if(tab === 'magic'){
        drawMagicTab(ctx, o, vp);
      } else {
        const slots = D.invTab(tab);
        const equippedId = D.equippedInTab(tab);
        for(let i = 0; i < slots.length; i++){
          const r = cellRect(o, i);
          if(r.y + r.h < vp.y || r.y > vp.y + vp.h) continue;
          const isEquipped = slots[i] != null && isSameItem(equippedId, slots[i]);
          drawCell(ctx, r, selected === i, isEquipped);
          itemIcon(ctx, slots[i], r);
          if(slots[i] != null) drawCellName(ctx, itemName(slots[i]), r);
        }
      }
      ctx.restore();

      drawScrollbar(ctx, vp);

      strokeBox(ctx, o.x, o.y, Frame().W, Frame().H, this.color);
    },

    hitClose(px, py){ return Frame().hitClose(px, py); },
    onClose(){
      selected = null;
      if(D.trigger('inv_close')) global.GAME_INTERP.chooseButton('inv_close');
      else if(D.trigger('set_idle')) global.GAME_INTERP.chooseButton('set_idle');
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
      if(tab === 'magic'){
        const L = magicLayout();
        for(let i = 0; i < L.list.length; i++){
          const r = magicCellRect(o, i);
          if(!r) continue;
          if(px>=r.x && px<=r.x+r.w && py>=r.y && py<=r.y+r.h) return i;
        }
        return -1;
      }
      const slots = D.invTab(tab);
      for(let i = 0; i < slots.length; i++){
        const r = cellRect(o, i);
        if(px>=r.x && px<=r.x+r.w && py>=r.y && py<=r.y+r.h) return i;
      }
      return -1;
    },

    hitAction(){ return false; },
    setPressedAction(){},
    doAction(){},
    hitScrollbar(){ return null; },

    selectCell(i){
      if(tab === 'magic'){
        const L = magicLayout();
        const e = L.list[i];
        if(!e) return;
        selected = i;
        if(!isLearned(e, learnedSet())){
          syncLockedVars(e);
          if(D.trigger('inv_locked_spell_click')) global.GAME_INTERP.chooseButton('inv_locked_spell_click');
          else if(global.DrawToast && global.DrawToast.show) global.DrawToast.show('아직 습득하지 못한 주문이야.', 1.8);
          return;
        }
        syncSpellVars(e);
        if(D.trigger('inv_on_item_click')) global.GAME_INTERP.chooseButton('inv_on_item_click');
        return;
      }
      const slots = D.invTab(tab);
      const itemId = slots[i];
      if(itemId == null){
        // 빈 칸 클릭 시 선택 해제 후 기본 대기 상태로 복귀
        if(selected !== null){
          selected = null;
          syncSelectionVars(-1, null);
          if(D.trigger('inv_on_empty_click')){
            global.GAME_INTERP.chooseButton('inv_on_empty_click');
          }
        }
        return;
      }
      selected = i;
      syncSelectionVars(i, itemId);
      if(D.trigger('inv_on_item_click')){
        global.GAME_INTERP.chooseButton('inv_on_item_click');
      }
    },
    selectTabIndex(i){ if(i>=0 && i<TABS.length) this.setTab(TABS[i], false); },
    scrollBy(dy){
      const vp = gridViewport(Frame().origin());
      scrollY = Math.max(0, Math.min(maxScrollOf(vp), scrollY + dy));
    },
  };
})(window);
