/* ── 시각효과: 데미지 숫자, 흔들림, 섬광, 화면 흔들기 ── */
(function () {
  const FX = window.EFX = {};

  FX.float = function (scene, x, y, text, color, size) {
    const t = UI.label(scene, x, y, String(text), size || 26, color || '#ffffff', { origin: [0.5, 0.5], bold: true, shadow: true });
    t.setDepth(9000);
    scene.tweens.add({ targets: t, y: y - 52, alpha: { from: 1, to: 0 }, duration: 850, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
    return t;
  };

  FX.hit = function (scene, obj, amount, color) {
    if (!obj) return;
    scene.tweens.add({ targets: obj, x: obj.x + 9, duration: 45, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
  };

  FX.flash = function (scene, obj, col) {
    if (!obj) return;
    const ox = obj.x, oy = obj.y;
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8;
      const p = scene.add.circle(ox, oy, 4 + Math.random() * 4, col || 0xffdd88, 0.9).setDepth(8999);
      scene.tweens.add({ targets: p, x: ox + Math.cos(a) * 46, y: oy + Math.sin(a) * 46, alpha: 0, duration: 320, onComplete: () => p.destroy() });
    }
  };

  FX.shake = function (scene, amt, dur) {
    scene.cameras.main.shake(dur || 160, (amt || 0.008));
  };

  FX.screenFlash = function (scene, col, alpha) {
    const r = scene.add.rectangle(GW / 2, GH / 2, GW, GH, col || 0xffffff, alpha == null ? 0.22 : alpha).setDepth(9500);
    scene.tweens.add({ targets: r, alpha: 0, duration: 260, onComplete: () => r.destroy() });
  };

  FX.slash = function (scene, x, y, col) {
    const g = scene.add.graphics().setDepth(8998);
    g.lineStyle(4, col || 0xffe6a8, 1);
    g.beginPath(); g.moveTo(x - 40, y - 46); g.lineTo(x + 40, y + 46); g.strokePath();
    scene.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  };

  /* 단순 타이머 대기 — 씬/전투가 끝나도 아무 객체도 건드리지 않는다.
   * 깨어난 쪽(Combat.endTurn/enemyTurn)이 over·scene.sys.isActive() 를 확인해 진행을 멈춘다. */
  FX.wait = (ms) => new Promise((r) => setTimeout(r, ms));
})();
