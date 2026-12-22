'use strict';
/* fullmodal_quidditch.js — 퀴디치 미니게임 브리지.
 * 실제 게임은 js/minigame/quidditch_mount.js 가 Shadow DOM 오버레이로 띄운다.
 * 결과는 시스템 변수 _quididch_result 에 1(승)/0(패) 로 기록 후 복귀.
 */
(function (global) {
  const C = global.GAME_CORE;
  const D = global.GAME_DATA;
  let launched = false;

  function onResultTrigger() {
    const fm = D.masters.config && D.masters.config.fullmodal;
    const cfg = fm && (fm.quididch || fm.quidditch);
    return cfg ? cfg.on_result : null;
  }

  let series = null;

  function finish(win) {
    const r = global.QuidditchGame && global.QuidditchGame.lastResult;
    if (r && r.score) {
      D.setSystemVar('_qd_last_my', r.score[0]);
      D.setSystemVar('_qd_last_opp', r.score[1]);
    }
    launched = false;
    D.setSystemVar('_quididch_result', win ? 1 : 0);
    global.GAME_LAYERS.showFullModal(null);
    const I = global.GAME_INTERP;
    I.resumeFromFullModal();
    if (I.running || I.waiting) return;
    const trig = onResultTrigger();
    if (trig && D.trigger(trig)) I.run(trig);
  }

  /* 시리즈 스냅샷 — 결과 화면이 '다음 경기'/'본편으로'를 고르게 한다 */
  function seriesSnapshot() {
    if (!series) return null;
    return { active: true, wins: series.wins, losses: series.losses, played: series.played, need: series.need, best: series.best };
  }
  function openMatch(opp, boost) {
    global.QuidditchGame.open({
      onDone: onMatch,
      opp: opp || null,
      boost: boost || 1,
      series: seriesSnapshot(),
    });
  }
  /* 한 경기를 시리즈 전적에 반영. 반환값 = 시리즈 종료 여부 */
  function countMatch(win) {
    if (!series || series.counted) return false;
    if (win) series.wins++; else series.losses++;
    series.played++;
    series.counted = true;
    D.setSystemVar('_prac_wins', series.wins);
    D.setSystemVar('_prac_losses', series.losses);
    return series.wins >= series.need || series.losses >= series.need || series.played >= series.best;
  }
  function tryLastResult() {
    const lr = global.QuidditchGame && global.QuidditchGame.lastResult;
    if (!lr || !series || series.counted) return false;
    return countMatch(lr.win > 0);
  }

  function onMatch(win) {
    /* null = 시리즈 중도 포기(또는 라인업 이탈). 방금 끝난 경기 결과는 먼저 전적에 반영한다 */
    if (win === null) {
      tryLastResult();
      const s = series; series = null;
      finish(!!(s && s.wins > s.losses));
      return;
    }
    if (!series) { finish(win); return; }
    const over = countMatch(!!win);
    if (over) { const s = series; series = null; finish(s.wins > s.losses); return; }
    series.counted = false;   // 다음 경기의 결과를 다시 집계할 수 있도록 초기화 (경기당 1회)
    setTimeout(() => { if (launched) openMatch(series.opp, series.boost); }, 1100);
  }

  function done(win) {
    launched = false;
    D.setSystemVar('_quididch_result', win ? 1 : 0);
    global.GAME_LAYERS.showFullModal(null);
    const I = global.GAME_INTERP;
    I.resumeFromFullModal();
    if (I.running || I.waiting) return;
    const trig = onResultTrigger();
    if (trig && D.trigger(trig)) I.run(trig);
  }

  global.FullModalQuidditch = {
    color: 'rgba(120,200,255,0.9)',
    launch(opts) {
      if (launched) return;
      if (!global.QuidditchGame) return;
      launched = true;
      /* 연습 경기: _qd_series_opp 가 설정돼 있으면 3판 2선승 시리즈로 진행 */
      const opp = (opts && opts.opp) || D.getSystemVar('_qd_series_opp') || null;
      if (opp) {
        const lv = Number(D.getVar('qd_house_' + opp)) || 0;
        series = { best: 3, need: 2, wins: 0, losses: 0, played: 0, counted: false, opp: String(opp), boost: 1 + lv * 0.02 };
        D.setSystemVar('_prac_wins', 0);
        D.setSystemVar('_prac_losses', 0);
      } else {
        series = null;
      }
      D.setSystemVar('_qd_series_opp', '');
      openMatch(series ? series.opp : null, series ? series.boost : 1);
    },
    draw() { this.launch(); },
    hit() { return null; },
    setPressed() {},
    resolve(key) { done(key === 'win'); },
  };
})(window);
