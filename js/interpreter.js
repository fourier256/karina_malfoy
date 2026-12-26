'use strict';
/* interpreter.js — 확정된 신규 액션(cmd) 규격 기반 트리거 인터프리터. */
(function (global) {
  const C = global.GAME_CORE;
  const D = global.GAME_DATA;
  const L = global.GAME_LAYERS;

  let stack = [];
  let waiting = null;
  let running = false;
  let pumping = false;   // pump() 실행 중 — 루트 리셋을 pump 재귀 호출 없이 현재 루프에 맡긴다
  let onIdle = null;
  let instant = false;   // 텀 건너뛰기: 대기/타이핑을 즉시 통과
  let heldDepth = -1;    // 지역 런(open_adv_region) 진행 중: 이 스택 깊이로 돌아오면 다시 붙잡아 둔다

  function frame(actions, scope, id){ return { actions: actions||[], pc:0, _hasScope: !!scope, id: id||null }; }

  /* ── 사운드 훅 (js/audio.js · window.GameAudio) ─────────────────────────
   *  · play_bgm / stop_bgm / play_sfx 명령을 지원한다.
   *  · set_background 는 audio.json 의 배경→BGM 매핑으로 자동 전환한다(엔딩·오프닝 문맥은 스택의 트리거 id 로 판정).
   *  · 트리거 진입 시점의 대표 SFX(구매·판매·장착·포션·오류 등)는 TRIGGER_SFX 표로 연결한다. */
  function audioSfx(name, opts){ try { if(global.GameAudio) global.GameAudio.playSfx(name, opts); } catch(e){} }
  function audioBgm(key, opts){ try { if(global.GameAudio) global.GameAudio.playBgm(key, opts); } catch(e){} }
  function stackHasId(re){ for(let i = stack.length - 1; i >= 0; i--){ const id = stack[i] && stack[i].id; if(id && !isInlineId(id) && re.test(id)) return true; } return false; }
  function stackEndingMode(){
    /* career_05~11 = 다크 엔딩(vain_hero). 그 외 career_* / partner_* / hidden_ending_* / ending_* = 엔딩 */
    for(let i = stack.length - 1; i >= 0; i--){
      const id = stack[i] && stack[i].id; if(!id || isInlineId(id)) continue;
      if(/^career_(0[5-9]|1[01])$/.test(id)) return 'dark';
      if(/^career_/.test(id) || /^partner_/.test(id) || /^hidden_ending_/.test(id) || /^ending_/.test(id)) return 'happy';
    }
    return null;
  }
  function currentTriggerId(){
    for(let i = stack.length - 1; i >= 0; i--){ const id = stack[i] && stack[i].id; if(id && !isInlineId(id)) return id; }
    return null;
  }
  const TRIGGER_SFX = {
    sys_shop_buy_exec: 'buy', sys_shop_buy_lack_coin: 'ui_error', sys_shop_buy_bag_full: 'ui_error', sys_shop_sold_out: 'ui_error',
    sys_shop_buy_no: 'ui_cancel', sys_shop_sell_no: 'ui_cancel', sys_shop_exit_to_street: 'door', ui_outing: 'door',
    inv_equip_success: 'equip', inv_do_equip_cloth_apply: 'equip', inv_equip_other_done: 'equip', inv_do_unequip_other: 'equip',
    inv_cloth_already_equipped: 'ui_error', inv_locked_spell_click: 'ui_error', inv_age_deny_adult: 'ui_error', inv_age_deny_teen: 'ui_error',
    sys_sched_on_start: 'success', sys_sched_on_reset: 'ui_cancel',
    sys_inv_use_item: 'potion', sys_use_calming_draught: 'potion', sys_use_pepperup_potion: 'potion', sys_use_sanity_potion: 'potion', sys_use_love_potion: 'potion',
    sys_use_potion_aging: 'potion', sys_use_potion_shrinking: 'potion', sys_use_potion_laughing: 'potion', sys_use_potion_sickly: 'potion', sys_use_potion_rage: 'potion', sys_use_potion_calm: 'potion'
  };
  function triggerStartSfx(id){
    if(!id || isInlineId(id)) return;
    const n = TRIGGER_SFX[id];
    if(n){ audioSfx(n); return; }
    if(id.indexOf('visit_') === 0) audioSfx('door', { cooldown: 400 });
  }

  /* ── 인라인 액션(choice.then / if.then·else) 가상 트리거 ──
   * 별도 트리거 ID 를 새로 파지 않고 그 자리에서 then/else 배열을 실행하기 위한 내부 프레임이다. */
  const inlineTriggers = new Map();
  let inlineSeq = 0;
  function isInlineId(id){ return typeof id === 'string' && id.indexOf('#inline:') === 0; }
  function registerInlineActions(actions){
    const id = '#inline:' + (++inlineSeq);
    inlineTriggers.set(id, actions);
    return id;
  }
  function getTriggerActions(id){
    if(!id) return null;
    if(isInlineId(id)) return inlineTriggers.get(id) || null;
    return D.trigger(id);
  }
  function getTriggerDef(id){
    if(!id || isInlineId(id)) return null;
    return (typeof D.triggerDef === 'function') ? D.triggerDef(id) : null;
  }
  /* 트리거 루트 once / when 판정 — 건너뛰어야 하면 사유('when'|'once'), 실행하면 null */
  function triggerSkipReason(id){
    const def = getTriggerDef(id);
    if(!def) return null;
    if(def.when != null && def.when !== ''){
      const ok = (typeof def.when === 'boolean') ? def.when : D.testCond(def.when);
      if(!ok) return 'when';
    }
    if(def.once && Number(D.getVar('fired_' + id)) === 1) return 'once';
    return null;
  }
  function markOnceFire(id){
    const def = getTriggerDef(id);
    if(def && def.once) D.setVar('fired_' + id, 1);
  }
  function quotedStr(v){
    if(typeof v !== 'string') return null;
    const s = v.trim();
    if(s.length >= 2 && ((s[0] === "'" && s[s.length-1] === "'") || (s[0] === '"' && s[s.length-1] === '"'))) return s.slice(1,-1);
    return null;
  }
  /* 인벤토리 선택 아이템 조회 — 옛 별칭(uniform/dress)과 인피니툼 카드(*_inf → 원본 주문 댓글 필드)를 해석 */
  function lookupInvItem(sel){
    if(sel == null || sel === '') return null;
    let it = D.itemById(sel);
    if(it) return { it: it, inf: false };
    const s = String(sel);
    if(s === 'uniform'){ const x = D.itemById(0); if(x) return { it: x, inf: false }; }
    if(s === 'dress'){ const x = D.itemById(1); if(x) return { it: x, inf: false }; }
    if(/_inf$/.test(s)){
      const base = D.itemById(s.replace(/_inf$/, ''));
      if(base) return { it: base, inf: true };
    }
    return null;
  }
  function defaultInvMode(it){
    if(!it) return 'view';
    if(it.tab === 'cloth' || it.tab === 'relic') return 'equip';
    if(it.tab === 'magic') return 'view';
    if(it.potion) return 'use_potion';
    return 'view';
  }
  /* 정산 브리핑 문자열 조립 — 기존 sys_sb_* 트리거 체인이 만들던 텍스트를 그대로 재현한다 */
  function fmtEv(expr){ return D.evalExpr(expr); }
  function fmtEvNum(expr){ return Number(D.evalExpr(expr)) || 0; }
  /* 텀 정산 성장폭은 반드시 base 스탯(장비 보정 제외) 기준 — term_snapshot 도 base 로 기록한다 */
  function fmtBaseNum(k){ return Number(D.getSystemVar(k, true)) || 0; }
  function fmtBaseDelta(k){
    const v0 = Number(D.getVar('term_t0_' + k.slice(1)));
    return Math.round((fmtBaseNum(k) - (Number.isFinite(v0) ? v0 : 0)) * 10) / 10;
  }
  function fmtDeltaTxt(k){
    const sd = fmtBaseDelta(k);
    return { sd: sd, txt: (sd > 0.05 ? '+' : '') + sd };
  }
  function formatSettleStats(){
    const keys = [['_int','지능'],['_sta','체력'],['_mag','마법'],['_cha','카리스마'],['_chm','매력'],['_mor','도덕성']];
    const sd = {};
    keys.forEach(([k]) => { sd[k] = fmtBaseDelta(k); });
    let line1 = '능력치에는 변동이 없었어요.';
    const changed = keys.some(([k]) => sd[k] >= 0.5 || sd[k] <= -0.5);
    if(changed){
      line1 = '능력치 변화예요';
      for(const [k, name] of keys){
        if(sd[k] >= 0.5) line1 += ' · ' + name + ' +' + sd[k];
        else if(sd[k] <= -0.5) line1 += ' · ' + name + ' ' + sd[k];
      }
      line1 += '.';
    }
    const st = fmtDeltaTxt('_stress'), fa = fmtDeltaTxt('_fatigue'), af = fmtDeltaTxt('_affection'), ma = fmtDeltaTxt('_madness');
    const line2 = '스트레스 ' + fmtBaseNum('_stress') + ' (' + st.txt + ') · 피로도 ' + fmtBaseNum('_fatigue') + ' (' + fa.txt + ').';
    const line3 = '호감도 ' + fmtBaseNum('_affection') + ' (' + af.txt + ') · 광기 ' + fmtBaseNum('_madness') + ' (' + ma.txt + ').';
    return line1 + '\n' + line2 + '\n' + line3;
  }
  function formatSettleGold(){
    const succ = fmtEvNum('term_succ_count');
    const act = D.getVar('cur_term_act');
    const THREE = { class_magic:1, class_trans:1, class_potion:1, class_flying:1, class_manner:1, work_clerk:1, work_library:1, work_herb:1, work_potion:1, work_bar:1 };
    let line1;
    if(THREE[act]) line1 = '이번 열흘 정산이에요. 세 번의 판정 중 성공 ' + succ + '회 · 실패 ' + (3 - succ) + '회.';
    else if(act === 'vac_rest' || act === 'vac_beach') line1 = '이번 열흘 휴식 정산이에요.';
    else if(act === 'adv_arena') line1 = '이번 열흘 투기장 정산이에요.';
    else if(typeof act === 'string' && act.indexOf('adv_') === 0) line1 = '이번 열흘 모험 정산이에요.';
    else if(typeof act === 'string' && act.indexOf('quid_') === 0) line1 = '이번 열흘 퀴디치 정산이에요.';
    else line1 = '이번 열흘 정산이에요. 성공 ' + succ + '회 · 실패 ' + (10 - succ) + '회.';
    let line2 = '이번 열흘은 따로 드나든 돈이 없어요.';
    const income = fmtEvNum('term_income');
    const cost = fmtEvNum('term_cost');
    if(income > 0) line2 = (act === 'adv_arena' ? '투기장 상금으로 총 ' : '아르바이트로 총 ') + income + ' G를 벌었어요.';
    if(cost > 0){
      /* 실제 수업 단가: 마법학·변신술·비행술 = 20 G × 9일 = 한 텀(10일) 180 G, 마법약·제왕예절 = 25 G × 9일 = 225 G
       * (script_system sys_sched_on_start 의 monthly_tuition 선결제 식과 동일). 오해 소지 있는 일일 단가 표기를
       * 한 텀 총액으로 통일한다. */
      const termRate = (act === 'class_potion' || act === 'class_manner') ? 225 : 180;
      line2 = '수업비로 총 ' + cost + ' G를 썼어요. 한 텀(10일)에 ' + termRate + ' G예요.';
    }
    const dcoin = fmtEvNum('_coin - term_t0_coin');
    const delta = dcoin >= 0 ? ('+' + dcoin) : ('-' + (0 - dcoin));
    return line1 + '\n' + line2 + '\n소지금 ' + delta + ' G → 현재 ' + fmtEv('_coin') + ' G예요.';
  }
  function formatSettlePrac(){
    const wins = fmtEv('_prac_wins'), losses = fmtEv('_prac_losses');
    const prac = (Number(wins) > Number(losses))
      ? ('연습 경기 ' + wins + '승 ' + losses + '패로 이겼어요! 실전에서도 이 기세예요!')
      : ('연습 경기 ' + wins + '승 ' + losses + '패로 졌어요. 다음엔 꼭 이길 거예요!');
    const prac2 = '카리나 지능 ' + fmtBaseDelta('_int') + ' · 체력 ' + fmtBaseDelta('_sta') + ' 성장했어요.';
    const prac3 = '선수 성장은 능력치 창의 [퀴디치] 탭에서 확인해요.';
    D.setVar('prac_done', 0);
    return prac + '\n' + prac2 + '\n' + prac3;
  }

  /* 월초 도비 브리핑: ① 이번 달 일정/사전 예고 + 공략 팁 ② 현재 컨디션 진단 */
  function formatMonthlyBrief(){
    const month = Math.round(fmtBaseNum('_month')) || 1;
    const grade = Math.round(fmtBaseNum('_grade')) || 1;
    const coin = Math.round(fmtBaseNum('_coin'));
    const fat = fmtBaseNum('_fatigue'), stress = fmtBaseNum('_stress'), mad = fmtBaseNum('_madness');
    let swim = false;
    try { const c = String(D.getSystemVar('_cloth') || ''); swim = (c === 'sports_swimsuit' || c === 'bikini'); } catch(e){}
    const examGrade = (grade === 5 || grade === 7);
    let tip;
    switch(month){
      case 9:  tip = '새 학기가 시작됐어요! 이번 달은 개강이고, 다음 달 10월 15일에는 결투 클럽 토너먼트가 열려요.'; break;
      case 10: tip = '이번 달 15일은 결투 클럽 토너먼트예요! 이길 때마다 보상을 고르는 4연전 — 다음 달 11월 20일에는 퀴디치컵 1차전이 기다려요.'; break;
      case 11: tip = '이번 달 20일은 퀴디치컵 1차전이에요! 다음 달 12월 24일 크리스마스 무도회도 있으니 300 G쯤은 남겨 두시면 좋아요.'; break;
      case 12: tip = '이번 달은 한파가 몰아쳐요! 24일에는 크리스마스 무도회가 있으니 감기 들지 않게 체력과 피로를 잘 살피세요.'; break;
      case 1:  tip = '새해가 밝았어요! 다음 달 2월 20일에는 퀴디치컵 2차전이 기다리고 있어요.'; break;
      case 2:  tip = '이번 달 20일은 퀴디치컵 2차전이에요! 2월은 28일까지만 있으니 일정 관리에 주의하세요.'; break;
      case 3:  tip = examGrade ? '이번 달은 다음 달 5월 국가시험을 앞둔 마지막 정비 기간이에요! 지능과 마법을 갈고닦아 두세요.' : '이번 달은 한가한 봄이에요. 사교나 부업으로 실력을 쌓기 좋은 달이에요.'; break;
      case 4:  tip = examGrade ? '다음 달 5월에는 5·7학년 국가시험이 있어요! 지능과 마법 총합이 합격을 가르니 지금부터 준비하세요.' : '다음 달은 생일이 있는 6월을 앞둔 달이에요. 이번 달에 실력을 차곡차곡 쌓아 두세요.'; break;
      case 5:  tip = examGrade ? '이번 달은 5·7학년 국가시험의 달이에요! 이번 달 말에 결과가 갈리니 마지막까지 지능과 마법을 챙기세요.' : '이번 달은 국가시험이 있는 달이에요. 다음 달 6월에는 카리나 생일과 퀴디치컵 결승이 기다려요.'; break;
      case 6:  tip = '이번 달에는 카리나 생일이 있어요! 선물로 100 G를 준비해 두시면 아가씨가 정말 기뻐할 거예요. 20일에는 퀴디치컵 결승도 있어요!'; break;
      case 7:  tip = (grade >= 7) ? '여름방학이에요. 7학년 마지막 해, 졸업이 점점 다가와요!' : '여름방학이 시작됐어요! 푹 쉬면서 9월 새 학년을 준비해요.'; break;
      case 8:  tip = (grade >= 7) ? '8월이에요. 7학년 졸업이 코앞이에요! 남은 한 달을 알차게 보내요.' : '8월이에요. 여름방학 마지막 달, 곧 9월 새 학년이 시작돼요!'; break;
      default: tip = '이번 달도 카리나 아가씨의 일정을 잘 챙겨 주세요!';
    }
    return tip;
  }
  function formatMonthlyDiag(){
    const coin = Math.round(fmtBaseNum('_coin'));
    const fat = fmtBaseNum('_fatigue'), stress = fmtBaseNum('_stress'), mad = fmtBaseNum('_madness');
    let swim = false;
    try { const c = String(D.getSystemVar('_cloth') || ''); swim = (c === 'sports_swimsuit' || c === 'bikini'); } catch(e){}
    const lines = [];
    if(fat >= 75) lines.push('피로도가 ' + fat + '이에요! 이번 달엔 꼭 쉬어 주세요.');
    if(stress >= 70) lines.push('스트레스 ' + stress + '! [대화]·[진정제]·[휴식]으로 풀어 주세요.');
    if(mad >= 50) lines.push('광기가 ' + mad + '까지 올랐어요! 휴식이 필요해요.');
    if(coin < 150) lines.push('소지금 ' + coin + ' G뿐! 알바나 투기장으로 벌어 두세요.');
    if(!lines.length) lines.push('컨디션이 좋아요! 어떤 일정이든 잘 해낼 수 있어요.');
    if(swim) lines.push('수영복 차림이니 피로 60↓면 [휴식]이 해변 바캉스가 돼요!');
    return lines.slice(0, 3).join('\n');
  }

  /* ── set_idle 안전 가드 ────────────────────────────────────────────────
   * set_idle 은 본편 idle 화면(스탠드·허브/상단 UI·콘솔, 배경 dorm)을 켜는 트리거다.
   * 그런데 이벤트씬(모험 이벤트·퀴디치/결투 미니게임·슬라이드 이벤트·연속 이벤트 체인)의
   * 끝자락에서 이 트리거를 그대로 부르는 스크립트가 있어, 미니게임/이벤트씬 도중 또는
   * 그 직후에 스탠드·콘솔·상단 UI 가 의도치 않게 노출된다.
   * 그래서 set_idle 실행 시점이 아래 보호 컨텍스트에 해당하면:
   *   · 슬라이드 이벤트(이벤트씬)는 닫지 않고 그대로 두고
   *   · 스탠드·허브·콘솔을 숨긴 채 배경을 검게 유지한다(어둠 고정).
   * 정상 본편 이벤트 종료(다른 컨텍스트 없음)는 예전처럼 그대로 idle 로 복귀한다. */
  const IDLE_CHAIN_PARENTS = {
    sys_check_special_milestones: 1,    // 월간 특수 이벤트 연쇄(뒤이어 sys_check_calendar_events 가 set_idle 로 정리)
    sys_run_yule_ball_sequence: 1,      // 율무도회 4단계 연쇄
    sys_post_term_check_promo: 1,       // 학기 말 승급 이벤트 연쇄
    sys_dispatch_term_random_event: 1,  // 학기 말 랜덤 이벤트 연쇄
    sys_post_term_sub_events: 1,        // 학기 말 후속 이벤트(입원 등) — 뒤이어 sys_month_execute 가 페이드/타이틀로 넘김
  };
  let idleEpoch = 0;         // 정상 set_idle 이 실행될 때마다 증가 (어둠 고정 해제 신호)
  let idleHoldUntil = 0;     // 가드된 set_idle 이후 이 시각까지는 어둠 상태 재확인
  let idleHoldTimer = null;
  let idleGuardLog = [];

  /* 자동 선택지 대기 예외: 버튼만 동적으로 덧붙이는 '버튼 추가 전용' 하위 트리거.
   * 부모가 이들을 run_if 로 이어 호출한 뒤 자기 버튼들을 모두 붙이고 wait_for_dialog_choice 를 건다.
   * (yule_partner → yule_partner_add_harry/noble, adv_west_abyss_altar → adv_west_altar_add_smart) */
  const AUTO_CHOICE_EXEMPT = {
    yule_partner_add_harry: 1,
    yule_partner_add_noble: 1,
    adv_west_altar_add_smart: 1,
  };
  /* 달력 루프(sys_check_calendar_events) 본체가 직접 부르는 set_idle 은 서브 호출 깊이에서도 진짜 idle 복귀다. */
  const IDLE_REAL_CALLERS = {
    sys_check_calendar_events: 1, sys_month_end_events: 1, sys_month_end_events_go: 1,
    sys_inv_use_item: 1,
    sys_use_calming_draught: 1, sys_use_pepperup_potion: 1,
    sys_use_sanity_potion: 1, sys_use_love_potion: 1,
    sys_use_potion_aging: 1, sys_use_potion_shrinking: 1,
    sys_use_potion_laughing: 1, sys_use_potion_sickly: 1,
    sys_use_potion_rage: 1, sys_use_potion_calm: 1,
    sys_pick_work_bar: 1, sys_pick_work_bar_ok: 1,
    sys_pick_work_bar_deny_age: 1, sys_pick_work_bar_deny_cloth: 1,
    sys_pick_work_bar_deny_both: 1
  };
  const COSMETIC_CMDS = { all_fade_in:1, all_fade_out:1, bg_fade_in:1, bg_fade_out:1, fg_fade_in:1, fg_fade_out:1 };

  /* 스크립트의 run 으로 하위 호출 스택 위에서 불려도 루트 깊이로 새로 시작하는 전환 트리거.
   * mainmenu_ng_plus: 엔딩 화면(엔딩 프레임·switch 분기 위)의 「새로운 시간선 시작 (회차 인계)」 버튼.
   * mainmenu_new_game / ui_main_menu / mainmenu_continue: 인게임 서브 메뉴·엔딩 분기 깊이에서
   * 불려도 이전 부모 프레임을 모두 버리고 루트 단일 프레임으로 교체한다(내부 set_idle·opening 이
   * sub_call 가드에 걸려 스탠드·허브·콘솔이 숨은 채 idle 이 먹통이 되는 것을 막는다). */
  const ROOT_RESET_TRIGGERS = { mainmenu_ng_plus: 1, mainmenu_new_game: 1, ui_main_menu: 1, mainmenu_continue: 1 };

  /* 진행 중인 스택이 있어도 외부 run() 이 루트를 새로 시작해도 되는 모달 UI 갱신 트리거.
   * 상점(ModalShop)·소유품(ModalInventory)·일정(ModalSchedule) 모달이 자기 버튼/대화
   * 대기(text_btn 등)를 풀고 화면을 다시 그리려고 GAME_INTERP.run/chooseButton 으로 부른다.
   * 어드벤처 지역 런에서 결투 클럽 토너먼트로 넘어갈 때도 루트 전환이 필요하다.
   * 이 목록과 ROOT_RESET_TRIGGERS 에 없는 트리거는 진행 중 메인 흐름을 끊을 수 없다
   * (예: 진행 중에 부르는 ui_status 는 스택을 날리지 않고 무시된다). */
  const ACTIVE_UI_RESTART_TRIGGERS = {
    sys_shop_tab_switch: 1, sys_shop_idle_buttons: 1, sys_shop_exit_to_street: 1,
    sys_shop_sold_out: 1, sys_shop_on_item_click: 1,
    inv_on_tab_change: 1, inv_close: 1, inv_locked_spell_click: 1,
    inv_on_item_click: 1, inv_on_empty_click: 1,
    sys_sched_on_term_click: 1, sys_sched_on_reset: 1, sys_sched_on_start: 1,
    duel_club_tourney: 1,
  };

  // 상위 프레임 중 아직 실행할(의미 있는) 액션이 남아 있는가 — 페이드 인/아웃 같은 마무리 연출은 무시.
  function pendingWorkAbove(){
    if(stack.length <= 1) return false;
    for(let i = stack.length - 1; i >= 0; i--){
      const fr = stack[i];
      if(!fr || fr.kind === 'foreach') continue;
      const acts = fr.actions || [];
      for(let j = fr.pc; j < acts.length; j++){
        const a = acts[j];
        if(!a) continue;
        if(COSMETIC_CMDS[a.cmd]) continue;
        // 조건 분기 run_if: 지금 조건상 실제로 호출되지 않는 가지는 남은 작업으로 치지 않는다.
        // (예: sys_pick_work_bar 의 상호배타 run_if 4개 중 하나가 이미 실행되어 텍스트 버튼 대기 중일 때)
        if(a.cmd === 'run_if'){
          let ok = true;
          try { ok = (typeof a.condition === 'boolean') ? a.condition : D.testCond(a.condition); } catch(e){ ok = true; }
          if(ok && a.trigger_id_true) return true;
          if(!ok && a.trigger_id_false) return true;
          continue;
        }
        return true;
      }
    }
    return false;
  }

  function idleGuardReason(){
    if(!L) return null;
    if(L.visible && L.visible.full_modal) return 'full_modal';
    if(L.fullModalKind) return 'full_modal:' + L.fullModalKind;
    const FM = global.FullModalAdventure;
    if(FM){
      if(typeof FM.isRegionRun === 'function' && FM.isRegionRun()) return 'adv_region_run';
      if(typeof FM.isTransitioning === 'function' && FM.isTransitioning()) return 'adv_transition';
    }
    const CG = global.CombatGame;
    if(CG && typeof CG.isOpen === 'function' && CG.isOpen()) return 'combat_open';
    const QG = global.QuidditchGame;
    if(QG && QG.isOpen) return 'quidditch_open';
    if(heldDepth >= 0) return 'adv_held';
    try { if(Number(D.getSystemVar('_tourney_active')) === 1) return 'tourney'; } catch(e){}
    try { if(Number(D.getSystemVar('_arena_active')) === 1) return 'arena'; } catch(e){}
    if(L.modalKind === 'slideshow') return 'slideshow';
    for(let i = stack.length - 1; i >= 0; i--){
      const id = stack[i] && stack[i].id;
      if(!id || id === 'set_idle') continue;
      if(IDLE_CHAIN_PARENTS[id]) return 'chain:' + id;
      if(id.indexOf('adv_') === 0) return 'adv_stack:' + id;
    }
    /* 서브 호출 상태(상위 부모 프레임이 남아 있음)에서 끝난 단위 이벤트의 set_idle 은
     * 기숙사 배경·스탠드·허브·콘솔을 강제로 노출하지 않고 씬 정리만 한다.
     * 단, (1) 달력 루프 본체의 정리용 set_idle, (2) 호출 흐름이 이 시점에서 끝나는
     * 루트 단발 이벤트(사교 예방·인벤토리 등)는 예전처럼 진짜 idle 로 복귀한다. */
    if(stack.length > 1){
      const caller = stack[stack.length - 1];
      const cid = caller && caller.id;
      if(cid && IDLE_REAL_CALLERS[cid]) return null;
      if(pendingWorkAbove()) return 'sub_call:' + (cid || '?');
    }
    return null;
  }

  function applyDarkIdle(){
    if(!L || !L.visible) return;
    /* hideFx 고스트가 생기지 않도록 visible 플래그를 직접 내린다 */
    L.visible.stand = false;
    L.visible.hub = false;
    L.visible.control = false;
    const BG = global.DrawBackground;
    if(BG && BG.key !== 'black'){ try { BG.setKey('black'); } catch(e){} }
  }

  /* 가드된 set_idle 후 잠시(1200ms) 어둠을 유지한다.
   * 슬라이드 이벤트씬 훅(restoreEventScene)이 종료 페이드 후 직전 스냅샷(스탠드/허브/배경)을
   * 되살리는 경우가 있어, 한 번 숨기고 바로 끝내지 않고 짧게 재확인한다.
   * 그 사이 정상 set_idle 이 실행되면(idleEpoch 변화) 즉시 물러난다. */
  function holdDarkIdle(ms){
    const until = performance.now() + (ms || 1200);
    if(until > idleHoldUntil) idleHoldUntil = until;
    if(idleHoldTimer) return;
    const ep = idleEpoch;
    const step = () => {
      idleHoldTimer = null;
      if(ep !== idleEpoch || performance.now() > idleHoldUntil) return;
      applyDarkIdle();
      idleHoldTimer = setTimeout(step, 60);
    };
    idleHoldTimer = setTimeout(step, 0);
  }

  function runGuardedIdle(reason){
    /* 서브 호출 상태에서 끝난 단위 이벤트의 set_idle: 진짜 idle 화면(기숙사 배경·스탠드·허브·콘솔)을
     * 강제로 노출하지 않고 씬 정리(모달·대화창·버튼 닫기)만 수행한다.
     * 배경은 스크립트가 세팅한 값을 그대로 둔다(일정 중 이벤트 배경/다음 정산 검은 배경을 덮지 않도록). */
    try {
      L.closeModalKind('inventory'); L.closeModalKind('shop'); L.closeModalKind('schedule'); L.closeModalKind('status');
    } catch(e){}
    /* 슬라이드 이벤트(이벤트씬) 도중이면 슬라이드·대화는 이벤트 연출 소유이므로 건드리지 않는다 */
    if(L.modalKind !== 'slideshow'){
      try {
        if(L.isVisible('text_crawl')) L.setVisible('text_crawl', false);
        global.DrawTextCrawl.clear();
      } catch(e){}
      try {
        L.setVisible('dialog', false);
        global.DrawDialog.clear();
        global.DrawDialog.clearButtons();
        if(global.DrawCustomButtons) global.DrawCustomButtons.clear();
      } catch(e){}
    }
    try { D.setSystemVar('_mood', 'auto'); } catch(e){}
    idleGuardLog.push({ t: Math.round(performance.now()), reason, stack: stack.map(fr => fr && fr.id) });
    if(idleGuardLog.length > 300) idleGuardLog.splice(0, idleGuardLog.length - 200);
  }

  function pickRaw(act, keys){
    for(const k of keys){ if(act[k] !== undefined) return act[k]; }
    return undefined;
  }
  function val(act, keys){
    const raw = pickRaw(act, keys);
    if(raw === undefined) return undefined;
    return D.evalExpr(raw);
  }
  function num(act, keys, def){
    const raw = pickRaw(act, keys);
    if(raw === undefined) return def == null ? 0 : def;
    const v = typeof raw === 'number' ? raw : D.evalExpr(raw);
    const n = Number(v);
    return Number.isFinite(n) ? n : (def == null ? 0 : def);
  }
  // 좌변(변수명 자체) 읽기용
  function strKey(act, keys){
    const raw = pickRaw(act, keys);
    return raw == null ? undefined : String(raw);
  }
  // 인자가 정의된 변수명일 경우 변수값으로 역참조, 아니면 문자열 그대로 반환
  function strResolve(act, keys){
    const raw = pickRaw(act, keys);
    return D.resolveStringOrVar(raw);
  }

  /* 루트 프레임으로 스택 교체 — run() 과 callSub() 가 공유하는 단일 구현.
   * 액션 핸들러(run 커맨드) 안에서 불려도(pumping) pump() 를 재귀 호출하지 않고
   * 현재 pump 루프가 새 루트 프레임을 이어서 실행한다(무한 재귀 방지). */
  function startRoot(triggerId){
    if(triggerSkipReason(triggerId)) return true;
    const actions = getTriggerActions(triggerId);
    if(!actions){ console.warn('트리거 없음:', triggerId); return false; }
    markOnceFire(triggerId);
    triggerStartSfx(triggerId);
    D.clearScopes();
    inlineTriggers.clear();   // 새 루트 실행마다 이전 인라인(choice.then / if.then·else) 프레임 정리
    stack = [ frame(actions, false, isInlineId(triggerId) ? null : triggerId) ];
    waiting = null;
    heldDepth = -1;
    running = true;
    if(!pumping) pump();
    return true;
  }

  function run(triggerId){
    if(triggerId === 'set_idle'){
      const why = idleGuardReason();
      if(why){ runGuardedIdle(why); return; }
      idleEpoch++; idleHoldUntil = 0;
      D.flushSave();   // 체크포인트: idle 복귀 시 즉시 기록
    }
    /* 루트 리셋 가드: 진행 중인 흐름(running/waiting/스택)은 루트 전환이 허용된
     * 트리거(ROOT_RESET_TRIGGERS · ACTIVE_UI_RESTART_TRIGGERS)만 교체할 수 있다.
     * set_idle 은 자체 idleGuardReason 가드로 처리하므로 여기서는 예외. */
    if(triggerId !== 'set_idle' && (running || waiting || stack.length)
       && !ROOT_RESET_TRIGGERS[triggerId] && !ACTIVE_UI_RESTART_TRIGGERS[triggerId]){
      console.warn('진행 중인 흐름 보호 — 루트 리셋 차단:', triggerId);
      return;
    }
    startRoot(triggerId);
  }

  function callSub(triggerId, scope){
    if(!triggerId) return false;
    if(triggerId === 'set_idle'){
      const why = idleGuardReason();
      if(why){ runGuardedIdle(why); return true; }
      idleEpoch++; idleHoldUntil = 0;
      D.flushSave();   // 체크포인트: idle 복귀 시 즉시 기록
    }
    /* 루트 전환 트리거는 어느 경로(run 커맨드·run_if·run_foreach·버튼 등)로 불려도
     * 하위 프레임으로 넣지 않고 루트 단일 프레임으로 교체한다. */
    if(ROOT_RESET_TRIGGERS[triggerId]) return startRoot(triggerId);
    if(triggerSkipReason(triggerId)) return true;
    const actions = getTriggerActions(triggerId);
    if(!actions){ console.warn('서브 트리거 없음:', triggerId); return false; }
    markOnceFire(triggerId);
    triggerStartSfx(triggerId);
    if(scope) D.pushScope(scope);
    stack.push(frame(actions, !!scope, isInlineId(triggerId) ? null : triggerId));
    return true;
  }

  function popFrame(){
    const fr = stack.pop();
    if(fr && fr._hasScope) D.popScope();
  }

  function touch(){
    if(!waiting) return false;
    if(waiting.kind === 'dialog_touch'){
      global.DrawDialog.setNudge(false);
      waiting = null;
      pump();
      return true;
    }
    if(waiting.kind === 'crawl_touch'){
      global.DrawTextCrawl.setNudge(false);
      waiting = null;
      pump();
      return true;
    }
    return false;
  }

  function resumeFromFullModal(){
    if(waiting && waiting.kind === 'fullmodal'){
      waiting = null;
      pump();
    }
  }

  function pump(){
    if(!running) return;
    pumping = true;
    let finished = false;
    try { finished = pumpLoop(); }
    finally { pumping = false; }
    if(finished && onIdle) onIdle();
  }

  function pumpLoop(){
    let guard = 0;
    while(stack.length){
      // 지역 런 진행 중: 이벤트 서브 트리거가 끝나 원래 깊이로 돌아오면 다시 붙잡아 둔다
      if(heldDepth >= 0 && stack.length <= heldDepth){
        waiting = { kind:'adv_run' };
        return;
      }
      if(waiting) return;
      if(++guard > 100000){ console.error('인터프리터 무한루프 방지 중단'); running = false; return; }
      const fr = stack[stack.length - 1];
      /* run_foreach 순차 반복자 프레임: 앞 원소의 서브 트리거가 완전히 끝난 뒤 다음 원소를 하나씩 실행한다. */
      if(fr.kind === 'foreach'){
        if(fr.idx >= fr.list.length){ popFrame(); continue; }
        const scope = {};
        scope[fr.varName] = fr.list[fr.idx++];
        if(!callSub(fr.subId, scope)){ popFrame(); continue; }
        continue;
      }
      if(fr.pc >= fr.actions.length){
        /* 안전장치: 프레임이 선택지 버튼을 남긴 채 끝났는데 대기가 없다면 자동으로 선택지 대기를 건다.
         * (스크립트에서 wait_for_dialog_choice 를 빼먹어도 부모가 버튼을 덮어쓰지 않는다)
         * fr.id 가 null 인 인라인(if.then 등) 프레임도 보호하도록 AUTO_CHOICE_EXEMPT 만 예외로 둔다. */
        if(!waiting && !(fr.id && AUTO_CHOICE_EXEMPT[fr.id])
           && global.DrawDialog && global.DrawDialog.buttons.length){
          global.DrawDialog.setNudge(false);
          waiting = isFast() ? { kind:'choice', auto:true } : { kind:'choice' };
          return;
        }
        popFrame(); continue;
      }
      const act = fr.actions[fr.pc++];
      exec(act);
    }
    running = false;
    D.clearScopes();
    inlineTriggers.clear();   // 유휴(onIdle) 시점에 인라인 프레임 정리
    return true;
  }

  function exec(act){
    if(!act || !act.cmd) return;
    const h = HANDLERS[act.cmd];
    if(h){ h(act); return; }
    console.warn('알 수 없는 cmd:', act.cmd);
  }

  function isFast(){
    if(instant) return true;
    try { return Number(D.getVar('_fast')) === 1; } catch(e){ return false; }
  }
  function waitTime(sec){
    if(isFast()) return;
    waiting = { kind:'time', until: performance.now() + Math.max(0, Number(sec)||0)*1000 };
  }
  function waitTyping(){
    if(isFast()){ global.DrawDialog.finish(); return; }
    if(global.DrawDialog.typing) waiting = { kind:'typing' };
  }
  function waitCrawlAnim(){ if(global.DrawTextCrawl.animating) waiting = { kind:'crawl_anim' }; }

  const HANDLERS = {

    // 1. 레이어 가시성 ------------------------------------------------
    show_stand(){ L.setVisible('stand', true); },
    hide_stand(){ L.setVisible('stand', false); },
    show_control(){ L.setVisible('control', true); },
    hide_control(){ L.setVisible('control', false); },
    show_hub(){ L.setVisible('hub', true); },
    hide_hub(){ L.setVisible('hub', false); },
    show_dialog(){
      L.setVisible('dialog', true);
      if(global.DrawDialog.pendingStart){
        global.DrawDialog.startNow();
        waitTyping();
      }
    },
    hide_dialog(){
      L.setVisible('dialog', false);
      global.DrawDialog.clear();
      global.DrawDialog.clearButtons();
    },
    show_text_crawl(){
      L.setVisible('text_crawl', true);
      if(global.DrawTextCrawl.pendingStart){
        global.DrawTextCrawl.startNow();
        waitCrawlAnim();
      }
    },
    hide_text_crawl(){
      L.setVisible('text_crawl', false);
      global.DrawTextCrawl.clear();
    },

    // 2. 일반 모달 제어 -----------------------------------------------
    open_modal_inventory(act){
      L.showModal('inventory');
      // fromScript=true 로 넘겨 탭 전환 트리거가 실행 중인 스택을 덮어쓰지 않게 한다.
      if(act.tab) global.ModalInventory.setTab(strResolve(act, ['tab']), true);
      else if(global.ModalInventory.open) global.ModalInventory.open();
    },
    close_modal_inventory(){ L.closeModalKind('inventory'); },
    open_modal_shop(){ L.showModal('shop'); global.ModalShop.open(); },
    close_modal_shop(){ L.closeModalKind('shop'); },
    open_modal_slide(){
      /* 전용 일러스트가 없는(맵에서 제거된) 키는 슬라이드 모달을 열지 않고 라이브 연출(배경+스탠딩)로 진행한다 */
      const map = D.masters.slideshows && D.masters.slideshows.map;
      const sheet = global.DrawSlideshow && global.DrawSlideshow.sheet;
      if(map && (!sheet || !map[sheet])) return;
      L.showModal('slideshow');
    },
    close_modal_slide(){ L.closeModalKind('slideshow'); },
    open_modal_schedule(){ L.showModal('schedule'); },
    close_modal_schedule(){ L.closeModalKind('schedule'); },
    open_modal_status(){ L.showModal('status'); if(global.ModalStatus && global.ModalStatus.open) global.ModalStatus.open(); },
    close_modal_status(){ L.closeModalKind('status'); },
    /* 지역 모험 풀 런: 고른 지역의 노드 맵(전투 앱)에서 보스를 잡거나 게임오버될 때까지 붙잡아 둔다 */
    open_adv_region(act){
      const region = strResolve(act, ['region']) || null;
      const FM = global.FullModalAdventure;
      if(!FM || typeof FM.launchRegion !== 'function') return;
      if(!FM.launchRegion(region)) return;
      heldDepth = stack.length;
      waiting = { kind:'adv_run' };
    },

    // 3. 풀 모달 제어 -------------------------------------------------
    open_full_modal_quididch(){ L.showFullModal('quididch'); if(global.FullModalQuidditch) global.FullModalQuidditch.launch(); waiting = { kind:'fullmodal' }; },
    close_full_modal_quididch(){
      L.closeFullModalKind('quididch'); if(global.QuidditchGame) global.QuidditchGame.close();
      if(waiting && waiting.kind==='fullmodal') waiting = null;
    },
    open_full_modal_quidditch(){ L.showFullModal('quididch'); if(global.FullModalQuidditch) global.FullModalQuidditch.launch(); waiting = { kind:'fullmodal' }; },
    close_full_modal_quidditch(){
      L.closeFullModalKind('quididch'); if(global.QuidditchGame) global.QuidditchGame.close();
      if(waiting && waiting.kind==='fullmodal') waiting = null;
    },
    open_full_modal_adventure(act){
      /* 지역 선택 화면으로 열기: {"cmd":"open_full_modal_adventure","regions":true} */
      if(act && act.regions) global.GAME_DATA.setSystemVar('_adv_region_mode', 1);
      L.showFullModal('adventure');
      const FM = global.FullModalAdventure;
      if(FM){
        // 지역 런 진행 중 이벤트가 전투를 요청하면: 새로 열지 말고 같은 전투 앱에서 그 전투를 띄운다
        if(FM.isRegionRun && FM.isRegionRun() && FM.requestFight && FM.requestFight()){ /* 전투 앱 위에 전투 표시 */ }
        else if(FM.launch) FM.launch();
      }
      waiting = { kind:'fullmodal' };
    },
    close_full_modal_adventure(){
      if(global.CombatGame) global.CombatGame.close();
      L.closeFullModalKind('adventure');
      if(waiting && waiting.kind==='fullmodal') waiting = null;
    },

    // 4. 콘텐츠 및 에셋 세팅 -----------------------------------------
    set_dialog(act){
      const text = strResolve(act, ['text','contents']) ?? '';
      const spk  = strResolve(act, ['name']);
      const mug  = strResolve(act, ['mug']);
      const isVis = L.isVisible('dialog');
      global.DrawDialog.setDialog(text, {
        name: spk,
        mug: mug,
        defer: !isVis,
      });
      if(isVis) waitTyping();
    },
    set_text_crawl(act){
      const raw = pickRaw(act, ['text','contents','lines']);
      const lines = (typeof raw === 'string') ? D.resolveStringOrVar(raw) : raw;
      const isVis = L.isVisible('text_crawl');
      global.DrawTextCrawl.setLines(lines || [], { defer: !isVis });
      if(isVis) waitCrawlAnim();
    },
    set_background(act){
      const bg = strResolve(act, ['background','key']);
      global.DrawBackground.setKey(bg);
      if(global.GameAudio && global.GameAudio.onBackground){
        global.GameAudio.onBackground(bg, { endingMode: stackEndingMode(), isOpening: stackHasId(/^opening$/) });
      }
    },
    /* 사운드 명령: {"cmd":"play_bgm","bgm":"work"} / {"cmd":"stop_bgm"} / {"cmd":"play_sfx","sfx":"coin"} */
    play_bgm(act){
      const key = strResolve(act, ['bgm','key','name','id']);
      if(!key) return;
      const opts = { lock: !!act.lock };
      if(act.fade != null && act.fade !== '') opts.fade = num(act, ['fade'], 650);
      audioBgm(key, opts);
    },
    stop_bgm(act){
      try {
        if(global.GameAudio){
          const o = {};
          if(act && act.fade != null && act.fade !== '') o.fade = num(act, ['fade'], 600);
          global.GameAudio.stopBgm(o);
        }
      } catch(e){}
    },
    play_sfx(act){
      const name = strResolve(act, ['sfx','name','sound','id']);
      if(!name) return;
      const o = {};
      if(act && act.vol != null && act.vol !== '') o.volume = num(act, ['vol'], 1);
      audioSfx(name, o);
    },
    set_slide(act){
      const key = strResolve(act, ['slide','key']);
      const map = D.masters.slideshows && D.masters.slideshows.map;
      if(key && map && !map[key]){
        /* 전용 일러스트가 없는 키: 엉뚱한 중복 그림이 뜨지 않게 장면을 비우고 열려 있던 슬라이드 모달은 닫는다 */
        global.DrawSlideshow.setSheet(null);
        if(L.modalKind === 'slideshow') L.closeModalKind('slideshow');
        return;
      }
      global.DrawSlideshow.setSheet(key);
    },
    set_title_card(act){
      showTitleCard(strResolve(act, ['title','msg','key']));
    },

    // 5. 아이템 및 상점 조작 -----------------------------------------
    add_item(act){
      const itemId = strResolve(act, ['item','item_id','id']);
      D.addItem(itemId, strResolve(act, ['tab']));
    },
    remove_item(act){
      const itemId = strResolve(act, ['item','item_id','id']);
      D.removeItem(itemId);
    },
    reset_shop_item(){
      D.resetShopItems();
    },
    add_shop_item(act){
      const itemId = strResolve(act, ['item','item_id','id']);
      D.addShopItem(itemId, {
        price: act.price != null ? num(act, ['price']) : undefined,
        qty:   act.qty != null ? num(act, ['qty']) : undefined,
      });
    },

    // 6. 대기 / 블로킹 -----------------------------------------------
    wait(act){
      waitTime(num(act, ['time','duration'], 1));
    },
    wait_for_load_webm(act){
      if(isFast()) return;
      const timeoutSec = num(act, ['timeout','time'], 6);
      const ds = global.DrawStand;
      if(!ds || typeof ds.forceSwitchNow !== 'function'){ waitTime(0.2); return; }
      try { if(ds.forceSwitchNow()) return; } catch(e){ return; }
      waiting = { kind:'load_webm', until: performance.now() + Math.max(0.5, Number(timeoutSec)||6)*1000 };
    },
    wait_for_dialog_touch(){
      global.DrawDialog.setNudge(false);
      if(isFast()){ global.DrawDialog.finish(); return; }
      // 타이핑이 끝난 뒤에 터치 대기로 넘긴다(즉시 finish() 하면 타자 효과가 사라진다).
      if(global.DrawDialog.typing){ waiting = { kind:'typing', thenTouch:true }; return; }
      global.DrawDialog.setNudge(true);
      waiting = { kind:'dialog_touch' };
    },
    // 대화상자 선택지 버튼(add_dialog_button)을 누를 때까지 멈춘다.
    // 고른 가지는 서브 트리거로 실행되고, 끝나면 이어서 부모 흐름(예: sys_month_execute)이 계속된다.
    wait_for_dialog_choice(){
      if(!global.DrawDialog.buttons.length) return;
      global.DrawDialog.setNudge(false);
      waiting = isFast() ? { kind:'choice', auto:true } : { kind:'choice' };
    },
    // 하단 3×2 텍스트 버튼(0..5) 중 하나를 누를 때까지 멈춘다. 누른 칸 인덱스는 시스템 변수 idx_pushed_btn 에 기록.
    wait_for_text_button(){
      const list = global.DrawCustomButtons && global.DrawCustomButtons.list;
      if(!list || !list.length) return;
      global.DrawDialog.setNudge(false);
      waiting = { kind:'text_btn' };
    },
    // 대화상자 선택지 버튼(0..N-1) 중 하나를 누를 때까지 멈춘다. 누른 순번은 시스템 변수 idx_selected 에 기록.
    wait_for_dialog_button(){
      if(!global.DrawDialog.buttons.length) return;
      global.DrawDialog.setNudge(false);
      waiting = isFast() ? { kind:'dialog_btn', auto:true } : { kind:'dialog_btn' };
    },
    wait_for_text_crawl_touch(){
      global.DrawTextCrawl.finish();
      global.DrawTextCrawl.setNudge(true);
      waiting = { kind:'crawl_touch' };
    },

    // 6-1. 스킵 버튼 / 정산 브리핑 ----------------------------------
    clear_custom_buttons(){ global.DrawCustomButtons.clear(); },
    fast_forward(act){
      const on = pickRaw(act, ['on','value','val']);
      D.setVar('_fast', on === undefined ? 1 : (Number(D.evalExpr(on)) ? 1 : 0));
    },
    show_skip(){ D.setSystemVar('_skip_on', 1); },
    set_skip_on(act){ const on = Number(D.evalExpr(pickRaw(act, ['on','value','val']) ?? 1)) ? 1 : 0; D.setSystemVar('_skip_on', on); },
    hide_skip(){ D.setSystemVar('_skip_on', 0); },
    end_skip(){ instant = false; },
    term_snapshot(){
      const keys = ['_coin','_int','_sta','_mag','_cha','_chm','_mor','_stress','_fatigue','_affection','_madness'];
      for(const k of keys) D.setVar('term_t0_' + k.slice(1), Number(D.getSystemVar(k, true)) || 0);
    },
    settle_brief(){
      const sv  = k => Number(D.getSystemVar(k, true)) || 0;
      const d   = k => Math.round((sv(k) - sv('term_t0_' + k.slice(1))) * 10) / 10;
      let succ = 0;
      try { succ = Number(D.getVar ? D.getVar('term_succ_count') : D.evalExpr('term_succ_count')) || 0; } catch (e) { succ = 0; }
      if (!succ) { const v0 = Number(D.getSystemVar('term_succ_count', true)); if (Number.isFinite(v0)) succ = v0; }
      const names = [['_int','지능'],['_sta','체력'],['_mag','마법'],['_cha','카리스마'],['_chm','매력'],['_mor','도덕성']];
      const gained = names.filter(([k]) => Math.abs(d(k)) >= 0.5).map(([k, n]) => `${n} ${d(k) > 0 ? '+' : ''}${d(k)}`);
      const coin = d('_coin');
      const sgn  = v => (v > 0 ? '+' : '') + v;
      const head  = `이번 열흘 정산이옵니다. 세 번의 판정 중 성공 ${succ}회 · 실패 ${Math.max(0, 3 - succ)}회.`;
      const line2 = `소지금 ${sgn(coin)} G (현재 ${Math.round(sv('_coin'))} G) · ${gained.length ? gained.join(', ') : '능력치 변동 없음'}`;
      const line3 = `스트레스 ${sgn(d('_stress'))} → ${Math.round(sv('_stress'))} · 피로도 ${sgn(d('_fatigue'))} → ${Math.round(sv('_fatigue'))}`;
      global.DrawDialog.setDialog([head, line2, line3].join('\n'), { name:'도비', mug:'dobby_01' });
    },

    // 7. 페이드 필터 연출 --------------------------------------------
    bg_fade_out(act){ fadeFilter('bg', 0, 1, strResolve(act, ['color']) || 'black'); },
    bg_fade_in(act){  fadeFilter('bg', 1, 0, strResolve(act, ['color']) || L.filters.bg.color); },
    fg_fade_out(act){ fadeFilter('fg', 0, 1, strResolve(act, ['color']) || 'black'); },
    fg_fade_in(act){  fadeFilter('fg', 1, 0, strResolve(act, ['color']) || L.filters.fg.color); },
    all_fade_out(act){ fadeFilter('all', 0, 1, strResolve(act, ['color']) || 'black'); },
    all_fade_in(act){  fadeFilter('all', 1, 0, strResolve(act, ['color']) || L.filters.all.color); },

    // 8. 토스트 & 툴팁 -----------------------------------------------
    toast(act){
      const text = strResolve(act, ['text','msg']) ?? '';
      const dur = num(act, ['duration','time'], 2);
      global.DrawToast.show(text, dur);
    },
    tooltip(act){
      const x = num(act, ['x'], C.SCENE_W / 2);
      const y = num(act, ['y'], C.SCENE_H / 2);
      const text = strResolve(act, ['text','msg']) ?? '';
      global.DrawTooltip.show(x, y, text);
    },

    // 9. 변수 및 확률 판정 -------------------------------------------
    set_var(act){
      const k = strKey(act, ['var','name','key','a']);
      const v = val(act, ['val','value','b']);
      if(k) D.setVar(k, v);
    },
    set_system_var(act){
      const k = strKey(act, ['var','name','key','a']);
      const rawVal = pickRaw(act, ['val','value','b']);
      const v = (typeof rawVal === 'number' || typeof rawVal === 'boolean') ? rawVal : D.evalSysExpr(rawVal);
      if(!k) return;
      let prevCoin = null;
      if(k === '_coin'){ try { prevCoin = Number(D.getSystemVar(k, true)); } catch(e){} }
      D.setSystemVar(k, v);
      if(k === '_coin' && prevCoin != null){
        const nv = Number(D.getSystemVar(k, true));
        if(isFinite(nv) && nv - prevCoin > 0.001){
          /* 상점 판매(sys_shop_brief_sell 의 응 분기)는 판매음을, 그 외 골드 증가는 코인음을 낸다 */
          audioSfx(currentTriggerId() === 'sys_shop_brief_sell' ? 'sell' : 'coin');
        }
      }
    },
    eval_chance(act){
      const target = strKey(act, ['var','name']);
      const baseChance = num(act, ['chance'], 0);
      const rawMult = pickRaw(act, ['multiple','mult']);
      const mult = (rawMult === undefined || rawMult === null || rawMult === '') ? 1 : Number(D.evalExpr(rawMult) ?? 0);
      const prob = baseChance * mult;
      const hit = (Math.random() * 100) < prob ? 1 : 0;
      if(target) D.setVar(target, hit);
    },

    // 10. 선택지 및 동적 버튼 (변수명 텍스트·트리거ID 자동 치환) ------
    add_dialog_button(act){
      global.DrawDialog.addButton(
        strResolve(act, ['text','label']) || '',
        strResolve(act, ['trigger_id']),
        { needCoin: num(act, ['need_coin'], 0) }
      );
    },
    add_text_button(act){
      global.DrawCustomButtons.addText(
        num(act, ['x'], 0), num(act, ['y'], 0),
        strResolve(act, ['text','label']) || '',
        strResolve(act, ['trigger_id'])
      );
    },
    add_circle_button(act){
      global.DrawCustomButtons.addCircle(
        num(act, ['x'], 0), num(act, ['y'], 0),
        strResolve(act, ['icon','key']) || '',
        strResolve(act, ['trigger_id'])
      );
    },
    add_long_button(act){
      global.DrawCustomButtons.addLong(
        num(act, ['x'], 0), num(act, ['y'], 0),
        strResolve(act, ['text','label']) || '',
        strResolve(act, ['trigger_id'])
      );
    },

    // 10-1. 메인 메뉴 · 메타 세이브 · 대화 대수술 -------------------------
    open_modal_mainmenu(){
      L.showModal('mainmenu');
      if(global.ModalMainMenu) global.ModalMainMenu.open();
      audioBgm('title', { fade: 600 });   /* 메인 메뉴 = 타이틀 BGM */
    },
    close_modal_mainmenu(){ L.closeModalKind('mainmenu'); },
    reset_game(){ D.reset(); D.flushSave(); },
    flush_save(){ D.flushSave(); },
    ng_plus_start(){
      const n = D.startNgPlus();
      D.setVar('ng_plus_msg', `제 ${n + 1}회차 — 보스 유물과 습득한 마법 도감을 인계받아 새로운 시간선이 시작되었습니다.`);
    },
    meta_record_ending(act){
      const raw = pickRaw(act, ['ending']);
      if(raw !== undefined && raw !== null && raw !== ''){
        D.recordEnding([D.resolveStringOrVar(raw)]);
      } else {
        const keys = [];
        const cid = Number(D.getVar('career_ending_id'));
        const pid = Number(D.getVar('partner_ending_id'));
        if(cid) keys.push('career_' + String(cid).padStart(2, '0'));
        if(pid) keys.push('partner_' + String(pid).padStart(2, '0'));
        D.recordEnding(keys);
      }
      D.flushSave();
    },
    /* 3축 대사 엔진: talks.json[cat] 에서 when 조건이 참인 후보를 골라 한 줄 출력.
     *   우선순위 1: 특수 상태(과로·광기·특별 의상·시즌) → 2: 학년 성장 아크 → 3: 일반.
     *   seenTalks 로 이미 본 대사를 제외하고, 풀을 다 보면 그 등급만 리셋한다. */
    pick_talk(act){
      const cat = strResolve(act, ['cat','category']) || 'daily';
      const all = (D.masters && D.masters.talks && D.masters.talks[cat]) || [];
      const seenRaw = D.getVar('seenTalks');
      const seen = {};
      if(Array.isArray(seenRaw)) seenRaw.forEach(id => { seen[String(id)] = 1; });
      else if(seenRaw && typeof seenRaw === 'object') Object.keys(seenRaw).forEach(k => { if(seenRaw[k]) seen[k] = 1; });
      const valid = all.filter(t => t && t.text && (!t.when || D.testCond(t.when)));
      let pick = null;
      for(const tier of [1, 2, 3]){
        const cand = valid.filter(t => (Number(t.tier) || 3) === tier && !seen[t.id]);
        if(cand.length){ pick = cand[Math.floor(Math.random() * cand.length)]; break; }
      }
      if(!pick){
        for(const tier of [1, 2, 3]){
          const pool = valid.filter(t => (Number(t.tier) || 3) === tier);
          if(pool.length){
            pool.forEach(t => { delete seen[t.id]; });
            pick = pool[Math.floor(Math.random() * pool.length)];
            break;
          }
        }
      }
      if(!pick && all.length) pick = all[Math.floor(Math.random() * all.length)];
      if(!pick) return;
      seen[pick.id] = 1;
      D.setVar('seenTalks', Object.keys(seen));
      const isVis = L.isVisible('dialog');
      global.DrawDialog.setDialog(String(pick.text), {
        name: '카리나 말포이', mug: pick.mug || 'karina_neutral', defer: !isVis,
      });
      if(isVis) waitTyping();
    },
    /* 상점 구매 가드: 가방 빈칸 확인 (_shop_selected_item 또는 item 인자) → inv_space_ok 1/0 */
    check_inv_space(act){
      const raw = pickRaw(act, ['item']);
      const id = (raw !== undefined) ? D.resolveStringOrVar(raw) : D.getSystemVar('_shop_selected_item', true);
      const it = D.itemById(id);
      const tab = (act && act.tab) || (it && it.tab) || 'relic';
      // 소모품 중복 구매도 가방의 새 칸을 쓰므로, 보유 중이라는 이유만으로 빈칸 검사를 건너뛰지 않는다.
      const ok = D.firstEmptySlot(tab) >= 0;
      D.setVar('inv_space_ok', ok ? 1 : 0);
    },

    // 11. 흐름 제어 --------------------------------------------------
    run(act){
      const id = strResolve(act, ['trigger_id','id']);
      /* ROOT_RESET_TRIGGERS 는 callSub 안에서 루트 교체로 처리된다(중복 로직 제거). */
      callSub(id);
    },
    run_if(act){
      const cond = D.testCond(act.condition);
      const tTrue  = strResolve(act, ['trigger_id_true','trigger_id']);
      const tFalse = strResolve(act, ['trigger_id_false']);
      if(cond){ if(tTrue) callSub(tTrue); }
      else { if(tFalse) callSub(tFalse); }
    },
    run_foreach(act){
      const listVal = typeof act.list === 'string' ? D.evalExpr(act.list) : act.list;
      const arr = Array.isArray(listVal) ? listVal.slice() : [];
      if(!arr.length) return;
      const varName = strKey(act, ['var']) || 'item';
      const subId = strResolve(act, ['trigger_id']);
      /* 한꺼번에 스택에 밀어 넣지 않고 반복자 프레임을 두어 한 원소씩 순차 callSub 한다.
       * 중간에 강제 휴식(rest_mode=1) 등으로 흐름이 바뀌어도 남은 회차가 이전 판정으로 오염되지 않는다. */
      stack.push({ kind:'foreach', list: arr, idx:0, varName, subId, actions:[], pc:0, _hasScope:false, id:null });
    },

    // 12. 고수준 매크로 DSL (기존 명령어와 100% 공존) ---------------------
    scene_start(act){
      if(act.hide_control !== false) HANDLERS.hide_control();
      const bg = strResolve(act, ['bg','background']);
      if(bg != null && bg !== '') HANDLERS.set_background({ background: bg });
      if(act.mood != null && act.mood !== ''){
        let m = strResolve(act, ['mood']);
        const q = (typeof act.mood === 'string') ? quotedStr(act.mood) : null;
        if(q != null) m = q;
        D.setSystemVar('_mood', m);
      }
      if(act.stand !== false) HANDLERS.show_stand();
      else HANDLERS.hide_stand();   /* stand:false → 이미 떠 있던 스탠드도 확실히 숨긴다 */
      if(act.hub !== false) HANDLERS.show_hub();
      const slide = strResolve(act, ['slide']);
      if(slide != null && slide !== ''){
        HANDLERS.set_slide({ slide: slide });
        if(act.open_slide !== false) HANDLERS.open_modal_slide();
      }
      if(act.dialog !== false) HANDLERS.show_dialog();
    },
    scene_end(act){
      let trigId = null;
      for(let i = stack.length - 1; i >= 0; i--){
        const fr = stack[i];
        if(fr && fr.id && !isInlineId(fr.id)){ trigId = fr.id; break; }
      }
      HANDLERS.close_modal_slide();
      HANDLERS.hide_dialog();
      if(act.restore !== false){
        try { D.setSystemVar('_mood', 'auto'); D.setSystemVar('_temp_cloth', ''); } catch(e){}
      }
      let fk = null;
      if(typeof act.fired === 'string' && act.fired.trim()){
        const fv = strResolve(act, ['fired']);
        fk = (fv.indexOf('fired_') === 0) ? fv : ('fired_' + fv);
      } else if(act.mark !== false && trigId){
        fk = 'fired_' + trigId;
      }
      if(fk) D.setVar(fk, 1);
      if(act.idle !== false) callSub('set_idle');
    },
    say(act){
      if(!L.isVisible('dialog')) HANDLERS.show_dialog();
      HANDLERS.set_dialog(act);
      if(act.wait === false) return;
      HANDLERS.wait_for_dialog_touch();
    },
    choice(act){
      const opts = Array.isArray(act.options) ? act.options : [];
      let added = 0;
      for(const op of opts){
        if(!op) continue;
        const w = (op.when !== undefined) ? op.when : op.cond;
        if(w !== undefined && w !== null && w !== '' && w !== true){
          if(w === false) continue;
          if(!D.testCond(w)) continue;
        }
        let target = null;
        if(op.trigger_id != null && op.trigger_id !== '') target = strResolve(op, ['trigger_id']);
        if(!target && Array.isArray(op.then)) target = registerInlineActions(op.then);
        if(!target) continue;
        global.DrawDialog.addButton(strResolve(op, ['text','label']) || '', target);
        added++;
      }
      if(added > 0) HANDLERS.wait_for_dialog_choice();
    },
    grant_reward(act){
      const stats = (act.stats && typeof act.stats === 'object') ? act.stats : null;
      if(stats){
        for(const k of Object.keys(stats)){
          const delta = Number(stats[k]);
          if(!Number.isFinite(delta)) continue;
          const key = D.normSysKey(k);
          /* 시스템 변수(_int 등)가 아니면 일반 전역 변수(state.vars)에 증감한다 */
          if(D.hasSystemVar(key) || String(k).charAt(0) === '_'){
            const cur = Number(D.getSystemVar(key, true)) || 0;
            D.setSystemVar(key, cur + delta);
          } else {
            const cur = Number(D.getVar(key)) || 0;
            D.setVar(key, cur + delta);
          }
        }
      }
      if(Array.isArray(act.items)){
        for(const it of act.items){
          if(it == null) continue;
          if(typeof it === 'string') D.addItem(it, act.tab);
          else if(typeof it === 'object') D.addItem(strResolve(it, ['id','item']), it.tab || act.tab);
        }
      }
      const toastVal = strResolve(act, ['toast','msg']);
      let text = (toastVal != null && toastVal !== '') ? String(toastVal) : '';
      if(!text && act.title){
        const LABEL = { _int:'지능', _sta:'체력', _mag:'마법', _cha:'카리스마', _chm:'매력', _mor:'도덕성', _stress:'스트레스', _fatigue:'피로도', _affection:'호감도', _madness:'광기', _coin:'소지금' };
        const parts = [];
        if(stats) for(const k of Object.keys(stats)){
          const d = Number(stats[k]); if(!Number.isFinite(d) || !d) continue;
          parts.push((LABEL[D.normSysKey(k)] || k) + ' ' + (d > 0 ? '+' : '') + d);
        }
        if(Array.isArray(act.items) && act.items.length){
          const names = act.items.map(it => {
            const id = (it && typeof it === 'object') ? (it.id || it.item) : it;
            const found = D.itemById(id);
            return (found && found.name) ? found.name : String(id);
          });
          parts.push('신규 ' + names.join(', '));
        }
        text = '【' + strResolve(act, ['title']) + '】' + (parts.length ? ' ' + parts.join(' · ') : '');
      }
      if(text){
        const dur = act.duration != null ? num(act, ['duration'], 2) : 2;
        global.DrawToast.show(text, dur || 2);
      }
      /* 보상 사운드: 능력치 상승 / 아이템 획득 / 골드 */
      if(stats){
        let up = false;
        for(const k of Object.keys(stats)){ const d = Number(stats[k]); if(isFinite(d) && d > 0 && D.normSysKey(k) !== '_coin') up = true; }
        if(up) audioSfx('stat_up');
        else if(Number(stats._coin) > 0) audioSfx('coin');
      }
      if(Array.isArray(act.items) && act.items.length) audioSfx('item_get');
    },
    ['if'](act){
      const cond = act.cond !== undefined ? act.cond : (act.condition !== undefined ? act.condition : act.when);
      const ok = (typeof cond === 'boolean') ? cond : D.testCond(cond);
      const branch = ok ? act.then : act.else;
      if(Array.isArray(branch) && branch.length) stack.push(frame(branch, false, null));
    },
    // switch: 변수값(String())과 일치하는 cases[키] 배열을 인라인 프레임으로 실행(없으면 default).
    // 점프/서브 호출 없이 같은 트리거 안에서 분기하며, cases 안에서 중첩 switch·if·wait_for_*·set_idle 모두 동작한다.
    ['switch'](act){
      const varName = strKey(act, ['var','name']);
      if(!varName) return;
      let raw;
      if(D.hasSystemVar && D.hasSystemVar(varName)) raw = D.getSystemVar(varName, true);
      else if(D.hasVar && D.hasVar(varName)) raw = D.getVar(varName);
      else raw = D.evalExpr(varName);
      const key = String(raw);
      const cases = (act.cases && typeof act.cases === 'object') ? act.cases : {};
      let branch;
      if(Object.prototype.hasOwnProperty.call(cases, key)) branch = cases[key];
      else if(Array.isArray(act.default)) branch = act.default;
      if(Array.isArray(branch) && branch.length) stack.push(frame(branch, false, null));
    },
    resolve_item_info(act){
      const sel = D.getSystemVar('_inv_selected_item');
      const found = lookupInvItem(sel);
      if(found){
        const it = found.it;
        const text = found.inf ? it.karinaCommentInvInf : it.karinaCommentInv;
        if(text){
          D.setVar('inv_item_mode', it.karinaModeInv || defaultInvMode(it));
          D.setVar('inv_item_line', text);
          return;
        }
      }
      /* items.json 에 댓글이 없는 아이템: 기존 탭별 폴백 트리거로 안내 (호환) */
      if(D.trigger('inv_info_fallback_by_tab')){ callSub('inv_info_fallback_by_tab'); return; }
      D.setVar('inv_item_mode', 'view');
      D.setVar('inv_item_line', '');
    },
    item_comment(act){
      let kind = strResolve(act, ['kind','mode']);
      if(kind !== 'buy' && kind !== 'sell') kind = String(D.getSystemVar('_shop_mode') || 'buy');
      const sel = D.getSystemVar('_shop_selected_item');
      const it = D.itemById(sel);
      let text = null, mug = null;
      if(it){
        if(kind === 'sell'){ text = it.karinaCommentSell || null; mug = it.karinaMugSell || it.karinaMugBuy || null; }
        else { text = it.karinaCommentBuy || null; mug = it.karinaMugBuy || null; }
      }
      if(text){
        D.setVar('shop_line', text);
        if(mug) D.setVar('shop_mug', mug);
        return;
      }
      /* items.json 에 대사가 없는 상품: 남아 있는 레거시 트리거가 있으면 폴백 호출 */
      const legacy = kind === 'sell' ? 'sys_shop_line_sell' : 'sys_shop_line_buy';
      if(D.trigger(legacy)){ callSub(legacy); return; }
    },
    settle_brief_gold(){
      const text = formatSettleGold();
      D.setVar('sb_text', text);
      global.DrawDialog.setDialog(text, { name:'도비', mug:'dobby_01' });
    },
    settle_brief_prac(){
      const text = formatSettlePrac();
      D.setVar('sb_text', text);
      global.DrawDialog.setDialog(text, { name:'도비', mug:'dobby_01' });
    },
    settle_brief_stats(){
      const text = formatSettleStats();
      D.setVar('sb_text', text);
      global.DrawDialog.setDialog(text, { name:'도비', mug:'dobby_01' });
    },
    dobby_monthly_brief(){
      const text = formatMonthlyBrief();
      D.setVar('mb_text', text);
      global.DrawDialog.setDialog(text, { name:'도비', mug:'dobby_01' });
    },
    dobby_monthly_brief_diag(){
      const text = formatMonthlyDiag();
      D.setVar('mb_diag_text', text);
      global.DrawDialog.setDialog(text, { name:'도비', mug:'dobby_01' });
    },
  };

  // ── 페이드 필터 트윈 ──
  const FADE_DUR = 600;
  const FADE_IMG_WAIT_MAX = 500;   // 페이드인 전 배경·슬라이드 이미지 로드 대기 상한(ms)
  let fadeJob = null;
  let fadeWait = null;
  function fadeAssetsReady(){
    const BG = global.DrawBackground;
    if(BG && typeof BG.isLoaded === 'function' && !BG.isLoaded()) return false;
    const SS = global.DrawSlideshow;
    if(SS && typeof SS.isReady === 'function' && !SS.isReady()) return false;
    return true;
  }
  function fadeFilter(which, from, to, color){
    const c = L.resolveColor(color);
    L.setFilter(which, from, c);
    /* 페이드인(투명도 0으로): 배경·슬라이드 이미지가 아직 로드 전이면 최대 500ms 기다렸다 시작해
     * 첫 진입 암전/팝인을 완화한다. (페이드아웃은 기다리지 않음) */
    if(to === 0 && !fadeAssetsReady()){
      fadeWait = { which, from, to, color: c, start: performance.now() };
      waiting = { kind:'fade_img' };
      return;
    }
    fadeJob = { which, from, to, start: performance.now(), dur: FADE_DUR, color: c };
    waiting = { kind:'fade' };
  }
  function tickFadeWait(now){
    if(!fadeWait) return;
    if(!(waiting && waiting.kind === 'fade_img')){ fadeWait = null; return; }
    if(!fadeAssetsReady() && (now - fadeWait.start) < FADE_IMG_WAIT_MAX) return;
    const w = fadeWait; fadeWait = null;
    fadeJob = { which: w.which, from: w.from, to: w.to, start: now, dur: FADE_DUR, color: w.color };
    waiting = { kind:'fade' };
  }
  function tickFade(now){
    if(!fadeJob) return;
    const p = C.clamp01((now - fadeJob.start) / fadeJob.dur);
    const e = C.smooth(p);
    const a = fadeJob.from + (fadeJob.to - fadeJob.from) * e;
    L.setFilter(fadeJob.which, a, fadeJob.color);
    if(p >= 1){
      L.setFilter(fadeJob.which, fadeJob.to, fadeJob.color);
      fadeJob = null;
      if(waiting && waiting.kind === 'fade'){ waiting = null; pump(); }
    }
  }

  // ── 타이틀 카드 블로킹 ──
  let cardJob = null;
  function showTitleCard(titleKey){
    const spec = global.DrawTitleCard.buildSpec(titleKey);
    global.DrawTitleCard.show(spec);
    L.setVisible('title_card', true);
    const dur = global.DrawTitleCard.totalDur(spec);
    cardJob = { until: performance.now() + dur };
    waiting = { kind:'card' };
  }
  function tickCard(now){
    if(!cardJob) return;
    if(now >= cardJob.until){
      cardJob = null;
      global.DrawTitleCard.hide();
      L.setVisible('title_card', false);
      if(waiting && waiting.kind === 'card'){ waiting = null; pump(); }
    }
  }

  function tickTime(now){
    if(waiting && waiting.kind === 'time' && now >= waiting.until){
      waiting = null;
      pump();
      return;
    }
    if(waiting && waiting.kind === 'load_webm'){
      let done = false;
      try {
        done = !global.DrawStand || typeof global.DrawStand.forceSwitchNow !== 'function' || global.DrawStand.forceSwitchNow();
      } catch(e){ done = true; }
      if(done || now >= waiting.until){
        waiting = null;
        pump();
      }
    }
  }
  function pollAnimations(){
    if(!waiting) return;
    if(waiting.kind === 'typing' && !global.DrawDialog.typing){
      if(waiting.thenTouch){
        waiting = { kind:'dialog_touch' };
        global.DrawDialog.setNudge(true);
      } else {
        waiting = null;
        pump();
      }
    } else if(waiting.kind === 'crawl_anim' && !global.DrawTextCrawl.animating){
      waiting = null;
      pump();
    }
  }

  function update(now){
    tickTime(now);
    autoResolveChoice();
    pollAnimations();
    tickFadeWait(now);
    tickFade(now);
    tickCard(now);
  }

  // 빠른/스킵 모드에서 선택지 대기: 기본 선택지(마지막 버튼)로 자동 진행
  function lastEnabledChoiceTrigger(){
    const bs = global.DrawDialog.buttons || [];
    if(!bs.length) return null;
    for(let i = bs.length - 1; i >= 0; i--){
      const dis = global.DrawDialog.isDisabled && global.DrawDialog.isDisabled(i);
      if(!dis) return bs[i].trigger;
    }
    return bs[bs.length - 1].trigger;
  }
  function lastEnabledChoiceIndex(){
    const bs = global.DrawDialog.buttons || [];
    if(!bs.length) return -1;
    for(let i = bs.length - 1; i >= 0; i--){
      const dis = global.DrawDialog.isDisabled && global.DrawDialog.isDisabled(i);
      if(!dis) return i;
    }
    return bs.length - 1;
  }
  function clearInteractionButtons(){
    global.DrawDialog.clearButtons();
    global.DrawDialog.setNudge(false);
    if(global.DrawCustomButtons) global.DrawCustomButtons.clear();
  }
  function autoResolveChoice(){
    if(!waiting || !waiting.auto) return;
    if(waiting.kind === 'choice'){
      waiting.auto = false;
      const bs = global.DrawDialog.buttons;
      if(!bs.length){ waiting = null; pump(); return; }
      chooseButton(lastEnabledChoiceTrigger());
      return;
    }
    if(waiting.kind === 'dialog_btn'){
      waiting.auto = false;
      const bs = global.DrawDialog.buttons;
      if(!bs.length){ waiting = null; pump(); return; }
      D.setSystemVar('idx_selected', lastEnabledChoiceIndex());
      clearInteractionButtons();
      waiting = null;
      pump();
    }
  }

  function chooseButton(triggerId){
    const wasChoice = !!(waiting && waiting.kind === 'choice');
    global.DrawDialog.clearButtons();
    global.DrawDialog.setNudge(false);
    global.DrawCustomButtons.clear();
    waiting = null;
    if(!triggerId) return;
    // 지역 런 이벤트 안의 선택지: 현재 스택을 유지한 채 고른 가지를 서브 프레임으로 실행
    if(heldDepth >= 0 && stack.length >= heldDepth){
      if(callSub(triggerId)){ running = true; pump(); return; }
    }
    // wait_for_dialog_choice 로 멈춰 둔 부모 흐름이 있으면: 고른 가지만 서브로 실행하고 이어서 부모를 계속한다
    if(wasChoice && stack.length){
      if(callSub(triggerId)){ running = true; pump(); return; }
    }
    run(triggerId);
  }

  // ── 지역 런(open_adv_region) 중 스택 고정 ────────────────────────────
  function holdAtCurrentDepth(){ heldDepth = stack.length; }
  function isHolding(){ return heldDepth >= 0; }
  // 붙잡아 둔 상태에서 이벤트가 끝나 대기 중인가
  function isHeldAtRest(){ return heldDepth >= 0 && (!running || !!(waiting && waiting.kind === 'adv_run')); }
  // 붙잡아 둔 스택 위에 이벤트 트리거를 얹어 실행
  function runHeld(triggerId){
    if(heldDepth < 0){ run(triggerId); return true; }
    waiting = null;
    if(!callSub(triggerId)){ waiting = { kind:'adv_run' }; return false; }
    running = true;
    pump();
    return true;
  }
  // 붙잡아 둔 것을 풀고 원래 트리거 흐름을 이어 간다
  function releaseHold(){
    heldDepth = -1;
    if(waiting && (waiting.kind === 'adv_run' || waiting.kind === 'fullmodal')) waiting = null;
    if(stack.length){ running = true; pump(); }
  }

  // ── 새 텍스트/대화 버튼 대기 해제 경로 ──────────────────────────────
  // 하단 3×2 텍스트 버튼 클릭: 그리드 인덱스(0..5)를 idx_pushed_btn 에 기록하고 같은 스택에서 이어간다.
  function clickTextButton(btnListIdx){
    if(!waiting || waiting.kind !== 'text_btn') return false;
    const CB = global.DrawCustomButtons;
    const idx = (CB && typeof CB.gridAt === 'function') ? CB.gridAt(btnListIdx) : -1;
    D.setSystemVar('idx_pushed_btn', idx);
    clearInteractionButtons();
    waiting = null;
    pump();
    return true;
  }
  // 대화상자 선택지 클릭: 순번(0..N-1)을 idx_selected 에 기록하고 같은 스택에서 이어간다.
  function clickDialogButton(i){
    if(!waiting || waiting.kind !== 'dialog_btn') return false;
    D.setSystemVar('idx_selected', i);
    clearInteractionButtons();
    waiting = null;
    pump();
    return true;
  }
  // 모달 X 닫기 등 취소: idx_pushed_btn = -1 로 텍스트 버튼 대기를 해제한다.
  function cancelTextButton(){
    if(!waiting || waiting.kind !== 'text_btn') return false;
    D.setSystemVar('idx_pushed_btn', -1);
    clearInteractionButtons();
    waiting = null;
    pump();
    return true;
  }

  global.GAME_INTERP = {
    run, callSub, touch, update, chooseButton,
    clickTextButton, clickDialogButton, cancelTextButton,
    isWaitingTextButton(){ return !!(waiting && waiting.kind === 'text_btn'); },
    isWaitingDialogButton(){ return !!(waiting && waiting.kind === 'dialog_btn'); },
    resumeFromFullModal,
    holdAtCurrentDepth, isHolding, isHeldAtRest, runHeld, releaseHold,
    /* set_idle 안전 가드 상태(디버그/검증용) */
    idleGuardReason, get idleGuardLog(){ return idleGuardLog; },
    skipTerm(){
      instant = true;
      if(waiting && waiting.kind === 'dialog_btn'){
        const bs = global.DrawDialog.buttons || [];
        if(bs.length){
          D.setSystemVar('idx_selected', lastEnabledChoiceIndex());
          clearInteractionButtons();
        }
        waiting = null; pump(); return;
      }
      if(waiting && waiting.kind === 'choice'){
        const trig = lastEnabledChoiceTrigger();
        if(trig){ chooseButton(trig); return; }
        waiting = null; pump(); return;
      }
      if(waiting && waiting.kind !== 'dialog_touch') waiting = null;
      pump();
    },
    setSkip(v){ instant = !!v; },
    get instant(){ return instant; },
    set onIdle(fn){ onIdle = fn; },
    get running(){ return running; },
    /* 월간 스케줄(sys_month_execute) 흐름이 진행 중인가 — 일정 중 슬라이드(수업/알바/휴식/정산)는
     * 퀴디치 이벤트 컷신의 검은 화면 전환 대신 본편 배경을 그대로 보여준다. */
    isMonthRunning(){ for(let i = stack.length - 1; i >= 0; i--){ const fr = stack[i]; if(fr && fr.id === 'sys_month_execute') return true; } return false; },
    get waiting(){ return waiting; },
    isWaitingTyping(){ return !!(waiting && waiting.kind === 'typing'); },
    isWaitingCrawlAnim(){ return !!(waiting && waiting.kind === 'crawl_anim'); },
    isWaitingTouch(){ return !!(waiting && (waiting.kind === 'dialog_touch' || waiting.kind === 'crawl_touch')); },
  };
  // ── 버튼 클릭 경로 ─────────────────────────────────────────────
  // 진행 중인 트리거 스택을 유지한 채 서브 프레임으로 실행한다(스킵이 큐를 날리지 않도록).
  function jump(trigId){
    if(!trigId) return false;
    if(stack.length){
      waiting = null;
      if(callSub(trigId)){ pump(); return true; }
    }
    run(trigId); return true;
  }
  global.GAME_INTERP.clickTrigger = function(trigId){
    if(trigId === 'sys_skip_term') return jump(trigId);
    return global.GAME_INTERP.chooseButton(trigId);
  };
  global.GAME_INTERP.jump = jump;

})(window);
