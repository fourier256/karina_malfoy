const fs = require('fs'), path = require('path');
global.window = global;

// ── 1. 실제 expr.js 로딩 후 트리거 JSON 을 직접 실행해 문자열을 뽑는다 ──
require('../js/expr.js');
const EXPR = global.GAME_EXPR;
const TRIG = {};
for (const f of fs.readdirSync('assets/json')) {
  if (!f.startsWith('script_') || !f.endsWith('.json')) continue;
  for (const e of JSON.parse(fs.readFileSync(path.join('assets/json', f), 'utf8'))) TRIG[e.id] = e.action;
}
const S = { _coin: 800, term_t0_coin: 1000, term_succ_count: 9, term_cost: 200, term_income: 0,
  _int: 34, _sta: 30, _mag: 39, _cha: 30, _chm: 30, _mor: 50,
  term_t0_int: 30, term_t0_sta: 30, term_t0_mag: 30, term_t0_cha: 30, term_t0_chm: 30, term_t0_mor: 50,
  _stress: 11, _fatigue: 20, _affection: 0, _madness: 0,
  term_t0_stress: 0, term_t0_fatigue: 0, term_t0_affection: 0, term_t0_madness: 0 };
const res = n => (S[n] !== undefined ? S[n] : 0);
let dialog = null;
function exec(acts) {
  for (const a of acts || []) {
    if (a.cmd === 'set_var') S[a.var] = EXPR.eval(a.val, res);
    else if (a.cmd === 'run_if') {
      if (EXPR.test(a.condition, res)) { if (a.trigger_id_true) exec(TRIG[a.trigger_id_true]); }
      else if (a.trigger_id_false) exec(TRIG[a.trigger_id_false]);
    }
    else if (a.cmd === 'run') { if (!TRIG[a.trigger_id]) throw new Error('없는 트리거 ' + a.trigger_id); exec(TRIG[a.trigger_id]); }
    else if (a.cmd === 'set_dialog') dialog = { name: a.name, text: S[a.text] !== undefined ? S[a.text] : a.text };
  }
}
exec(TRIG['sys_settle_brief_gold']);
console.log('GOLD  >>', JSON.stringify(dialog));
exec(TRIG['sys_settle_brief_stats']);
console.log('STATS >>', JSON.stringify(dialog));
S._coin = 1200; S.term_succ_count = 10; S.term_cost = 0; S.term_income = 200;
exec(TRIG['sys_settle_brief_gold']);
console.log('GOLD+ >>', JSON.stringify(dialog));

// ── 2. 실제 interpreter.js 를 스텁과 함께 로딩해 타이핑 대기 동작 검증 ──
let body = '', started = -1e9, interval = 32, chars = [], nudge = false, fast = 0;
global.GAME_CORE = new Proxy({}, { get: () => 0 });
global.GAME_LAYERS = { setVisible(){}, isVisible(){ return true; }, showModal(){}, closeModalKind(){}, showFullModal(){}, filters:{} };
global.DrawDialog = {
  setDialog(t, o) { body = String(t); chars = Array.from(body); started = performance.now(); nudge = false; },
  get typing() { return chars.length > 0 && (performance.now() - started) < chars.length * 32; },
  get visibleText() { return chars.slice(0, Math.max(0, Math.floor((performance.now() - started) / 32))).join(''); },
  finish() { started = -1e9; },
  setNudge(v) { nudge = !!v; },
  get empty() { return !body; },
  get pendingStart() { return false; },
  clearButtons() {}, clear() {},
};
global.DrawTextCrawl = { animating:false, finish(){}, setNudge(){}, clear(){}, startNow(){} };
global.GAME_DATA = {
  trigger: id => (id === 'T_DLG' ? [{ cmd:'set_dialog', name:'도비', text:'가나다라마바사아자차카타파하 열다섯글자' }, { cmd:'wait_for_dialog_touch' }] : null),
  getVar: k => (k === '_fast' ? fast : 0), setVar(){}, getSystemVar: () => 0, setSystemVar(){},
  clearScopes(){}, pushScope(){}, popScope(){}, resolveStringOrVar: s => s, evalExpr: () => 0,
};
require('../js/interpreter.js');
const I = global.GAME_INTERP;
const wait = ms => { const t = Date.now(); while (Date.now() - t < ms) {} };

I.run('T_DLG');
console.log('t=0    wait=' + (I.waiting && I.waiting.kind) + ' typing=' + DrawDialog.typing + ' len=' + DrawDialog.visibleText.length);
wait(200); I.update(performance.now());
console.log('t=200  wait=' + (I.waiting && I.waiting.kind) + ' typing=' + DrawDialog.typing + ' len=' + DrawDialog.visibleText.length);
wait(700); I.update(performance.now());
console.log('t=900  wait=' + (I.waiting && I.waiting.kind) + ' typing=' + DrawDialog.typing + ' len=' + DrawDialog.visibleText.length + ' nudge=' + nudge);
const touched = I.touch();
console.log('touch  consumed=' + touched + ' wait=' + (I.waiting && I.waiting.kind));
fast = 1; body = '';
I.run('T_DLG');
console.log('FAST   wait=' + (I.waiting && I.waiting.kind) + ' typing=' + DrawDialog.typing + ' len=' + DrawDialog.visibleText.length);
