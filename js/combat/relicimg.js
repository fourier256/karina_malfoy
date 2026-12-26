/* relicimg.js — 유물 아이콘 통합 매핑 (본편 assets/json/items.json 의 tab==='relic' 54종에서 생성)
 *
 * 모험모드 전투 앱은 본편 인벤토리의 유물 ID(예: hawthorn_wand, relic_echo_hourglass,
 * BURNING_BLOOD …)를 RUN.relics 로 들고 시작한다. 예전에는 구버전 슬더스 유물 22장만
 * assets/image/combat/relics/ 에 텍스처로 있었고, 나머지 본편 유물은 img 가 없어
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
    "3": { i: "../assets/image/items/relic_old_artifact.webp", n: "낡은 유물", d: "겉보기엔 낡았지만 은은한 고대 마력이 깃든 유물입니다." },
    rivals_flying_gloves: { i: "../assets/image/items/rivals_flying_gloves.webp", n: "라이벌의 비행 장갑", d: "그리핀도르 라이벌의 비행 장갑. 하늘을 가르는 감각이 손끝에 남아 있습니다." },
    yule_queen_crown: { i: "../assets/image/items/yule_queen_crown.webp", n: "율 볼 여왕의 티아라", d: "율 볼 무도회의 여왕에게 주어지는 은빛 티아라." },
    felix_felicis_drop: { i: "../assets/image/items/felix_felicis_drop.webp", n: "펠릭스 펠리시스 원액", d: "행운이 스며든 황금빛 액체 한 방울." },
    fawkes_golden_feather: { i: "../assets/image/items/fawkes_golden_feather.webp", n: "폭스의 황금 깃털", d: "불사조 폭스의 깃털. 만지면 마음이 맑아집니다." },
    prankster_hat_brooch: { i: "../assets/image/items/prankster_hat_brooch.webp", n: "장난꾸러기 브로치", d: "장난꾸러기 모자에 달려 있던 기묘한 브로치." },
    gryffindor_training_dagger: { i: "../assets/image/items/gryffindor_training_dagger.webp", n: "그리핀도르 수련 단검", d: "그리핀도르의 수련용 단검. 용기를 북돋아 줍니다." },
    ravenclaw_wisdom_circlet: { i: "../assets/image/items/ravenclaw_wisdom_circlet.webp", n: "레번클로 지혜의 머리띠", d: "레번클로의 지혜가 깃든 머리띠." },
    salazar_alluring_perfume: { i: "../assets/image/items/salazar_alluring_perfume.webp", n: "살라자르의 매혹 향수", d: "살라자르 슬리데린의 매혹 향수." },
    helga_golden_teapot: { i: "../assets/image/items/helga_golden_teapot.webp", n: "헬가의 황금 주전자", d: "헬가 후플푸프의 황금 주전자." },
    transfig_golden_goblet: { i: "../assets/image/items/transfig_golden_goblet.webp", n: "변환술 황금 술잔", d: "변환술 수업에서 완성한 황금 술잔." },
    unicorn_silver_hair: { i: "../assets/image/items/unicorn_silver_hair.webp", n: "유니콘 은빛 갈기", d: "전투 시작 시 체력을 4 회복합니다." },
    bowtruckle_twig: { i: "../assets/image/items/bowtruckle_twig.webp", n: "보우트러클 가지", d: "전투 시작 시 방어도를 6 얻습니다." },
    acromantula_venom_gland: { i: "../assets/image/items/acromantula_venom_gland.webp", n: "아크로만툴라 독샘", d: "전투 시작 시 힘을 1 얻습니다." },
    redcap_iron_stud: { i: "../assets/image/items/redcap_iron_stud.webp", n: "레드캡 철못", d: "전투 시작 시 힘을 1 얻습니다." },
    troll_lord_totem: { i: "../assets/image/items/troll_lord_totem.webp", n: "트롤 군주 토템", d: "획득 시 최대 체력이 10 증가합니다." },
    enchanted_plate_shard: { i: "../assets/image/items/enchanted_plate_shard.webp", n: "마법 갑주 파편", d: "전투 시작 시 방어도를 8 얻습니다." },
    basilisk_fang: { i: "../assets/image/items/basilisk_fang.webp", n: "바실리스크 송곳니", d: "전투 시작 시 가시를 4 얻습니다." },
    silver_patronus_crystal: { i: "../assets/image/items/silver_patronus_crystal.webp", n: "은빛 수호신 수정", d: "전투 시작 시 민첩을 1 얻습니다." },
    wraith_knight_lantern: { i: "../assets/image/items/wraith_knight_lantern.webp", n: "망령 기사의 등불", d: "망령 기사가 들고 다니던 푸른 등불." },
    clerk_fountain_pen: { i: "../assets/image/items/clerk_fountain_pen.webp", n: "서기관의 만년필", d: "서기관의 만년필. 오직 주인만을 위한 필기 도구." },
    quidditch_cup_trophy: { i: "../assets/image/items/quidditch_cup_trophy.webp", n: "퀴디치 컵 트로피", d: "퀴디치 컵 우승을 상징하는 트로피." },
    golden_snitch_badge: { i: "../assets/image/items/golden_snitch_badge.webp", n: "골든 스너치 배지", d: "골든 스너치를 본뜬 금빛 배지." },
    hawthorn_wand: { i: "../assets/image/items/hawthorn_wand.webp", n: "산사나무 지팡이", d: "산사나무에 유니콘 털 심. 말포이 가문이 아들에게 물려준 첫 지팡이다. 마법이 조금 더 곧게 뻗는다." },
    ancient_runes_tome: { i: "../assets/image/items/ancient_runes_tome.webp", n: "고대 룬 문자 원서", d: "읽을 때마다 머리가 맑아지는 고대 룬 원서" },
    noble_etiquette_book: { i: "../assets/image/items/noble_etiquette_book.webp", n: "귀족 예절 교본", d: "순수혈통 사교계의 법도를 담은 예절 교본" },
    silver_focus_ring: { i: "../assets/image/items/silver_focus_ring.webp", n: "은빛 집중 반지", d: "마력의 흐름을 한 점으로 모아 주는 은빛 반지" },
    wand_polish_kit: { i: "../assets/image/items/wand_polish_kit.webp", n: "지팡이 손질 키트", d: "지팡이 광택·손질 키트" },
    relic_echo_hourglass: { i: "../assets/image/items/relic_echo_hourglass.webp", n: "메아리 모래시계", d: "트롤 군주의 마력이 깃든 낡은 모래시계. 모래가 다 떨어져도 다시 위로 차오르며, 이미 한 번 걸어 본 이 하루가 어딘가에서 또 반복되고 있음을 속삭인다." },
    relic_veil_compass: { i: "../assets/image/items/relic_veil_compass.webp", n: "베일 너머 나침반", d: "거미줄에 감겨 있던 고대의 나침반. 바늘은 북쪽이 아니라 이 세계 어느 지도에도 없는 차원의 틈을 가리키며, 그 너머에서 누군가의 목소리가 들려온다." },
    relic_rift_mirror: { i: "../assets/image/items/relic_rift_mirror.webp", n: "균열의 거울", d: "천 년의 성역을 지키던 거울 조각. 비친 모습은 언제나 한 박자 늦게 움직이고, 이따금 아직 오지 않은 미래의 내가 먼저 뒤돌아 서 있다." },
    relic_returning_vow: { i: "../assets/image/items/relic_returning_vow.webp", n: "돌아오는 서약", d: "바실리스크의 비늘로 벼려낸 뱀 고리. 시간을 넘고 차원의 문을 지나도 주인을 찾아 돌아오겠다는 서약이 뱀의 몸통처럼 끝없이 이어져 있다." },
    BURNING_BLOOD: { i: "../assets/image/items/BURNING_BLOOD.webp", n: "불사조의 눈물", d: "전투 종료 시 체력을 6 회복합니다." },
    BLACK_BLOOD: { i: "../assets/image/items/BLACK_BLOOD.webp", n: "불사조의 심장", d: "불사조의 눈물을 대체합니다. 전투 종료 시 체력을 12 회복합니다." },
    MEAT_ON_THE_BONE: { i: "../assets/image/items/MEAT_ON_THE_BONE.webp", n: "해그리드의 스테이크", d: "전투 종료 시 체력이 50% 이하라면 체력을 12 회복합니다." },
    VAJRA: { i: "../assets/image/items/VAJRA.webp", n: "결투사의 휘장", d: "전투 시작 시 힘을 1 얻습니다." },
    ANCHOR: { i: "../assets/image/items/ANCHOR.webp", n: "수호의 방패 부적", d: "전투 시작 시 방어도를 10 얻습니다." },
    BRONZE_SCALES: { i: "../assets/image/items/BRONZE_SCALES.webp", n: "가시덩굴 씨앗", d: "전투 시작 시 가시를 3 얻습니다." },
    BAG_OF_MARBLES: { i: "../assets/image/items/BAG_OF_MARBLES.webp", n: "웨슬리 쌍둥이의 폭죽", d: "전투 시작 시 적 전체에게 취약을 1 부여합니다." },
    BAG_OF_PREPARATION: { i: "../assets/image/items/BAG_OF_PREPARATION.webp", n: "호그와트 책가방", d: "첫 턴에 카드를 2장 추가로 뽑습니다." },
    LANTERN: { i: "../assets/image/items/LANTERN.webp", n: "호그와트 복도 등불", d: "첫 턴에 카드를 1장 추가로 뽑습니다." },
    BLOOD_VIAL: { i: "../assets/image/items/BLOOD_VIAL.webp", n: "폼프레이의 영양제", d: "전투 시작 시 체력을 2 회복합니다." },
    ODDLY_SMOOTH_STONE: { i: "../assets/image/items/ODDLY_SMOOTH_STONE.webp", n: "골든 스너치의 날개", d: "전투 시작 시 민첩을 1 얻습니다." },
    STRAWBERRY: { i: "../assets/image/items/STRAWBERRY.webp", n: "허니듀크스 사탕", d: "획득 시 최대 체력이 7 증가합니다." },
    MANGO: { i: "../assets/image/items/MANGO.webp", n: "거인의 황금 열매", d: "획득 시 최대 체력이 14 증가합니다." },
    OLD_COIN: { i: "../assets/image/items/OLD_COIN.webp", n: "옛 갤리언 주화", d: "획득 시 골드를 300 얻습니다." },
    AKABEKO: { i: "../assets/image/items/AKABEKO.webp", n: "플루 네트워크 불꽃", d: "전투 시작 시 카드를 1장 추가로 뽑습니다." },
    ORICHALCUM: { i: "../assets/image/items/ORICHALCUM.webp", n: "룬 문자 방패", d: "턴 종료 시 방어도가 없다면 방어도를 6 얻습니다." },
    PEN_NIB: { i: "../assets/image/items/PEN_NIB.webp", n: "불사조 깃펜", d: "전투 시작 시 힘을 1 얻습니다." },
    JUZU_BRACELET: { i: "../assets/image/items/JUZU_BRACELET.webp", n: "예언 수정구", d: "전투 시작 시 카드를 1장 추가로 뽑습니다." },
    SUNDIAL: { i: "../assets/image/items/SUNDIAL.webp", n: "시간 전환기", d: "전투 시작 시 카드를 1장 추가로 뽑습니다." },
    ART_OF_WAR: { i: "../assets/image/items/ART_OF_WAR.webp", n: "고대 방호술 교본", d: "전투 시작 시 방어도를 8 얻습니다." },
    HAPPY_FLOWER: { i: "../assets/image/items/HAPPY_FLOWER.webp", n: "만드레이크 화분", d: "전투 시작 시 방어도를 6 얻습니다." },
    SLAVERSCOLLAR: { i: "../assets/image/items/SLAVERSCOLLAR.webp", n: "용비늘 목걸이", d: "전투 시작 시 방어도를 6 얻습니다." },
    ollivander_ward_charm: { i: "../assets/image/items/ollivander_ward_charm.webp", n: "올리밴더의 방호 부적", d: "전투 시작 시 방어도를 5 얻습니다." },
    apprentice_wrist_guard: { i: "../assets/image/items/apprentice_wrist_guard.webp", n: "견습생의 손목 보호대", d: "전투 시작 시 민첩을 1 얻습니다." },
    wand_core_tuner: { i: "../assets/image/items/wand_core_tuner.webp", n: "지팡이 심 조율기", d: "전투 시작 시 힘을 1 얻습니다." },
    healing_salve_tin: { i: "../assets/image/items/healing_salve_tin.webp", n: "상처 치유 연고", d: "전투 시작 시 체력을 3 회복합니다." },
    spell_practice_scroll: { i: "../assets/image/items/spell_practice_scroll.webp", n: "주문 연습 두루마리", d: "첫 턴에 카드를 1장 추가로 뽑습니다." },
    greenhouse_ivy_charm: { i: "../assets/image/items/greenhouse_ivy_charm.webp", n: "온실 담쟁이 부적", d: "전투 시작 시 가시를 2 얻습니다." },
    sturdy_oak_core: { i: "../assets/image/items/sturdy_oak_core.webp", n: "단단한 참나무 심", d: "전투 시작 시 방어도를 3 얻습니다." }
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
    /* 예전 경로(assets/image/combat/relics/*)로 이미 로드된 텍스처가 있으면 그대로 재사용 */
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
