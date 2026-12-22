/* 유물 아이콘 보정: data.js 에 img 필드가 없는 유물에 실제 수집 파일을 연결 */
(function () {
  const FIX = {
    BOOT:          'assets/image/relics/Boot.png',
    CABLES:        'assets/image/relics/Cables.png',
    NEOWSBLESSING: 'assets/image/relics/Lament.png',
    NLOTHSMASK:    'assets/image/relics/NlothsGift.png',
    GOLDEN_IDOL:   'assets/image/relics/Golden Idol (Relic).png'
  };
  const R = (window.STS && window.STS.relics) || {};
  let n = 0;
  Object.keys(FIX).forEach(k => { if (R[k] && !R[k].img) { R[k].img = FIX[k]; n++; } });
  window.RELIC_IMG_FIXED = n;
})();
