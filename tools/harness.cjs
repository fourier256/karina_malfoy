'use strict';
/* harness.cjs — 실제 게임 모듈(data.js / interpreter.js / modal_inventory.js / draw_stand.js)을
 *  DOM 스텁 위에서 그대로 로드해 "구매 → 인벤토리 장착 → 스탠딩 클립 결정"을 검증한다.
 *  사용: node harness.cjs <projectRoot>
 */
const fs = require('fs');
const path = require('path');

const ROOT = process.argv[2] || '.';
const noop = () => {};
let NOW = 1000;
const results = [];
function check(name, cond, detail) {
  results.push({ name, ok: !!cond, detail });
  if (!cond) console.error('  ✗ ' + name + (detail ? '  [' + detail + ']' : ''));
  else console.log('  ✓ ' + name + (detail ? '  ' + detail : ''));
}

// ─── DOM 스텁 ───────────────────────────────────────────────
function makeCtx() {
  const state = {};
  return new Proxy(state, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'measureText') return () => ({ width: 10 });
      if (k === 'createLinearGradient') return () => ({ addColorStop: noop });
      if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      if (k === 'canvas') return {};
      return noop;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
function makeCanvas(w, h) {
  const c = { width: w || 1, height: h || 1, style: {}, setAttribute: noop, appendChild: noop };
  c.getContext = () => makeCtx();
  return c;
}
class StubImage {
  constructor() { this.complete = true; this.naturalWidth = 1; this.naturalHeight = 1; }
  set src(v) { this._src = v; if (this.onload) setTimeout(() => this.onload(), 0); }
  get src() { return this._src; }
}
const created = [];
global.window = global;
global.performance = { now: () => NOW };
global.HTMLImageElement = StubImage;
global.Image = StubImage;
global.URL = { createObjectURL: () => 'blob:stub', revokeObjectURL: noop };
global.requestAnimationFrame = (fn) => setTimeout(() => fn(NOW), 0);
global.document = {
  createElement(tag) {
    if (tag === 'canvas') return makeCanvas(1, 1);
    const el = { style: {}, setAttribute: noop, appendChild: noop, removeAttribute: noop, load: noop, play: () => Promise.resolve(), pause: noop };
    created.push(tag); return el;
  },
  fonts: null,
  body: { appendChild: noop },
};
const store = new Map();
global.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
global.fetch = async (url) => {
  const rel = String(url).split('?')[0];
  const fp = path.join(ROOT, rel);
  if (!fs.existsSync(fp)) return { ok: false, status: 404, json: async () => null, blob: async () => ({ size: 0 }) };
  const isJson = /\.json$/i.test(fp);
  const buf = fs.readFileSync(fp);
  return {
    ok: true, status: 200,
    json: async () => JSON.parse(buf.toString('utf8')),
    blob: async () => ({ size: buf.length }),
  };
};

function load(rel) {
  const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const fn = new Function('window', 'document', 'performance', 'localStorage', 'fetch', 'Image', 'HTMLImageElement', 'URL',
    src + '\n//# sourceURL=' + rel);
  fn(global, global.document, global.performance, global.localStorage, global.fetch, StubImage, StubImage, global.URL);
}

// ─── 레이어 / 페인터 스텁 (인터프리터가 요구하는 최소 계약) ─────────
const visible = { background: true, stand: false, hub: false, control: false, modal: false, dialog: false, text_crawl: false, title_card: false, full_modal: false };
const L = {
  visible, filters: { bg: { alpha: 0, color: '#000' }, fg: { alpha: 0, color: '#000' }, all: { alpha: 0, color: '#000' } }, FX: { enabled: true },
  setVisible(n, v) { visible[n] = !!v; },
  isVisible(n) { return !!visible[n]; },
  showModal() { visible.modal = true; },
  closeModalKind() { visible.modal = false; },
  showFullModal() { visible.full_modal = true; },
  closeFullModalKind() { visible.full_modal = false; },
  setFilter(w, a) { if (L.filters[w]) L.filters[w].alpha = a; },
  resolveColor(c) { return c === 'black' ? '#000' : (c || '#000'); },
  compose: noop, blit: noop, resetAll: noop,
};
global.GAME_LAYERS = L;

const buttons = [];
global.DrawDialog = {
  buttons,
  pendingStart: false,
  get typing() { return false; },
  setDialog(t, o) { this._t = t; this._o = o || {}; },
  startNow: noop, clear() { buttons.length = 0; },
  addButton(l, tr) { buttons.push({ label: l, trigger: tr }); },
  clearButtons() { buttons.length = 0; },
  finish: noop, setNudge: noop,
};
global.DrawCustomButtons = {
  list: [],
  addText(x, y, t, tr) { this.list.push({ t, tr }); },
  addCircle: noop, addLong: noop, clear() { this.list.length = 0; },
};
global.DrawToast = { show: noop, clear: noop };
global.DrawTooltip = { show: noop, hide: noop };
global.DrawTextCrawl = { setLines: noop, clear: noop, setNudge: noop, startNow: noop, finish: noop, get animating() { return false; } };
global.DrawBackground = { setKey: noop };
global.DrawSlideshow = { setSheet: noop };
global.DrawTitleCard = { buildSpec: () => ({}), show: noop, hide: noop, totalDur: () => 0 };
global.ModalShop = { open: noop, setTab: noop, get tab() { return 'buy'; } };
global.ModalSchedule = {};

// ─── 실제 모듈 로드 ─────────────────────────────────────────
const seq = ['js/core.js', 'js/expr.js', 'js/data.js', 'js/interpreter.js', 'js/draw/modal_inventory.js', 'js/draw/draw_stand.js'];
for (const f of seq) load(f);
const C = global.GAME_CORE, D = global.GAME_DATA, I = global.GAME_INTERP, Inv = global.ModalInventory, Stand = global.DrawStand;

// ─── 트리거 구동 드라이버 (대기 상태 자동 처리) ──────────────────
function advance(ms) { NOW += ms; }
function settle(maxTurns = 3000) {
  let n = 0;
  while (n++ < maxTurns) {
    if (!I.running && !I.waiting) return true;
    const w = I.waiting;
    if (!w) { I.update(NOW); continue; }
    if (w.kind === 'dialog_touch') { I.touch(); I.update(NOW); continue; }
    if (w.kind === 'typing' || w.kind === 'crawl_anim') { advance(80); I.update(NOW); continue; }
    if (w.kind === 'time') { advance(Math.max(0, w.until - NOW) + 20); I.update(NOW); continue; }
    if (w.kind === 'fade') { advance(700); I.update(NOW); continue; }
    if (w.kind === 'card') { advance(6000); I.update(NOW); continue; }
    if (w.kind === 'fullmodal') return false;
    advance(100); I.update(NOW);
  }
  return false;
}
function run(id) { I.run(id); return settle(); }

const WEBM = new Set(fs.readdirSync(path.join(ROOT, 'assets/webm')).map(f => f.replace(/\.webm$/, '')));

(async () => {
  await D.loadMasters();
  D.reset();

  console.log('\n[0] 마스터/트리거 로드');
  check('script_item.json 트리거 등록', !!D.trigger('inv_on_item_click'));
  check('옷가게 트리거 존재', !!D.trigger('sys_shop_enter_cloth'));
  const cloth = D.masters.items.filter(i => String(i.tab) === 'cloth');
  check('의상 아이템 6종 이상', cloth.length >= 6, cloth.length + '종');

  console.log('\n[1] 게임 초기화');
  run('init_new_game');
  check('_age=11', D.getSystemVar('_age') === 11, String(D.getSystemVar('_age')));
  check('_coin=5000', D.getSystemVar('_coin') === 5000, String(D.getSystemVar('_coin')));

  console.log('\n[2] 옷가게 입장 → 6종 진열 확인');
  D.setSystemVar('_coin', 20000);   // 6종 합계 5,500G — 구매 흐름 검증용으로 소지금 충전
  check('검증용 소지금 20000', D.getSystemVar('_coin') === 20000, String(D.getSystemVar('_coin')));
  run('sys_shop_enter_cloth');
  const shop = D.shopItems.map(s => s.itemId);
  const want = ['silk_dress', 'velvet_dress', 'sports_swimsuit', 'bikini', 'silk_pajama', 'black_slip'];
  check('진열 6종 일치', want.every(w => shop.includes(w)) && shop.length === 6, JSON.stringify(shop));
  check('모달 열림', L.isVisible('modal') === true);
  check('콘솔 숨김(control)', L.isVisible('control') === false);

  console.log('\n[3] 6종 전부 구매');
  for (const id of ['silk_dress', 'velvet_dress', 'sports_swimsuit', 'bikini', 'silk_pajama', 'black_slip']) {
    const entry = D.shopItems.find(s => s.itemId === id);
    const before = D.getSystemVar('_coin');
    D.setSystemVar('_shop_mode', 'buy');
    D.setSystemVar('_shop_selected_item', id);
    D.setSystemVar('_shop_selected_price', entry.price);
    run('sys_shop_on_item_click');
    run('sys_shop_buy_yes');
    const after = D.getSystemVar('_coin');
    check(`구매 ${id}`, D.invTab('cloth').includes(id) && (before - after) === entry.price,
      `coin ${before}→${after} (price ${entry.price})`);
  }
  check('인벤토리 cloth 슬롯 6개 채워짐', D.invTab('cloth').filter(Boolean).length === 6, JSON.stringify(D.invTab('cloth').filter(Boolean)));

  console.log('\n[4] 인벤토리 열기 → silk_dress 선택');
  run('ui_inventory');
  check('인벤토리 모달', L.isVisible('modal') === true);
  const slot = D.invTab('cloth').indexOf('silk_dress');
  Inv.selectCell(slot);            // 실제 modal_inventory.js selectCell
  settle();
  check('선택 변수 세팅', D.getSystemVar('_inv_selected_item') === 'silk_dress' && D.getSystemVar('_inv_tab') === 'cloth',
    `${D.getSystemVar('_inv_tab')}/${D.getSystemVar('_inv_selected_item')}/eq=${D.getSystemVar('_inv_selected_equipped')}`);
  check('착용 질문 표시', String(global.DrawDialog._t || '').includes('착용할까'), (global.DrawDialog._t || '').slice(-24));
  const trigs = global.DrawCustomButtons.list.map(b => b.tr);
  check('[응]/[아니] 버튼 생성', trigs.includes('inv_confirm_equip_yes') && trigs.includes('inv_confirm_no'), JSON.stringify(trigs));

  console.log('\n[5] [응] → 장착 (만 11세: 실크드레스 허용)');
  run('inv_confirm_equip_yes');
  const cloth01 = D.getSystemVar('_cloth');
  check('_cloth = silk_dress', cloth01 === 'silk_dress', String(cloth01));
  const key01 = Stand.key;
  check('스탠딩 클립 = ydn (young/dress/neutral)', key01 === 'ydn', key01);
  check('클립 파일 존재', WEBM.has(key01), 'assets/webm/' + key01 + '.webm');
  check('장착 표시(equippedInTab)', D.equippedInTab('cloth') === 'silk_dress', String(D.equippedInTab('cloth')));

  console.log('\n[6] 연령 제한 — 만 11세가 성인용 시도');
  for (const id of ['bikini', 'velvet_dress', 'black_slip']) {
    const s = D.invTab('cloth').indexOf(id);
    if (s < 0) { check(`${id} 보유`, false, '인벤토리에 없음'); continue; }
    Inv.selectCell(s); settle();
    run('inv_confirm_equip_yes'); settle();
    check(`만11세 ${id} 차단`, D.getSystemVar('_cloth') !== id, '현재 _cloth=' + D.getSystemVar('_cloth'));
    check(`  차단 안내 문구`, String(global.DrawDialog._t || '').includes('14세'), (global.DrawDialog._t || '').slice(0, 20));
  }

  console.log('\n[7] 성장 후(만 14세) 재시도');
  D.setSystemVar('_date', '1994.09.01');
  check('_age=14', D.getSystemVar('_age') === 14, String(D.getSystemVar('_age')));
  let s = D.invTab('cloth').indexOf('velvet_dress');
  Inv.selectCell(s); settle();
  run('inv_confirm_equip_yes'); settle();
  check('만14세 velvet_dress 허용', D.getSystemVar('_cloth') === 'velvet_dress', String(D.getSystemVar('_cloth')));
  check('스탠딩 클립 = odn', Stand.key === 'odn', Stand.key);
  check('클립 파일 존재', WEBM.has(Stand.key), Stand.key + '.webm');

  console.log('\n[8] 만 14세가 아동용 시도 (역방향 차단)');
  s = D.invTab('cloth').indexOf('silk_dress');
  Inv.selectCell(s); settle();
  run('inv_confirm_equip_yes'); settle();
  check('만14세 silk_dress 차단', D.getSystemVar('_cloth') !== 'silk_dress', '현재 _cloth=' + D.getSystemVar('_cloth'));

  console.log('\n[9] 해제');
  s = D.invTab('cloth').indexOf('velvet_dress');
  Inv.selectCell(s); settle();
  check('장착중 감지', D.getSystemVar('_inv_selected_equipped') === 1, String(D.getSystemVar('_inv_selected_equipped')));
  run('inv_confirm_unequip_yes'); settle();
  check('_cloth 비움', D.getSystemVar('_cloth') === null, String(D.getSystemVar('_cloth')));
  check('스탠딩 기본 복장(u)', Stand.key === 'oun' || Stand.key === 'yun', Stand.key);

  console.log('\n[10] 닫기 → 콘솔 복귀');
  run('inv_close');
  check('모달 닫힘', L.isVisible('modal') === false);
  check('콘솔 복귀', L.isVisible('control') === true);

  const fail = results.filter(r => !r.ok);
  console.log('\n══════════════════════════════════');
  console.log(`총 ${results.length}개 검사 · 통과 ${results.length - fail.length} · 실패 ${fail.length}`);
  if (fail.length) { console.log('실패 목록:'); fail.forEach(f => console.log('  - ' + f.name + ' ' + (f.detail || ''))); process.exit(1); }
  console.log('전체 통과');
})().catch(e => { console.error('HARNESS ERROR', e); process.exit(2); });
