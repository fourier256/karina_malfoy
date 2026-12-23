'use strict';
/* draw_schedule.js — 스케쥴 모달(ModalSchedule).
 *  모달 프레임(1048×1048) 내부에 Term 1 / Term 2 / Term 3 박스와 선택 노란 Glow,
 *  하단 좌우에 [초기화] / [스케쥴시작] 버튼을 그린다.
 *  데이터는 시스템 변수(_sched_selected_term, _term1~3_act/title/desc)를 직접 참조한다.
 *
 *  [에셋] Term 박스의 배경/테두리/글로우는 이미지가 담당한다.
 *   - 일반:  IMG.schedule_box
 *   - 선택:  IMG.schedule_box_selected (글로우가 구워진 이미지)
 */
(function (global) {
  const C = global.GAME_CORE;
  const { IMG, strokeBox, goldText, bodyText, TITLE_FONT, BODY_FONT } = C;
  const D = global.GAME_DATA;

  const Frame = () => global.ChipModalFrame;

  const COUNT = 3;
  const PAD_X = 76;
  const TOP_Y = 76;
  const BOX_W = 1048 - PAD_X * 2; // 896
  const BOX_H = 248;
  const BOX_GAP = 18;

  const BTN_W = 360, BTN_H = 96;
  const BTN_Y_OFFSET = 1048 - 68 - BTN_H; // 모달 로컬 하단 버튼 Y

  let pressedBtn = null; // 'reset' | 'start' | null

  function isFilled(v){
    return v !== null && v !== undefined && v !== '' && v !== 'null';
  }

  function termData(idx){
    const n = idx + 1;
    const act   = D.getSystemVar(`_term${n}_act`);
    const title = D.getSystemVar(`_term${n}_title`) || '일정 선택';
    const desc  = D.getSystemVar(`_term${n}_desc`) || '';
    const glow  = Number(D.getSystemVar('_sched_selected_term')) === n;
    return { term: `TERM ${n}`, act, title, desc, glow, filled: isFilled(act) };
  }

  function canStart(){
    return isFilled(D.getSystemVar('_term1_act'))
        && isFilled(D.getSystemVar('_term2_act'))
        && isFilled(D.getSystemVar('_term3_act'));
  }

  function boxRect(o, idx){
    return {
      x: o.x + PAD_X,
      y: o.y + TOP_Y + idx * (BOX_H + BOX_GAP),
      w: BOX_W,
      h: BOX_H,
    };
  }

  function resetBtnRect(o){
    return { x: o.x + PAD_X, y: o.y + BTN_Y_OFFSET, w: BTN_W, h: BTN_H };
  }

  function startBtnRect(o){
    return { x: o.x + Frame().W - PAD_X - BTN_W, y: o.y + BTN_Y_OFFSET, w: BTN_W, h: BTN_H };
  }

  function drawTermBox(ctx, r, info){
    // 박스 배경/테두리/글로우는 에셋이 담당한다 (선택 상태는 글로우가 구워진 별도 이미지).
    const img = info.glow ? IMG.schedule_box_selected : IMG.schedule_box;
    if(img){
      // 가로를 판정 영역(r.w)에 맞추고 비율은 유지한다. 글로우 여백 때문에 이미지가
      // r.h 보다 높을 수 있으므로 판정 영역 중앙에 세로로 정렬한다.
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      const dh = Math.round(r.w * ih / iw);
      ctx.drawImage(img, r.x, r.y + Math.round((r.h - dh) / 2), r.w, dh);
    }

    ctx.save();
    // 좌측 TERM 라벨 & 우측 선택된 활동명
    goldText(ctx, info.term, r.x + 42, r.y + 72, 38, TITLE_FONT, {align:'left', baseline:'middle', weight:700});
    goldText(ctx, String(info.title), r.x + 250, r.y + 72, 42, TITLE_FONT, {align:'left', baseline:'middle', weight:700});

    // 구분선
    ctx.beginPath();
    ctx.moveTo(r.x + 36, r.y + 118);
    ctx.lineTo(r.x + r.w - 36, r.y + 118);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(212, 175, 95, 0.28)';
    ctx.stroke();

    // 하단 설명
    /* 빈 기간 안내 문구는 ui_schedule 트리거가 세팅하는 _sched_hint 를 쓴다 */
    const descStr = info.desc || (info.filled ? '' : (D.getSystemVar('_sched_hint') || ''));
    bodyText(ctx, descStr, r.x + 42, r.y + 142, 26, BODY_FONT, r.w - 84, 8, true);
    ctx.restore();
  }

  function drawActionButton(ctx, r, label, pushed, disabled){
    const base = (pushed && !disabled) ? (IMG.btn_long_push || IMG.btn_long) : IMG.btn_long;
    ctx.save();
    if(disabled) ctx.filter = 'saturate(0.12) brightness(0.40)';
    ctx.drawImage(base, r.x, r.y, r.w, r.h);
    ctx.restore();

    if(disabled){
      ctx.save();
      ctx.font = `700 32px ${TITLE_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#5a5444';
      ctx.fillText(label, r.x + r.w/2, r.y + r.h/2);
      ctx.restore();
    } else {
      goldText(ctx, label, r.x + r.w/2, r.y + r.h/2, 32, TITLE_FONT, {align:'center', baseline:'middle', weight:700});
    }
  }

  const ModalSchedule = {
    color:'rgba(255,120,200,0.9)',
    canStart,

    draw(ctx){
      const o = Frame().origin();
      Frame().draw(ctx, o.x, o.y, true, false);

      // 선택된 박스를 마지막에 그려서, 글로우가 이웃 박스에 가려지지 않게 한다.
      const infos = [0, 1, 2].map(termData);
      for(let i = 0; i < COUNT; i++) if(!infos[i].glow) drawTermBox(ctx, boxRect(o, i), infos[i]);
      for(let i = 0; i < COUNT; i++) if(infos[i].glow)  drawTermBox(ctx, boxRect(o, i), infos[i]);

      const rb = resetBtnRect(o);
      const sb = startBtnRect(o);
      const ready = canStart();
      drawActionButton(ctx, rb, '초기화', pressedBtn === 'reset', false);
      drawActionButton(ctx, sb, '스케쥴시작', pressedBtn === 'start', !ready);

      strokeBox(ctx, o.x, o.y, Frame().W, Frame().H, this.color);
    },

    hitClose(px, py){ return Frame().hitClose(px, py); },
    onClose(){
      if(D.trigger('set_idle')) global.GAME_INTERP.chooseButton('set_idle');
      else global.GAME_LAYERS.showModal(null);
    },

    hitTerm(px, py){
      const o = Frame().origin();
      for(let i = 0; i < COUNT; i++){
        const r = boxRect(o, i);
        if(px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i;
      }
      return -1;
    },

    hitSchedBtn(px, py){
      const o = Frame().origin();
      const rb = resetBtnRect(o);
      if(px >= rb.x && px <= rb.x + rb.w && py >= rb.y && py <= rb.y + rb.h) return 'reset';
      const sb = startBtnRect(o);
      if(canStart() && px >= sb.x && px <= sb.x + sb.w && py >= sb.y && py <= sb.y + sb.h) return 'start';
      return null;
    },

    setPressedBtn(k){ pressedBtn = k; },

    selectTerm(idx){
      if(idx < 0 || idx >= COUNT) return;
      D.setSystemVar('_sched_selected_term', idx + 1);
      if(D.trigger('sys_sched_on_term_click')){
        global.GAME_INTERP.chooseButton('sys_sched_on_term_click');
      }
    },

    triggerSchedBtn(kind){
      if(kind === 'reset' && D.trigger('sys_sched_on_reset')){
        global.GAME_INTERP.chooseButton('sys_sched_on_reset');
      } else if(kind === 'start' && canStart() && D.trigger('sys_sched_on_start')){
        global.GAME_INTERP.chooseButton('sys_sched_on_start');
      }
    },
  };

  global.ModalSchedule = ModalSchedule;
  global.DrawUiSchedule = ModalSchedule;
})(window);
