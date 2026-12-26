'use strict';
/* draw_stand.js — stand 레이어. 카리나 스탠딩 전용 (알파 webm 앵커 점프 재생).
 *
 *  파일명 규칙: {나이}{복장}{표정}.webm   (assets/webm/)   ← b → s0 → s1 → s2 가 한 영상에 구워져 있음
 *    나이 : y(young) o(old)
 *    복장 : u(uniform) d(dress) l(slip) s(swimsuit) b(stage costume · 무대의상)
 *    표정 : n(neutral) a(angry) s(smile) k(sick)
 *
 *  시스템 변수: _age, _cloth, _mood, _stress, _fatigue, _affection, _madness
 *
 *  [앵커: start / end 분리]
 *   - 영상 첫 goldenFrame(=3)개 프레임은 버리고, 그다음 프레임(인덱스 3)을 "골든"으로 삼는다.
 *   - start 앵커 : 정지 구간의 "마지막" 프레임. (직전까지 골든과의 차이가 임계값 이하, 다음 프레임부터 초과)
 *   - end   앵커 : 움직임이 끝나 골든 포즈로 "돌아온 첫" 프레임. (직전 start + endMinSec 이후, 임계값 이하로 처음 진입)
 *   - 탐색 순서 : 골든 → start0 → (+endMinSec) → end0 → 정지구간 끝 = start1 → ... → 영상 끝까지
 *   - 재생 중 end 앵커에 도달하면 랜덤 start 앵커로 점프한다. (정지 구간은 통째로 건너뜀)
 *   - 복장/표정 조합이 바뀌면 다음 end 앵커에서 다른 영상의 start 앵커로 크로스페이드.
 *
 *  튜닝값: assets/json/stand_params.json  (DrawStand.reloadParams() 로 재로딩)
 *  실패 시(영상 없음 등) 기존 PNG 로직으로 폴백.
 */
(function (global) {
  const C = global.GAME_CORE;
  const { SCENE_W, SCENE_H, LAYOUT, strokeBox } = C;
  const D = global.GAME_DATA;

  /* ====================================================================
   *  파라미터: assets/json/stand_params.json  (없으면 아래 DEFAULTS 사용)
   * ==================================================================== */
  const PARAM_URL = 'assets/json/stand_params.json';

  const DEFAULTS = {
    root: 'assets/webm/',
    ext: '.webm',
    // 1) DEFAULTS 에 추가
    findingText: 'finding...',   // 앵커 탐색 중 캔버스에 표시할 문구. 빈 문자열 '' 이면 표시 안 함

    suffix: '',                  // 파일명 끝에 붙는 글자 (예: 'b')
    concurrency: 4,              // 동시 다운로드 수
    weights: { b: 0.4, s0: 0.2, s1: 0.2, s2: 0.2 },   // start 앵커 i → KINDS[i] 가중치
    fadeChange: 0.25,            // 복장/표정 바뀔 때 크로스페이드(초)
    fadeSame: 0,                 // 같은 영상 내 점프 (0 = 하드컷. 앵커끼리 같은 포즈이므로 보통 0)
    immediateOnChange: false,    // true: 조합 변경 시 end 앵커를 기다리지 않고 바로 크로스페이드

    fps: 30,                     // 영상 fps (프레임 단위 seek 용)
    goldenFrame: 3,              // 골든 프레임 인덱스(0-based). 이 앞의 프레임(0~2)은 버린다
    endMinSec: 4,                // start 앵커 + 이 시간 이후부터 end 앵커 탐색
    endMaxSec: 0,                // end 앵커 탐색 상한(start 기준, 초). 0 = 영상 끝까지
    anchorThreshold: 0.02,       // 골든과의 평균 차이(0~1)가 이 값 이하면 "같은 포즈"
    expectSegments: 4,           // 기대하는 구간 수(b,s0,s1,s2). 다르면 경고만 출력. 0 = 검사 안 함
    scanWidth: 96,               // 비교용 썸네일 폭(px)
    scanConcurrency: 2,          // 동시 탐색 수
    scanCoarseStep: 0.1,         // 탐색 간격(초). 경계는 프레임 단위로 정밀 보정. 0 = 전 프레임 탐색(느림)
    scanCache: true,             // 탐색 결과를 localStorage 에 캐시

    maxOutputH: 1440,            // 크로스페이드용 합성 캔버스 최대 높이
    debugAnchors: false,         // true: 앵커 탐색 결과를 콘솔에 출력
  };

  let PARAMS = sanitizeParams(null);
  const PARAMS_STATE = { loaded: false, error: null };

  function sanitizeParams(src) {
    const out = {};
    if (src && typeof src === 'object') {
      for (const k of Object.keys(src)) {
        if (k[0] !== '_' && !(k in DEFAULTS)) console.warn('[DrawStand] stand_params.json: 알 수 없는 키 무시됨 →', k);
      }
    }
    for (const k of Object.keys(DEFAULTS)) {
      const d = DEFAULTS[k];
      const v = src ? src[k] : undefined;
      if (v === undefined) {
        out[k] = Array.isArray(d) ? d.slice() : (d && typeof d === 'object') ? Object.assign({}, d) : d;
        continue;
      }
      if (typeof d === 'number') {
        const n = Number(v);
        if (Number.isFinite(n)) out[k] = n;
        else { console.warn('[DrawStand] 잘못된 값, 기본값 사용:', k, v); out[k] = d; }
      } else if (typeof d === 'boolean') {
        out[k] = !!v;
      } else if (typeof d === 'string') {
        out[k] = String(v);
      } else if (Array.isArray(d)) {
        const ok = Array.isArray(v) && v.length === d.length && v.every(x => Number.isFinite(Number(x)));
        if (ok) out[k] = v.map(Number);
        else { console.warn('[DrawStand] 잘못된 배열, 기본값 사용:', k, v); out[k] = d.slice(); }
      } else if (d && typeof d === 'object') {
        out[k] = Object.assign({}, d, (v && typeof v === 'object') ? v : {});
      } else {
        out[k] = d;
      }
    }
    return out;
  }

  async function loadParams() {
    try {
      const res = await fetch(PARAM_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      PARAMS = sanitizeParams(await res.json());
      PARAMS_STATE.loaded = true;
      PARAMS_STATE.error = null;
    } catch (e) {
      PARAMS_STATE.error = String(e.message || e);
      console.warn('[DrawStand] ' + PARAM_URL + ' 로드 실패 → 내장 기본값 사용:', PARAMS_STATE.error);
    }
  }

  function cfg() { return PARAMS; }

  /* ====================================================================
   *  이름 규칙 / 시스템 변수 → 클립 조합
   * ==================================================================== */
  const AGE_YOUNG_MAX = 13;                                    // 11~13 young, 14~17 old
  /* 바니걸 무대의상(b) 전용 클립은 adult(o) 4종(obn/oba/obs/obk)만 존재 — young(y) b 클립은 없으므로 y 분기를 두지 않고 o로 폴백한다 */
  const AGES = ['y', 'o'], CLOTHS = ['u', 'd', 'l', 's', 'b'], MOODS = ['n', 'a', 's', 'k'];
  const CLOTH_AGES = { b: ['o'] };                             // 복장별로 실제 클립이 있는 나이 접두사 (b는 o 전용)
  const KINDS = ['b', 's0', 's1', 's2'];                       // 영상 안의 구간 순서 (start 앵커 i ↔ KINDS[i])
  // 숫자 id(0 교복 / 1 드레스)와 문자열 id(옷가게 6종) 모두 대응.
  //  u=교복, d=드레스, l=슬립/잠옷, s=수영복 — 웹툰 클립은 이 4계열만 존재하므로
  //  실크드레스/벨벳드레스, 스포츠수영복/비키니, 실크파자마/블랙슬립은 각각 같은 클립을 공유한다.
  const CLOTH_CODE = {
    '0': 'u', uniform: 'u', velvet_cloak: 'u', default: 'u',
    slytherin_uniform: 'u',
    '1': 'd', dress: 'd',
    silk_dress: 'd', velvet_dress: 'd', dragon_scale_dress: 'd',
    slip: 'l', silk_pajama: 'l', black_slip: 'l',
    swim: 's', swimsuit: 's',
    sports_swimsuit: 's', bikini: 's',
    stage_costume: 'b',   // 바니걸 무대의상 전용 클립(obn/oba/obs/obk)
  };
  const MOOD_CODE = { neutral: 'n', calm: 'n', angry: 'a', smile: 's', sick: 'k', tired: 'k', mad: 'a' };

  function currentCloth() {
    /* 이벤트 연출용 임시 복장 오버라이드 (_temp_cloth) — set_idle 시 자동 해제되어 원래 옷이 유지된다 */
    const t = D.getSystemVar('_temp_cloth');
    if(t) return String(t);
    const c = D.getSystemVar('_cloth');
    return c ? String(c) : 'default';
  }

  /* 변신 물약: 만료는 sys_potion_expire 트리거가 변수를 비워 처리한다 */
  function potionAge() { return String(D.getSystemVar('_potion_age') || ''); }
  function potionMood() { return String(D.getSystemVar('_potion_mood') || ''); }

  function currentMood() {
    // 스탠드는 대화/이벤트 머그샷 표정(_mood)의 영향을 받지 않는다.
    // 변신 물약(_potion_mood)과 실제 컨디션 수치(광기/피로/스트레스/호감도)만 반영.
    const pm = potionMood();
    if (pm) return pm;
    /* 광기와 같은 기준(>= 60)으로 통일: 피로 60 이상이면 sick(k), 스트레스 60 이상이면 angry(a) */
    if (Number(D.getSystemVar('_madness')) >= 60) return 'mad';
    if (Number(D.getSystemVar('_fatigue')) >= 60) return 'tired';
    if (Number(D.getSystemVar('_stress')) >= 60) return 'angry';
    if (Number(D.getSystemVar('_affection')) >= 70) return 'smile';
    return 'neutral';
  }

  function ageCode() {
    const pa = potionAge();
    if (pa === 'adult') return 'o';
    if (pa === 'child') return 'y';
    const raw = D.getSystemVar('_age');
    if (raw === null || raw === undefined || raw === '') return 'o';
    const a = Number(raw);
    return (Number.isFinite(a) && a <= AGE_YOUNG_MAX) ? 'y' : 'o';
  }

  function currentPrefix() {
    const cloth = CLOTH_CODE[currentCloth().toLowerCase()] || 'u';
    const mood = MOOD_CODE[currentMood().toLowerCase()] || 'n';
    const age = CLOTH_AGES[cloth] ? CLOTH_AGES[cloth][0] : ageCode();   // b(무대의상)는 o(adult) 전용 — y(young) 분기 없음
    return age + cloth + mood;
  }

  /* ====================================================================
   *  클립 레지스트리 (조합당 webm 1개 = 32개)
   *    starts / ends   : 앵커 시각(초) 배열 (재생용). 탐색 전에는 null
   *    startsK / endsK : 앵커 프레임 인덱스 배열 (디버그/캐시용)
   * ==================================================================== */
  const CLIPS = {};
  for (const a of AGES) for (const cl of CLOTHS) for (const m of MOODS) {
    if (CLOTH_AGES[cl] && !CLOTH_AGES[cl].includes(a)) continue;   // yb* 처럼 없는 클립은 등록하지 않음(404 방지)
    const name = a + cl + m;
    CLIPS[name] = {
      name, prefix: name, state: 'idle', url: null, size: 0, duration: 0,
      starts: null, ends: null, startsK: null, endsK: null, sDiffs: null, eDiffs: null,
      scan: 'idle', note: '',
    };
  }

  // total = 다운로드 N + 앵커 탐색 N
  const PRELOAD = { total: Object.keys(CLIPS).length * 2, done: 0, failed: 0, onProgress: null };
  let preloadPromise = null;

  function bump(n, failed) {
    PRELOAD.done += n;
    if (failed) PRELOAD.failed++;
    if (PRELOAD.onProgress) PRELOAD.onProgress(PRELOAD.done, PRELOAD.total, PRELOAD.failed);
  }

  function clipUrl(c, clip) { return c.root + clip.name + c.suffix + c.ext; }

  function preloadAll() {
    const c = cfg();
    const cur = currentPrefix();
    const list = Object.values(CLIPS).sort((x, y) => (x.prefix === cur ? 0 : 1) - (y.prefix === cur ? 0 : 1));
    const scans = [];
    let idx = 0;
    async function worker() {
      while (idx < list.length) {
        const clip = list[idx++];
        clip.state = 'loading';
        try {
          const res = await fetch(clipUrl(c, clip));
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const blob = await res.blob();
          clip.size = blob.size;
          clip.url = URL.createObjectURL(blob);
          clip.state = 'ready';
          bump(1, false);
          scans.push(enqueueScan(clip, false));        // 다운로드가 끝나는 대로 앵커 탐색 예약
        } catch (e) {
          clip.state = 'failed';
          clip.scan = 'failed';
          bump(2, true);                               // 다운로드 + 탐색 몫 모두 완료 처리
          console.warn('[DrawStand] load failed:', clip.name, e.message || e);
        }
      }
    }
    return Promise
      .all(Array.from({ length: Math.max(1, c.concurrency | 0) }, worker))
      .then(() => Promise.all(scans));
  }

  function ensurePreload() {
    if (!preloadPromise) preloadPromise = loadParams().then(preloadAll);   // 파라미터 먼저, 그다음 영상
    return preloadPromise;
  }

  /* ====================================================================
   *  앵커 탐색 (start / end)
   * ==================================================================== */
  const CACHE_KEY = 'DrawStand.anchors.v2';

  function cacheSig(clip, c) {
    return [clip.size, c.fps, c.goldenFrame, c.endMinSec, c.endMaxSec, c.anchorThreshold,
            c.scanWidth, c.scanCoarseStep].join('|');
  }
  function cacheGet(clip, c) {
    if (!c.scanCache) return null;
    try {
      const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
      const e = all[clip.name];
      return (e && e.sig === cacheSig(clip, c)) ? e : null;
    } catch (_) { return null; }
  }
  function cachePut(clip, c, entry) {
    if (!c.scanCache) return;
    try {
      const all = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
      all[clip.name] = Object.assign({ sig: cacheSig(clip, c) }, entry);
      localStorage.setItem(CACHE_KEY, JSON.stringify(all));
    } catch (_) { /* 용량 초과 등은 무시 */ }
  }

  function frameTime(k, c) { return (k + 0.5) / c.fps; }      // 프레임 k 가 확실히 표시되는 시각

  function applyScan(clip, r) {
    const c = cfg();
    clip.startsK = r.startsK.slice();
    clip.endsK = r.endsK.slice();
    clip.starts = r.startsK.map(k => frameTime(k, c));
    clip.ends = r.endsK.map(k => frameTime(k, c));
    clip.sDiffs = (r.sDiffs || []).slice();
    clip.eDiffs = (r.eDiffs || []).slice();
    clip.duration = r.duration;
    clip.scan = 'done';
    clip.note = r.note || '';
  }

  function openScanVideo(url) {
    return new Promise((resolve, reject) => {
      const v = document.createElement('video');
      v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto';
      const to = setTimeout(() => reject(new Error('open timeout')), 20000);
      v.onloadeddata = () => { clearTimeout(to); resolve(v); };
      v.onerror = () => { clearTimeout(to); reject(new Error('decode error')); };
      v.src = url;
      v.load();
    });
  }

  function seekVideo(v, t, timeoutMs) {
    return new Promise((resolve) => {
      if (Math.abs(v.currentTime - t) < 1e-4 && v.readyState >= 2) { resolve(); return; }
      let fin = false;
      const done = () => {
        if (fin) return; fin = true;
        clearTimeout(to); v.removeEventListener('seeked', done); resolve();
      };
      const to = setTimeout(done, timeoutMs || 5000);
      v.addEventListener('seeked', done);
      v.currentTime = t;
    });
  }

  // 알파 포함 평균 차이 (둘 다 거의 투명한 픽셀은 제외). 0 = 동일, 1 = 완전히 다름
  function frameDiff(a, b) {
    let sum = 0, cnt = 0;
    for (let i = 0; i < a.length; i += 4) {
      const a1 = a[i + 3], a2 = b[i + 3];
      const mx = a1 > a2 ? a1 : a2;
      if (mx < 8) continue;
      const mn = a1 < a2 ? a1 : a2;
      const dc = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
      sum += (Math.abs(a1 - a2) + dc * mn / 255) / 255;
      cnt++;
    }
    return cnt ? sum / cnt : 0;
  }

  // 반환: 성공 여부 (start/end 쌍이 1개 이상이면 성공)
  async function scanClip(clip) {
    const c = cfg();
    const cached = cacheGet(clip, c);
    if (cached) { applyScan(clip, cached); return true; }

    clip.scan = 'scanning';
    clip.note = '';
    let v = null;
    try {
      v = await openScanVideo(clip.url);
      const dur = v.duration;
      if (!isFinite(dur) || dur <= 0) throw new Error('no duration');

      const fps = c.fps;
      const lastK = Math.floor(dur * fps) - 1;
      const g = Math.max(0, c.goldenFrame | 0);
      if (g >= lastK) throw new Error('video too short');

      const sw = Math.max(16, c.scanWidth | 0);
      const sh = Math.max(16, Math.round(sw * v.videoHeight / v.videoWidth));
      const cv = document.createElement('canvas');
      cv.width = sw; cv.height = sh;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      const grab = () => {
        cx.clearRect(0, 0, sw, sh);
        cx.drawImage(v, 0, 0, sw, sh);
        return cx.getImageData(0, 0, sw, sh).data;
      };

      // 골든 프레임 (첫 g 프레임은 버린다)
      await seekVideo(v, frameTime(g, c));
      const ref = grab();

      const memo = new Map();
      const diffAt = async (k) => {
        if (memo.has(k)) return memo.get(k);
        await seekVideo(v, frameTime(k, c));
        const d = frameDiff(ref, grab());
        memo.set(k, d);
        return d;
      };
      const inside = async (k) => (await diffAt(k)) <= c.anchorThreshold;
      const cs = c.scanCoarseStep > 0 ? Math.max(1, Math.round(c.scanCoarseStep * fps)) : 1;

      // k0(정지 상태) 에서 시작해 "연속으로 임계값 안에 있는" 마지막 프레임을 찾는다.
      //   거친 간격으로 전진 → 처음 벗어난 지점 직전 구간만 프레임 단위로 보정
      const lastInsideRun = async (k0) => {
        let kIn = k0, kOut = -1;
        for (let k = k0 + cs; ; k += cs) {
          const kk = Math.min(k, lastK);
          if (await inside(kk)) {
            kIn = kk;
            if (kk === lastK) return { k: lastK, toEnd: true };
          } else { kOut = kk; break; }
        }
        let best = kIn;
        for (let k = kIn + 1; k < kOut; k++) {
          if (await inside(k)) best = k; else break;
        }
        return { k: best, toEnd: false };
      };

      // [from, kMax] 에서 임계값 안으로 "처음 진입"하는 프레임을 찾는다.
      //   거친 간격으로 전진 → 찾으면 거꾸로 프레임 단위 보정
      const findEnter = async (from, kMax) => {
        let hit = -1, bestK = from, bestD = Infinity;
        const probe = async (k) => {
          const d = await diffAt(k);
          if (d < bestD) { bestD = d; bestK = k; }
          return d <= c.anchorThreshold;
        };
        for (let k = from; k <= kMax; k += cs) {
          if (await probe(k)) { hit = k; break; }
        }
        if (hit < 0 && await probe(kMax)) hit = kMax;
        if (hit >= 0) {
          while (hit - 1 >= from && await inside(hit - 1)) hit--;
        }
        return { k: hit, bestK, bestD };
      };

      const startsK = [], endsK = [], sDiffs = [], eDiffs = [];
      let note = '';

      // start 0: 골든에서 이어지는 정지 구간의 마지막 프레임
      const first = await lastInsideRun(g);
      if (first.toEnd) throw new Error('골든 프레임과 같은 포즈가 영상 끝까지 이어짐 (움직임 없음)');
      startsK.push(first.k); sDiffs.push(await diffAt(first.k));

      for (let guard = 0; guard < 64; guard++) {
        const sK = startsK[startsK.length - 1];
        const from = sK + Math.round(c.endMinSec * fps);
        if (from > lastK) { note = 'start ' + sK + ' 이후 탐색 구간이 영상 끝을 넘음'; break; }
        const kMax = c.endMaxSec > 0 ? Math.min(lastK, sK + Math.round(c.endMaxSec * fps)) : lastK;

        const e = await findEnter(from, kMax);
        if (e.k < 0) {
          note = 'start ' + sK + ' 이후 end 앵커 없음 (구간 ' + from + '~' + kMax + ', best 프레임 ' + e.bestK +
                 ' diff ' + e.bestD.toFixed(4) + ')';
          break;
        }
        endsK.push(e.k); eDiffs.push(await diffAt(e.k));

        const r = await lastInsideRun(e.k);          // end 이후 정지 구간의 마지막 = 다음 start
        if (r.toEnd) break;                          // 영상 끝까지 정지 → 마지막 end
        startsK.push(r.k); sDiffs.push(await diffAt(r.k));
      }

      // end 가 없는 start 는 버린다 (움직임이 끝나는 곳을 모르므로)
      while (startsK.length > endsK.length) { startsK.pop(); sDiffs.pop(); }

      const result = { startsK, endsK, sDiffs, eDiffs, duration: dur, note };
      if (!endsK.length) {
        clip.starts = []; clip.ends = []; clip.startsK = []; clip.endsK = [];
        clip.sDiffs = sDiffs; clip.eDiffs = eDiffs;
        clip.scan = 'noanchor'; clip.note = note || '앵커 없음'; clip.duration = dur;
        console.warn('[DrawStand] 앵커를 하나도 못 찾음 → 순차 재생:', clip.name, clip.note);
        return false;
      }
      if (c.expectSegments > 0 && endsK.length !== c.expectSegments) {
        console.warn('[DrawStand] 구간 수 불일치:', clip.name, '기대', c.expectSegments, '실제', endsK.length, note);
      }
      applyScan(clip, result);
      cachePut(clip, c, result);
      if (c.debugAnchors) {
        console.log('[DrawStand] anchors', clip.name, 'golden', g,
                    'start', startsK, 'end', endsK,
                    'sDiff', sDiffs.map(d => +d.toFixed(4)), 'eDiff', eDiffs.map(d => +d.toFixed(4)), note);
      }
      return true;
    } catch (e) {
      console.warn('[DrawStand] anchor scan failed:', clip.name, e.message || e);
      clip.starts = []; clip.ends = []; clip.startsK = []; clip.endsK = [];
      clip.scan = 'failed'; clip.note = String(e.message || e);
      return false;
    } finally {
      if (v) { v.onloadeddata = null; v.onerror = null; v.removeAttribute('src'); v.load(); }
    }
  }

  const SCAN = { queue: [], running: 0 };

  function enqueueScan(clip, silent) {
    return new Promise((resolve) => {
      const job = { clip, silent, resolve };
      if (clip.prefix === currentPrefix()) SCAN.queue.unshift(job);   // 지금 쓰는 조합 우선
      else SCAN.queue.push(job);
      pumpScan();
    });
  }

  function pumpScan() {
    const max = Math.max(1, cfg().scanConcurrency | 0);
    while (SCAN.running < max && SCAN.queue.length) {
      const job = SCAN.queue.shift();
      SCAN.running++;
      scanClip(job.clip).then((ok) => {
        SCAN.running--;
        if (!job.silent) bump(1, !ok);
        job.resolve(ok);
        pumpScan();
      });
    }
  }

  /* ====================================================================
   *  앵커 선택 / 트리거
   * ==================================================================== */
  // 탐색 전/실패 시 시작 위치: 골든 프레임 (앞 3프레임은 버린다)
  function goldenTime(c) { return frameTime(Math.max(0, c.goldenFrame | 0), c); }

  function firstTime(clip, c) {
    return (clip.starts && clip.starts.length) ? clip.starts[0] : goldenTime(c);
  }

  // 점프 목적지 start 앵커를 가중치로 뽑는다. (start i ↔ KINDS[i])
  function pickStart(clip, c) {
    const list = clip.starts || [];
    if (!list.length) return { time: goldenTime(c), index: -1 };
    const ws = [];
    let total = 0;
    for (let i = 0; i < list.length; i++) {
      const k = KINDS[i];
      const w = (k !== undefined && c.weights[k] !== undefined) ? c.weights[k] : 0.2;
      ws.push(w); total += w;
    }
    if (total <= 0) return { time: list[0], index: 0 };
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i++) {
      r -= ws[i];
      if (r < 0) return { time: list[i], index: i };
    }
    return { time: list[0], index: 0 };
  }

  // 2) "앵커 선택 / 트리거" 섹션 위(예: SCAN 큐 코드 바로 아래)에 추가
  // 지금 보여 줄 영상의 앵커를 아직 찾는 중인가?
  function isFinding() {
    const busy = (clip) => !!clip && clip.state === 'ready' && (clip.scan === 'idle' || clip.scan === 'scanning');
    if (busy(CLIPS[currentPrefix()])) return true;
    return !!(P.front && busy(P.front.clip));
  }

  function drawFinding(ctx, c, dx, dy, dw, dh) {
    if (!c.findingText || !isFinding()) return;
    const size = Math.max(14, Math.round(dh * 0.03));
    ctx.save();
    ctx.font = 'bold ' + size + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = Math.max(3, size / 5);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.fillStyle = '#ffffff';
    const x = dx + dw / 2, y = dy + size * 0.6;
    ctx.strokeText(c.findingText, x, y);
    ctx.fillText(c.findingText, x, y);
    ctx.restore();
  }

  // 재생 중 "여기 도달하면 점프" 시각들: end 앵커들
  function crossedTrigger(slot, t, c) {
    const ends = slot.clip.ends;
    if (!ends || !ends.length) return false;
    const h = 0.5 / c.fps;                              // end 프레임이 표시되기 시작하는 시각
    for (const a of ends) {
      const th = a - h;
      if (th > slot.lastT && th <= t && t - th <= 0.25) return true;   // 너무 늦은 감지(끊김)는 무시
    }
    return false;
  }

  /* ====================================================================
   *  비디오 슬롯 2개 (재생 중 / 점프 위치에 미리 seek 해 둔 대기)
   * ==================================================================== */
  const P = { slots: null, front: null, starting: null, pending: null, trans: null, retryAt: 0 };

  function createSlot() {
    const video = document.createElement('video');
    video.muted = true; video.defaultMuted = true; video.loop = false;
    video.playsInline = true; video.preload = 'auto';
    video.setAttribute('playsinline', ''); video.setAttribute('muted', '');
    return { video, token: 0, clip: null, prefix: null, src: null, ready: false, failed: false, startAt: 0, lastT: 0 };
  }

  function otherSlot(slot) { return P.slots[0] === slot ? P.slots[1] : P.slots[0]; }

  // clip 을 startTime 위치에 seek 해서 멈춰 둔다. 준비되면 slot.ready = true
  function loadSlot(slot, clip, startTime) {
    const token = ++slot.token;
    slot.clip = clip; slot.prefix = clip.prefix;
    slot.ready = false; slot.failed = false;
    slot.startAt = startTime; slot.lastT = startTime;
    const v = slot.video;
    v.pause();
    v.onerror = () => {
      if (slot.token === token) { slot.failed = true; clip.state = 'failed'; console.warn('[DrawStand] decode error:', clip.name); }
    };
    const seekThenReady = () => {
      if (slot.token !== token) return;
      const done = () => { if (slot.token === token) slot.ready = true; };
      if (Math.abs(v.currentTime - startTime) < 1e-3 && v.readyState >= 2) { done(); return; }
      v.onseeked = () => { v.onseeked = null; done(); };
      v.currentTime = startTime;
    };
    if (slot.src === clip.url && v.readyState >= 1) {
      seekThenReady();                                  // 같은 영상이면 다시 로드하지 않고 seek 만
    } else {
      slot.src = clip.url;
      v.onloadeddata = () => { v.onloadeddata = null; seekThenReady(); };
      v.src = clip.url;
      v.load();
    }
  }

  function activate(slot) {
    slot.lastT = slot.video.currentTime;
    slot.video.play().catch(() => {});
  }

  function ensurePlaying(slot) {
    const v = slot && slot.video;
    if (!v || !v.paused || v.ended || v.readyState < 2) return;
    v.play().catch(() => {});
  }

  function frameReady(slot) {
    const v = slot.video;
    return v.readyState >= 2 && v.videoWidth > 0;
  }

  /* ====================================================================
   *  재생 순서 (end 도달 → 랜덤 start 점프 + 전환)
   * ==================================================================== */
  function pickClip(prefix) {
    const clip = CLIPS[prefix];
    return (clip && clip.state === 'ready') ? clip : null;
  }

  function startInitial(c) {
    if (!P.starting) {
      const clip = pickClip(currentPrefix());
      if (!clip) return;                                   // 아직 로딩 중 → PNG 폴백 표시
      P.starting = P.slots[0];
      loadSlot(P.starting, clip, firstTime(clip, c));
    }
    const s = P.starting;
    if (s.failed) { P.starting = null; return; }
    if (s.ready) {
      activate(s);
      P.front = s; P.starting = null; P.pending = null;
    }
  }

  // 현재 영상이 재생되는 동안 "다음에 점프할 start 앵커"를 미리 정해 대기 슬롯을 거기에 seek 해 둔다
  function ensurePending(c, now) {
    const back = otherSlot(P.front);
    const want = currentPrefix();
    if (now < P.retryAt) return;
    if (P.pending && P.pending.want === want) {
      if (!back.failed) return;
      P.pending = null; P.retryAt = now + 2;               // 실패 시 잠시 후 재시도
      return;
    }
    const clip = pickClip(want) || P.front.clip;           // 새 조합 영상이 없으면 지금 영상 안에서 계속
    const a = pickStart(clip, c);
    loadSlot(back, clip, a.time);
    P.pending = { name: clip.name, prefix: clip.prefix, want, time: a.time, index: a.index };
  }

  function maybeBeginTransition(c, now) {
    const f = P.front, v = f.video;
    const t = v.currentTime;
    const crossed = crossedTrigger(f, t, c);
    f.lastT = t;

    const pend = P.pending;
    if (!pend || pend.want !== currentPrefix()) return;
    const back = otherSlot(f);
    if (!back.ready) return;                               // 준비될 때까지 현재 영상 유지

    const changed = pend.prefix !== f.prefix;
    const due = crossed || v.ended || (changed && c.immediateOnChange);
    if (!due) return;

    const dur = changed ? c.fadeChange : c.fadeSame;
    activate(back);
    if (dur <= 0.001) {                                    // end ↔ start 모두 골든 근처 포즈 → 하드컷
      v.pause();
      P.front = back;
    } else {
      P.trans = { t0: now, dur, out: f, inn: back, t: 0 };
    }
    P.pending = null;
  }

  function update(c) {
    const now = performance.now() / 1000;
    if (!P.front) { startInitial(c); return; }
    if (P.trans) {
      const t = (now - P.trans.t0) / P.trans.dur;
      if (t < 1) { P.trans.t = t; return; }
      P.trans.out.video.pause();
      P.front = P.trans.inn;
      P.trans = null;
      P.pending = null;
    }
    ensurePending(c, now);
    maybeBeginTransition(c, now);
  }

  function visibleEntries() {
    if (P.trans) {
      const t = Math.min(1, P.trans.t), e = t * t * (3 - 2 * t);
      return [{ slot: P.trans.out, weight: 1 - e }, { slot: P.trans.inn, weight: e }];
    }
    return P.front ? [{ slot: P.front, weight: 1 }] : [];
  }

  /* ====================================================================
   *  렌더 (알파 webm 을 그대로 drawImage, 전환 중에는 'lighter' 로 정확한 cross-dissolve)
   * ==================================================================== */
  const X = { canvas: null, ctx: null };

  function drawVideo(ctx, c, dx, dy, dw, dh) {
    if (!P.slots) P.slots = [createSlot(), createSlot()];
    update(c);

    const entries = visibleEntries().filter(e => frameReady(e.slot));
    if (!entries.length) return false;
    for (const e of entries) ensurePlaying(e.slot);

    const v0 = entries[0].slot.video;
    const vw = v0.videoWidth, vh = v0.videoHeight;
    const scale = Math.min(dw / vw, dh / vh);              // contain, 하단 중앙 기준
    const w = vw * scale, h = vh * scale;
    const x = dx + (dw - w) / 2, y = dy + dh - h;

    if (entries.length === 1) {
      ctx.drawImage(v0, x, y, w, h);
      return true;
    }

    if (!X.canvas) { X.canvas = document.createElement('canvas'); X.ctx = X.canvas.getContext('2d'); }
    const s = Math.min(1, c.maxOutputH / vh);
    const ow = Math.round(vw * s), oh = Math.round(vh * s);
    if (X.canvas.width !== ow || X.canvas.height !== oh) { X.canvas.width = ow; X.canvas.height = oh; }
    const xc = X.ctx;
    xc.globalCompositeOperation = 'source-over';
    xc.globalAlpha = 1;
    xc.clearRect(0, 0, ow, oh);
    xc.globalCompositeOperation = 'lighter';               // premultiplied 가중합
    for (const { slot, weight } of entries) {
      xc.globalAlpha = weight;
      xc.drawImage(slot.video, 0, 0, ow, oh);
    }
    xc.globalAlpha = 1;
    xc.globalCompositeOperation = 'source-over';
    ctx.drawImage(X.canvas, x, y, w, h);
    return true;
  }

  /* ====================================================================
   *  PNG 폴백 (기존 로직 유지)
   * ==================================================================== */
  const pngCache = {};

  function resolveFile(key) {
    const cfgPng = (D.masters.config && D.masters.config.stand) || {};
    const root = cfgPng.root || 'assets/image/stand/';
    const map = cfgPng.map || null;
    if (map) return map[key] ? (root + map[key]) : null;
    return root + key + '.webp';
  }

  function loadPng(key) {
    if (pngCache[key]) return pngCache[key];
    const file = resolveFile(key);
    if (!file) return (pngCache[key] = { img: null, failed: true });
    const entry = { img: new Image(), failed: false };
    entry.img.onerror = () => { entry.failed = true; };
    entry.img.src = file;
    return (pngCache[key] = entry);
  }

  function selectBestPng() {
    const cloth = currentCloth(), mood = currentMood();
    const candidates = [`karina_${cloth}_${mood}`, `karina_${cloth}`, `karina_${mood}`, 'karina_default'];
    for (const k of candidates) {
      const e = loadPng(k);
      if (!e.failed && e.img && e.img.complete && e.img.naturalWidth) return e.img;
    }
    return null;
  }

  function drawPng(ctx, dx, dy, dw, dh) {
    const img = selectBestPng();
    if (img) ctx.drawImage(img, dx, dy, dw, dh);
  }

  /* ====================================================================
   *  공개 API
   * ==================================================================== */
  let errorReported = false;

  global.DrawStand = {
    color: 'rgba(255,200,80,0.9)',

    get key() {
      return (P.front && P.front.clip) ? P.front.clip.name : currentPrefix();
    },

    // 게임 시작 시 호출: await DrawStand.preload((done,total,failed)=>{...});
    // total = 다운로드 32 + 앵커 탐색 32. 재생은 현재 조합 영상이 받아지는 즉시 시작되므로
    // 반드시 await 할 필요는 없다.
    preload(onProgress) {
      PRELOAD.onProgress = onProgress || null;
      return ensurePreload();
    },

    // stand_params.json 을 다시 읽어 즉시 반영 (콘솔에서 DrawStand.reloadParams())
    // 앵커 관련 값을 바꿨다면 이어서 DrawStand.rescan() 을 호출.
    async reloadParams() {
      await loadParams();
      P.pending = null;
      return PARAMS;
    },

    // 앵커 캐시를 지우고 전부 다시 탐색
    rescan() {
      try { localStorage.removeItem(CACHE_KEY); } catch (_) {}
      P.pending = null;
      const jobs = [];
      for (const clip of Object.values(CLIPS)) {
        if (clip.state !== 'ready') continue;
        clip.scan = 'idle';
        jobs.push(enqueueScan(clip, true));
      }
      return Promise.all(jobs).then(() => this.anchors());
    },

    // 앵커 탐색 결과 확인용: console.table(DrawStand.anchors())   (프레임 인덱스 기준)
    anchors() {
      const out = {};
      const f2 = (a) => a ? a.map(d => +d.toFixed(4)).join(', ') : null;
      for (const clip of Object.values(CLIPS)) {
        out[clip.name] = {
          scan: clip.scan,
          duration: clip.duration ? +clip.duration.toFixed(2) : null,
          startFrames: clip.startsK ? clip.startsK.join(', ') : null,
          endFrames: clip.endsK ? clip.endsK.join(', ') : null,
          sDiffs: f2(clip.sDiffs),
          eDiffs: f2(clip.eDiffs),
          note: clip.note || '',
        };
      }
      return out;
    },

    // 페이드 아웃으로 화면이 가려진 상태에서 즉시 대상 WebM을 로딩·교체 완료한다.
    // 반환: true = 교체 완료(또는 오류 폴백), false = 아직 로딩/디코딩 중
    forceSwitchNow() {
      ensurePreload();
      const want = currentPrefix();
      const clip = CLIPS[want];
      if (!clip) return true;
      if (clip.state === 'error' || clip.state === 'missing') return true;
      if (clip.state !== 'ready') {
        try { if (typeof prioritizeClip === 'function') prioritizeClip(want); } catch (e) {}
        return false;
      }
      if (P.front && P.front.prefix === want && frameReady(P.front) && !P.trans) {
        return true;
      }
      const c = cfg();
      const now = performance.now() / 1000;
      if (!P.front) {
        startInitial(c);
        return !!(P.front && P.front.prefix === want && frameReady(P.front));
      }
      if (P.trans) {
        try { P.trans.out.video.pause(); } catch (e) {}
        P.front = P.trans.inn;
        P.trans = null;
      }
      ensurePending(c, now);
      const back = otherSlot(P.front);
      if (back && back.ready && back.prefix === want) {
        activate(back);
        try { P.front.video.pause(); } catch (e) {}
        P.front = back;
        P.pending = null;
        return frameReady(P.front);
      }
      return false;
    },

    get params() { return PARAMS; },
    get progress() { return { done: PRELOAD.done, total: PRELOAD.total, failed: PRELOAD.failed }; },

    status() {
      const f = P.front;
      return {
        prefix: currentPrefix(),
        playing: f && f.clip ? f.clip.name : null,
        time: f ? +f.video.currentTime.toFixed(2) : null,
        startFrames: f && f.clip.startsK ? f.clip.startsK.slice() : null,
        endFrames: f && f.clip.endsK ? f.clip.endsK.slice() : null,
        pending: P.pending ? { name: P.pending.name, time: +P.pending.time.toFixed(2), index: P.pending.index } : null,
        crossfading: !!P.trans,
        paramsLoaded: PARAMS_STATE.loaded,
        paramsError: PARAMS_STATE.error,
        progress: this.progress,
      };
    },

    draw(ctx) {
      const dw = LAYOUT.standW, dh = LAYOUT.standH;
      const cx = SCENE_W / 2;
      const cy = SCENE_H / 2 + LAYOUT.standCenterOffsetY;
      const dx = cx - dw / 2, dy = cy - dh / 2;

      ensurePreload();
      let drawn = false;
      try {
        drawn = drawVideo(ctx, cfg(), dx, dy, dw, dh);
      } catch (e) {
        if (!errorReported) { errorReported = true; console.error('[DrawStand] video draw error → PNG 폴백', e); }
      }
      if (!drawn) drawPng(ctx, dx, dy, dw, dh);

      strokeBox(ctx, dx, dy, dw, dh, this.color);
    },
  };
})(window);
