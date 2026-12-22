/* ── 1막 맵 생성: 7열 x 15층, 노드 경로 ── */
(function () {
  const M = window.MAPGEN = {};
  const TYPES = {
    MONSTER:  { n: '전투',   col: 0x8a3b32, img: 'assets/image/enemies/normal/MonsterMapIcon.png' },
    EVENT:    { n: '이벤트', col: 0x3d5a80, img: 'assets/image/enemies/normal/EventMapIcon.png' },
    ELITE:    { n: '엘리트', col: 0x6b3a78, img: 'assets/image/enemies/normal/EliteMapIcon.png' },
    REST:     { n: '휴식처', col: 0x2f6b47, img: 'assets/image/enemies/normal/RestMapIcon.png' },
    SHOP:     { n: '상점',   col: 0x7a6220, img: 'assets/image/enemies/normal/ShopMapIcon.png' },
    TREASURE: { n: '보물',   col: 0x6d5a20, img: 'assets/image/enemies/normal/ChestMapIcon.png' },
    BOSS:     { n: '보스',   col: 0x8e2b23, img: 'assets/image/enemies/normal/BossMapIcon.png' }
  };
  M.TYPES = TYPES;

  M.build = function (rng) {
    const W = 7, H = 15;
    const grid = [];   // grid[y][x] = node or null
    for (let y = 0; y < H; y++) { grid.push(new Array(W).fill(null)); }
    const nodeAt = (x, y) => grid[y][x];

    // 6개 시작점 선택
    let starts = [0, 1, 2, 3, 4, 5].filter(() => rng() < 0.85);
    if (starts.length < 3) starts = [0, 2, 4];
    starts = starts.slice(0, 6);

    const mk = (x, y, type) => {
      if (x < 0 || x >= W || y < 0 || y >= H) return null;
      if (!grid[y][x]) grid[y][x] = { x, y, type, links: [], id: y * W + x, visited: false };
      return grid[y][x];
    };

    // 경로 생성
    starts.forEach(sx => {
      let x = sx;
      mk(x, 0, 'MONSTER');
      for (let y = 1; y < H - 1; y++) {
        // 다음 x: 좌/중/우
        const opts = [x];
        if (x > 0) opts.push(x - 1);
        if (x < W - 1) opts.push(x + 1);
        const nx = opts[Math.floor(rng() * opts.length)];
        mk(nx, y, null);
        const a = nodeAt(x, y - 1), b = nodeAt(nx, y);
        if (a && b && a.links.indexOf(b.id) < 0) a.links.push(b.id);
        x = nx;
      }
      // 보스 연결
      const bx = 3;
      mk(bx, H - 1, 'BOSS');
      const last = nodeAt(x, H - 2);
      if (last && last.links.indexOf(bx + (H - 1) * W) < 0) last.links.push(bx + (H - 1) * W);
    });

    // 노드 타입 배정
    const pick = (pool) => pool[Math.floor(rng() * pool.length)];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const n = grid[y][x];
        if (!n || n.type) continue;
        if (y === H - 1) { n.type = 'BOSS'; continue; }
        if (y === 0) { n.type = 'MONSTER'; continue; }
        if (y === 8) { n.type = 'TREASURE'; continue; }     // 중간 보물방
        const r = rng();
        if (y === 14) { n.type = 'REST'; continue; }
        if (y >= 13) { n.type = r < 0.5 ? 'REST' : 'SHOP'; continue; }
        if (y >= 11) { n.type = r < 0.45 ? 'ELITE' : r < 0.8 ? 'MONSTER' : 'REST'; continue; }
        if (y <= 4) { n.type = r < 0.12 ? 'EVENT' : r < 0.16 ? 'SHOP' : 'MONSTER'; continue; }
        n.type = r < 0.22 ? 'EVENT' : r < 0.30 ? 'ELITE' : r < 0.38 ? 'REST' : r < 0.44 ? 'SHOP' : 'MONSTER';
      }
    }
    // 시작 노드 중 링크 없는 곳 정리
    return { grid, W, H, nodeAt };
  };

  M.nodeById = function (map, id) {
    const x = id % map.W, y = Math.floor(id / map.W);
    return map.grid[y][x];
  };
})();
