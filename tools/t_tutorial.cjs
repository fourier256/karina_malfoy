'use strict';
/* tools/t_tutorial.cjs — 튜토리얼 흐름(tutorial_start → 예 → 브리핑) + 월 변경 대사 + 메뉴 버튼 검증
 *  사용: node tools/t_tutorial.cjs   (cwd 무관)
 *
 *  예전 tutorial_yes 같은 별도 트리거는 없어졌다. 지금은 tutorial_start 안에서
 *  add_text_button(예/아니오) → wait_for_text_button → switch(idx_pushed_btn) 로
 *  분기하므로, 미니 실행기가 텍스트 버튼 대기와 switch 를 흉내 낸다.
 *  버튼 그리드 인덱스는 layers.js textBtnGridIdx 와 동일: x=16+col*356, y=1624+row*144.
 */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
global.window = global;
require(path.join(ROOT, 'js/expr.js'));
const EXPR = global.GAME_EXPR;

const TRIG = {};
const jsonDir = path.join(ROOT, 'assets/json');
for (const f of fs.readdirSync(jsonDir)) {
  if (!f.startsWith('script_') || !f.endsWith('.json')) continue;
  for (const e of JSON.parse(fs.readFileSync(path.join(jsonDir, f), 'utf8'))) TRIG[e.id] = e.action;
}

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail });
  console.log(`  ${cond ? '✓' : '✗'} ${name}${detail ? '  ' + detail : ''}`);
}

// flag_has_started=1: 브리핑 종료 후 달력 이벤트 연쇄(sys_check_calendar_events) 대신 set_idle 로 끝나게 한다
const S = { _month: 9, _day: 1, _year: 1991, _coin: 1000, _stress: 20, _fatigue: 10, flag_has_started: 1 };
const res = n => (S[n] !== undefined ? S[n] : 0);
let dialog = { text: '', name: '' }, bg = '', buttons = [];
const log = [], missing = [];
let idleReached = false;
const stack = [];
const frame = a => ({ a, pc: 0 });

function gridIdx(x, y) {
  if (Number(y) >= 1600) {
    const col = Math.round((Number(x) - 16) / 356);
    const row = Math.round((Number(y) - 1624) / 144);
    if (col >= 0 && col < 3 && row >= 0 && row < 2) return row * 3 + col;
  }
  return -1;
}
function push(id) {
  if (id === 'set_idle') { idleReached = true; return; }   // 종단 상태로 기록만 한다
  if (!TRIG[id]) { missing.push(id); log.push('MISSING:' + id); return; }
  stack.push(frame(TRIG[id]));
}
function exec(a) {
  switch (a.cmd) {
    case 'set_var':
    case 'set_system_var': S[a.var] = EXPR.eval(a.val, res); break;
    case 'run_if':
      if (EXPR.test(a.condition, res)) { if (a.trigger_id_true) push(a.trigger_id_true); }
      else if (a.trigger_id_false) push(a.trigger_id_false);
      break;
    case 'run': push(a.trigger_id); break;
    case 'switch': {
      const cases = a.cases || {};
      const branch = cases[String(S[a.var])] || cases['default'];
      if (branch) stack.push(frame(branch));
      break;
    }
    case 'set_dialog':
      dialog = { name: a.name || '', text: S[a.text] !== undefined ? String(S[a.text]) : String(a.text || '') };
      break;
    case 'set_background': bg = a.background; break;
    case 'add_text_button':
      buttons.push({ text: String(EXPR.eval(a.text, res) || ''), grid: gridIdx(a.x, a.y) });
      break;
    case 'clear_custom_buttons': buttons = []; break;
    default: break;   // 연출 전용 cmd(show/hide/fade 등)는 무시
  }
}
// 대기 지점까지 실행. 반환: 'touch' | 'text_btn' | null(스택 소진)
function drain() {
  let guard = 0;
  while (stack.length) {
    if (++guard > 20000) { log.push('LOOP'); return null; }
    const fr = stack[stack.length - 1];
    if (fr.pc >= fr.a.length) { stack.pop(); continue; }
    const a = fr.a[fr.pc++];
    if (a.cmd === 'wait_for_dialog_touch') {
      log.push(`  bg=${bg} | ${dialog.name}: ${dialog.text.slice(0, 44)}`);
      return 'touch';
    }
    if (a.cmd === 'wait_for_text_button') return 'text_btn';
    exec(a);
  }
  return null;
}
function autoTouch(max = 30) {   // 터치 대기만 자동으로 넘기고, 버튼 대기/종료에서 멈춘다
  let w = drain(), n = 0;
  while (w === 'touch' && n++ < max) w = drain();
  return w;
}

console.log('\n[1] 튜토리얼 시작 → 예 선택');
check('tutorial_start 트리거 존재', !!TRIG['tutorial_start']);
push('tutorial_start');
let w = autoTouch();
check('예/아니오 버튼 대기 도달', w === 'text_btn', `wait=${w}`);
check('버튼 2개(예=그리드1, 아니오=그리드2)',
  buttons.length === 2 && buttons[0].text === '예' && buttons[0].grid === 1 &&
  buttons[1].text === '아니오' && buttons[1].grid === 2,
  JSON.stringify(buttons));
S.idx_pushed_btn = buttons[0].grid;   // '예' 클릭
buttons = [];
w = autoTouch();
log.push(`종료: tutorial_done=${S.tutorial_done} bg=${bg}`);
check('브리핑까지 진행 후 종료', w === null && stack.length === 0, `wait=${w}`);
check('tutorial_done=1', S.tutorial_done === 1, String(S.tutorial_done));
check('기숙사 배경 복귀 + set_idle 도달', bg === 'dorm' && idleReached, `bg=${bg} idle=${idleReached}`);
check('없는 트리거 참조 없음', missing.length === 0, missing.join(','));

console.log('\n[2] 월 변경 대사 (12월)');
S._month = 12;
push('sys_month_quip_go');
w = autoTouch();
log.push(`월변경: ${dialog.name}: ${dialog.text}`);
check('12월 대사 표시', dialog.text.length > 0 && dialog.text === String(S.mq_text || ''),
  dialog.text.slice(0, 44));
check('mq_last_month 갱신', S.mq_last_month === 12, String(S.mq_last_month));

console.log('\n[3] 메뉴 버튼');
const menuBtns = (TRIG['ui_menu'] || [])
  .filter(a => a.cmd === 'add_text_button')
  .map(a => ({ text: String(EXPR.eval(a.text, res) || ''), grid: gridIdx(a.x, a.y) }));
log.push('메뉴 버튼: ' + JSON.stringify(menuBtns));
check('ui_menu 버튼 5개', menuBtns.length === 5, JSON.stringify(menuBtns.map(b => b.text)));
check('돌아가기 = 그리드5 (switch case 5와 일치)',
  menuBtns.some(b => b.text === '돌아가기' && b.grid === 5), JSON.stringify(menuBtns));

console.log('\n' + log.join('\n'));
const fail = results.filter(r => !r.ok);
console.log('\n══════════════════════════════');
console.log(`총 ${results.length}개 · 통과 ${results.length - fail.length} · 실패 ${fail.length}`);
if (fail.length) { fail.forEach(f => console.log('  ✗ ' + f.name + ' ' + (f.detail || ''))); process.exit(1); }
console.log('전체 통과');
