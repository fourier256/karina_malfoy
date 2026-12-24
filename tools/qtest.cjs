'use strict';
/* tools/qtest.cjs — 퀴디치 코어 검증 (DOM/canvas 스텁, 실제 엔진 로드)
 *  node tools/qtest.cjs
 */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');  // 저장소 루트 (tools/ 의 상위)
const noop = () => {};
let RND = null; // null = 실제 Math.random
const realRandom = Math.random;
Math.random = () => (RND == null ? realRandom() : RND);

const results = [];
const check = (name, cond, detail) => {
  results.push({ name, ok: !!cond, detail });
  console.log(`  ${cond ? '✓' : '✗'} ${name}${detail ? '  ' + detail : ''}`);
};

// ── canvas / window 스텁 ──
function ctxStub(canvas) {
  const o = { canvas, save: noop, restore: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop,
    arc: noop, arcTo: noop, ellipse: noop, fill: noop, stroke: noop, fillRect: noop, strokeRect: noop,
    clip: noop, translate: noop, rotate: noop, setTransform: noop, setLineDash: noop,
    fillText: noop, strokeText: noop, createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }) };
  return o;
}
const win = {};
win.GAME_QD = null;
win.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctxStub({ width: 0, height: 0 }) }) };

const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/json/quidditch.json'), 'utf8'));
const src = fs.readFileSync(path.join(ROOT, 'js/minigame/quidditch_core.js'), 'utf8');
new Function('window', src)(win);
const QD = win.GAME_QD;

const hooks = { fader: [], ko: 0, goal: 0, end: null };
QD.init(cfg, {
  fader: on => hooks.fader.push(!!on),
  onKO: () => hooks.ko++,
  onGoal: () => hooks.goal++,
  onEnd: r => { hooks.end = r; },
});

const LINEUP = [0, 1, 2, 6, 7, 11, 15];
const stepN = (sec, dt) => { dt = dt || 1 / 60; for (let i = 0; i < Math.round(sec / dt); i++) QD.step(dt); };

console.log('\n[1] 스태미나 · 전투불능 (20초 점진 회복)');
QD.startMatch(LINEUP, 'G');
let S = QD.state();
const p0 = S.teams[0][0];
check('전원 스태미나 100으로 시작', p0.st === p0.staMax, `${p0.st}/${p0.staMax}`);
// 블러저 명중 3회 → 전투불능
const b = { x: p0.x, y: p0.y - 10, vx: 0, vy: 160, struckT: 0, struckTeam: -1 };
let hits = 0;
while (!p0.down && hits < 10) { p0.st = Math.max(1, p0.st); QD.hitPlayer(p0, b); hits++; }
check('체력 소진 시 전투불능 진입', p0.down === true, `${hits}회 피격 후 down=${p0.down} st=${p0.st.toFixed(1)}`);
check('전투불능 시 체력 0', p0.st <= 0.001, String(p0.st));
const darkAlpha = cfg.tuning.ko.darkAlpha;
check('전투불능 어두운 표기 설정', darkAlpha > 0.4, `darkAlpha=${darkAlpha}`);
// 골 연출(일시정지)이 계측에 끼어들지 않도록 골대를 필드 밖으로 옮기고 블러저 격리
const HOOPX = cfg.tuning.field.hoopX, hoopBackup = HOOPX.slice();
const park = () => {
  const S2 = QD.state();
  for (const bb of S2.BL) { bb.x = 5; bb.y = 5; bb.vx = 0; bb.vy = 0; bb.struckT = 999; }
  for (let i = 0; i < 3; i++) HOOPX[i] = -9999 - i;
};
let flipAt = null, stAtFlip = 0, midSt = 0, midDown = true, tAcc = 0;
for (let i = 0; i < Math.round(21 * 60); i++) {
  park(); QD.step(1 / 60); tAcc += 1 / 60;
  if (tAcc > 9.5 && tAcc < 10.5) { midSt = p0.st; midDown = p0.down; }
  if (flipAt === null && !p0.down) { flipAt = tAcc; stAtFlip = p0.st; }
}
for (let i = 0; i < 3; i++) HOOPX[i] = hoopBackup[i];
check('10초 시점: 아직 이동 불가(부분 회복)', midDown === true && midSt > 20 && midSt < 80, `st=${midSt.toFixed(1)} down=${midDown}`);
check('회복 완료 시점 ≈ 20초', flipAt != null && Math.abs(flipAt - 20) < 0.7, `flip=${flipAt == null ? 'none' : flipAt.toFixed(2)}s`);
check('회복 시점 체력 100%', Math.abs(stAtFlip - p0.staMax) < 2, `st=${stAtFlip.toFixed(1)}/${p0.staMax}`);
check('이동 가능 상태로 복귀', p0.down === false);

console.log('\n[2] 화면 진동 — 골 / 전투불능 한정');
QD.startMatch(LINEUP, 'G');
S = QD.state();
const q0 = S.teams[0][1], q1 = S.teams[1][1];
QD.debug.setShake(0);
const b2 = { x: q0.x, y: q0.y, vx: 0, vy: 160, struckT: 0, struckTeam: -1 };
q0.st = q0.staMax; QD.hitPlayer(q0, b2);
check('일반 피격(비-KO) 진동 없음', QD.state().shake === 0, `shake=${QD.state().shake}`);
// 충돌: 겹친 두 선수를 고속으로 마주보게
q0.x = q1.x = 150; q0.y = q1.y = 260; q0.vx = 400; q1.vx = -400; q0.st = q0.staMax; q1.st = q1.staMax;
QD.debug.setShake(0); QD.step(0.001);
check('선수 충돌 진동 없음', QD.state().shake === 0, `shake=${QD.state().shake}`);
QD.knockOut(q0);
check('전투불능 진동 발생', QD.state().shake > 0, `shake=${QD.state().shake.toFixed(2)}`);
stepN(1.2);
QD.debug.setShake(0);
QD.forceGoal(0);
check('골 진동 발생', QD.state().shake > 0, `shake=${QD.state().shake.toFixed(2)}`);

console.log('\n[3] 골 시퀀스 — 정지 → 페이드 → 리셋 → 재개');
QD.startMatch(LINEUP, 'G');
hooks.fader.length = 0;
S = QD.state();
S.teams[0][2].x = 20; S.teams[0][2].y = 500;   // 위치 틀어놓기
QD.forceGoal(0);
check('골 직후: 일시정지 상태', QD.isGoalPaused() === true);
const before = QD.state().score[0];
check('골 점수 반영(+골 점수)', before === cfg.tuning.goal.points, String(before));
stepN(0.7);
check('페이드아웃 실행', hooks.fader.includes(true), JSON.stringify(hooks.fader));
stepN(0.7);
const st2 = QD.state().teams[0][2];
const want = cfg.startPos[2];
check('포지션 리셋', Math.abs(st2.x - want[0]) < 1 && Math.abs(st2.y - want[1]) < 1, `(${st2.x.toFixed(1)},${st2.y.toFixed(1)}) vs (${want[0]},${want[1]})`);
check('볼 센터 복귀', Math.abs(QD.state().Q.x - cfg.tuning.field.cx) < 6, `Q.x=${QD.state().Q.x.toFixed(1)}`);
stepN(0.7);
check('페이드인 실행', hooks.fader.includes(false), JSON.stringify(hooks.fader));
stepN(0.8);
check('시퀀스 종료 후 재개', QD.isGoalPaused() === false);

console.log('\n[4] 골든스니치 25점');
QD.startMatch(LINEUP, 'G');
S = QD.state();
const sc0 = S.score.slice();
const seek = S.teams[0][6], sn = S.SN;
sn.visible = true; sn.caught = false; sn.vx = 0; sn.vy = 0; sn.jinkT = 99;
seek.x = sn.x; seek.y = sn.y; seek.ctrl = 1; seek.maxSpd = 0; seek.down = false;
RND = 0; // 캐치 확정
QD.step(1 / 60);
RND = null;
check('스니치 점수 = 25', QD.state().score[0] - sc0[0] === 25, `${sc0[0]} → ${QD.state().score[0]}`);
check('설정값 25 확인', cfg.tuning.snitch.points === 25, String(cfg.tuning.snitch.points));

console.log('\n[5] 능력치 보정 2배');
check('statScale = 2', cfg.tuning.statScale === 2, String(cfg.tuning.statScale));
QD.startMatch(LINEUP, 'G');
S = QD.state();
const shooter = S.teams[0][0];
shooter.skill = 0.8;
RND = 0.5; // rnd() → 0 (오차 제거)
QD.debug.shoot(shooter, 150, 40);
RND = null;
const speed = Math.hypot(S.Q.vx, S.Q.vy);
const expect = 265 + 0.8 * 45 * 2;
check('슛 속도에 2배 보정 적용', Math.abs(speed - expect) < 0.5, `speed=${speed.toFixed(2)} (기대 ${expect})`);
const origExpect = 265 + 0.8 * 45;
check('원본(1배) 대비 증가', speed > origExpect + 20, `${speed.toFixed(1)} > ${origExpect.toFixed(1)}`);

console.log('\n[6] 카리나 체력·지능·카리스마 → 팀 전원 보정');
QD.setKarina(1, 1, 1);   // setKarina(sta, int, cha) — 이동속도 보정은 지능 기준
QD.startMatch(LINEUP, 'G');
const low = QD.state().teams[0].map(p => p.maxSpd);
const lowBuff = QD.buff();
QD.setKarina(100, 100, 100);
QD.startMatch(LINEUP, 'G');
const high = QD.state().teams[0].map(p => p.maxSpd);
const highBuff = QD.buff();
const ratio = high[0] / low[0];
check('체력·지능·카리스마 상승 시 팀 이동속도 증가', ratio > 1.2, `×${ratio.toFixed(3)}`);
check('팀 전원(7명) 동일 비율 보정', high.every((v, i) => Math.abs(v / low[i] - ratio) < 1e-6), `${high.length}명`);
check('보정 수치 표시', highBuff.pct > lowBuff.pct, `+${lowBuff.pct}% → +${highBuff.pct}%`);
const highSta = QD.state().teams[0][0].staMax;
QD.setKarina(1, 1, 1); QD.startMatch(LINEUP, 'G');
const lowSta = QD.state().teams[0][0].staMax;
check('체력이 스태미나 총량도 보정', highSta > lowSta, `${lowSta.toFixed(1)} → ${highSta.toFixed(1)}`);

console.log('\n[7] 골 리셋 — 체력 회복 + 전투불능 해제');
QD.startMatch(LINEUP);
const my7 = QD.state().teams[0];
my7.forEach((p, i) => { if (i % 2 === 0) QD.knockOut(p); });
stepN(1.2);
const downBefore = QD.cards()[0].filter(c => c.down).length;
check('리셋 전: 전투불능 존재', downBefore > 0, `down=${downBefore}`);
QD.forceGoal(0);
stepN(cfg.tuning.goal.pauseSec + cfg.tuning.goal.blackSec + 0.05);
const cards7 = QD.cards()[0], st7 = QD.state().teams[0];
check('골 리셋 후: 전투불능 전원 해제', cards7.every(c => !c.down), `down=${cards7.filter(c => c.down).length}`);
check('골 리셋 후: 체력 100%', cards7.every(c => c.stPct > 99.9), `min=${Math.min.apply(null, cards7.map(c => c.stPct)).toFixed(1)}%`);
check('골 리셋 후: 이동 가능(ctrl=1)', st7.every(p => p.ctrl && !p.down && p.st >= p.staMax - 0.01));
const fail = results.filter(r => !r.ok);
console.log('\n══════════════════════════════');
console.log(`총 ${results.length}개 · 통과 ${results.length - fail.length} · 실패 ${fail.length}`);
if (fail.length) { fail.forEach(f => console.log('  ✗ ' + f.name + ' ' + (f.detail || ''))); process.exit(1); }
console.log('전체 통과');
