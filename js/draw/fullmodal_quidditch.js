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

  function openMatch(opp, boost) {
    global.QuidditchGame.open({
      onDone: onMatch,
      opp: opp || null,
      boost: boost || 1,
    });
  }

  function onMatch(win) {
    /* null = 중도 포기: 시리즈를 버리되, 지금까지의 전적으로 결과를 확정해 이야기를 막지 않는다 */
    if (win === null) {
      const s = series; series = null;
      finish(!!(s && s.wins > s.losses));
      return;
    }
    if (!series) { finish(win); return; }
    if (win) series.wins++; else series.losses++;
    series.played++;
    D.setSystemVar('_prac_wins', series.wins);
    D.setSystemVar('_prac_losses', series.losses);
    const over = series.wins >= series.need || series.losses >= series.need || series.played >= series.best;
    if (over) { const s = series; series = null; finish(s.wins > s.losses); return; }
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
        series = { best: 3, need: 2, wins: 0, losses: 0, played: 0, opp: String(opp), boost: 1 + lv * 0.02 };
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
