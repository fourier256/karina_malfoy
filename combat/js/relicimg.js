/* relicimg.js — 유물 아이콘 통합 매핑 (본편 assets/json/items.json 의 tab==='relic' 54종에서 생성)
 *
 * 모험모드 전투 앱은 본편 인벤토리의 유물 ID(예: hawthorn_wand, relic_echo_hourglass,
 * BURNING_BLOOD …)를 RUN.relics 로 들고 시작한다. 예전에는 구버전 슬더스 유물 22장만
 * combat/assets/image/relics/ 에 텍스처로 있었고, 나머지 본편 유물은 img 가 없어
 * UI.relicBar 가 '앞글자 플레이스홀더'를 그렸다.
 * 여기서는 본편 원본 PNG 를 복사하지 않고 상대경로(../assets/image/items/…)로 직접
 * 가리킨다(combat/index.html 기준 200 OK 전수 확인). 아이콘이 등록되지 않은 ID 는
 * 예전처럼 글자 플레이스홀더로 두고, 없는 파일을 요청하지 않는다.
 *
 *  RELICICON.url(id)           아이콘 상대경로 또는 null
 *  RELICICON.info(id)          { n, d } 본편 유물 이름/설명 또는 null
 *  RELICICON.ids()             아이콘이 등록된 유물 ID 목록
 *  RELICICON.tex(scene, id)    이미 로드된 텍스처 키 또는 null
 *  RELICICON.ensure(scene, id) 미로드면 지연 로드 예약 → 완료 시 scene.__relicSlots 재그림
 */
(function () {
  var PREFIX = '../assets/image/';
  var MAIN = {
    "3": { i: "../assets/image/items/relic_old_artifact.png", n: "낡은 유물", d: "" },
    rivals_flying_gloves: { i: "../assets/image/items/rivals_flying_gloves.png", n: "rivals flying gloves", d: "" },
    yule_queen_crown: { i: "../assets/image/items/yule_queen_crown.png", n: "yule queen crown", d: "" },
    felix_felicis_drop: { i: "../assets/image/items/felix_felicis_drop.png", n: "felix felicis drop", d: "" },
    fawkes_golden_feather: { i: "../assets/image/items/fawkes_golden_feather.png", n: "fawkes golden feather", d: "" },
    prankster_hat_brooch: { i: "../assets/image/items/prankster_hat_brooch.png", n: "prankster hat brooch", d: "" },
    gryffindor_training_dagger: { i: "../assets/image/items/gryffindor_training_dagger.png", n: "gryffindor training dagger", d: "" },
    ravenclaw_wisdom_circlet: { i: "../assets/image/items/ravenclaw_wisdom_circlet.png", n: "ravenclaw wisdom circlet", d: "" },
    salazar_alluring_perfume: { i: "../assets/image/items/salazar_alluring_perfume.png", n: "salazar alluring perfume", d: "" },
    helga_golden_teapot: { i: "../assets/image/items/helga_golden_teapot.png", n: "helga golden teapot", d: "" },
    transfig_golden_goblet: { i: "../assets/image/items/transfig_golden_goblet.png", n: "transfig golden goblet", d: "" },
    unicorn_silver_hair: { i: "../assets/image/items/unicorn_silver_hair.png", n: "유니콘 은빛 갈기", d: "" },
    bowtruckle_twig: { i: "../assets/image/items/bowtruckle_twig.png", n: "보우트러클 가지", d: "" },
    acromantula_venom_gland: { i: "../assets/image/items/acromantula_venom_gland.png", n: "아크로만툴라 독샘", d: "" },
    redcap_iron_stud: { i: "../assets/image/items/redcap_iron_stud.png", n: "레드캡 철못", d: "" },
    troll_lord_totem: { i: "../assets/image/items/troll_lord_totem.png", n: "트롤 군주 토템", d: "" },
    enchanted_plate_shard: { i: "../assets/image/items/enchanted_plate_shard.png", n: "마법 갑주 파편", d: "" },
    basilisk_fang: { i: "../assets/image/items/basilisk_fang.png", n: "바실리스크 송곳니", d: "" },
    silver_patronus_crystal: { i: "../assets/image/items/silver_patronus_crystal.png", n: "은빛 수호신 수정", d: "" },
    wraith_knight_lantern: { i: "../assets/image/items/wraith_knight_lantern.png", n: "wraith knight lantern", d: "" },
    clerk_fountain_pen: { i: "../assets/image/items/clerk_fountain_pen.png", n: "clerk fountain pen", d: "" },
    quidditch_cup_trophy: { i: "../assets/image/items/quidditch_cup_trophy.png", n: "quidditch cup trophy", d: "" },
    golden_snitch_badge: { i: "../assets/image/items/golden_snitch_badge.png", n: "golden snitch badge", d: "" },
    hawthorn_wand: { i: "../assets/image/items/hawthorn_wand.png", n: "산사나무 지팡이", d: "산사나무에 유니콘 털 심. 말포이 가문이 아들에게 물려준 첫 지팡이다. 마법이 조금 더 곧게 뻗는다." },
    ancient_runes_tome: { i: "../assets/image/items/ancient_runes_tome.png", n: "고대 룬 문자 원서", d: "읽을 때마다 머리가 맑아지는 고대 룬 원서" },
    noble_etiquette_book: { i: "../assets/image/items/noble_etiquette_book.png", n: "귀족 예절 교본", d: "순수혈통 사교계의 법도를 담은 예절 교본" },
    silver_focus_ring: { i: "../assets/image/items/silver_focus_ring.png", n: "은빛 집중 반지", d: "마력의 흐름을 한 점으로 모아 주는 은빛 반지" },
    wand_polish_kit: { i: "../assets/image/items/wand_polish_kit.png", n: "지팡이 손질 키트", d: "지팡이 광택·손질 키트" },
    relic_echo_hourglass: { i: "../assets/image/items/relic_echo_hourglass.png", n: "메아리 모래시계", d: "트롤 군주의 마력이 깃든 낡은 모래시계. 모래가 다 떨어져도 다시 위로 차오르며, 이미 한 번 걸어 본 이 하루가 어딘가에서 또 반복되고 있음을 속삭인다." },
    relic_veil_compass: { i: "../assets/image/items/relic_veil_compass.png", n: "베일 너머 나침반", d: "거미줄에 감겨 있던 고대의 나침반. 바늘은 북쪽이 아니라 이 세계 어느 지도에도 없는 차원의 틈을 가리키며, 그 너머에서 누군가의 목소리가 들려온다." },
    relic_rift_mirror: { i: "../assets/image/items/relic_rift_mirror.png", n: "균열의 거울", d: "천 년의 성역을 지키던 거울 조각. 비친 모습은 언제나 한 박자 늦게 움직이고, 이따금 아직 오지 않은 미래의 내가 먼저 뒤돌아 서 있다." },
    relic_returning_vow: { i: "../assets/image/items/relic_returning_vow.png", n: "돌아오는 서약", d: "바실리스크의 비늘로 벼려낸 뱀 고리. 시간을 넘고 차원의 문을 지나도 주인을 찾아 돌아오겠다는 서약이 뱀의 몸통처럼 끝없이 이어져 있다." },
    BURNING_BLOOD: { i: "../assets/image/items/BURNING_BLOOD.png", n: "불타는 혈액", d: "전투 종료 시 체력을 6 회복합니다." },
    BLACK_BLOOD: { i: "../assets/image/items/BLACK_BLOOD.png", n: "어두운 피", d: "불타는 혈액과 교체됩니다. 전투 종료 시 체력을 12 회복합니다." },
    MEAT_ON_THE_BONE: { i: "../assets/image/items/MEAT_ON_THE_BONE.png", n: "고기 덩어리", d: "전투 종료 시 체력이 50% 이하라면 체력을 12 회복합니다." },
    VAJRA: { i: "../assets/image/items/VAJRA.png", n: "금강저", d: "힘을 1 얻은 채로 전투를 시작합니다." },
    ANCHOR: { i: "../assets/image/items/ANCHOR.png", n: "닻", d: "전투 시작 시 방어도를 10 얻습니다." },
    BRONZE_SCALES: { i: "../assets/image/items/BRONZE_SCALES.png", n: "청동 비늘", d: "전투 시작 시 가시를 3 얻습니다." },
    BAG_OF_MARBLES: { i: "../assets/image/items/BAG_OF_MARBLES.png", n: "구슬 주머니", d: "전투 시작 시 적 전체에게 취약을 1 부여합니다." },
    BAG_OF_PREPARATION: { i: "../assets/image/items/BAG_OF_PREPARATION.png", n: "준비된 가방", d: "첫 턴에만 2 장의 카드를 추가로 뽑습니다." },
    LANTERN: { i: "../assets/image/items/LANTERN.png", n: "전등", d: "전투 시작 후 첫 턴에 [E] 를 얻습니다." },
    BLOOD_VIAL: { i: "../assets/image/items/BLOOD_VIAL.png", n: "피가 담긴 병", d: "전투 시작 시 체력을 2 회복합니다." },
    ODDLY_SMOOTH_STONE: { i: "../assets/image/items/ODDLY_SMOOTH_STONE.png", n: "매끄러운 돌", d: "민첩을 1 얻은 채로 전투를 시작합니다." },
    STRAWBERRY: { i: "../assets/image/items/STRAWBERRY.png", n: "딸기", d: "최대 체력 +" },
    MANGO: { i: "../assets/image/items/MANGO.png", n: "망고", d: "획득 시 최대 체력 +" },
    OLD_COIN: { i: "../assets/image/items/OLD_COIN.png", n: "낡은 동전", d: "획득 시 300 골드 를 얻습니다." },
    AKABEKO: { i: "../assets/image/items/AKABEKO.png", n: "아카베코", d: "매 전투마다 처음으로 사용하는 공격 카드가 추가로 8 의 피해를 줍니다." },
    ORICHALCUM: { i: "../assets/image/items/ORICHALCUM.png", n: "오리하르콘", d: "턴 종료 시 방어도가 없다면 방어도를 6 얻습니다." },
    PEN_NIB: { i: "../assets/image/items/PEN_NIB.png", n: "펜 촉", d: "10 번 째 사용하는 공격 카드의 피해량이 두 배로 증가합니다." },
    JUZU_BRACELET: { i: "../assets/image/items/JUZU_BRACELET.png", n: "염주", d: "? 방에서 더 이상 이벤트가 아닌 전투가 발생하지 않습니다." },
    SUNDIAL: { i: "../assets/image/items/SUNDIAL.png", n: "해시계", d: "덱을  번 섞을 때마다 [E] [E] 를 얻습니다." },
    ART_OF_WAR: { i: "../assets/image/items/ART_OF_WAR.png", n: "병법서", d: "한 턴 동안 공격 카드를 사용하지 않으면 다음 턴에 [E] 를 추가로 얻습니다." },
    HAPPY_FLOWER: { i: "../assets/image/items/HAPPY_FLOWER.png", n: "행복한 꽃", d: "턴마다 [E] 를 얻습니다." },
    SLAVERSCOLLAR: { i: "../assets/image/items/SLAVERSCOLLAR.png", n: "노예 상인의 목걸이", d: "보스와 엘리트 전투 동안, 매 턴 시작 시 [E] 를 추가로 얻습니다." }
  };

  function normIcon(p) {
    p = String(p || '').replace(/^\.\.\//, '').replace(/^assets\/image\//, '').replace(/^\/+/, '');
    return p ? PREFIX + p : null;
  }
  function url(id) {
    id = String(id == null ? '' : id);
    var qn = window.__RELIC_NAMES && window.__RELIC_NAMES[id];
    if (qn && qn.i) { var u = normIcon(qn.i); if (u) return u; }
    var m = MAIN[id];
    return m ? m.i : null;
  }
  function info(id) {
    var m = MAIN[String(id == null ? '' : id)];
    return m ? { n: m.n, d: m.d } : null;
  }
  function ids() { return Object.keys(MAIN); }
  function tex(scene, id) {
    if (!scene || !scene.textures) return null;
    var u = url(id);
    if (u && scene.textures.exists(u)) return u;
    /* 예전 경로(combat/assets/image/relics/*)로 이미 로드된 텍스처가 있으면 그대로 재사용 */
    var sts = (window.STS && window.STS.relics && window.STS.relics[String(id)] && window.STS.relics[String(id)].img) || null;
    if (sts && scene.textures.exists(sts)) return sts;
    return null;
  }
  function ensure(scene, id) {
    var u = url(id);
    if (!u || !scene || !scene.textures || !scene.load) return null;
    if (scene.textures.exists(u)) return u;
    if (!scene.__relicLoad) scene.__relicLoad = {};
    if (!scene.__relicLoad[u]) {
      scene.__relicLoad[u] = 1;
      try {
        scene.load.image(u, u);
        scene.load.once('complete', function () {
          if (scene.__relicLoad) scene.__relicLoad[u] = 0;
          var list = (scene.__relicSlots || []).slice();
          for (var i = 0; i < list.length; i++) {
            if (list[i] && list[i].key === u && list[i].redraw) { try { list[i].redraw(); } catch (e) {} }
          }
        });
        if (!scene.load.isLoading()) scene.load.start();
      } catch (e) { scene.__relicLoad[u] = 0; return null; }
    }
    return null;
  }

  window.RELICICON = { url: url, info: info, ids: ids, tex: tex, ensure: ensure, MAIN: MAIN };
})();
