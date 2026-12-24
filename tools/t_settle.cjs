'use strict';
/* tools/t_settle.cjs — 정산 브리핑(settle_brief_*) + 타이핑 대기 검증
 *  사용: node tools/t_settle.cjs   (cwd 무관)
 *
 *  정산 대사는 예전처럼 트리거 JSON의 set_dialog 로 오지 않고, 인터프리터의
 *  전용 cmd(settle_brief_gold/stats)가 문자열을 조립한다. 그래서 미니 실행기가
 *  아니라 실제 interpreter.js 를 스텁 GAME_DATA 위에서 돌려 검증한다.
 */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
global.window = global;

const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail });
  console.log(`  ${cond ? '✓' : '✗'} ${name}${detail ? '  ' + detail : ''}`);
}

// ── 트리거 JSON 로드 (실제 sys_settle_brief_* 트리거를 그대로 실행) ──
require(path.join(ROOT, 'js/expr.js'));
const EXPR = global.GAME_EXPR;
const TRIG = {};
const jsonDir = path.join(ROOT, 'assets/json');
for (const f of fs.readdirSync(jsonDir)) {
  if (!f.startsWith('script_') || !f.endsWith('.json')) continue;
  for (const e of JSON.parse(fs.readFileSync(path.join(jsonDir, f), 'utf8'))) TRIG[e.id] = e.action;
}
check('sys_settle_brief_gold 트리거 존재', !!TRIG['sys_settle_brief_gold']);
check('sys_settle_brief_stats 트리거 존재', !!TRIG['sys_settle_brief_stats']);

// ── 상태 + 스텁 ──
const S = { _coin: 800, term_t0_coin: 1000, term_succ_count: 9, term_cost: 200, term_income: 0,
  _int: 34, _sta: 30, _mag: 39, _cha: 30, _chm: 30, _mor: 50,
  term_t0_int: 30, term_t0_sta: 30, term_t0_mag: 30, term_t0_cha: 30, term_t0_chm: 30, term_t0_mor: 50,
  _stress: 11, _fatigue: 20, _affection: 0, _madness: 0,
  term_t0_stress: 0, term_t0_fatigue: 0, term_t0_affection: 0, term_t0_madness: 0 };
const res = n => (S[n] !== undefined ? S[n] : 0);
let fast = 0;

let body = '', started = -1e9, chars = [], nudge = false;
global.GAME_CORE = { SCENE_W: 1080, SCENE_H: 1920, clamp01: v => Math.max(0, Math.min(1, v)), smooth: v => v };
global.GAME_LAYERS = {
  visible: {}, filters: { bg: { alpha: 0, color: '#000' }, fg: { alpha: 0, color: '#000' }, all: { alpha: 0, color: '#000' } },
  setVisible() {}, isVisible() { return true; }, showModal() {}, closeModalKind() {},
  showFullModal() {}, closeFullModalKind() {}, setFilter() {}, resolveColor: c => c || '#000',
};
global.DrawDialog = {
  buttons: [],                       // pump()의 선택지 자동 대기 검사가 참조한다
  setDialog(t, o) { body = String(t); chars = Array.from(body); started = performance.now(); nudge = false; this._o = o || {}; },
  get typing() { return chars.length > 0 && (performance.now() - started) < chars.length * 32; },
  get visibleText() { return chars.slice(0, Math.max(0, Math.floor((performance.now() - started) / 32))).join(''); },
  finish() { started = -1e9; },
  setNudge(v) { nudge = !!v; },
  get empty() { return !body; },
  get pendingStart() { return false; },
  addButton(label, trigger) { this.buttons.push({ label, trigger }); },
  clearButtons() { this.buttons.length = 0; },
  clear() { body = ''; chars = []; this.clearButtons(); },
};
global.DrawCustomButtons = { list: [], addText() {}, addCircle() {}, addLong() {}, clear() { this.list.length = 0; }, gridAt: () => -1 };
global.DrawTextCrawl = { animating: false, finish() {}, setNudge() {}, clear() {}, startNow() {} };
global.DrawToast = { show() {}, clear() {} };
global.DrawTooltip = { show() {}, hide() {} };
global.GAME_DATA = {
  trigger: id => (id === 'T_DLG'
    ? [{ cmd: 'set_dialog', name: '도비', text: '가나다라마바사아자차카타파하 열다섯글자' }, { cmd: 'wait_for_dialog_touch' }]
    : (TRIG[id] || null)),
  triggerDef: () => null,
  getVar: k => (k === '_fast' ? fast : S[k]),
  setVar(k, v) { S[k] = v; },
  getSystemVar: k => S[k],
  setSystemVar(k, v) { S[k] = v; },
  clearScopes() {}, pushScope() {}, popScope() {},
  resolveStringOrVar: s => (S[s] !== undefined ? S[s] : s),
  evalExpr: e => EXPR.eval(e, res),
  testCond: e => EXPR.test(e, res),
  flushSave() {},
};
require(path.join(ROOT, 'js/interpreter.js'));
const I = global.GAME_INTERP;
const wait = ms => { const t = Date.now(); while (Date.now() - t < ms) {} };

// ── 1. 정산 브리핑 문자열 ──
console.log('\n[1] 정산 브리핑');
I.run('sys_settle_brief_gold');
console.log('GOLD  >>', JSON.stringify(body));
check('GOLD: 성공/실패 횟수', body.includes('성공 9회') && body.includes('실패 1회'), body.split('\n')[0]);
check('GOLD: 소지금 증감', body.includes('소지금 -200 G') && body.includes('현재 800 G'), body.split('\n').pop());

I.run('sys_settle_brief_stats');
console.log('STATS >>', JSON.stringify(body));
check('STATS: 능력치 변화', body.includes('지능 +4') && body.includes('마법 +9'), body.split('\n')[0]);
check('STATS: 스트레스/피로도', body.includes('스트레스 11') && body.includes('피로도 20'), body.split('\n')[1]);

S._coin = 1200; S.term_succ_count = 10; S.term_cost = 0; S.term_income = 200;
I.run('sys_settle_brief_gold');
console.log('GOLD+ >>', JSON.stringify(body));
check('GOLD+: 수입/소지금', body.includes('200 G를 벌었어요') && body.includes('소지금 +200 G') && body.includes('현재 1200 G'),
  body.split('\n').slice(1).join(' / '));

// ── 2. 타이핑 대기 동작 ──
console.log('\n[2] 타이핑 대기');
I.run('T_DLG');
console.log('t=0    wait=' + (I.waiting && I.waiting.kind) + ' typing=' + DrawDialog.typing + ' len=' + DrawDialog.visibleText.length);
check('t=0: 타이핑 대기', I.waiting && I.waiting.kind === 'typing' && DrawDialog.typing);
wait(200); I.update(performance.now());
console.log('t=200  wait=' + (I.waiting && I.waiting.kind) + ' typing=' + DrawDialog.typing + ' len=' + DrawDialog.visibleText.length);
check('t=200: 일부만 표시', DrawDialog.visibleText.length > 0 && DrawDialog.visibleText.length < chars.length,
  `len=${DrawDialog.visibleText.length}/${chars.length}`);
wait(700); I.update(performance.now());
console.log('t=900  wait=' + (I.waiting && I.waiting.kind) + ' typing=' + DrawDialog.typing + ' len=' + DrawDialog.visibleText.length + ' nudge=' + nudge);
check('t=900: 터치 대기로 전환 + 넛지', I.waiting && I.waiting.kind === 'dialog_touch' && !DrawDialog.typing && nudge === true);
const touched = I.touch();
console.log('touch  consumed=' + touched + ' wait=' + (I.waiting && I.waiting.kind));
check('touch: 대기 해제', touched === true && !I.waiting);
fast = 1; body = '';
I.run('T_DLG');
console.log('FAST   wait=' + (I.waiting && I.waiting.kind) + ' typing=' + DrawDialog.typing + ' len=' + DrawDialog.visibleText.length);
check('FAST: 타이핑 대기 없이 통과', !I.waiting || I.waiting.kind !== 'typing');

const fail = results.filter(r => !r.ok);
console.log('\n══════════════════════════════');
console.log(`총 ${results.length}개 · 통과 ${results.length - fail.length} · 실패 ${fail.length}`);
if (fail.length) { fail.forEach(f => console.log('  ✗ ' + f.name + ' ' + (f.detail || ''))); process.exit(1); }
console.log('전체 통과');
