# 인벤토리 장착 로직 반영 패치 (script_item.json 분리)

원본 설계: Genspark 프로젝트 `9da3b3c4-cf2e-4d1c-8ad8-c5ae22b0fde2`
("인벤토리 로직 script_item.json 분리 요청") — 지시대로 그대로 반영.

## 변경 파일 5개

| 파일 | 구분 | 내용 |
|---|---|---|
| `assets/json/script_item.json` | 신규 | 트리거 70개. 인벤토리 열기/탭 전환/셀 클릭/품평 대사/응·아니 확인/장착·해제·소모 처리 |
| `js/data.js` | 수정 | `defaultSys()`에 `_inv_tab`, `_inv_selected_slot`, `_inv_selected_item`, `_inv_selected_equipped` 추가. `SCRIPT_PARTS`에 `script_item.json`을 `script_system.json` **뒤**에 등록(ui_inventory 오버라이드) |
| `js/draw/modal_inventory.js` | 교체 | `selectCell()`이 시스템 변수 4종을 세팅하고 `inv_on_item_click` 호출. `open()`, `clearSelection()`, `onClose()`→`inv_close` 추가. 빈 칸 클릭은 `inv_on_empty_click` |
| `js/draw/draw_stand.js` | 수정 | `CLOTH_CODE`에 아이템 ID 매핑 추가: `'0'/uniform/velvet_cloak→u`, `'1'/dress/silk_dress→d` |
| `js/interpreter.js` | 수정 | `open_modal_inventory`가 `setTab(..., true)` / `open()` 호출 — 탭 전환 트리거가 실행 중 스택을 덮어쓰는 문제 방지 |

## 동작 흐름

```
[소지품 버튼] → ui_inventory
  hide_control → open_modal_inventory(cloth) → show_dialog
  → 도비(35%) / 카리나 인사 → inv_idle_buttons([닫기])
[셀 클릭] → selectCell
  _inv_tab/_inv_selected_slot/_inv_selected_item/_inv_selected_equipped 세팅
  → inv_on_item_click → inv_resolve_item_info(70개 트리거 중 매칭) → inv_present_choice
     · 미장착: "…이걸 착용할까?" [응]→inv_confirm_equip_yes [아니]→inv_confirm_no
     · 장착중: "…해제할까?"      [응]→inv_confirm_unequip_yes
     · 물약  : "…바로 사용할까?" [응]→inv_confirm_consume_yes(효과+remove_item)
     · 귀중품: 품평만, [닫기] 유지
[응(장착)] → 탭별 _cloth / _equip_magic / _equip_relic ← _inv_selected_item
           → draw_stand CLOTH_CODE가 '1'→d 로 매핑 → 스탠딩 즉시 전환
[닫기/X]  → inv_close → close_modal_inventory → set_idle(콘솔 복귀)
```

## 검증 결과

- `script_item.json` 파싱 OK, 트리거 70개, 신규 id 충돌 0
- 전체 트리거 978개(고유 977). `ui_inventory`만 중복 — 의도된 오버라이드
- `script_item` 내부 참조 누락 0
- `node --check` 4개 파일 전부 통과

## 남은 제약 (이번 범위 아님)

1. **아이템 아이콘** — `items.json`에 문자열 id가 없어 인벤토리/상점에서 `si=0`으로 폴백, 전부 교복 아이콘. `items.json` 확장 필요.
2. **보정치** — `_cloth`가 문자열 id(`silk_dress`)면 `itemById()`가 null이라 스탯 보정 0. 스탠딩 전환은 정상.
3. **상점 복장 진열** — `silk_dress`/`velvet_cloak`은 구매 시 인벤토리에 들어가지만(`sys_shop_buy_exec`), 상점 가격은 `items.json`에 없어 기본 100G.

## 퀴디치 미니게임 본편 배선 (2026-12-13)
- `js/minigame/quidditch_core.js` (엔진) + `js/minigame/quidditch_mount.js` (Shadow DOM 오버레이 호스트) 추가, `malfoy.html` FILES 에 등록.
- `js/draw/fullmodal_quidditch.js` 를 캔버스 플레이스홀더 → 브리지로 교체: `launch()` 가 오버레이를 띄우고, 결과 시 `_quididch_result`(승1/패0) 기록 후 `on_result` 트리거 또는 `resumeFromFullModal()`.
- `js/interpreter.js`: `open_full_modal_quididch` / `open_full_modal_quidditch` 가 모달 오픈과 동시에 `FullModalQuidditch.launch()` 호출 (draw 타이밍 의존 제거). close 액션은 오버레이도 닫음.
- 데이터: `assets/json/quidditch.json` (fetch, css/마크업은 마운트 모듈에 내장).
- 검증: qtest 32/32, 실제 브라우저 캡처로 선택화면/경기화면 렌더 확인 (480x586 필드, 카드 7장, 스코어보드).

## 정산 브리핑 · 능력치 상세 모달 · 스킵 · 활동 브리핑 (2026-12-21)
- `js/draw/modal_status.js` 신규: 능력치 상세 모달(kind='status'). 육각 레이더 꼭짓점 수치 + 호감도/스트레스/피로도/광기 바 + 임계선 눈금. 우상단 스탯 카드/좌상단 날짜 카드 클릭으로 열림(input.js hub 히트테스트).
- `js/draw/ui_skip.js` 신규: 텀 진행 중 [건너뛰기] 버튼. `GAME_INTERP.skipTerm()` → instant 모드로 남은 10일 즉시 계산 후 페이드로 정산.
- `js/chips/chip_modal_frame.js`: `drawClose()` 분리. `js/layers.js`: 모든 모달의 X를 최상단에 마지막으로 다시 그려 내용/글로우에 가려지지 않게 함.
- `js/interpreter.js`: instant 모드(대기/타이핑 통과), cmd `show_skip`/`hide_skip`/`end_skip`/`term_snapshot`/`settle_brief`.
- `assets/json/script_system.json`: 텀 시작 시 스냅샷+스킵버튼, 정산 시 도비가 실제 델타(성공/실패·소지금·능력치·스트레스·피로도) 브리핑. 활동 선택 13종에 도비 브리핑 + [이 활동으로]/[취소].
- `assets/json/config.json`: `thresholds` 추가(육각 30/50/80, 스트레스·피로도 40/60 등) — 모달 임계선 표시용.

## 피로 강제 휴식 · 아이콘 경고색 · 도비 잔소리 (2026-12-21)
- `script_class.json` / `script_work.json`: 9개 활동 `*_day` 트리거 앞에 게이트 삽입. `_fatigue >= 60` 이면 `sys_forced_rest_day`(원본 로직은 `*_day_normal`로 분리 보존).
- `script_system.json`: `sys_forced_rest_day`(피로 -6, 스트레스 -4, `_resting=1` 플래그), `sys_force_rest_terms`/`sys_force_rest_t2`,`t3`(현재 텀 이후를 `vac_rest`로 고정).
- `sys_inc_day_raw`: 수업비/알바수입 조건에 `&& _resting != 1` 추가 → 강제 휴식일에는 금전 변동 없음.
- `sys_sched_on_start` 경고 조건에 `_term1~3_act != 'vac_rest'` 추가 → 휴식이 낀 계획에는 잔소리 안 함.
- `js/draw/draw_hub.js`: 하단 아이콘 배경을 보조 수치에 따라 붉게(배경 픽셀 마스크 방식). 임계 초과 시 테두리 점멸. `config.hubIconStats`로 아이콘↔수치 매핑 교체 가능.
- `js/draw/modal_status.js`: 보조 수치 바에 임계 근접도 기반 붉은 오버레이.

### 보정 (같은 날)
- 강제 휴식 구현을 `*_day` 게이트 분리 방식 → `rest_mode` 플래그 방식으로 교체. `sys_inc_day_raw` 첫 액션에서 `_fatigue >= 60` 이면 `sys_enter_rest_mode`(rest_mode=1 + 이후 텀 vac_rest), 하루 경과 후 `sys_rest_day_tick`(피로 -6, 스트레스 -4). 수업비/알바수입 9개 조건은 `rest_mode != 1` 가드만 사용(미정의 변수는 조건이 true로 평가됨을 실측 확인).
- 아이콘 경고색: 마스크 틴트 폐기 → 시트에 이미 있는 붉은 변형 셀 사용(9~11 → 경미 시 +3 자주색, 심하면 +6 주홍). 대응 확정: h8=호감도(idx6 얼굴), h10=피로도(idx9 번개), h7=스트레스(idx10 시든꽃), h9=광기(idx11 소용돌이눈).
- `modal_status.js`: 육각 그래프 cy 452→470, R 142→134 (상단 프레임 장식선과 지능 라벨 겹침 완화).

## 정산 브리핑 타이핑 효과 · 트리거 이관 (2026-12-21)
- 원인: `wait_for_dialog_touch` 가 대기 진입 즉시 `DrawDialog.finish()` 를 호출해 타자 효과를 건너뛰고 있었다. → 타이핑 중이면 `{kind:'typing', thenTouch:true}` 로 먼저 대기하고, 타자 완료 시 터치 대기로 전환. 오프닝 크롤도 동일하게 타자 완료 후 넛지.
- 정산 브리핑 JS 하드코딩(`settle_brief_gold` / `settle_brief_stats`) 제거 → 트리거로 이관. `sys_term_settlement` 은 `run sys_settle_brief_gold` / `run sys_settle_brief_stats` + `wait_for_dialog_touch` 만 남는다.
- 새 트리거: `sys_settle_brief_gold`, `sys_sb_g2_income`, `sys_sb_g2_cost`, `sys_sb_coin_pos`, `sys_sb_coin_neg`, `sys_settle_brief_stats`, `sys_sb_stats_head`, `sys_sb_f_{int,sta,mag,cha,chm,mor}_{p,n}`, `sys_sb_a_{stress,fatigue,aff,th}` 등 31개. 문자열은 `set_var` 표현식(`'...' + 값 + '...'`)으로 조립하고 `set_var sb_text` → `set_dialog{text:'sb_text'}` 로 출력.
- 수업비 분기: term_cost>0 → 수업비 문구, else term_income>0 → 알바 문구, else 기본 문구(우선순위는 run_if 순서).

## 튜토리얼 브리핑 · 상태 모달 개편 · 매달 시작 대사 · 도비 말투 (2026-12-21)
- 오프닝 마지막 `set_idle` → `tutorial_start`. 도비 인사 후 "서기님의 업무를 브리핑 해 드릴까요?" + [예]/[아니오].
  - 예 → `sys_menu_brief`: 게임 스크린샷 6장(`tutorial_1..6.png`, `assets/image/background/`)을 배경 슬라이드로 띄우며 6단계 설명.
  - 아니오 → "메뉴에서 요청하시면 언제든지 다시 설명 해 드릴게요!" 후 idle.
  - 메뉴의 [서기 지침서] 제거 → [업무 브리핑] (`sys_menu_brief`).
- `modal_status.js`: 전체 UI +64px 시프트, 육각 수치/라벨 동일 30px, 하단 '다음 주요 일정'(퀴디치컵 11.20 / 결투 클럽 10.15 / 크리스마스 무도회 12.24) D-day + 개월 수. 일정은 `config.events`로 교체 가능.
- 매달 시작 대사: `sys_inc_day_raw`가 월 변경을 감지(`mq_last_month`)하면 `sys_month_quip` → `sys_month_quip_1..12` 중 해당 월 카리나 대사 출력. 12월은 "이제 12월이군. 이번 달은 크리스마스 무도회가 있어. 잘 부탁해, 포터."
- 도비 대사 138건을 영화식 말투(~요/예요, 3인칭 '도비는')로 전면 교체. 정산 브리핑 문자열 8건 포함.

## 사교 이벤트 슬라이드 · 스탠딩 제거 · 상태 모달 일정 위치 (2026-12-21)
- `visit_*` / `sys_visit_*` 트리거 32곳의 `show_stand` → `hide_stand`로 교체. 슬라이드(`set_slide` + `open_modal_slide`)가 있는 만남에서 카리나 스탠딩이 일러스트를 가리던 문제 해결.
- `tutorial_start` / `sys_menu_brief` / `tutorial_yes` / `tutorial_no` 7곳도 `hide_stand`로 교체(브리핑 스크린샷 위에 스탠딩이 겹치던 문제).
- `modal_status.js` 세로 배치 재계산: 하단 일정 블록을 `H - 52`에 고정하고, 바 4개·육각 그래프를 그 위로 역산 배치. 일정 3줄과 창 바닥 사이 마진 52px 확보, 바/일정 겹침 제거.

### 브리핑 화면 상단 UI 숨김
- `tutorial_start` / `sys_menu_brief`의 `show_hub` 7곳 → `hide_hub`. 브리핑 중 날짜·소지금 카드와 우상단 상태 카드가 보이지 않는다.
- 종료 시 `sys_menu_brief_end` → `set_idle`이 `show_hub`로 복원하므로 별도 처리 없음.

### 상태 모달 레이아웃 재조정 (R=126 복원 · 일정 하단 고정)
- 육각 레이더 반지름을 원래 값 126으로 복원(축소했던 104 폐기). 중심 cy는 남는 공간에 맞춰 자동 계산(min 556).
- 일정 블록은 프레임 PNG 하단 장식 두께를 실측해 그 위 8px에 붙이도록 `EV_MARGIN` 자동 산출. 바 4개는 일정 블록 위로 역산 배치.
- 바 높이 24 / 간격 16, 눈금 숫자는 간격이 26px 이상일 때만 표시.
- 프레임 PNG(1044x1044)는 모서리까지 불투명이라 자동 장식 두께 측정이 불가 → `EV_MARGIN`은 40px 고정(일정 마지막 줄 바닥이 프레임 하단 장식 안쪽에 안착).
- 일정 블록 위치 확정: `evTop = 976`(기준 878 대비 +98). 3줄 세로 배치를 2열 그리드(2행)로 바꿔 행 높이 26px를 확보 — 96px 하향을 지키면서 글자 겹침 없음.
  - 바 4개는 `barsTop = 776`(기준 712 대비 +64, 요청값 그대로).
  - 각 칸: 좌측 라벨 + 우측 `MM.DD · D-xx` 정렬.
### 상태 모달 96px 하향 (전체 이동)
- 프레임 내부 여백이 이미 0(내용 하한 1043 / 마지막 줄 1046)이라 내부에서 더 내릴 공간이 없어, `MODAL_DROP = 96`으로 모달 전체를 화면 아래로 96px 이동. 실측 프레임 상단 276→372px (Δ96).
- X 버튼도 `ModalStatus.dropY` 만큼 함께 내려 그림(layers.js). `hitClose`는 py-96으로 보정.

## 개발 철학 정합성 정리 5건 (2026-12-21)

1. **`BUILD` 캐시 버스트 복원** — `var BUILD = 'm2'`(고정 문자열) → `String(Date.now())`.
   고정값이면 다음 수정이 브라우저 캐시에 걸려 "서버는 최신·화면은 옛날"이 재발한다.
2. **빌드 위생** — `assets/mp4/`(779MB, 코드 참조 0건)와 루트 잔여물 7종을 `_attic/`(빌드 밖)으로 이동.
   `work_dev` 1.4GB → 584MB. 삭제가 아니라 보관 이동이므로 필요 시 되돌릴 수 있다.
3. **능력치 메타를 config 로 승격** — `config.statsMeta`(hex 6 / aux 4, 각 `key·label·hole·low·alert`) 신설.
   `modal_status.js`의 `HEX`/`AUX` 하드코딩 배열은 `DEFAULT_META` 폴백으로 강등하고 `refreshMeta()`가 config 를 읽는다.
   이제 능력치 추가·라벨 변경·표시 순서 변경은 `config.json` 한 곳만 고치면 된다. (`AUX_STATS`의 키 순서와 화면 순서가
   다른 문제도 여기서 해결 — 표시 순서는 `statsMeta.aux` 배열 순서가 결정한다.)
4. **`ui_inventory` 중복 제거** — `script_system.json`에 2개(원본+오버라이드), `script_item.json`에 1개로 3중 정의였다.
   `script_system` 쪽을 전부 제거해 정의처를 1곳으로. 전체 트리거 **1075개 / 고유 1075개 / 중복 0**.
   "로드 순서가 이긴다"는 암묵 규칙 의존을 없앴다. (`js/data.js`의 SCRIPT_PARTS 주석도 갱신)
5. **`hubIconStats` 실체화 + 지연 평가** — 주석에만 있던 확장점을 `config.hubIconStats`로 실제 추가.
   `draw_hub.js`의 `HEX_IDX`/`BOTTOM_HOLES`/`ALERT_MAP`도 `statsMeta`의 `hole`에서 파생하도록 바꾸고,
   모듈 로드 시점 1회 평가 → `refreshMeta()` 지연 평가로 교체(config 비동기 로드 대응, 캐시로 비용 0).

**검증**: `node --check` 3파일 통과 / JSON 파싱 3파일 통과 / 트리거 중복 0 / 실제 렌더 캡처로
육각 라벨(지능·체력·마법·카리스마·매력·도덕성)과 바 4개(호감도·스트레스·피로도·광기) 정상 출력 확인
(중간에 `UNDEFINED` 회귀 1회 발생 — AUX 라벨이 `a.name`만 참조해 config `label`을 못 읽던 문제, `(a.label || a.name)`으로 수정 후 재검증).

## 모험 모드 이벤트 · 능력치 연동 · 손패 수정 (2026-12-21)

**이벤트 노드(?) → adv_ 트리거**
- `combat/js/scenes_main.js`: 플레이스홀더 `EventScene` 대신 부모에 `adv_request` 전송. 노드 재진입은 `__advDone` 으로 차단.
- `js/draw/fullmodal_adventure.js`: `config.adv.roots`(32개)에서 아직 안 본 루트를 골라 재생, 유휴 2틱 후 맵 복귀(`notifyAdvResolved`).
- 정적 검증: 루트 32/32 존재, 도달 트리거 122, `set_idle` 종결 50.

**보상 → 본편 인벤토리**
- `items.json`: adv_ 이벤트가 주는 미등록 아이템 45종 등록(마법 20 / 유물 22 / 의상 1). 전투 카드 48종도 마법 탭으로 등록(총 105).
- `data.js`: 시작 마법 인벤토리에 `defend/strike/confusion/salvio/depulso` 5종 시드 — 없으면 보상 풀이 비어버림.
- 승리 시 `_report` payload 의 `reward` → `D.addItem(id,'magic')` + 토스트.

**능력치 연동**
- 지능 → 손패 `4 + floor((int-20)/20)` (4~8장)
- 체력 → 시작 HP `hpBase(40) + _sta`
- 보유 주문 → 보상 풀 제한, 계열별 대표 능력치로 카드 수치 스케일(도덕성만 역방향=흑마법 강화)

**결과 반영**
- `duel_result` 트리거 신설: 승리 → 스트레스 -2 / 패배 → 스트레스 +4 · 피로도 +3 후 토스트 → `set_idle`.

**손패 4~8장 미적용 원인 (수정 완료)**
- 코드는 정상이었고 `combat/js/*.js` 가 렌더러 캐시에 물려 있었다. `combat/index.html` 하위 스크립트에 `?v=<빌드시각>` 부여로 해결.
- 실측 디버그: `HAND=8 TARGET=8 PILE=15 DECK=24 PARAM=8` 확인 → 지능 90 → 8장 정상.
- 디버그 라인은 `#dbg`(기본 display:none), `?dbg=1` 일 때만 표시.

**에셋**: 첨부 `assets.zip`(94MB / 1,159개) → `combat/assets/image/` 로 배치. 원본 경로(`assets/image/...`)와 일치해 아트가 그대로 표시된다.

## 모험 4지역 · 결투 클럽 토너먼트 (2026-12-21)

**모험 지역 선택 (동/서/남/북)**
- `combat/js/region.js` 신규: `RegionScene`. 지역 카드 4장(위험도·남은 이벤트) + 하단 금색 '결투 클럽 토너먼트' 입구.
- `COMBAT_PARAMS.mode='adventure'` → TitleScene 이 `Region` 씬으로 진입. `mode` 기본값은 `duel`.
- `combat_mount.js`: `mode`/`regions` 파라미터 전달, 자식의 `{type:'adv_region'}` 수신 → `advCb(null, d)`.
- `fullmodal_adventure.js`: `regionParam()` 이 지역별 `adv_<region>_*` 루트의 미발동 수를 계산해 전달. `pickRoot(region)` 이 해당 지역 루트만 후보로 삼는다. 이벤트 종료 시 `adv_resolved` → RegionScene 이 남은 수를 갱신.
- 나가기 = `{type:'combat_result', abort:true}` → 본편 `done()` 이 결과 트리거 없이 복귀.

**결투 클럽 토너먼트 (16강 → 8강 → 4강 → 결승)**
- `config.tourney.rounds` 4라운드(적 구성·kind). 라운드별 enc 를 부모가 조립한다.
- 트리거 17개: `duel_club_tourney`(입장) → `duel_club_start_round`(라운드 분기) → `duel_club_r16/r8/r4/rf`(상대 소개) → `duel_club_fight`(전투) → `duel_club_result` → `duel_club_victory`(3택 보상) → `duel_club_next`(라운드 +1, 4면 우승) / `duel_club_defeat`.
- 보상 3종: 지능+3·마법+3 / 유물 `felix_felicis_drop` / 금화+800·스트레스-5. 고른 즉시 다음 라운드 전투로 직행.
- HP 이월: `_hp_left` 를 다음 라운드 시작 HP 로 사용. `_tourney_active`/`_tourney_round` 로 상태 유지.
- 기존 `duel_result` 는 `duel_result_normal` 로 본문을 옮기고, 토너먼트 중이면 `duel_club_result` 로 분기하는 래퍼가 되었다.

**검증**
- 지역 화면 캡처: 동부(위험도 3·남은 7) / 남부(1·5) / 서부(4·8) / 북부(3·4) + 결투 클럽 카드, 오류 없음.
- 트리거 참조 정적 검사: `duel_club_*` 17개 전부 존재, 새 참조 끊김 0.
- 주의: `combat/index.html` 하위 스크립트의 `?v=` 는 수정할 때마다 갱신해야 한다(렌더러 캐시에 물리면 이전 코드가 돈다).

**미완 (이전 지시 잔여)**
- 아이템 아이콘 생성: 지팡이 7종까지 생성 후 중단 → 미참조 상태라 `_attic/icons_wip/` 로 격리.
- 지팡이 슬롯 및 복장별 능력치 보정 확장: 미착수. 현재는 `_cloth/_equip_magic/_equip_relic` 3슬롯만 존재.
- 미연결 이벤트 분석: 도달 불가 트리거 837개, 참조는 있으나 정의가 없는 트리거 27개 확인.

## 외부 검토·셀프플레이 보고서 반영 (2026-12-22)

**적용 (기능)**
- `js/fsm.js`: `GAME_INTERP.skipTerm`/`instant`/`setSkip` 자기재귀 브리지 제거(interpreter 구현을 그대로 사용).
- `js/draw/fullmodal_adventure.js`: 보상 토스트 `GAME_LAYERS.toast` → `DrawToast.show`. `done()` 이 `resumeFromFullModal()` 로 호출부 연속 액션(`run_if _adventure_result`)을 먼저 실행하고, 인터프리터가 유휴일 때만 `on_result`(존재 확인 후) 실행. `_adv_region_mode` 소비형 지역 모드(휴가 활동 전용), `startTournament()` 에 `_hp_left=0` 리셋.
- `js/draw/fullmodal_quidditch.js` + `config.fullmodal.quidditch.on_result=null`: 미정의 `quidditch_season_over` 호출 제거, 결과는 호출 트리거의 `run_if` 가 처리.
- `js/interpreter.js`: `term_snapshot` 이 `D.setVar('term_t0_*')` 로 기록 → 정산 브리핑 변동치 표시 복구.
- `js/draw/draw_stand.js`: `anchors()` 안에 잘못 들어간 5줄 제거, `draw()` 에 `drawFinding()` 배선.
- `js/input.js`: adventure 풀모달이 닫혀 있으면(이벤트 재생 중) 캔버스 입력 통과.
- `combat/js/combatui.js`: 보상 전송 후 `window.__reward=null`.
- `js/minigame/combat_mount.js`: `window.__COMBAT_FAST__` → `?fast=1` 전달.
- `script_system.json`: 미정의 참조 27종 alias 신설(끊긴 참조 0). `ending_router → ending_judge`, `quididch_match_entry → quididch_r1_play`, `dual_prepare_entry → duel_club_tourney`, `yule_ball_main → yule_*`, `birthday_main`/`national_exam_start`/`visit_draco_1`/`visit_lucius_*` 는 대응 트리거로 연결. `class_acc_*`·`class_*_mid/high`·`job_*` 4종은 대응 구현이 없어 `set_idle` no-op.
- `script_system.json`: `sys_sb_rest_head` / `sys_sb_outing_head` 신설(휴식·유람 정산 문구).
- `script_class.json` 10건 · `script_work.json` 8건: 반복 첫 대사를 3종 순환으로 교체.
- `duel_club_champion`/`duel_club_defeat` 및 전 스크립트의 `{"cmd":"set_idle"}` → `{"cmd":"run","trigger_id":"set_idle"}`.
- `config.tourney.rounds` 상향: 16강 CULTIST hp48 / 8강 JAWWORM hp42+FUZZYLOUSENORMAL dmg9 / 4강 SLAVERBLUE hp40+GREMLINWARRIOR hp20 / 결승 SLAVERRED hp42+JAWWORM hp36.
- 정리: `assets/json/*.bak` 4개 → `_attic/json_cleanup/`, 0바이트 `item.json` 삭제.

**미적용 (사유)**
- `stand_params.json` 신규 + 스탠딩 enabled:false — 로더 등록 경로 미확인 상태에서 넣으면 데드 파일이 되므로 보류.
- 오프닝 크롤 4번째 줄 자동 축소(`draw_text_crawl.js`) — 표시 전용, 다음 배치에서 처리.
- 플레이스홀더 `btn_text*` 재생성 — 실제 아트가 이미 존재해 라벨 겹침 여부를 육안 확인 후 결정.
- `EventScene` 의 `adv_request` 경로 — 지역 모드가 RegionScene 을 쓰므로 단독 모드 EVENT 노드에서만 영향, 후순위.

## 퀴디치 확장 · 능력치 탭 · 물약 · 기본 장비 (2026-12-22)

**퀴디치컵 승점 누적**
- `quididch_r1` 시작 시 `_qdcup_pts`/`_qdcup_diff` 0 리셋.
- 매 경기 직후 `quididch_pts_add` 가 승리 3점·무승부 0점(현 규칙상 무승부 없음)을 누적하고 골득실을 합산.
- 최종전은 `quididch_cup_judge` 가 판정: `pts >= 6` 또는 (`pts >= 5` && 골득실 우위) → 우승, 아니면 준우승.
- 경기 스코어는 `FullModalQuidditch.finish()` 가 `_qd_last_my`/`_qd_last_opp` 로 기록.

**휴식 → 퀴디치 연습 경기 (3판 2선승)**
- `vac_rest` 가 선택지 제공: [퀴디치 연습 경기] / [그냥 푹 쉬기].
- 상대 기숙사 3종 선택(`vac_rest_prac_G/R/H`) → `_qd_series_opp` 설정 → `open_full_modal_quididch`.
- `fullmodal_quidditch.launch()` 가 `_qd_series_opp` 를 읽어 3판 2선승 시리즈를 스스로 진행(경기 사이 1.1초).
- 효과: 스트레스 -12, 피로도 +18, 지능 +1, 체력 +1, `qd_trained + 1`(전 선수 성장), 해당 기숙사 `qd_house_X + 1`(상대 강화).
- 상대 강화는 `boost = 1 + 0.02 * qd_house_X` 로 `genOpp` 스탯에 곱해진다 → 세 기숙사를 돌려 쓰면 각 기숙사의 성장이 분산된다.

**선수 배치·능력치**
- 배치 완전 자유(적성 외 배치 시 안내 토스트만, 수치 감점 없음).
- 자동 배치는 포지션별 요구 능력치 가중합(추격꾼 속도·기술 / 몰이꾼 안정·체급 / 파수꾼 기술·안정 / 수색꾼 속도·기술)으로 최고점 선수를 채운다.
- 카리나 능력치 매핑: 체력→전원 지구력(`staMax`), 지능→전원 속도(`move`), 카리스마→전원 기술·사기(`skill`). 슬라이더 대신 본편 스탯 표시 전용.
- `QD.init` 이 `qd_trained` 만큼 선수 스탯을 올려 반영.

**능력치 모달**
- 상단에 [카리나] / [퀴디치] 탭 추가. 퀴디치 탭은 7명 로스터의 속도·안정·기술·체급을 표시(quidditch.json 을 지연 로드).
- 육각 꼭지점 라벨 클릭 → `_hex_pick` 설정 후 `status_hex_info` 실행. 각 능력치 설명은 `status_hex_0..5` 트리거(JS 하드코딩 없음).

**상점·아이템**
- 상점 구매 탭에서 이미 소지한 아이템은 진열하지 않는다(`isOwned`).
- 변신 물약 6종 추가: 어른이 되는 약 / 아이가 되는 약 / 웃음의 약 / 병약의 약 / 분노의 약 / 냉정의 약.
  소비 시 `_potion_age` 또는 `_potion_mood` + `_potion_month=_month`. `draw_stand` 가 같은 달에만 나이·표정을 오버라이드. `sys_month_execute` 첫 액션이 다른 달이면 `sys_potion_expire`.
- 설명은 items.json `desc` + `inv_info_*` 트리거 양쪽에 기재.

**기본 장비**
- `slytherin_uniform`(슬리데린 교복) 신규 + `defaultSys._cloth='slytherin_uniform'`, 인벤토리 cloth[0] 지급.
- `hawthorn_wand`(산사나무 지팡이, 유니콘 털 심) 신규 + `_equip_relic='hawthorn_wand'`, relic[0] 지급.

**정산 브리핑**
- `sys_settle_brief_gold` 마지막이 `sys_sb_prac_chk` 로 교체. 연습 경기를 했으면 승/패 요약 → 카리나 지능·체력 변화 → "선수 성장은 능력치 창의 [퀴디치] 탭에서 확인" 3줄을 덧붙인다.

## yus.webm 확보 (2026-12-22)

- 사용자 제공 원본: `37117.mp4` (h264 640×1280 24fps 18.33s, 검은 배경·알파 없음)
- 기존 31개 클립은 `ALPHA_MODE=1` VP9 알파 webm. 원본은 검은 배경이라 알파가 없다.
- 키잉: 테두리에서 연결된 검은 영역만 배경으로 판정(flood fill) + 밝기 기반 페더(lo 28 / hi 54) → `yuva420p` VP9(CRF 28, auto-alt-ref off, alpha_mode=1)로 인코딩.
  - 캐릭터 내부의 검은 옷·머리카락은 테두리와 이어지지 않으므로 보존된다.
- 결과: `assets/webm/yus.webm` (6.7MB, 640×1280 24fps 18.33s, 알파 0~255 확인).
- 이로써 32개 조합(y/o × u/d/l/s × n/a/s/k) 전부 존재. 만 11~13세 교복 + 웃음 조합 누락 해소.
- 하네스: 39/40 통과. 남은 1건은 게임 버그가 아니라 테스트 기대값이 "의상 6개"로 낡은 것(슬리데린 교복 추가로 7개).

## 슬더스1 4막 인카운터 체계 (2026-12-22)

**문제**: adv 모드 18개 전투 이벤트가 전부 `config.fullmodal.adventure.enc` 고정값(광신도+턱 벌레)을 썼다. 아크로만툴라 보스전도, 드래곤전도, 디멘터전도 같은 두 마리.

**구조**: 지역을 슬더스1 막에 대응시켰다.
| 지역 | 막 | weak | strong | elite | boss |
|---|---|---|---|---|---|
| 동부 금지된 숲 | 1 엑소디움 | 4 | 10 | 3 | 3 |
| 남부 달빛 초원 | 2 더 시티 | 5 | 8 | 3 | 3 |
| 서부 심연의 폐허 | 3 더 비욘드 | 3 | 7 | 3 | 3 |
| 북부 고대 성소 | 4 디 엔딩 | 0 | 1 | 0 | 1 |

- `combat/data/encounters.json` 신규: 55개 인카운터, 적 구성·HP 지정.
- `js/draw/fullmodal_adventure.js`: `encFor()` 가 `curRegion`/`curRoot` 로 막과 성격을 판정.
  - 이벤트 id 에 `boss` → boss 풀에서 **랜덤**(슬더스1처럼 3종 중 무작위)
  - `elite` → elite 풀
  - 일반 → 해당 지역 루트를 3회 미만 겪었으면 weak, 이후 strong
- 전투 이벤트 트리거는 한 줄도 고치지 않았다(전부 자동 판정). JSON 만으로 해결.

**몬스터**: `combat/js/data.js`(순수 JSON)에 35종 추가 → 총 63종. 이름·HP 는 원작 값.
Act2: 선택받은 자 95-99 / 버드 25-31 / 껍질 기생충 68-72 / 구체 수호자 20 / 뱀덩굴 75-79 / 스네코 114-120 / 백부장 76-80 / 신비주의자 48-56 / 강도 48-52 / 감독관 54-60 / 찌르기의 서 160-164 / 그렘린 두목 140-148
Act3: 어둠의 정령 48-56 / 구체 방랑자 90-96 / 가시 42-56 / 반발 29-35 / 폭발 30-35 / 첨탑 덩굴 170-190 / 찰나 999 / 아가리 300 / 꿈틀덩어리 160 / 네메시스 185 / 거인 머리 500 / 파충술사 180-190 / 단검 20-25
Act4: 첨탑 방패 110 / 첨탑 창 160 / 타락한 심장 750
Boss: 청동 자동인형 300 / 수집가 282 / 챔피언 420 / 깨어난 자 300 / 시간 포식자 456 / 도누·데카 250

**이동 패턴**: `combat/js/combat.js` 에 `ROT` 표 35종 추가(순환 방식). 수치는 원작 기준값이며, 특수 기믹(가시 반사·소환·부활·색채 변환 등)은 단순 공격/방어/약화로 축약했다.

**검증**: 인카운터 표 파싱 OK, JS 2개 `node --check` 통과, combat 캐시 스탬프 갱신. 실제 인게임 전투 진입은 미검증.

## 2026-12-22 아이템 아이콘 목업 → 실제 아트 교체 (gpt-image-2)
- 원인: `assets/image/item/` 5종(비키니/블랙슬립/실크드레스/실크파자마/스포츠수영복)과
  아틀라스 `items_00.png`의 4×4 타일 중 6칸(SILK/VELVET/SPORT/BIKINI/PAJAMA/SLIP)이
  글자가 박힌 플랫 벡터 목업이었음. 아틀라스가 실제 인게임 소스.
- 조치: 6종을 gpt-image-2(Free Quota, 1024×1024, low)로 재생성 →
  마젠타(#FF00FF) 배경 실루엣 키잉(최대 연결요소 + 구멍 메우기 + 스필 제거) →
  256×256 RGBA → 개별 png 6장 + 아틀라스 타일 6칸 동시 패치.
- 교체: silk_dress(2,1) velvet_dress(3,1) sports_swimsuit(0,2) bikini(1,2)
  silk_pajama(2,2) black_slip(3,2)
- 미교체: `ui/btn_dialog.png`는 목업이 아니라 반투명 블렌딩 UI 바(기능성 에셋)라 유지.
- 남은 것: 아틀라스의 단색 사각 타일 10칸(아이콘 0~5, 12~15)은 아트 미배정 상태.

## 2026-12-22 모험 진입 검은화면 수정
- 원인 1: `combat/js/scenes_main.js` TitleScene.preload 가 지역 선택 화면에서도 에셋 1,159장(94MB)을
  전부 GPU 텍스처로 올렸다. 로딩 100% 직후 컨텍스트 손실 → 캔버스만 검게 남고 JS 오류는 없음.
  → mode 'adventure'/'region' 에서는 이미지 프리로드를 생략(지역 화면은 Graphics 로만 그린다).
- 원인 2: `combat/js/region.js` 의 `class RegionRunScene` 이 최상위 class 라 window 에 붙지 않아
  `typeof window.RegionRunScene === 'function'` 이 항상 false → 지역 런이 조용히 단일 전투로 강등.
  → `window.RegionRunScene = RegionRunScene;` 명시 노출 + 텍스처 없을 때 사각형 폴백.
- 방어: `combat/index.html` 에 webglcontextlost 훅 추가 → 컨텍스트 손실 시 localStorage 플래그를
  세우고 캔버스 렌더러(Phaser.CANVAS)로 자동 재시작. `?renderer=canvas` 로 수동 강제도 가능.
- 모험 진입: `open_full_modal_adventure` 가 `{"regions":true}` 를 받으면 `_adv_region_mode=1` 설정
  → 지역 선택 화면(mode 'adventure') 진입 경로가 열림. (기존엔 이 변수를 세우는 곳이 없었다)
- 진단용 잔여물: `?trace=1`(씬 전환 트레이서), `?noload=1`·`?maxassets=N`(에셋 로드 제한) — 기본 동작엔 영향 없음.

## 2026-12-22 모험 모드 밸런스 재조정 반영 (`adventure_balance_report.md`)
보고서 §5 조정 전/후 표(68행)를 그대로 적용. 표의 hp 배열·dmgMul 을 encounters.json 에 주입.
- `combat/data/encounters.json`: 68/68 인카운터 hp·dmgMul 갱신(미매칭 0, 길이불일치 0).
  표 행 수 68 = JSON 총 인카운터 수 68 로 1:1 확인.
- `combat/js/combat.js`: mkEnemy 가 `dmgMul`/`blkMul` 저장(기본 1),
  execMove 피해 `round((dmg+str)×dmgMul)`, 방어 `round(block×blkMul)`.
  REBIRTH 는 전투당 1회만(2페이즈는 CHOMP/SOUL 순환) — 기존 구현 확인.
- `combat/js/combatui.js`: 적 의도 숫자에 dmgMul 반영(취약·취약보정 후 배율 적용, 반올림).
- `js/draw/fullmodal_adventure.js`: `resolveEnemies()` 가 dmgMul/blkMul 을 전투까지 전달
  (이전에는 id·hp 만 넘겨 배율이 조용히 유실됐다).
- `combat/index.html`: 스크립트 캐시 스탬프 갱신.
- 미적용(보고서 §4 범위 밖): 방패 그렘린(GREMLINTSUNDERE) ROT 미구현 → 매 턴 IDLE 유지.

## 2026-12-22 마법약 아이콘 교체
- 원본: 사용자 제공 3×4 포션 시트(293×280, 남색 배경) → 12칸 자동 분할.
- 배경 제거: 최빈 배경색 기준 마스크 + 테두리 flood fill(내부 어두운 면 보존) +
  큰 구멍(도넛형)·내부 배경 유지 + 경계 페더 + 남색 스필 보정 → 256×256 RGBA.
- 배정: potion_rage←NO.0(붉은 액체) potion_calm←NO.1(푸른 teardrop)
  potion_laughing←NO.2(주황 버블) potion_shrinking←NO.4(하트형)
  potion_aging←NO.5(앰버 항아리) potion_sickly←NO.8(녹색 비커)
  calming_draught←NO.9(자주색 구형)
- `items.json`: 7종에 `icon` 필드 부여(규약 `item/<id>.png`, IMG_ROOT='assets/image/' 기준).
  기존 `sheetIndex` 는 폴백으로 남겨 둔다.
- 미사용 원본 칸 5개(NO.3·6·7·10·11)는 보류 — 아이템이 추가되면 재사용 가능.

## 2026-12-22 인벤토리 주문 브리핑 JSON화 + 지능 드래프트 (타 대화 마지막 답변 반영)
7개 파일 · 10개 패치 블록 적용.
- `js/draw/modal_inventory.js`: `syncSpellVars` 에서 `inv_spell_line`(spellLineOf 조합) 제거,
  `selectCell` 마법 분기를 JSON 트리거 위임으로 교체 — 습득 주문은 `inv_on_item_click`,
  미습득(`?`)은 `inv_locked_spell_click` 호출. `e.inf` 분기 삭제.
- `assets/json/script_item.json`: 전체 교체 (131 → 216 트리거). 주문 102종 고유 브리핑 포함.
  `inv_chk_cloth_stage_costume`/`inv_info_stage_costume` 도 이 판에 포함되어 유지.
- `js/draw/fullmodal_adventure.js`: `draftCount()`(지능 30=0, 45=1, 60=2, 75=3, 90+=4) ·
  `starterIds()` 추가, `buildParams()` 교체 — `codex: []`(고정 스타터), `pool`=스타터∪습득,
  `rewardPool`=미습득, `draft` 전달.
- `js/minigame/combat_mount.js`: iframe URL 에 `draft` 파라미터 추가.
- `combat/js/bridge.js`: 전체 교체 — `draft` 파싱, POOL 로 `ENG.SKILLS` 필터, 보상 풀 연동.
- `combat/js/scenes_main.js`: COMBAT_PARAMS 진입 블록 교체(Draft 선행 판정),
  RewardScene 복귀 2곳을 `window.__REGION_RUN ? 'RegionRun' : 'Map'` 로,
  파일 끝에 `DraftScene`(3지선다 · 1~4회) 추가 + `window.DraftScene` 노출.
- `combat/js/combatui.js`: `onVictory` 의 `if (direct)` 를 `Reward` 씬 경유로 교체 —
  지역 런 일반/엘리트 승리 시에도 카드 보상이 뜬다.

## 2026-12-22 주문 영구 해금 경로 제거 (rewardPool / __reward / grantReward)
주문 영구 습득은 본편 서점 구매·이벤트/수업 add_item 경로로만 남긴다.
- `js/draw/fullmodal_adventure.js`: `unlearnedPool` 계산 · `buildParams.rewardPool` · `grantReward()`
  및 `done()` 내 호출 제거. 승리 시 인벤토리에 주문이 공짜로 들어오던 경로 소멸.
- `js/minigame/combat_mount.js`: iframe URL 의 `reward` 파라미터 전달 제거.
- `combat/js/bridge.js`: `REWARD` 상수와 `CombatScene.onVictory` 후크(`window.__reward` 예약) 제거.
- `combat/js/combatui.js`: `combat_result` / `_report` 페이로드의 `reward` 키와 `__reward` 초기화 제거.
- `combat/index.html`: `COMBAT_PARAMS.rewardPool` 파싱 제거.
- 보존: `pool`(기본 세트 ∪ 습득 주문) → 모험 중 전투·상점 보상 및 지능 드래프트 풀로 계속 사용.

## 2026-12-22 전투 씬 슬더스 아트 복원 (도형 목업 회귀 수정)
- 원인: 12-22 모험 검은화면 대응으로 넣은 프리로드 게이트가 `mode === 'region'` 까지 건너뛰었다.
  지역 런 → Combat 진입 시 적/플레이어 텍스처(ASSETS 1,159장 중 enemies 170장 포함)가 없어
  `combatui.js` 의 `textures.exists()` 폴백(회색 사각형)으로 떨어졌다.
- 수정: `combat/js/scenes_main.js` — 스킵 조건을 `mode === 'adventure'`(지역 선택 화면, Graphics 전용)로 한정.
  `region`·`duel` 은 전 아트를 다시 로드한다.

## 2026-12-22 adv 슬라이드 리맵핑 (전수 감사표 232장 = 정본)
- [정정] 앞선 턴의 "재배치 14건 복사 + 21건 신규 생성"은 오진이었다. 에셋 부족이 아니라 map의 file 지목 오류였고,
  생성분 3장(불필요한 중복)은 폐기, 원본 232장을 `_bak/20261222_1947_slidemap/slide/`에서 전량 복원했다.
- 근거: `slide_remapping_table.md`(232장 전수 육안 감사). 정상 127 / 재배치 77 / 에셋없음 26 / 여분 27(+prop 2).
- 적용 방식: 이미지 무복사. `slideshows.json` `map[key].file`만 지목 변경(순수 치환, 출처 1:1 비중복).
  77행 전부 적용 — 확실 69 / 유력 3(sherbet→peeves_salute 등) / 불확실 5.
  포함: `ev_bless_ravenclaw` ← 맵 밖 `prop_ravenclaw_diadem.png` 구제(로웨나 래번클로의 지혜 서클릿).
- 결과: 230키 / 파일없음 0 / 동일 그림 중복지목 25건 — 전부 "에셋 없는 26키"가 남은 잔여(그림이 다른 키로
  옮겨간 빈 슬롯). 이 26키는 별도 확보 전까지 이웃 키와 같은 그림을 보여준다(목록은 감사표 §4).
- 백업: `_bak/20261222_1947_slidemap/`(PNG 232), `_bak/slideshows_before_remap.json`.
- 캐시: `combat/index.html` ?v= 스탬프 / `malfoy.html` BUILD_TAG 갱신.
## 2026-12-22 첫 플레이어 QA 지적 2건 수정
1) [치명] 퀴디치 "본편으로" → 게임 정지
   - 원인: `lastResult`가 `bootUI()` 지역변수인데 `global.QuidditchGame.lastResult` getter는 IIFE 스코프에서 참조 → ReferenceError로 finish() 중단.
   - 수정: `lastResult`를 IIFE 스코프로 승격. `finish(null)` = 중도 포기 경로 추가.
   - 탈출 경로: 라인업(선택) 화면에 `나가기` 버튼 신설, 결과창 "본편으로"는 시리즈 도중에도 즉시 종료.
     포기 시 결과는 그때까지의 전적으로 확정(0-0이면 패) 후 on_result 트리거 실행 → 이야기 정지 없음.
2) [표시] 퀴디치 카리나 능력치 3줄 겹침
   - 3줄 라벨 패널 삭제. 선수 카드와 동일한 4행(속도/체급/안정/기술)으로 환산 표기.
     환산식: 속도=58×move, 체급=45+sta×0.55, 안정=55×staMax, 기술=62×skill (move/staMax/skill = 실제 팀 보정 계수).
3) [치명] 모험 `?` 노드에서 이벤트가 안 뜨고 다음 노드로 넘어감
   - 원인: `combat/index.html`의 `COMBAT_PARAMS`가 `nodes`·`region` 쿼리를 파싱하지 않았다.
     → `region.js newRun()`의 evPool이 빈 배열 → 모든 EVENT 노드의 `eventId`가 null
     → `enter()`가 `if(!n.eventId){ busy=false; build(); }`로 즉시 복귀(=이벤트 없이 통과).
   - 수정: COMBAT_PARAMS에 `region`·`nodes` 파싱 추가. 파라미터는 이미 combat_mount가 보내고 있었다(수신 측 누락).
## 2026-12-22 23:35 QA 재테스트 반영 (9건)
1) [회귀 수정] 퀴디치 승리가 패로 기록되던 문제
   - 원인: 결과창 "본편으로"가 `finish(null)`(포기)을 넘겨 방금 끝난 경기 결과가 전적에서 빠졌다.
   - 수정: 결과창 1차 버튼은 `finish(lastResult.win>0)`로 실제 결과 전달. 시리즈 진행 중이면 라벨이
     "다음 경기 ▶"로 바뀌고, 별도 "시리즈 그만두기" 버튼을 노출(그때까지 전적만 반영하고 종료).
   - `countMatch()`/`counted` 플래그로 이중 집계 방지. `startMatch()`·`api.reset()`에서 `lastResult=null`
     (이전 경기/이전 시리즈 결과가 다음 포기 판정에 새는 것 차단). 3판 2선승 자동 진행 복구.
2) 전투 iframe 오른쪽 치우침 — `#game`의 flex 중앙 정렬 제거(Phaser autoCenter만 사용),
   `combat_mount` wrap을 `position:fixed`→`absolute`(host 박스 기준)로 변경.
3) 오프닝/이벤트 크롤 좌우 잘림 — `MAX_TEXT_W = SCENE_W-80`, 줄별 measureText 후 폰트 자동 축소.
4) 칩 버튼 텍스트 넘침 — dialog/text/long 3종 모두 폭 초과 시 폰트 축소.
5) 상점 판매 탭 빈 상태 안내문 추가("판매할 수 있는 귀중품이 없습니다." / "진열된 상품이 없습니다.").
6) 주문 아이콘 404 103건 — `iconImg`에 onerror 추적 + `iconFailed()`로 로드 실패 시 문자 기호 폴백
   (에셋 자체는 여전히 없음 → 표시만 정상화).
7) 무대의상 webm 8개 404 — CLOTHS에서 'b' 제외, `stage_costume`은 드레스 클립('d') 공유.
   ※ 전용 클립 확보 시 되돌릴 것.
8) favicon.ico 404 — `<link rel="icon" href="data:,">` 추가.
9) 오타 `광택값이` → `광택감이` (script_system.json).
## 2026-12-22 23:55 전투 승리 보상이 비어 있던 문제
- 증상: 승리 시 골드만 들어오고 코덱스/유물 보상 칸이 없다.
- 원인(복합):
  1) `RUN.codex`가 starterCodex 5종으로 초기화되고 `E.skillPool()`이 보유 카드를 제외한다.
  2) bridge 가 SKILLS 를 "starter ∪ 본편 습득 주문"으로 필터 → 신규 플레이어는 풀이 0장.
  3) RewardScene 폴백이 `ENG.SKILLS[5]` 하드코딩 → 필터 후 카드가 5장 이하라 undefined → opts 0개.
  4) 골드는 create() 첫 줄에서 자동 지급되므로 "골드만 획득"으로 보였다.
- 수정:
  · bridge: 필터 전 목록을 `ENG._ALL_SKILLS` 에 보존.
  · engine.skillPool: 1순위 습득 주문 → 고갈 시 전체 카드로 보충(런 내 한정, 본편 인벤토리 무변경).
  · RewardScene: `ENG.SKILLS[5]` 제거, 스킬→유물 순 안전망으로 옵션 최소 1개 보장.
  · 지역 '이벤트 노드' 전투도 보상 화면 경유 — `leaveReward()`가 선택 후 `region_fight_result` 통지.


## 2026-12-23 01:25 QA 검증 수정 (모험 ? 이벤트 · 퀴디치 시리즈 · 결투 클럽 토너먼트)
호스팅 20261222-2342 에서 누락돼 있던 13개 JS(23:35·23:55 패치분)를 함께 반영하고 아래를 수정.
1) 퀴디치 3판 2선승 — 2경기부터 결과창이 '본편으로'로 돌아가고 시리즈가 끝나지 않던 문제
   - `js/minigame/quidditch_mount.js` open(): `seriesInfo` 를 `api.reset()` **뒤에** 설정(open 직후 + loadCfg then 콜백의 reset 뒤). reset() 의 `seriesInfo = null` 이 방금 세운 값을 지우고 있었다.
   - `js/draw/fullmodal_quidditch.js` onMatch(): 다음 경기 openMatch 전에 `series.counted = false` 초기화 — 2경기부터 countMatch 가 즉시 false 를 돌려줘 전적이 쌓이지 않고 over 가 절대 true 가 되지 않던 문제.
2) 결투 클럽 토너먼트 진입(달력 `_month == 3` → dual_prepare_entry → duel_club_tourney)이 동작하지 않던 문제
   - `assets/json/script_system.json` sys_check_calendar_events: `_month == 3` 분기를 `all_fade_in` 뒤로 이동 — 뒤이어 실행되는 `set_idle` 이 방금 띄운 「16강 시작/나가겠다」 대화 버튼을 지워버리던 문제.
   - `duel_club_tourney`: 진입 시 `_tourney_active=1`, `_tourney_round=0`, `_hp_left=0` 을 직접 세움 — 달력 경로에는 토너먼트 상태가 없어 승리해도 일반 결투(duel_result_normal)로 처리되던 문제.
   - `duel_club_quit` 신설: 「나가겠다」가 `_tourney_active=0` 후 set_idle — 중도 이탈 후에도 active=1 로 남아 다음 결투가 토너먼트로 오인되던 문제.
3) 호스팅 2342 동기화: combat/js/{bridge,combatui,scenes_main}.js · js/minigame/{quidditch_mount,combat_mount}.js · js/draw/{modal_shop,draw_text_crawl,modal_inventory,fullmodal_quidditch,draw_stand}.js · js/chips/chip_button_{dialog,long,text}.js. (`combat/index.html` ?v= 스탬프 갱신, `malfoy.html` BUILD_TAG 20261223-0125)
- 검증(Playwright): 모험 지역 4종 evPool 전 이벤트(양쪽 선택지) 완주·전투 분기·보상 아이템·맵 복귀, 퀴디치 시리즈 2-0/2-1/중도 포기/단판/라인업 이탈, 토너먼트 달력 진입 4라운드 우승(지력·금화·유물)·패배·나가기. pageerror/console.error/404 0.
- 남은 참고: `adv_east_unicorn`·`adv_west_cat_sith`·`adv_west_sealed_wraith`·`adv_west_water_spirit` 4개 루트는 선행 아이템 플래그(`has_*`)를 1로 주는 경로가 데이터에 없어 항상 조용히 스킵됨(원 기획 확인 필요).


## 2026-12-23 02:16 전 엔딩(53종) 도달 가능화 — 검증·수정 (`74b0cf7`)
정적 분석에서 엔딩 조건 변수의 작성 지점이 없거나 문턱이 게임 내 최대치와 모순돼 도달 불가였던 **14종**(진로 01·02·12·13·14·15·24·29·43·45 / 인연 01·03·04·05)을 연결·복구하고, 라이브 GitHub Pages 에서 53종 실화면 검증을 완료했습니다. 상세 판정표는 `ENDING_QA_LOG.md`.
1) `dual_cup_wins` 미설정 → `duel_club_champion`(달력 3월 토너먼트 우승)에 `dual_cup_wins + 1` 추가.
2) 퀴디치 시즌 미연결 → `sys_check_calendar_events` 끝에 `_month==11 → quididch_r1`, `_month==2&&fired_quididch_r1 → quididch_r2`, `_month==6&&fired_quididch_r2 → quididch_r3` 추가(월 3 결투 클럽처럼 배열 끝 배치 — 뒤따르는 `set_idle`이 선택지 버튼을 지우지 않도록). `quididch_champ`에 `quididch_cup_wins + 1` 추가.
3) `ollivander_deck_upgrade` 미설정 → 지팡이 상점 `wand_polish_kit` 구매 시 `sys_shop_wand_upgrade` 실행(다이얼로그 토스트 + `ollivander_deck_upgrade=1`).
4) NPC 3단계 방문 사슬의 호감/인맥 문턱(60/90 등)이 1단계 지급(+10~15)만으로 도달 불가 → 단계별 지급량·문턱 정렬(prefect 10→30→60, captain 10→40→80, slughorn 15→40→70, official 15→50→85, minister 15→60→90, dumbledore 15→60→90). 3단계 방문은 기존 라우팅대로 매월 반복 가능 → `visit_slughorn_3_main` 반복으로 `net_ministry +10/월`(진로 12·29, 인연 04).
5) `peeves_meet_count` 미설정 → `sys_visit_peeves` 첫 액션에 `peeves_meet_count + 1` 추가(7/14/21회 문턱).
6) 율무도회 → `yule_ball_main`을 점수 심사 `yule_queen`으로 되돌리고, `sys_run_yule_ball_sequence` 끝에 `yule_kiss` 연결. `yule_dress`·`yule_partner`·`yule_kiss_main` 끝에 `wait_for_dialog_choice` 추가(선택지가 다음 단계로 덮이던 문제).
7) 고아 이벤트 연결 → `sys_check_special_milestones` 끝에 rival_cedric/hermione 1→2→3, `proposal_pureblood_suitor`(grade≥5·chm≥75) 추가. `proposal_pureblood_accept/reject`에 `fired_proposal_pureblood=1`, `proposal_pureblood_suitor`·`proposal_dragon_main`에 `wait_for_dialog_choice` 추가.
8) 가문 인맥 문턱 모순(초기 100인데 `<30` 요구) → 7월 `vacation_order`를 캘린더에 연결(선택 시 -5)하고 `ej_norm_2` 문턱을 `<100`으로 보정.
- 검증(Playwright, 로컬+라이브 `20261223-0216`): 엔딩 53종 전부 `ending_judge` 실화면 완주(career_ending_id·game_cleared·일러스트 슬라이드·대사·FIN) PASS, `console.error`/`pageerror`/4xx **0**. 자연 획득 루트 4종(퀴디치 3경기→컵 우승 `quididch_cup_wins=1` / 결투 클럽 챔피언 `dual_cup_wins=1` / 율무도회 `flag_clocktower=1`·`yule_queen_won=1` / 피브스 21회·덤블도어 15→60→90·지팡이 손질 구매)도 라이브에서 확인.
- 범위 밖 남은 고아 트리거 251종: `class_acc_*`(75), `job_*`(54), 구 `dual_*`(25), 퀴디치 동반 이벤트(18), rival 지니·팬시(12) 등.


## 2026-12-23 11:06 퀴디치 재경기 제거 · 기권(현재 3판 2선승제 패배) 처리
1) 결과 화면 `재경기`(`#againBtn`) 버튼·핸들러 완전 제거 — 결과 화면 버튼은 `본편으로`/`다음 경기 ▶` 와 (시리즈 진행 중) `기권` 두 개뿐.
2) 선수 배치 화면 `나가기`(`#exitSelBtn`) → `기권`, 경기 결과 화면 `시리즈 그만두기`(`#seriesQuitBtn`) → `기권`.
   - 두 버튼 모두 `finish('forfeit')` → `fullmodal_quidditch.onMatch('forfeit')`: **현재 진행 중인 3판 2선승제 매치업 1회만 기권 패배로 종료**한다. 이번 `series.losses` 를 2패(need)까지 채우고 `series = null`, `_quididch_result = 0`(패배)·`finish(false)`로 본편에 패배 1건만 돌려준다. 이미 이긴 판이 있어도 매치업 최종 결과는 패배(예: 1승 후 기권 → 1승 2패). 컵 시즌의 다른 라운드나 시즌 승점(`league_points`·`_qdcup_diff` 등)은 강제로 전패 처리하지 않는다.
   - 선수 배치 화면 `기권` 버튼 높이를 `경기 시작` 버튼과 동일한 60px 로 맞춤(`.ks-exit` 42px → 60px, 렌더 높이 둘 다 60px).
3) `malfoy.html` BUILD_TAG 20261223-1106, README 에 기권 동작 메모 추가.
- 검증(Playwright, 로컬): 결과 화면 재경기 없음, 배치 화면/결과 화면 `기권` → `_quididch_result=0`·시리즈 2패 종료(0-2·1-2 모두)·다음 경기 미오픈·본편 패배 분기 정상 진행, 정상 시리즈 2-0 승리·단판 승리 유지, 두 버튼 렌더 높이 60px 동일. console.error/pageerror/4xx 0.

## 2026-12-23 11:20 퀴디치 선수 최고 속도 제한 (골든 스니치 최고 속도 × 1.5)
1) `js/minigame/quidditch_core.js`: `SNITCH_SPEED_MIN=150`·`SNITCH_SPEED_RAND=120` 상수로 스니치 jink 속도(150~270 px/s, 60초 이후 감소·최소 ×0.5)를 분리하고 `SNITCH_MAX_SPEED = 270 px/s`, `PLAYER_SPEED_CAP = SNITCH_MAX_SPEED * 1.5 = 405 px/s` 를 정의.
2) 선수 속도 갱신 지점 전부에 벡터 크기 클램프(`clampPlayerSpeed`) 적용 — 블러저 피격 넉백(`hitPlayer`), 이동·가속·벽 반사(`stepPlayers`), 선수 간 충돌의 탄성 임펄스와 추가 bump boost 뒤. 질량(무게) 구분 없이 모든 선수에 동일한 405 px/s 상한 → 무거운 선수의 상한 운동에너지(½mv²)가 더 큼(의도된 설계).
3) 검증(Playwright, 코어 단독 + 실제 malfoy.html): 수정 전 실측은 최대 블러저 넉백 1531 px/s(경량 m=56)·다단 충돌 연쇄 21,279 px/s까지 폭주. 수정 후 블러저 최대 타격(760) 연속 피격·14명 군집 다단 충돌(1,500프레임·bump 173회)·자연 경기 5경기(12,014프레임)·인게임 2,105프레임에서 실측 최대 속력 405.000 px/s, 상한 초과 샘플 0. 스니치 실측 최고 267.88 px/s(이론 최대 270). console.error/pageerror/HTTP 4xx·5xx 0. `malfoy.html` BUILD_TAG 20261223-1120.


## 2026-12-23 13:45 올리밴더 유물 추가 · 슬더스 유물 위저딩월드화 · combat 경로 일원화
1) 올리밴더스 지팡이 상점(`sys_shop_enter_wand`)에 일반 유물 7종 추가 — 올리밴더의 방호 부적(방어도 5, 600G), 견습생의 손목 보호대(민첩 +1, 750G), 지팡이 심 조율기(힘 +1, 850G), 상처 치유 연고(전투 시작 체력 3 회복, 450G), 주문 연습 두루마리(첫 턴 드로우 +1, 550G), 온실 담쟁이 부적(가시 2, 550G), 단단한 참나무 심(방어도 3, 400G). `지팡이 손질 키트`(600G)는 그대로 유지(구매 시 `ollivander_deck_upgrade=1` → 진로 엔딩 24). 구매 확인 대사 `sys_shop_line_buy_*` 7종 추가.
2) 슬더스 유물 22종을 ID·효과 그대로 두고 표시 이름/설명/아이콘을 위저딩월드 유물로 전면 교체(BURNING_BLOOD=불사조의 눈물 … SLAVERSCOLLAR=용비늘 목걸이). `assets/json/items.json`·`js/combat/data.js`(STS.relics 22종만 유지)·`js/combat/engine.js`(RELIC_CURATED/RELIC_EXTRA 문구)·`js/combat/relicimg.js` 동기화. 영문 표기 스토리 유물 14종 한글 이름·설명, '?' 유물 8종 설명 보강. 새 아이콘 29종(리네임 22 + 상점 7) 256×256 투명 PNG 를 `assets/image/items/`에 반영, 구 STS 유물 아이콘(`combat/assets/image/relics/`) 삭제.
3) `combat/` 경로 일원화 — `combat/js/*` → `js/combat/*`(+`vendor/phaser.min.js` → `js/combat/vendor/`), `combat/data/*` → `assets/json/combat/*`, `combat/assets/image/*` → `assets/image/combat/*`. `combat/` 아래에는 `index.html` 만 남김. `combat/index.html`·`js/combat/*`·`js/data.js`·`js/draw/fullmodal_adventure.js` 상대경로 전수 갱신, `?v=20261223e`.
4) 전투 시작 시 방어도 유물 효과가 첫 턴 시작에서 0으로 지워지던 문제 수정(`startPlayerTurn` 첫 턴은 block 리셋 생략) — ANCHOR·HAPPY_FLOWER·SLAVERSCOLLAR·ART_OF_WAR 및 신규 방어 유물이 툴팁대로 동작.
- 검증(Playwright): 올리밴더 상점 9종 진열/구매(신규 유물 대사·코인 차감·인벤토리 반영), 지팡이 손질 키트 구매 → `ollivander_deck_upgrade=1`; 인벤토리 유물 탭 24칸 이름/아이콘; 모험 남부 진입 → 전투 1회(적/플레이어 아트·유물 바 21개 아이콘·효과 합산 block 24/str 3/dex 1/thorns 5/draw 6) → 승리 시 Reward 유물 보상·Chest 유물 표시; 결투 클럽 16강 1경기; 61종 유물 아이콘 200·404 0·console.error 0·pageerror 0.

## 2026-12-23 14:55 감사 리포트 10개 항목 일괄 수정 (+ 일정 배경/정산 반전, 변신 물약 복장 나이 오버라이드)
1) **선택지 대기 누락 + 인터프리터 자동 안전장치**: `add_dialog_button` 뒤 `wait_for_dialog_choice` 가 없던 트리거 78개 중 버튼 추가 전용 하위 트리거 3개(`yule_partner_add_harry/noble`, `adv_west_altar_add_smart`)를 제외한 75개에 명시적 `wait_for_dialog_choice` 추가. `js/interpreter.js` `pump()` 에 프레임 종료 시 `DrawDialog.buttons.length>0 && !waiting` 이면 `waiting = isFast() ? {kind:'choice',auto:true} : {kind:'choice'}` 를 거는 안전장치 추가(예외 3종 제외) — `yule_partner` 등 동적 서브 트리거 버튼 추가 패턴 보존.
2) **`run_foreach` 순차 실행 + `rest_mode==1` 가드**: `run_foreach` 가 역순으로 전 프레임을 스택에 밀어 넣던 것을 iterator 프레임(`kind:'foreach'`)으로 바꿔 한 원소씩 `callSub`. `class_*_day`/`work_*_day` 9종은 맨 앞에서 `rest_mode == 1` 이면 판정·피로 증가 없이 `sys_rest_day_pass3`(3× `sys_pass_one_day`)만 수행하는 래퍼로 분리(본체는 `*_day_norm`). 2월 28일 3텀(21~28일)이 9틱 중 2틱을 못 채워 수업료·일급이 누락되던 문제 수정 — `term_day_ticks` 도입, `sys_pass_one_day_feb`→`sys_inc_day_raw`→`sys_day_tick_effects`(일당 비용·일급·판정 효과 9회 보장), 2월 초과분은 `sys_feb_overflow_tick`(term_day_ticks<9 일 때만 틱).
3) **HUD 능력치/날짜 클릭 스택 보호**: `js/input.js` 에서 `hub-status`/`hub-date` 히트는 `!I.running && !I.waiting && L.visible.control` 인 완전 idle 상태에서만 허용. `js/draw/modal_status.js` `onClose`→`I.jump('ui_status_close')`, `selectHexIndex`→대기 중이면 무시 + `I.jump('status_hex_info')` 로 메인 스택을 날리지 않음.
4) **`set_idle` 서브 호출 가드 + 일정 배경/정산 반전 수정**: `idleGuardReason()` 에 `stack.length > 1` 이면서 상위 프레임에 의미 있는 작업이 남은 경우 `sub_call:<caller>` 가드 추가(달력 루프 `sys_check_calendar_events` 의 정리용 `set_idle` 은 `IDLE_REAL_CALLERS` 로 진짜 idle 허용). 가드된 `set_idle` 은 강제 검은 배경/홀드 타이머(`applyDarkIdle`/`holdDarkIdle`)를 적용하지 않고 모달·대화창·커스텀 버튼 정리만 수행. **`fullmodal_quidditch.js` `isSlideCutscene()` 이 월간 일정(`sys_month_execute` 실행 중)의 슬라이드(수업/알바/휴식/모험/정산)를 퀴디치 이벤트 컷신으로 오인해 배경을 black 으로 덮고 닫을 때 이전 배경(classroom/office/dorm)을 복원해 정산 화면이 뒤집히던 문제** 수정 — 일정 흐름 중에는 슬라이드 배경 위에 수업 배경을 그대로 두고, 정산은 `close_modal_slide → hide_dialog → hide_hub/hide_stand/hide_control → set_background black → set_title_card → all_fade_in → sys_term_settlement` 로 항상 검은 배경·깨끗한 UI. `sys_check_calendar_events` 는 `set_idle → all_fade_in` 뒤에 월간 이벤트를 실행하고 끝에 `set_idle` 정리(이벤트가 검은 화면 아래에서 진행되던 순서도 수정), `ending_router` 는 `all_fade_in` 후 졸업식 진입. `sys_month_execute` 시작에 `hide_control` 추가.
5) **사교 월간 횟수·피브스**: 실패 안내 `visit_locked_generic` 맨 앞에 `social_this_month = 0` 복구. 피브스는 전용 `visit_peeves_locked`(대사 후 `set_idle`, 월 횟수·`peeves_meet_count` 진행 유지). `sys_visit_peeves` 중복 증가는 기존 수정 유지.
6) **무전 유람·3텀·변신 물약 나이**: `vac_outing` 은 `_coin < 100` 이면 `vac_outing_free_run`(호숫가는 산책, `vac_outing_free_day` ×3: 일당 피로 -5/스트레스 -8·3일 진행, 코인/매력/호감도 없음)만 돌도록 분리. 변신 물약 복장 조건: `inv_age_chk_adult`/`inv_do_equip_cloth_adult` 는 `_potion_age == 'adult' || (_potion_age != 'child' && _age >= 14)`, `inv_age_chk_teen`/`inv_do_equip_cloth_teen` 은 `_potion_age == 'child' || (_potion_age != 'adult' && _age <= 13)` 로 오버라이드 최우선(`draw_stand.js` 표시 `ageCode()` 는 이미 `_potion_age` 우선).
7) **`fired_*`·오타·교차 점프·스텁 복구**: `karina_runaway`→`fired_karina_runaway=1`, `filch_detention_arrest` `net_dumbledore`→`fav_dumbledore / 3` + `fired_filch_detention_arrest=1`, `adv_west_water_spirit_keep`→`fired_adv_west_water_spirit=1`. `job_dorm_secret_stash`/`job_infirmary_emergency` 1회 보상 래퍼(`*_main` + fired 가드), `job_potions_rare_herb_end`/`job_infirmary_end` fired flag. 북/남 수배자 패배는 `adv_bounty_lose_check`(공통: `_chm>=65→adv_harry_rescue_common`, 아니면 `set_idle`)로 통일(`adv_east_banazard_lose_check` 는 위임). 스텁 복구: `ending_router→graduation`(fired_graduation 가드)→`ending_judge`, `semester_start→ev1_term_start_settlement`, `birthday_main→karina_birthday`(6월)/`harry_birthday`(7월), `job_potion_rare_herb→job_potions_rare_herb`, `visit_lucius_1/2`→`fired_visit_lucius_1/2=1`+`visit_lucius`, `class_acc_potion_explode/boggart_appear/transfig_goblet/broom_wild`·`job_common_harry_help`→ 각 실트리거 + `corridor_challenger_win/flee` `fired_corridor_random_challenger=1`·슬라이드 정리.
8) **엔딩 우선순위**: `partner_judge` 평가 순서 `01→07→03→04→02(_affection>=75)→05→08` 로 재배치(명시적·고난도 루트 우선). `ej_cat_*` 최고 분야 우선 비교는 HEAD 에 이미 구현되어 있음(변경 없음).
9) **스킵 버튼**: `sys_sched_confirm_no` 에 `hide_skip` 추가, `js/draw/ui_skip.js` `tick()` 중복 변수·비대칭 visible 정리(단 모달 조건 대칭). `fullmodal_adventure.js` 150ms 폴링은 전환 페이드 중 상태 동기화용이라 위험하게 손대지 않음.
- 검증: 정적(JSON 12종 파싱·트리거 1463개 참조 무결성·`fired_*` 짝·`add_dialog_button` 누락 0·파트너 순서) 오류 0, 경고 0. Playwright 74개+15개 시나리오 전부 PASS — 선택지 대기/자동 가드/`yule_partner`, `run_foreach` 순서·강제 휴식(`rest_mode`, 9틱, 피로 8), 2월 3텀 수업료 4820G·일급 1225G, HUD 클릭 스택 유지, `sys_sched_confirm_no` skip 0, 사교 실패 `social_this_month=0`·피브스 유지, `karina_runaway`/`filch`/`dark_broker`/`adv_west_water_spirit`/`job_dorm_secret_stash`/`job_infirmary`/`corridor` 1회성, `ending_router→graduation→ending_judge`(career 19), `partner_judge` 우선순위 6케이스, 변신 물약 6+2케이스, 일정 중 무료 유람, 스텁 6종, 일정 슬라이드 배경(classroom/office/dorm) + 정산(검은 배경·허브/스탠드/콘솔/모달/타이틀 off, 스크린샷 3장) 및 일정 중 랜덤 이벤트(희귀 약초 선택지) 후 3텀 정산 스냅샷 모두 black·clean. console.error 0·pageerror 0·HTTP 4xx/5xx 0. `malfoy.html` BUILD_TAG 20261223-1455.


## 2026-12-23 15:40 UX·연출 7개 항목 일괄 개선 + 피로도 3단계 계단
1) **무언 보상 해소 · `*_card` 실효화 · 유령 패시브**: `class_promo_*` 20종·`bress_of_*` 16종(script_part3/part2)·긍정 `visit_*` 보상 34종에 결과 요약 `toast` 추가(예: "【마법학 중급 수료】 마법 +5 · 지능 +3 · 신규 주문 「스투페파이」", "【방문 보상】 지능 +10 · 카리스마 +5"). `items.json` `*_card` 20종의 빈 `modifiers`를 티어별 `magic`(+1~+4)로 채워 장착 시 보정이 작동하게 함(전투 `cards.json`과 같은 id 인 7종은 기존처럼 전투에서도 사용 가능). `yule_queen`의 `yule_score` 식에 `+ (etiquette_yule_bonus || 0)` 연결(예법 중급 승급 보너스 +15가 실제 당선 판정에 반영).
2) **일정 암전 원인 A·B (정산 검은 배경 유지)**: `sys_exec_adv_south/east/north/west/forest`에 각각 `set_background`(forest_south/forest_east/ruins_north/dungeon_west/forest) + `all_fade_in` + 출발 대사 한 줄을 넣어 10일 경과 대기(1.5초)를 배경 위에서 진행. `adv_forest`의 배경 키 오타 `'victory'`→`'forest'`. `js/interpreter.js` fade-in(`all_fade_in` 등 `to===0`)은 `DrawBackground.isLoaded()`/`DrawSlideshow.isReady()`가 false면 최대 500ms 기다렸다 시작(`waiting.kind='fade_img'`) — 첫 진입 암전·팝인 완화(`draw_background.isLoaded`, `draw_slideshow.isReady` 추가).
3) **`slideshows.json` 일러스트 매핑**: 재배치표(`slide_remapping_proposal.json`) 77건(high 69·medium 3·low 5 + `prop_ravenclaw_diadem.png` 구제 1)은 이미 `slideshows.json`에 반영되어 있음을 전수 검증(파일 100% 존재·내용 일치). 전용 일러스트가 실제로 없는 26개 키(`ev_visit_mcgonagall_tea/question/passcode`, `ev_visit_ministry_official`, `ev_visit_fail_madness`, `ev_promo_astronomy_master`, `ev_promo_etiquette_master`, `ev_acc_cauldron_unstable/protego_ok/boom_soot`, `ev_job_whisper_book/kitchen_elves/dorm_stash/tentacula_attack/owlery_tame/pub_drunkard/zonko_fireworks/wraith_knight/borgin_necklace`, `ev_adv_pixie_chest/bowtruckle/moonherb_hill/redcap_stud/bounty_banista/erised_blush`, `ev_season_heatwave`)는 다른 이벤트 그림을 중복 표시하던 항목이므로 `slideshows.json` 맵에서 제거(207키·누락 파일 0·중복 0). `js/interpreter.js`의 `set_slide`는 맵에 없는 키를 무시하고 열려 있던 슬라이드 모달을 닫으며 `open_modal_slide`는 유효한 장면이 없으면 모달을 열지 않음 → 해당 28개 트리거는 배경+스탠딩+대사 라이브 연출로 진행(4개 `visit_*` 트리거의 `hide_stand`→`show_stand`).
4) **대사 템포·`vac_rest_days`**: `vac_rest_days` 첫 줄의 잘못된 `hide_dialog` 삭제(휴식 대사가 보이도록). `script_class.json`의 `wait 1` 40곳을 `1.8`로, 수업/알바 수료 `toast` 뒤에 `wait 1.2` 추가(class 5·work 4). `class_potion_day_fail`의 복붙 대사 "지팡이부터 고쳐 쥐고…" → "가마솥 불부터 고르게 맞추고, 시작해 볼까."로 교정.
5) **NPC 초상화(Mug)**: 결투 클럽 진행요원(`duel_club_r16/r8/r4/rf/champion/defeat/tourney/victory`)의 `karina_neutral/smile` → `official_01`. `config.json`의 `noble_suitor_01`(draco_01.png — 근친 청혼 오해)·`tutor_01`/`prof_manner`(official_01)·`trelawney_01`(pomfrey_01)·`babbling_01`/`sinistra_01`(pince_01) 6종을 `null`로 정리(`ChipDialogBox.drawMug`는 `entry==null`이면 머그샷을 비워 둠 — 렌더 오류 없음). `npc_librarian`(핀스 부인)=pince_01, `npc_clerk`=official_01은 화자와 맞아 유지.
6) **상점 가격/효과/착용나이 표시 + 영문 아이템 한글화**: `js/draw/modal_shop.js` `selectCell`에서 아이템 메타로 `_shop_selected_spec` 생성(`[가격 950 G · 효과: 마법 +4]`, `[가격 1600 G · 효과: 매력 +7 · 14세 이상 착용]`, 판매 시 `판매가`), `sys_shop_brief_buy/sell`이 `shop_line + '\n' + _shop_selected_spec`로 대사 끝에 자동 부착. `items.json`의 `venom flask`→`맹독 플라스크`, `weasley swamp firework`→`위즐리 늪지 폭죽`(다른 영문 소문자 이름 0건).
7) **시간선·복장 덮어쓰기·타이틀 카드**: 이벤트 연출용 `_cloth='uniform'` 덮어쓰기(`graduation`, `quididch_r1~3`, `yule_partner`, `class_promo_flying_mid/master`, `class_acc_wild_broom`, `rival_ginny_1_main/_2`)를 임시 오버라이드 `_temp_cloth`로 전환(`draw_stand.currentCloth()`가 `_temp_cloth` 우선, `set_idle`에서 자동 해제, `init_new_game`에서 초기화) — 원래 옷과 장착 보정 유지. `sys_month_execute`에서 `TERM 1/2/3 END` 타이틀 카드 3개 제거(START 3개+`next_month`만 유지). 월중·월말 캘린더 이벤트(율무도회 12월, 결투 대회 10월, 퀴디치 11/2/6월, 국가시험 5월)를 새 `sys_month_end_events`(→`_go`)로 옮겨 `sys_advance_calendar`(다음 달 1일) **직전** 그 달 마지막 텀 종료 후 실행 — 월초 이벤트(9월 입학·6/7월 생일·7월 방학·특수 마일스톤)는 `sys_check_calendar_events`에 유지. `IDLE_REAL_CALLERS`에 `sys_month_end_events(_go)` 추가.
8) **피로도 3단계 계단(추가 지시 A안)**: `sys_inc_day_raw`의 `_fatigue >= 60 → sys_enter_rest_mode` 자동 전환 제거(60~84는 일정 변경 없이 기존 성공률 페널티만). `sys_term_settlement` 끝에 `60 <= _fatigue < 85`면 `sys_settle_warn_fatigue` — 도비가 "아가씨 눈 밑이 퀭해요! … (현재 피로도 N)" 경고. `sys_post_term_sub_events`: `_fatigue >= 95` → `fatigue_hospitalization`(배경 `classroom`→`infirmary`, 치료비 200 G 차감 대사·토스트, `sys_force_rest_terms` 호출) / `85 <= _fatigue && _term < 3` → `harry_forced_rest_care`(끝에 `sys_force_rest_terms`+안내 토스트) / 그 외 `sys_post_term_check_promo`.
- 검증: 정적(기존 `verify_static.py` 오류 0·경고 0, JSON 12종+slideshows 207키 파일 100%), Playwright 신규 47개 시나리오 전부 PASS(상점 spec 4, 슬라이드 가드 4, fade 이미지 대기 4, `vac_rest_days` 2, 보상 토스트 3, `etiquette_yule_bonus` 1, mug 3, 모험 배경 5, 월말 이벤트 4, 피로도 계단 10, `_temp_cloth` 2, 빠른 한 달 진행·END 카드 미노출, console.error 0·pageerror 0·HTTP 4xx/5xx 0). 기존 회귀 74개 중 70 PASS(실패 4개는 폐지된 `rest_mode` 자동 전환을 기대하던 구 테스트), 추가 15/15 PASS. `malfoy.html` BUILD_TAG 20261223-1540.


## 2026-12-23 15:44 트리거 아키텍처 1·2·3단계 (린터 · DSL · 3단 에디터)
1) **1단계 정적 검증기 `tools/lint_triggers.js`**: `assets/json/script_*.json` 12개(+items/slideshows/backgrounds/config) 전수 검사 — 중복 `trigger.id`, 깨진 참조(`run`/`run_if`/`run_foreach`/`add_*_button`/`btn_trig`, 변수 간접 참조 해석, 중첩 `choice.then`·`if` 포함), `add_dialog_button` 뒤 `wait_for_dialog_choice` 누락(버튼 추가 전용 서브트리거 3종 예외 분리), 에셋 참조(`set_slide`/`set_background`/`mug`/`add_item`), 고아 트리거(진입점 화이트리스트: root `opening`/`set_idle` + JS 29 + config 33), 변수 비대칭(`fired_*` 읽기만/쓰기만, 일반 변수 읽기만/쓰기만). `node tools/lint_triggers.js [--json|--list|--quiet|--root <dir>]`, 치명 오류 시 exit 1. 현재 결과 치명 오류 0 (슬라이드 키 없음 28건은 전용 일러스트 제거 키의 라이브 연출 폴백 — 경고 분류, 고아 78건은 기존 방치분).
2) **2단계 DSL 확장·스크립트 다이어트 (하위 호환 100%)**:
   - `js/data.js` `loadMasters()`: 중복 trigger.id 는 덮어쓰지 않고 첫 정의 유지 + 콘솔 에러 + 화면 상단 경고 배너(`#dupTriggerBanner`). `triggerDef`/`triggerSource`/`applyDraft`(에디터 라이브 프리뷰용) 노출.
   - `items.json` 대사 이관: 인벤토리 품평 `karinaCommentInv`(106)+인피니툼 `karinaCommentInvInf`(30)+`karinaModeInv`(5), 상점 `karinaCommentBuy`(67)·`karinaCommentSell`(14)·`karinaMugBuy`/`karinaMugSell`. `script_item.json` 228→57개(인벤 `inv_info_*`/`inv_sp_*`/`inv_chk_*` 171개 제거, `inv_resolve_item_info` 는 새 `resolve_item_info` 명령 한 줄로), `script_system.json` 453→332개(`sys_shop_line_buy/sell_*` 82개 제거·`sys_shop_brief_buy/sell` 은 `item_comment` 한 줄, `sys_sb_*` 38개 제거·`sys_settle_brief_gold/stats` 는 JS 헬퍼 `formatSettleGold`/`formatSettleStats` 호출 한 줄).
   - `js/interpreter.js`: 고수준 매크로 명령 `scene_start`, `scene_end`(모달/대화 정리·표정/복장 복구·fired 마킹·set_idle), `say`(대화+터치 대기 원자화), `choice`(옵션 `when`/`text`/`then`·`trigger_id` 인라인 실행 — `wait_for_dialog_choice` 누락 불가능), `grant_reward`(스탯/아이템/토스트 통합), 인라인 `if`(`cond`/`then`/`else`), 트리거 루트 `once`/`when` 판정. `sys_settle_brief_gold/stats` 문자열은 기존 트리거 체인과 문자 단위 동일(5개 시나리오×2종 비교 PASS).
   - 대표 이벤트 2종 시범 변환: `class_promo_charms_mid`(18→4 액션, `once`/`when`, 라우터는 `run` 한 줄로 위임 — 기존 토스트 문구 그대로), `class_acc_cauldron_boom`(13→3 블록 `scene_start`/`say`/`choice`+인라인 `if`, 하위 5트리거 제거, `scene_end` `fired` 지정).
   - (스티어링) 상점 대사 `shop_line + '\n' + _shop_selected_spec` 의 이중 이스케이프로 리터럴 `\n` 이 출력되던 것 → 실제 줄바꿈으로 교정. 실크드레스 구매 대사 "이 결이면" → "이 정도면".
3) **3단계 브라우저 에디터 `tools/editor.html`** (단일 파일, 백엔드 없음): 좌측 트리거 목록(파일 필터·검색·린트/고아 배지·변수 역참조 R/W), 중앙 상단 경량 SVG 플로우차트(노드 클릭 이동), 중앙 하단 블록형 액션 에디터(↑↓⧉✕, 명령 전환, 배경/슬라이드/초상화/아이콘 드롭다운+썸네일, `say`/`choice`/`grant_reward`/`if` 폼, 원본 JSON 토글), 우측 `../malfoy.html` 라이브 iframe 프리뷰(편집 내용 즉시 반영 `applyDraft`·임시 스탯·현재 트리거 즉시 실행). 저장: File System Access API 폴더 열기·저장 + `<input type=file>`/JSON 다운로드 폴백, HTTP 로 열면 "저장소에서 불러오기" 자동.
- 검증: `node tools/lint_triggers.js` 치명 오류 0(트리거 1467→1170, script JSON 912,592→794,358B −13.0%, items 포함 전체 JSON −71,816B). Playwright 67개 시나리오 PASS(인벤 댓글/모드 15, 상점 대사 8+줄바꿈/오타 1, 정산 구 트리거 체인 vs JS 헬퍼 문자열 동일 10+시퀀스 1, `class_promo_charms_mid` 6, `class_acc_cauldron_boom` choice/if 4, 합성 DSL 4, 중복 ID 배너 2, 에디터 15) — 본 게임·에디터 모두 console.error 0·pageerror 0·HTTP 4xx/5xx 0. 스크린샷: `work/trigger_arch_20261223/shots/` (`editor_promo.png`, `editor_preview.png`, `game_cauldron_choice.png`, `game_shop_newline.png`). `malfoy.html` BUILD_TAG 20261223-1544.

## 2026-12-23 21:10 카본 감사 10건 + QA 고아 트리거 일괄 수정
1) **전투 턴1→턴2 교착 (CRITICAL)**: `js/combat/bridge.js` `startPlayerTurn` 래퍼 끝의 중복 `this.scene.render()` 제거 — 소환 트윈 도중 `tileRoot` 가 파괴돼 `busy=true` 로 고착되던 원인. catsith 첫 턴 추가 드로우는 `origTurn` 진입 전 `this.bonusDraw` 에 합산해 한 번의 render 로 처리(추가 드로우가 있고 `!busy` 일 때만 render). `js/combat/combatui.js` 에 파괴되지 않는 `fxRoot`(depth 8600) 컨테이너를 추가해 `summonTile` 카드/그림자와 `fireAt` 고스트를 옮김(착지 시 연출 타일 제거). `onEndTurn()` 은 `this.time.delayedCall(0, …)` 로 지연해 pointerup 중 `uiRoot` 동기 파괴 방지. `js/combat/combat.js` 에 `_sceneAlive()` 가드 추가 — `EFX.wait`(setTimeout) 후 씬이 내려졌으면 턴 진행 중단(`effects.js` 주석 명시).
2) **스네이프→덤블도어→진엔딩 교착 (CRITICAL)**: `sys_social_snape_btn` 이 다음 단계 조건(`eval_magic>=100` / `fav_snape>=50` / `fav_snape>=90 && eval_magic>=300`)이 안 되면 `sys_social_snape` 로 폴백(`sys_social_snape_btn_chk` 신규). `visit_dumbledore_2_norm`/`3_norm`, `visit_minister_2`/`3` 의 실패 분기(`visit_locked_generic`)도 각각 `sys_social_dumbledore_repeat` / `sys_social_minister_repeat` 로 폴백. `visit_snape_2_main` 에 `fav_snape +35` 추가 및 도비 보상 줄 `「섹툼셈프라」 획득 · 스네이프 교수 호감도 +35 · 기숙사 보온 마법 부여`. `visit_locked_generic` 의 `social_this_month=0` 유지.
3) **라이벌 2단계 월간 무한 루프 (HIGH)**: `sys_check_special_milestones` 의 cedric/ginny/pansy 2단계 조건에 `fired_rival_*_2_year != _year` 추가, `rival_cedric_2`/`rival_ginny_2`/`rival_pansy_2` 첫 액션에서 `fired_rival_*_2_year = _year` 기록(학년도당 1회).
4) **`*_card` 이벤트 주문 13종 전투 미등록 (HIGH)**: `items.json` 20종 중 cards.json 미등록 13종(`corruption_curse_card`, `champions_strike_card`, `sectumsempra_card`, `insight_of_wisdom_card`, `serpent_whisper_card`, `expelliarmus_card`, `stupefy_card`, `accio_arcane_card`, `object_transfig_card`, `animagus_sense_card`, `devils_snare_card`, `chant_of_abyss_card`, `hallucination_curse_card`)을 아이템 표기 심볼·티어·계열에 맞춰 등록하고 `tooltips.json` 동기화(총 103장). `fullmodal_adventure.js` `combatSpells()` 는 이미 cards.json 교집합으로 등록 `*_card` 를 포함(주석 갱신).
5) **`work_bar` 변신 물약 만료 우회 (HIGH)**: `sys_month_execute` 첫 줄의 중복 `sys_potion_expire` 호출 제거(만료 단일 진실 = `sys_advance_calendar`). `sys_exec_work_bar` 에서 직전에 `_potion_month != 0 && _potion_month != _month` 면 만료 후 `(성인/14세+) && _cloth=='stage_costume'` 재검증 → 미달 시 `sys_exec_work_bar_deny`(도비 안내)로 차단, 통과 시 `sys_exec_work_bar_go`.
6) **일정 실행 중 HUD 능력치 클릭 스택 보호 (MEDIUM)**: `js/input.js` `hub-status`/`hub-date` onUp 핸들러에도 `I.running || I.waiting || !L.isVisible('control')` 가드. `js/draw/modal_status.js` `selectHexIndex` 도 `I.running` 이면 무시.
7) **미사용 변수 배선 (MEDIUM)**: `ev1_term_start_settlement` 가 `stipend_cut`(가문 지원금 500→250 G)과 `minister_stipend_bonus`(+300 G)를 반영해 `tmp_stipend_total` 계산·`_coin` 지급, 도비 보상 줄에 정확한 금액·감액/장관 활동비 문구(`ev1_stipend_cut_note`, `ev1_minister_stipend_note`). `delinquent_debuff_months` 는 월초 `sys_check_calendar_events`→`sys_delinquent_month_dec`(1 감소, 0 이면 `sys_delinquent_cleared` 토스트)와 수업 5종 `class_mult` 성공률 −1.5 로 연결. `flying_speed_mid_buff` 는 `quidditch_core.js` `computeBuff()` 에서 팀 이동속도 +N% 로 연결. **(미연결·설계 메모) `potion_slot_expanded`(인벤토리 약 슬롯 확장), `free_greater_potion_passive`(탐험 특제 포션), `wronski_feint_unlocked`(퀴디치 스니치 급강하 특수기), `quid_scout_buff`(주장 전력 분석 보너스)** 는 인벤토리 슬롯 UI·탐험 소비 아이템·퀴디치 AI 기믹에 각각 손대야 해서 이번 범위에서는 밸런스 훼손 없이 보류(변수 설정만 유지).
8) **`tutorial_start` 버튼 대기 (MEDIUM)**: 커스텀 예/아니오(`add_sys_button`) 뒤의 `wait_for_dialog_touch` 제거(대화 본문 터치로 넘어가지 않음, `sys_talk_open_menu` 패턴과 동일).
9) **색상 강조·따옴표·NG+ 라벨 (MINOR)**: `status_hex_0..5` 대사 문자열 바깥 작은따옴표 제거. `js/draw/draw_dialog.js` 능력치 정규식에 `평가`·복합 수식어(예: `스네이프 교수 호감도 +15`, `기숙사 인맥 +3`) 포함, 비-마법 아이템(유물/귀중품/복식) `「...」` 와 `성물/유물/아이템 「...」` 문맥을 금색 `#ffd24d` 로 추가(마법 `#5ee67d`, 능력치 `#4de0d6` 유지). `DrawDialog.visibleColors` 디버그 게터 추가. `script_part7.json` NG+ 버튼 라벨 `새로운 시간선 시작 (2회차 인계)`→`(회차 인계)`.
10) **연출·랜덤 이벤트 정리 (MINOR)**: `harry_forced_rest_care_short` 에 `set_slide: ev_harry_nursing_care` 추가. `sys_exec_adv_forest` 에 `all_fade_out black` 추가. `sys_dispatch_term_random_event` 의 `adv_forest`→`adv_east`, `adv_duel`→`adv_arena` 조건 갱신.
11) **QA 고아 트리거 정리**: 미참조 `adv_south_banista_win`, `adv_north_castille_win` 제거(DrawStand WebM 메타데이터 경고는 미변경).
- 검증: `node --check` 수정 JS 8종 통과, JSON 9종 파싱 OK, `node tools/lint_triggers.js` 치명 오류 0(고아 78→76). Playwright 29/29 PASS(`carbon_fix_20261223/test_carbon_fix.py`: 색상 강조 6, HUD/육각 클릭 가드 4, 스네이프 폴백 7, tutorial_start 2, 스크린샷 1, 전투 턴1→2·신규 카드 20종 등록/발동 8) + 추가 14항목(`test_extra.py`: 정산 지원금 2, work_bar 만료 차단 1, delinquent 2, 정적 9). 전투·본편 console.error 0·pageerror 0·HTTP≥400 0. 스크린샷 `/workspace/work/carbon_fix_verify.png`. `malfoy.html` BUILD_TAG 20261223-2110.


## 2026-12-23 22:50 930d059 플레이테스트 버그 7건 수정 (B1~B3 · A1~A3 · A6)
1) **B1 [치명] 토너먼트·투기장 도중 재접속 → 「이어하기」 검은 화면 소프트락**: `script_system.json` `mainmenu_continue` 맨 앞에서 잔여 전투 플래그 `_tourney_active=0`·`_arena_active=0`·`_tourney_round=0` 을 정리한 뒤 `set_idle` 을 실행한다. 세이브에 `_tourney_active=1` 이 남아 `js/interpreter.js` `idleGuardReason()` 이 `set_idle` 을 `'tourney'` 로 가드하던 문제를 해소한다. `idleGuardReason()` 은 손대지 않았으므로 진행 중 토너먼트·투기장의 세션 내 가드는 그대로 동작한다(검증: `_tourney_active=1` 에서 `set_idle` → `guardLog.reason='tourney'`).
2) **B2 능력치 상세 모달 보조 스탯 4개 라벨 누락**: `js/draw/modal_status.js` 의 AUX 바 루프에서 아이콘 배지와 바 사이에 `config.statsMeta.aux[].label` (`호감도`·`스트레스`·`피로도`·`광기`)을 21px bold·우측 정렬(`BAR_X - 16`, 색 `rgba(222,235,224,0.92)`)로 그린다. 최장 라벨 `스트레스` 76px(가용 폭 103px) — 아이콘·눈금·수치와 겹침 0.
3) **B3 튜토리얼 5단계 옛 규칙 문구 + 깨진 배경 이미지**: `sys_menu_brief` 5단계 대사를 현행 피로도 3단계 규칙(`60~84 경고·성공률 저하 / 85 이상 남은 일정 강제 휴식 / 95 이상 병동 입원`)으로 교체(대사창 4줄 이내 유지). `assets/image/background/tutorial_5.png` 를 B2 수정된 능력치 상세 모달의 신규 캡처로 교체(1080×1920, 기존 tutorial_1~4 와 동일한 헤더+1080×1080 스크린샷 레이아웃).
4) **A1 상점 탭 전환 시 이전 아이템 브리핑 잔존**: `js/draw/modal_shop.js` `setTab()` 에서 `_shop_mode` 갱신·`_shop_selected_item=''`·`_shop_selected_price=0` 으로 선택 상태를 비우고 새 트리거 `sys_shop_tab_switch`(→`sys_shop_tab_buy` / `sys_shop_tab_sell`)를 호출해 탭 안내 대사로 교체한 뒤 `sys_shop_idle_buttons`(가게 나가기)를 다시 붙인다.
5) **A2·A3 패널티 대사가 `【보상】` 으로 표기**: `script_*.json` 전수 스캔에서 긍정 보상이 하나도 없는 패널티 전용 `【보상】` 대사 40건(켈피 `체력 -20`, 퀴디치컵 기권 `스트레스 +10/+15` 포함)을 `【변동】` 으로 변경. 숫자·부호와 `draw_dialog.js` 색 강조(능력치 청록·골드 금색)는 그대로 유지(검증: `#4de0d6`/`#ffd24d`).
6) **A6 의상 착용 문구**: `script_item.json` `inv_cloth_already_equipped` → `"이미 착용 중인 의상이야. 다른 의상을 선택하면 갈아입을 수 있어."`
- 검증: `node --check` 수정 JS 2종 통과, JSON 12종 파싱 OK, `node tools/lint_triggers.js` 치명 오류 0(트리거 1249). Playwright PASS — B1(토너먼트 세이브 `_tourney_active=1` 로드→이어하기→idle dorm·HUD·콘솔 정상, 허브 클릭으로 능력치 모달 열림, guardLog 0 / 세션 내 가드 유지), B2(라벨 4종 렌더·겹침 0, 스크린샷 `/workspace/work/fix_b2_status_modal.png`), B3(5단계 새 문구 4줄 + 깨끗한 `tutorial_5` 이미지, 스크린샷 `/workspace/work/fix_b3_tutorial_5.png`), A1(구매 아이템 브리핑→판매 탭 전환 시 이전 문구 제거·탭 안내 표시·`_shop_selected_item=''`·가게 나가기만 표시), A2/A3/A6 문구 확인. console.error 0·pageerror 0·HTTP≥400 0. `malfoy.html` BUILD_TAG 20261223-2250.


## 2026-12-24 00:41 2차 사람 플레이테스트 버그 6건 수정 (투기장 페이드 소프트락 · 특전 겹침 등)
1) **투기장 진입 검은 화면 소프트락 [치명]**: `script_system.json` `arena_tourney` 의 `set_background: knockturn_alley` 바로 뒤·첫 대사 전에 `all_fade_in black` 추가 — `sys_exec_adv_arena` 의 `all_fade_out` 으로 `filters.all.alpha=1` 이 남아 `wait_for_dialog_touch` 에서 `blockedByFade()` 가 모든 터치를 막던 문제 해소. 페이드인 완료(600ms) 뒤 진행자 대사가 정상 표시되고 클릭이 먹는다.
2) **특전 화면 안내문 ↔ `메인으로` 버튼 겹침**: `js/draw/modal_mainmenu.js` — 엔딩 목록 뷰포트 `LIST_Y 176 / LIST_H 396`(176~572), 2회차 패널 `py 578 / ph 150`(578~728), `2회차 인계로 시작` 버튼 `y 746 / h 92`(746~838), 잠금 안내문 `BONUS_NOTICE_Y 864`(18px, 855~873), `메인으로` 버튼 `y 898 / h 86`(898~984). 안내문 위 17px·아래 25px, 버튼 아래 프레임 내곽까지 24px. 해금 상태는 두 버튼 사이 60px.
3) **투기장/결투 클럽 토너먼트 전투 HUD `층 X/15` 숨김**: `js/combat/ui.js` `topBar` — `COMBAT_PARAMS.mode` 가 `arena` 또는 `duel_tourney` 면 층 라벨을 그리지 않는다. `js/draw/fullmodal_adventure.js` `buildParams` 의 `mode` 를 결투 클럽 토너먼트(`inTourney() && !arena`)에서 `'duel_tourney'` 로 구분(일반 결투 `'duel'`, 지역 런 `'region'` 유지). 그 외 전투는 기존대로 층 표시.
4) **병동 입원 문구 범위 일치**: `script_part6.json` `fatigue_hospitalization` — 폼프리 부인 "열흘간 절대 안정입니다!" → "이번 달이 끝날 때까지 절대 안정입니다!", 도비 `hosp_fee_text` 끝 "…이번 달 남은 일정은 병동에서 안정을 취해야 해요.", `hosp_toast_text` "…이번 달 남은 일정이 기숙사 휴식으로 변경됩니다." — `sys_force_rest_terms` 가 T1 이면 T2·T3(20일), T2 면 T3(10일)까지 이번 달 남은 텀 전부를 휴식으로 바꾸는 실제 동작과 일치.
5) **상점 탭 전환 시 `_shop_selected_spec` 초기화**: `js/draw/modal_shop.js` `setTab()` 에 `D.setSystemVar('_shop_selected_spec', '')` 추가.
6) **튜토리얼 5단계 3줄 맞춤**: `script_system.json` `sys_menu_brief` 5단계 대사 → "피로도 60~84는 경고·성공률 저하, 85 이상은 강제 휴식, 95 이상은 병동 입원이에요! 스트레스와 피로도, 광기를 잘 챙기고 카드 아래에서 다음 일정도 확인하세요." (95자, 30px 본문 728px 기준 3줄 [712/724/575px], 대사창 하단 여백 50px — 이전 4줄 3px).
- 검증: `node --check` 수정 JS 4종 통과, JSON 2종 파싱 OK, `node tools/lint_triggers.js` 치명 오류 0(트리거 1249·경고 235). Playwright PASS — 투기장 실제 UI 경로: 대사창 보임(fade 0, black-stall 0회) → `16강 시작`/`나가겠다` → `전장으로` → 전투 iframe(mode=arena), HUD 에 `층`/`/15` 텍스트 없음(스크린샷 `/workspace/work/r2fix_arena_visible.png`, `r2fix_arena_hud.png`), 결투 클럽 토너먼트 iframe mode=duel_tourney 에서도 층 라벨 없음, 특전 잠금/해금 레이아웃 겹침 0(`/workspace/work/r2fix_bonus_locked.png`, gap 위 17px·아래 25px), 튜토리얼 5단계 3줄·하단 여백 50px(`/workspace/work/r2fix_tutorial5.png`), 상점 판매 탭 전환 후 `_shop_selected_item=''`·`_shop_selected_price=0`·`_shop_selected_spec=''`, 입원 대사/토스트 문구. 본편·전투 iframe console.error 0·pageerror 0·HTTP≥400 0. `malfoy.html` BUILD_TAG 20261224-0041.


## 2026-12-24 01:16 switch DSL 리팩터(wait_for_text_button / wait_for_dialog_button + switch) · 전체 스크립트 병합 · 등가성 검증 · 1버튼 획득 선택지
1) **엔진 DSL 추가 (`js/interpreter.js`, `js/input.js`, `js/layers.js`)**:
   - **`wait_for_text_button`**: 하단 3×2 텍스트 버튼 그리드(x=16+col·356, y=1624+row·144)의 0..5 인덱스를 시스템 변수 **`idx_pushed_btn`** 에 기록하고 같은 스택에서 `switch` 분기를 이어 실행(점프/루트 재시작 없음). 모달 X 닫기 등 취소 시 **`idx_pushed_btn=-1`** 로 해제하고 닫기/정리는 스크립트 `-1` 분기가 처리(`input.js` modal-close 가로채기). `DrawCustomButtons.addText`가 `gridIdx` 를 저장하고 `gridAt(i)` 로 조회.
   - **`wait_for_dialog_button`**: 표시 중인 대화상자 선택지 0..N-1 순번을 시스템 변수 **`idx_selected`** 에 기록. 기존 `add_dialog_button`+`wait_for_dialog_choice`(트리거 점프) 방식은 **하위 호환 유지**(동적 버튼 추가 트리거 2종은 legacy 그대로). 빠른/스킵 모드에서는 마지막 활성 선택지를 자동 선택.
   - **`switch`**: `{"cmd":"switch","var":"...","cases":{"0":[...],"-1":[...]},"default":[...]}` — 변수값 `String(val)` 키로 인라인 프레임 실행. cases 안에서 중첩 `switch`·`if`·`wait_for_*`·`set_idle`·`run`/`run_if` 모두 동작. `pendingWorkAbove()`는 페이드 연출과 더불어 **현재 조건상 실행되지 않는 `run_if` 꼬리 분기**(예: `sys_pick_work_bar` 상호배타 run_if)를 남은 작업으로 치지 않도록 조정해 `set_idle` 가드 오작동(dark idle)을 방지.
2) **전체 스크립트 병합 (Part 2)**: 12개 `script_*.json` 에서 **133개 트리거**(텍스트 버튼 46 + 대화상자 선택지 87)를 단일 트리거 `wait_for_* + switch` 로 평탄화하고, **점프-체인 자식 트리거 175개를 전량 인라인·삭제**(트리거 1249→1074). 잔존 legacy: `yule_partner`/`adv_west_abyss_altar`(+버튼 추가 전용 3개 예외), `sys_enable_term_skip`(진행 중 스킵 버튼 렌더 전용). `opening` 끝의 중복 `all_fade_in` 1개 제거(`tutorial_start` 자체 페이드인과 겹치고, 변환된 `tutorial_start` 대기로 튜토리얼 브리핑 뒤 재페이드되는 것 방지).
3) **자동 등가성 검증 (`/workspace/work/dsl_refactor_20261224/verify_equiv.py`)**: before/after_part2/after_final 정규화 실행 트리를 비교 — 변환 전후 트리거 219개(변환 133 + 직접 호출자) 및 Part4 포함 265개 검증 결과 **Audit 1 (순수 변환) diff 0**, **Audit 2 (Part2+Part4) 미설명 diff 0**(opening 페이드 적응 3처, sys_grant 대화 선표시 재배치 12/12, Part4 1버튼 래핑은 설명된 diff로 처리). 모든 분기의 버튼 인덱스·라벨·선택지 순번·부작용 순서 일치.
4) **1버튼 명시적 획득 선택지 (Part 4, 50개 이벤트)**: 아이템/주문/유물/귀중품/의상 획득 순간에 `add_dialog_button`(1개)+`wait_for_dialog_button`+`switch{"0":[...획득 블록...]}` 를 삽입하고 기존 도비 설명 대사는 유지. 예: `visit_snape_2_main` **"스네이프 교수에게 「섹툼셈프라」를 배운다."**, `visit_peeves_2_main` **"「장난꾸러기 브로치」를 챙긴다."**, `visit_dumbledore_2_main` **"「폭스의 황금 깃털」을 받는다."**, `visit_slughorn_2_main` "슬러그혼 교수에게 「펠릭스 펠리시스 원액」을 받는다.", `sys_grant_devils_snare` "「악마의 덫」을 배운다." (44개 고유 라벨, 38개 일반 이벤트 + 12개 `sys_grant_*`). 제외: 상점 구매(`sys_shop_buy_exec`), 선택지에서 이미 보상/지불을 고르는 분기(`duel_club_pick_relic`·`adv_altar_deal_cost`·`dark_broker_sell`·`class_acc_golden_goblet_buy`·`job_library_whisper_copy`·`job_potions_rare_herb_keep`·`adv_north_peeves_relic`·`adv_north_castille_ignore`·`adv_east_firenze_learn`), 무음 보조 `sys_grant_sectum`/`sang_ruptus`/`morsmod`, 내부 토스트 `adv_reward_relic_saved`.
5) **정적 도구**: `tools/lint_triggers.js` — `switch cases/default` 재귀 순회, switch 구조(var/숫자 키·버튼 범위 -1..5/선택지 ≥0/배열) 및 `wait_for_*` 앞 버튼 누락 검증 추가, `wait_for_dialog_button` 대기 누락 규칙 반영. `tools/editor.html` — `switch`·새 대기 명령 렌더/편집 및 lint 재귀 반영.
- **검증**: `node --check` 수정 JS 3종 통과, `assets/json` 27개(전투 포함) 파싱 OK, `node tools/lint_triggers.js` **치명 오류 0**(트리거 1074·경고 236·고아 76). Playwright 실UI 회귀 **60/60 PASS** (`/workspace/work/dsl_refactor_20261224/test_dsl_regression.py`): 메인 메뉴(새로하기→확인/취소, 이어하기), 튜토리얼 예(1)/아니오(2), 상담 메뉴(0/5 분기), Social `visit_snape_2_main` 1버튼 획득(정확한 라벨→`idx_selected=0`·`sectumsempra_card` 지급·도비 대사 유지), 모험 선택지→인라인 1버튼 획득(`유니콘 은빛 갈기`), 상점 구매(5000→4400G/`wand_polish_kit`)·판매·탭 전환·**모달 X 취소 `idx_pushed_btn=-1`**, 인벤토리 장착/해제(응1/아니2/닫기5) 및 X 취소, 일정 선택(3텀 배정→`sys_sched_on_start` 1/2 확인→아니 분기)·일정 모달 X 취소, 중첩 switch/if/set_idle, legacy 동적 선택지(`adv_west_abyss_altar`→`deal_menu`→`sys_grant_*` 1버튼 3연속) 및 legacy `add_sys_button`(`sys_enable_term_skip`) 하위호환. 본편 console.error 0·pageerror 0·HTTP≥400 0. 스크린샷 `/workspace/work/dsl_1btn_acquisition_demo.png`. `malfoy.html` BUILD_TAG 20261224-0116.


## 2026-12-24 02:20 전 스크립트 대화창 5줄 넘침 전수 점검·수정 (25건 2줄 분할)
1) **계측 기준**: `js/draw/draw_dialog.js` / `js/chips/chip_dialog_box.js` — 대화창 1048×256, 본문 시작 y=96, 본문 30px `"Noto Sans KR"`, 줄 간격 +10(줄 높이 40px), 본문 가용 폭 `1048-(256+32)-32=728px`. 4줄이 한도(96+4×40=256), 5줄이면 마지막 줄이 프레임 아래로 넘침. 실제 게임 폰트(Noto Sans KR 400, `document.fonts.load` 후 47개 서브셋 로드)를 headless Chromium `ctx.measureText`로 측정해 `draw_dialog.js`의 그래핌 단위 줄바꿈 알고리즘을 그대로 재현.
2) **전수 스캔**: `assets/json/script_*.json` 12개 파일의 `set_dialog` 액션 1,194개(리터럴 대사 전부 — 인라인 `if`/`choice.then`/`switch cases`/`default` 재귀 포함)를 측정. 변수 경유 `set_dialog` 39건은 원천 문자열(`items.json` 인벤/상점 댓글 217, `talks.json` 49, 상점 피치·월간 멘트·보상/투기장/퀴디치/병동 동적 생성문 등 총 718건)을 별도로 측정해 모두 4줄 이하 확인.
3) **발견·수정 25건(전부 2줄 분할, 문구 삭제·축약 0)**: 5줄 넘침 25건을 모두 자연스러운 문장/서술 경계에서 두 개의 연속 `set_dialog`로 분리하고 사이에 `wait_for_dialog_touch`를 넣어 화자(`name`)·초상화(`mug`)·원문을 문자 단위 그대로 유지(분할 전후 문자열 연결 25/25 원문과 완전 일치, `script_part1` 5·`part2` 11·`part3` 1·`part4` 1·`part5` 5·`part6` 1·`system` 1).
   - 대표: `adv_east_unicorn_main` 카리나 138자(5줄) → 서술 2줄 + 대사 3줄, 같은 트리거 유니콘의 사념 139자(5줄) → 2줄 + 3줄; `sys_pick_adv_arena` 172자(5줄) → 브리핑 3줄 + 보상 3줄(`set_dialog`→`show_dialog`→`wait_for_dialog_touch`→2번째 `set_dialog`→`wait_for_dialog_touch` 뒤 활동 버튼); `adv_common_hagrid_main` 156자, `quididch_r2_win_high` 154자, `bress_of_g_r4` 152자, `adv_harry_rescue_common` 150자, `corrupt_sponsor_block` 150자, `visit_peeves_3_main` 148자, `harry_birthday_pen` 145자, `class_acc_truancy_main` 145자, `yule_kiss_confess` 143자, `visit_captain_3_main` 142자, `bress_of_s_r4`/`bress_of_h_r4` 140자, `visit_dumbledore_4th_wall_main` 138자, `ev1_branch_good` 137자, `dual_prepare_rest_high`·`dual_dark_main` 135자, `visit_dumbledore_2_main` 135자, `adv_west_parseltongue_main` 134자, `visit_minister_1_main` 132자, `visit_mcgonagall_1_main`·`visit_dumbledore_3_main` 131자, `job_pub_drunkard_talk_ok` 128자.
4) **검증**: 수정 후 동일 Chromium 측정 — 리터럴 `set_dialog` 1,219개(증가분 25는 분할된 두 번째 줄) 분포 1줄 374 / 2줄 475 / 3줄 285 / 4줄 85 / **5줄 이상 0**. JSON 12개 파싱 OK, `node tools/lint_triggers.js` 치명 오류 0(트리거 1,074·경고 236). Playwright 실UI — `adv_east_unicorn_main` 돌려주기 분기에서 나레이션 2줄 → 터치 → 카리나 대사 3줄(대화창 내부, 넘침 0) → 1버튼 `「유니콘 은빛 갈기」를 받는다.` 정상, `sys_pick_adv_arena` 두 대사 뒤 `이 활동으로`/`뒤로` 버튼 정상. 본편 console.error 0·pageerror 0·HTTP≥400 0. 스크린샷 `/workspace/work/r3fix_unicorn_clean.png`. `malfoy.html` BUILD_TAG 20261224-0220.


## 2026-12-24 03:28 4차 사람 플레이테스트 버그 2건 수정 (엔딩→NG+ 인계 소프트락 · 예법/천문학 상급 승급 슬라이드)
1) **엔딩 화면 → 「새로운 시간선 시작 (회차 인계)」 NG+ idle 소프트락 [치명]**: 원인은 `ending_cookie_end`·`hidden_ending_start`의 `switch case "0"`이 `run mainmenu_ng_plus` 로 엔딩 프레임 위 서브 프레임(스택 깊이 3: 엔딩 + switch 분기 + mainmenu_ng_plus)으로 들어가, `mainmenu_ng_plus` 의 `set_idle` 이 `idleGuardReason()` 의 `sub_call:mainmenu_ng_plus` 가드에 걸려 `runGuardedIdle` 이 실행되던 것 — `show_stand/show_hub/show_control` 이 실행되지 않아 도비 브리핑 뒤 스탠드·상단 HUD·하단 콘솔이 모두 숨은 채 먹통이 됐다. 수정 `js/interpreter.js`: 루트 전환 트리거 집합 `ROOT_RESET_TRIGGERS = { mainmenu_ng_plus: 1 }` 를 두고, `run` 핸들러가 이 트리거를 만나면 남은 부모 프레임(엔딩·switch 분기)을 버리고 루트 단일 프레임으로 교체(스택 깊이 1)한 뒤 현재 pump 루프가 이어서 실행한다. 메인 메뉴 특전 경로(`I.run('mainmenu_ng_plus')`)와 같은 깊이라 가드 0. `assets/json/script_system.json` `mainmenu_ng_plus` 첫 동작에 `hide_dialog` 추가(엔딩 대사창이 NG+ 페이드인까지 남지 않게).
2) **예법 상급 승급(`class_promo_etiquette_master`) 일러스트 슬라이드 누락**: `assets/json/slideshows.json` `map` 에 `ev_promo_etiquette_master` → `ev_promo_etiquette_master.png`, `ev_promo_astronomy_master` → `ev_promo_astronomy_master.png` 추가(다른 `ev_promo_*_master` 와 같은 `{"file": ...}` 스키마). 두 파일은 12-22 육안 재배치 감사(`slide_remapping_proposal.json`)에서 각각 `ev_acc_truancy_tree`(호숫가 나무 그늘 벤치)·`ev_acc_niffler_loot`(거꾸로 든 니플러에서 금화가 쏟아지는 장면) 그림으로 판정되어 그 두 키에 지목돼 있던 파일이다 — 이번 수정으로 슬라이드는 렌더되지만 두 키와 같은 그림을 중복 표시하고 `slide.json` 캡션(백장미 살롱 / 황금빛 천구)과 그림 내용은 다르다(전용 일러스트 확보 시 파일만 교체). 나머지 `ev_promo_*` 키는 전부 map에 존재.
- 검증: `node --check js/interpreter.js` 통과, JSON 2종 파싱 OK, `node tools/lint_triggers.js` 치명 오류 0(트리거 1,074·경고 234). Playwright `/workspace/work/r4fix_20261224/test_r4fix.py` **37/37 PASS** — `ending_cookie_end`·`hidden_ending_start` 양쪽에서 「회차 인계」 클릭 → 1991.09.01·loop_count 1·toast 「제 2회차 — …」·도비 9월 브리핑 2줄·`vis={stand:true, hub:true, control:true}`·bg dorm·idleGuardLog 0, 실제 HUD 클릭으로 Status 모달·하단 일정 버튼으로 Schedule 모달 열림(가드 0 유지) / 양쪽 「메인 메뉴로」 → 메인 메뉴 모달·가드 0·대화창 닫힘, 클리어 세이브는 「이어하기」 비활성(설계), 새로하기→취소 상호작용 / 히든 엔딩 → 메인 메뉴 → 특전 → 2회차 인계 → 깨끗한 Loop 2 idle / `class_promo_etiquette_master`·`class_promo_astronomy_master` 모두 `modal=slideshow`·`DrawSlideshow.sheet`·`isReady=true` 로 슬라이드 렌더·대사·보상(fired=1, passive=1) 정상. 본편 console.error 0·pageerror 0·HTTP≥400 0. 스크린샷 `/workspace/work/r4fix_ngplus_cookie_idle.png`, `/workspace/work/r4fix_etq_master_slide.png`. `malfoy.html` BUILD_TAG 20261224-0328.


## 2026-12-24 06:41 카본 2차 감사 확인분 9건 수정 (F1~F9)
1) **F1 [치명] 투기장 결승 중복 보상·무한 결승**: `script_system.json` `arena_win` — 상금 분기 뒤를 `run_if _tourney_round == 3 → arena_champion / trigger_id_false → arena_ask_continue` 로 갈라, 기존 `arena_win_line` 대사~`switch`(다음 라운드에 도전한다/상금을 챙겨 중단한다)를 새 트리거 `arena_ask_continue` 로 분리(round 0~2 승리에서만 표시). `arena_champion` 끝에 `hide_dialog` 추가. 검증: 0→1→2→3 승리에서 각 상금 150/400/800/1500, 결승 승리 시 `_coin +1,500` 정확히 1회·`term_income +1,500`·`_arena_active=0`·'계속 도전' 대사창 재출현 없음, `duel_result` 가 일반 결투(`duel_result_win`)로 라우팅, round 0 중단 시 `+150 G`·`_arena_active=0`.
2) **F2 [치명] 보스 유물 4종 보유 시 덤블도어 1~3차 면담이 전부 4의 벽으로 우회**: `script_part2.json` `visit_dumbledore_1/2/3` 조건에 `&& dumbledore_4th_wall_seen != 1` 추가(4의 벽은 최초 1회만). `script_system.json` `sys_visit_dumbledore` 최상단에 `fired_visit_dumbledore_3 == 1 → sys_visit_dumbledore_done` 분기 추가, 새 `sys_visit_dumbledore_done`(보스 유물 4종 → `visit_dumbledore_4th_wall`, 아니면 `sys_social_dumbledore_repeat`), `sys_social_dumbledore_chk2` true → `sys_visit_dumbledore_done`. (done 분기는 유물 4종만 보고 `visit_dumbledore_4th_wall` 로 보내므로 3차 이후 처음 유물 4종을 모은 세이브에서도 4의 벽 main 이 1회 열리고, `dumbledore_4th_wall_seen==1` 이면 repeat 로 간다.) 검증: 4유물+미면담 1차 방문 → 4의 벽 main(`seen=1`, fav +10) / 2차 → `visit_locked_generic` / 해금 후 1→2→3차 본편(각 보상 1회) / 이후 4유물 재방문 → 4의 벽 repeat(보상 재지급 0) / 유물 해제 후 → `sys_social_dumbledore_repeat`.
3) **F3 [중요] NG+ 시작 시 개강식·지원금·초기 변수 누락**: `script_system.json` `mainmenu_ng_plus` — `ng_plus_start` 뒤 `run init_new_game` 으로 시작 변수 세팅, 수동 `dobby_monthly_brief`/`dobby_monthly_brief_diag` 블록 대신 `run sys_check_calendar_events`(월간 브리핑 → `_month==9 → semester_start → ev1_term_start_settlement` → 1학년 9월 가문 지원금·`flag_has_started`·기초 덱·지능 +2 → idle). `close_modal_mainmenu`·`hide_dialog`·`all_fade_out`·`set_background dorm`·`toast ng_plus_msg` 유지. 검증: 엔딩→회차 인계 1991.09.01 clean idle(vis 3종 true, bg dorm, modal None), `loop_count=1`, `_coin 5,562`(5,000 + 지원금 500 + 최종 카리스마 31×2=62; 교복 +1 포함), `_int 32`, `_affection 13`(init 10 + `ev1_branch_good` +3), `_stress 0`(하한 0), `eval_*` 30, `net_house_family 100`, `flag_has_started=1`, `fired_ev1_term_start_year=1991`, 유물 4종·주문 도감 인계. 이어서 실제 스케줄 UI로 마법학/서기실/휴식 한 달 완주 → 1991.10.01 clean idle. ※ `ev1_end` 의 `set_idle` 이 `sub_call:ev1_end` 가드 로그 1건을 남기는 것은 9월 달력 이벤트의 기존 동작(같은 상태로 `sys_check_calendar_events` 직접 실행 시 동일)이며 최종 `set_idle` 로 정상 idle 복귀한다.
4) **F4 [중요] `visit_draco_skip` 무반응 + `visit_snape_2_main` 섹툼셈프라 2종 중복**: `script_part2.json` `visit_draco_skip` — `social_this_month=0` + 도비 안내("…2학년이 되고 사교 평가 150 이상이 쌓여야…") + `wait_for_dialog_touch` + `hide_dialog` + `set_idle`. `visit_snape_2_main` 의 `claimed_sectum != 1 → sys_grant_sectum` 삭제, 미참조가 된 `sys_grant_sectum` 트리거 삭제(`sectum` 은 `script_part5.json` 카스티유 경로만 유지). 검증: 스킵 대사·`social_this_month=0` 복귀, 스네이프 2차 후 마법 인벤에 `sectumsempra_card` 1장만 추가(`sectum` 0).
5) **F5 [중요] 결투 클럽 승리 '유물' 버튼 이름 불일치·동일 유물 중복**: `script_system.json` `duel_club_victory` 버튼 `유물 — 행운의 물방울` → `유물 — 펠릭스 펠리시스 원액`. 유물 선택 시 `dual_felix_owned != 1 && fired_visit_slughorn_2 != 1 → duel_club_relic_grant` / else `duel_club_relic_dup`(이미 보유 안내 + 300 G; 슬러그혼 2차 방문에서 이미 받은 경우도 중복 방지). 새 트리거 2종 추가. 검증: 라벨 3종, 첫 수령 아이템 1장·`dual_felix_owned=1`, 재선택 시 아이템 변화 0·금화 +300·안내 대사.
6) **F6 [중간] O.W.L. 보상 지급 순서**: `script_part1.json` `national_exam_pass` — `eval_magic +40`·`eval_social +20`·`_cha +15`·`_coin +500`·`top_career_unlocked=1` 을 도비 【보상】 대사 앞으로 이동, `_affection>=70 → national_exam_pass_high`·`national_exam_end` 순서 유지. 검증: 도비 보상 대사 표시 시점에 이미 스탯 반영(`_cha 50→65`, `_coin 1000→1500`, `eval_magic 100→140`, `eval_social 100→120`, `top_career_unlocked=1`), 고호감도 카리나 대사는 그 뒤, 총 가산 1회.
7) **F7 [중간] 상점 판매 취소 대사**: `script_system.json` `sys_shop_brief_sell` case "2" → 새 `sys_shop_sell_no`("그래, 팔기 아까우면 다시 가방에 넣어 두자. 다른 것도 둘러볼까?") → `sys_shop_idle_buttons`. 구매 취소(`sys_shop_buy_no`, "충동구매는 금물")와 분리. 검증: '아니' 선택 시 판매 전용 대사·`가게 나가기` 버튼·아이템/금화 유지.
8) **F8 [경미] 메인 메뉴 특전 탭 회차 동적 표시**: `js/draw/modal_mainmenu.js` — `nextLoop()`(`loop_count+2`)로 패널 제목 `제 N회차 인계  (New Game+)`, 버튼 `제 N회차 인계로 시작`, 잠금 안내 `…제 N회차 인계가 열립니다` 동적 표시, 주석 정리. 검증(캔버스 `fillText` 훅): loop_count 0 → 2회차 / 2 → 4회차, '2회차' 하드코딩 잔존 0.
9) **F9 [경미] 대화창 리치 텍스트 강조**: `js/draw/draw_dialog.js` — 대괄호 카드 표기 `[...]` 도 알려진 주문 이름이면 초록(`[프로테고]`), `'스트레스 -35 → 0'`·`'카리스마 15 → 30'` 화살표 리셋형은 화살표 뒤 숫자까지 청록. 기존 `「」`·금색·태그·플레인 경로 유지. 검증: 단위 색상 런 + 실제 NG+ 개강 덱 대사에서 `[프로테고]` 초록.
- 검증: `node --check` JS 2종 통과, JSON 12종 파싱 OK, `node tools/lint_triggers.js` **치명 오류 0**(트리거 1,078·경고 234). Playwright `/workspace/work/carbon_r2_fix_20261224/test_r2.py` **88/88 PASS** — F8/F9 22, F1 11, F2 17, F4 7, F5~F7 13, F3 13, F3 한 달 완주 5; 전 세션 console.error 0·pageerror 0·HTTP≥400 0. 스크린샷 `r2_bonus_loop0.png`·`r2_bonus_loop2.png`·`r2_ng_idle_1991_09_01.png`·`r2_ng_stipend.png`·`r2_ng_deck_line.png`·`r2_ng_month_end_1991_10_01.png`·`r2_duel_result_routing.png`. `malfoy.html` BUILD_TAG 20261224-0641.


## 2026-12-24 07:40 카본 3차 감사 확인분 6건 수정
1) **새 게임(1회차) 1991년 9월 지원금·기초 덱 연결**: `script_system.json` `sys_menu_brief_end` 의 수동 `dobby_monthly_brief`/`dobby_monthly_brief_diag` 호출을 제거하고 `run_if flag_has_started != 1 → sys_check_calendar_events` / 아니면 `set_idle` 로 분기한다. 새 게임 튜토리얼 직후(예/아니오 공통)에는 달력 루프가 월간 브리핑 → `_month == 9 → semester_start → ev1_term_start_settlement`(가문 지원금 500 G + 카리스마 보너스 62 G = 562 G, `ev1_first_year_deck` 지능 +2, `flag_has_started=1`) → `set_idle` 까지 일괄 처리하고, 메뉴의 `업무 브리핑` 다시 보기에서는 6쪽 브리핑만 보여 준 뒤 바로 `set_idle` 로 복귀해 월초 브리핑·지원금이 중복되지 않는다. 검증(Playwright 실제 UI): 새로하기 → 오프닝 → 튜토리얼 `'아니오'`/`'예'` 양쪽 모두 1991.09.01 grade1 clean idle(`_coin 5562`, `_int 32`, `_affection 13`, `_stress 0`, `flag_has_started=1`, `fired_ev1_term_start_year=1991`, `deck_initialized=1`, guardLog 는 기존 `sub_call:ev1_end` 1건만). 이어서 `[메뉴] → [업무 브리핑]` 다시 보기 → 6쪽만 표시·월간 브리핑/지원금/덱 대사 0건·상태 불변·guardLog 불변.
2) **`ev1_first_year_deck` 대사 카드명 정합성**: `script_part1.json` 대사를 실제 시작 덱(`js/combat/engine.js` `makeSymbolDeck` = `cards.json` `starterDeck` R 9 / T 9 / C 6, `starterCodex` `defend`·`strike`·`confusion` = 프로테고·스투페파이·콘푼도)의 등록 주문 이름으로 교체 — `([프로테고]×9, [스투페파이]×9, [콘푼도]×6 — 기본 시작 덱 획득)`. 검증: 실제 대사에서 세 이름 모두 초록 `#5ee67d` 강조 확인(스크린샷 `/workspace/work/carbon_r3_fix_20261224/shots/r3_newgame_deck_green.png`), 옛 이름(타격 주문·말포이의 위엄) 잔존 0.
3) **`ROOT_RESET_TRIGGERS` 보강**: `js/interpreter.js` 에 `mainmenu_new_game`, `ui_main_menu`, `mainmenu_continue` 추가 — 인게임 서브 메뉴·엔딩 분기 깊이에서 불려도 부모 프레임을 모두 버리고 깊이 1 루트 스택으로 전환한다. 검증: 인게임 `[메뉴] → [시간선 초기화 (새 게임)]` → 확인 → 오프닝 → 1991.09.01 지원금·기초 덱 idle(`_coin 5562`, `_int 32`, 옛 진행 `fired_visit_draco`/`eval_social 160` 초기화), `ending_cookie_end`·`hidden_ending_start` → `[메인 메뉴로]` → 메인 메뉴 모달 정상·guardLog 0 → `새로하기` 초기화 정상 시작, 일반 `이어하기`(boot → 이어하기) → 저장 날짜 1992.09.01 clean idle·저장값 유지·guardLog 0.
4) **드레이코 1:1 카드 결투 패배 분기**: `script_part2.json` `visit_draco_main` case "1" 의 `open_full_modal_adventure` 직후 `run_if _adventure_result == 1 → visit_draco_duel_win / visit_draco_duel_lose` 로 분기하고 승리 연출·보상을 `visit_draco_duel_win` 으로 분리. `visit_draco_duel_lose` 신규 — 드레이코 도발 대사(배경 `ev_visit_draco_confront`) → `_stress +10` → 도비 `【변동】 스트레스 +10` → `visit_draco_end`. 검증: 승리 시 `_cha +15`·`eval_duel +10`·`_coin +200`·`_affection +5`·`_stress` 불변, 패배 시 `_stress +10` 만 반영(카리스마·결투 평가·금화·호감도·승리 보상 대사 0), 양쪽 `fired_visit_draco=1`·clean idle·guardLog 0.
5) **무도회·졸업식 `_temp_cloth` 명시적 해제**: `script_system.json` `sys_run_yule_ball_sequence` 마지막 줄과 `script_part1.json` `graduation` 의 `ending_judge` 호출 직전에 `set_system_var _temp_cloth ''` 추가. 검증: 율 무도회 전체 시퀀스(드레스→파트너→여왕/패배→키스 스킵) 중 `uniform` 임시 적용 확인 후 종료 시 `''`, 졸업식 4개 대사 중 `uniform` 확인 후 `fired_graduation=1`/`ending_judge` 직전 `''`.
6) **`modal_status.js` `DEFAULT_EVENTS` 폴백 오타**: `js/draw/modal_status.js` 110행 `퀴디치컵 결승`(11월 20일) → `퀴디치컵 1차전`. 검증: 브라우저에서 `config.events` 를 제거하고 능력치 모달을 열어 `퀴디치컵 1차전`·`11.20` 표시, `퀴디치컵 결승` 미표시 확인(스크린샷 `shots/r3_status_fallback.png`).
- 검증: `node --check` 수정 JS 2종 통과, JSON 3종 파싱 OK, `node tools/lint_triggers.js` **치명 오류 0**(트리거 1,080·경고 234). Playwright `/workspace/work/carbon_r3_fix_20261224/test_r3.py` **80/80 PASS** — T1 18, T2 9, T3a 8, T3b 6, T3c 6, T3d 4, T4 승리 8·패배 9, T5a 4, T5b 4, T6 4; 전 세션 console.error 0·pageerror 0·HTTP≥400 0. 스크린샷 `/workspace/work/carbon_r3_fix_20261224/shots/r3_newgame_deck_green.png`·`r3_newgame_stipend.png`·`r3_tutorial_prompt.png`·`r3_status_fallback.png`. `malfoy.html` BUILD_TAG 20261224-0740.


## 2026-12-24 08:50 디렉팅 일괄 패치 7종 + 사용자 추가 주문 4종 (전투 발 정렬·3/3 보수·발 정렬·스탠드 임계값·가마솥 폭발·사교 일러스트·퀴디치 우승 슬라이드)
1) **A 전투 캐릭터 발(하단) 기준 정렬** (`js/combat/combatui.js`): 플레이어·적 스프라이트를 Phaser 중앙 origin(0.5,0.5) → `setOrigin(0.5,1)`(발 중앙)으로 바꾸고 공통 바닥선 `ENEMY_GROUND_Y=656`, `PLAYER_GROUND_Y=680` 을 도입. 원본 PNG 하단 투명 여백은 `_bottomPad(key)`(캔버스 알파 스캔, `this._padCache` 캐시, 실패 시 16)로 측정해 `y = GROUND + pad*scale` 로 보정(측정: bundimun 20px·fire_crab 28px·karina 16px·acromantula 74px). 블록 원·HP바(적 674/플레이어 704)·이름(700)·스테이터스 행·인텐트(370)·타겟 클릭 존(200×340)·가드/피격 FX 기준을 새 바닥선에 맞춰 조정. 검증: 번디먼(소)·불게(중)·번디먼(대) 동시 전투에서 세 스프라이트의 보이는 하단이 모두 656±1px, 플레이어 680px 로 착 붙음(스크린샷 `combat_ground_3mix.png`·`combat_ground_2mix.png`).
2) **B 알바/수업 3/3 전부 성공 추가 보수** (`script_system.json`): `sys_dispatch_term_act` 에서 `term_extra_paid=0` 초기화, `sys_term_settlement` 의 정산 능력치 대사 뒤에 `term_succ_count == 3 && term_extra_paid != 1 && cur_term_act ∈ {work_clerk, work_library, work_herb, work_potion, work_bar}` → `sys_settle_full_success_work`, 수업 5종(magic/trans/potion/flying/manner) → `sys_settle_full_success_class`. 각각 도비 축하 대사 → `add_dialog_button "추가 보수를 받는다"`(1버튼) → `wait_for_dialog_button` → switch 0 → 지급 트리거(`term_extra_paid=1`, `_coin + 60` / `_coin + 50`, `【보상】 성실 추가 보수 — 금화 +60 G` / `【보상】 우등 장학 추가 보수 — 금화 +50 G`). **수치 근거**: 알바 3/3 수입(9틱×일급)은 서기관 225·사서 198·온실 252·마법약 360·바텐더 900 G → +60 G는 약 6.7~27% 체감 보너스(고소득 바텐더는 낮게, 저소득 알바는 높게); 수업 3/3 선결제 수업료는 180/225 G → +50 G는 22~28% 환급에 해당해 "장학" 문구와 맞고 과하지 않음. 휴식·모험·퀴디치 제외, 2/3 성공·중복 재정산(flag=1) 미발동. `draw_dialog.js` 금색 강조 정상.
3) **C 사교 '격식 면담' 하위 체인 흡수** (1페이지 6버튼=5인+돌아가기 유지): 3번 버튼 표기를 `마법부·슬러그 클럽`으로 넓히고 `sys_social_ministry_route` 로 슬러그혼 1→2→3 → 관료 1→2→3 → 장관 1→2→3 → 반복(`sys_social_minister_repeat`)을 한 버튼에서 순차 진행(미해금 시 `sys_social_slughorn_locked` 안내·`social_this_month=0` 복원). 4번 `덤블도어 교장` 은 `visit_dumbledore_unlocked==1` 이면 기존 `sys_visit_dumbledore`(보스 유물 4종 → 4의 벽 1회/반복 로직 그대로), 아니면 `sys_social_mcgonagall_route` 로 맥고나걸 1→2→3(교장실 가고일 암호 → `visit_dumbledore_unlocked=1`) → 덤블도어 1차로 이어지게 연결. 맥고나걸 2·3차 게이트를 실제 호감도 수급(+10/+15)에 맞게 50→10, 80→15 로 교정하고 2차 선택지 1에도 호감도 +5 추가. 반장(`visit_prefect_1~3`, 예절 수업 누적 1/2/3회)·주장(`visit_captain_1~3`, 비행술 누적 1/2/3회 + 3차는 5학년·호감도40·컵 우승)은 텀 정산 훅 `sys_post_term_visit_events` 로 이동(각 `fired_*` 1회 가드). 피브스 `sys_peeves_corridor_event`(35%)는 `sys_check_calendar_events` 월초에 `cal_ev_fired == 0 && _month != 9 && peeves_heir_unlocked != 1` 조건으로 연결. `init_new_game` 에 `fav_prefect/fav_captain/fav_official/fav_minister` 초기화 추가.
4) **D 예절 마스터 일러스트 교체 & 천문학 마스터 폴백**: `assets/image/slide/ev_promo_etiquette_master.png` 를 pending 새 일러스트(1024×1024)로 교체(매핑 유지), `slideshows.json` 에서 `ev_promo_astronomy_master` 매핑 제거 → 배경+스탠딩 폴백(`star_crit_luck_passive` 보상·대사 유지).
5) **E 도달 불가 승급 트리거 10종을 알바·모험 마일스톤으로 재활용**: `init_new_game` 에 `cnt_work_clerk/library/herb/potion/bar`, `cnt_adv_south/east/north/west/forest/duel/arena/any` 추가. `sys_exec_work_*`(바텐더는 `sys_exec_work_bar_go`, 거절 분기 제외)와 `sys_exec_adv_*`(duel 포함)가 각각 카운터 +1(`cnt_adv_any` 합산 포함). `sys_post_term_check_promo` 에서 약초학 중급/마스터=`cnt_work_herb` 4/8, 룬문자 중급/마스터=`cnt_work_library` 4/8, 천문학 중급/마스터=`cnt_work_clerk` 4/8, 어둠의 마법 방어술 중급/마스터=`cnt_adv_any` 4/8, 신비한 동물 중급/마스터=`cnt_adv_east` 6/12(방어술 4/8과 겹치지 않게 6/12로 조정) 로 1회씩 발동(각 트리거 자체 `fired_*` 가드). 수업 카테고리 5과목 유지.
6) **F 미로드 데드 파일 삭제**: `js/draw/ui_skip.js` 삭제, `js/interpreter.js` 의 `SkipButton` 가드 정리(`_skip_on` 변수 로직 유지), `tools/editor.html` FILES 목록에서 제거. 텍스트 스킵 버튼(`건너뛰기 ▶▶` → `sys_skip_term`)은 정상 동작 확인.
7) **G 투기장 배경 & 머그샷 실루엣**: `js/combat/bridge.js` `applyArenaRegion()` — `mode === 'arena'` 이면 초원(`south`) 대신 `west`(심연의 폐허) 배경. `config.json` `mugSheets` 의 `null` 머그샷은 실제 6종(교수/성인 `prof_manner`·`babbling_01`·`sinistra_01`·`trelawney_01`·`tutor_01` → `npc_prof_silhouette.png`, 학생/귀족 `noble_suitor_01` → `npc_student_silhouette.png`; 브리프의 "7종"과 다름)을 256×256 범용 실루엣으로 매핑. 무대의상 11세 구매·NG+ `boss_relic_*` 이월·`any_boss_cleared_once` 리셋은 미변경(H).
8) **I 문구·UI 디테일 6종**: ① 수업비 정산 문구를 `한 텀(10일)에 180 G예요`(마법학·변신술·비행술) / `225 G예요`(마법약·제왕예절)로 통일(실제 단가 20/25 G×9틱=180/225 선결제와 일치, `하루 18 G씩` 제거). ② 창립자 성소 버튼 `지력/마력 최대 각성` → `지능/마법 최대 각성`, 스탯 문맥의 `지력→지능`, `마력 +N/마력 상승→마법`, 스탯성 `품위→카리스마` 를 전 스크립트에서 통일(플레이버 문구는 유지, 도덕성은 공식 라벨이라 유지). ③ 1버튼 획득 선택지 16종을 `손을 뻗어 「…」를 건네받는다.` / `…에게 「…」을 건네받는다.` 로 정리. ④ `ui_schedule` 진입 시 `_term1~3_act` 이 모두 비어 있을 때만 `sys_sched_clear_vars` 실행(재진입 시 선택 유지), 모달 `[초기화]` 는 기존대로 비움, 월말 `sys_month_execute` 끝에 `sys_sched_clear_vars` 추가. ⑤ HUD/상태 라벨 한글화(`Neutral→평온` 등, `draw_hub.js`), 영문 `Slytherin/Year 1` 표기는 코드에 없어 변경 없음. ⑥ `draw_background.js` 에 `tutorial_*` 분기 추가(폭 맞춤·상단 y=0 정렬, y 1324~1580 대화창 영역 비침).
- **추가 지시 1) 스탠드 sick/angry 임계값 60**: `js/draw/draw_stand.js` `currentMood()` 피로 `>=80 → >=60`, 스트레스 `>=70 → >=60`(광기 `>=60` 과 같은 `>=` 기준으로 통일), `draw_hub.js` `statusLabel()` 도 60/60 일치. 검증: `_fatigue=65 → prefix 'k'·HUD '지침'`, `_stress=65 → prefix 'a'·HUD '예민'`, 59/59 → 'n'·'평온', `_madness=60` → 'a' 유지.
- **추가 지시 2) 가마솥 폭발 이벤트**: `class_acc_cauldron_boom` `scene_start` 슬라이드 `ev_acc_cauldron_unstable`(미매핑) → `class_potion_fail`(실제 마법약 수업 실패 일러스트), `"stand": false` 추가. `js/interpreter.js` `scene_start` 가 `stand:false` 일 때 `hide_stand` 를 확실히 호출하도록 수정(이미 떠 있던 스탠드도 숨김). 선택지 후속 `ev_acc_cauldron_harry_hug`(매핑)·미매핑 폴백 분기 모두 스탠드 숨김 유지, 종료 후 `set_idle` 로 스탠드 복귀.
- **추가 지시 3) 사교 고유 일러스트 5종 복구 + hide_stand 통일**: `slideshows.json` 에 `ev_visit_mcgonagall_tea/question/passcode`·`ev_visit_ministry_official`·`ev_visit_fail_madness` 추가(파일 36장 모두 존재, `slide.json` 에는 이미 캡션 존재). 12-22 재배치 과정에서 이름이 어긋나 있던 `ev_visit_*` 10개 키(`locked_door`·`official_consulting`·`official_minister_pass`·`dumbledore_sherbet/fawkes/destiny`·`minister_envoy`·`peeves_inkbomb/salute`·`lucius_meeting`)도 자기 파일명으로 매핑 교정(map의 모든 파일이 디스크에 존재 확인). `visit_mcgonagall_1~3_main`·`visit_official_1_main`·`visit_draco_duel_lose` `show_stand→hide_stand`, `visit_fail_madness` `hide_stand` 추가.
- **추가 지시 4) 헤르미온느·반복 방문 일러스트 + hide_stand**: `sys_social_open_menu` case 1(헤르미온느)에 `hide_stand`+`ev_rival_hermione_board`+`open_modal_slide`. `sys_social_lucius`→`ev_visit_lucius_meeting`, `sys_social_snape`→`ev_visit_snape_office`, `sys_social_dumbledore_repeat`→`ev_visit_dumbledore_sherbet`, `sys_social_minister_repeat`→`ev_visit_minister_office` 일러스트+`hide_stand` 추가. 슬라이드 모달이 열린 채 `set_idle` 이 가드되지 않도록 `sys_outing_return` 에 `close_modal_slide` 추가, `sys_social_dumbledore_repeat` 끝에도 `close_modal_slide` 추가. `script_part6.json` `rival_*` 12트리거 `show_stand→hide_stand`.
- **추가 지시 5) 퀴디치 결승 우승 슬라이드**: `assets/image/slide/ev_quidditch_champion.png` 추가 + `slideshows.json`/`slide.json` 등록. `script_part1.json` `quididch_champ`(결승 우승 시퀀스) 시작부에 `hide_stand`·`set_slide ev_quidditch_champion`·`open_modal_slide`, `quididch_r3_end` 에 `close_modal_slide` 추가(우승 대사·1버튼 수령·보상·챔프 하이 내내 일러스트 유지, 스탠드 숨김).
- **검증**: `node --check` 수정 JS 6종 통과, `assets/json` 27종 파싱 OK, `node tools/lint_triggers.js` **치명 오류 0**(트리거 1,090·경고 207·고아 67·슬라이드 키 없음 20). Playwright `/workspace/work/directing_patch_20261224/` — test_patch1 **28/28**, test_patch2 **56/56**(사교 체인 풀 시퀀스), test_patch3a **17/17**(D/E), test_patch3b **40/40**(반장·주장·피브스·성소·스탠드 임계값·가마솥·일정), test_patch4 **15/15**(사교 일러스트·hide_stand), test_patch5 **38/38**(정적 + 한 달 완주·월말 스케줄 초기화·스킵 버튼), test_patch6 **10/10**(퀴디치 우승), combat 직접 프로브 3화면(번디먼·불게 소/중/대 발 정렬·투기장 `arena_west`). 전 세션 console.error 0·pageerror 0·HTTP≥400 0. 스크린샷 `/workspace/work/directing_patch_20261224/shots/` — `combat_ground_3mix.png`·`combat_ground_2mix.png`·`combat_arena_bg.png`·`b_work33_button.png`·`b_work33_reward.png`·`b_class33_button.png`·`c_social_menu_6btn.png`·`c_mcgonagall_1_tea_slide.png`·`steer_official_1_ministry_slide.png`·`steer_hermione_board_slide.png`·`steer_lucius_repeat_slide.png`·`steer_cauldron_boom_slide.png`·`steer_cauldron_harry_hug.png`·`d_etiquette_master_new_slide.png`·`d_astronomy_master_fallback.png`·`g_mug_prof_silhouette.png`·`g_mug_student_silhouette.png`·`i5_hud_korean.png`·`i6_tutorial_1_aligned.png`·`i6_tutorial_5_aligned.png`·`i4_schedule_filled.png`·`i4_schedule_reentry_kept.png`·`stand_fatigue65_sick_hud.png`·`stand_stress65_angry_hud.png`·`steer_quidditch_champion_slide.png`. `malfoy.html` BUILD_TAG 20261224-0850.


## 2026-12-24 09:32 여름방학 본가 선택(`vacation_order`) 덤블도어 깜짝 방문 장면 추가
1) **`case "0"`(본가로 돌아가 사교 파티에 집중) — 덤블도어 깜짝 방문**: 기존 카리나 출발 대사·보상(`_cha +10`, `net_house_family +15`, `_stress +10`)·도비 `【보상】` 대사 뒤에 `hide_dialog` → `all_fade_out black` → `hide_stand`/`hide_hub` → `set_background black` → `all_fade_in black` → 텍스트 크롤 5줄(`show_text_crawl`→`set_text_crawl`→`wait_for_text_crawl_touch`→`hide_text_crawl`: "빈 임시 기숙사 호실에서 해리는 오랜만에 정적을 느꼈다." … "해리는 이내 정신을 차리고 손님을 맞았다.")을 넣고, `all_fade_out black` → `set_background dorm` + `show_hub` → `all_fade_in black` → `show_dialog` 로 덤블도어(`dumbledore_01`) 방문 장면을 이어 붙였다. 첫 대사는 원문 오타 `없거두나` → `없더구나`("네가 하도 그 녀석과 붙어 다녀서 좀처럼 이야기를 할 기회가 없더구나.")로 교정. 이어 "어때? 학교 생활은 즐겁니?" 2선택지(`즐거워요`/`힘들어요`, `add_dialog_button`+`wait_for_dialog_button`+`switch`):
   - **`즐거워요`**: "다행이구나. 명색이 '포상'인데 마땅히 그래야지." → "혹시 부족한 게 있을까 싶어 왔단다. 그럼, 남은 기간도 즐겁게 지내려무나. 너는 그럴 자격이 있으니까." → "참, 이건 작은 선물이야. 넣어두렴." → 1버튼 **"사랑의 묘약을 받는다."** → `add_item love_potion`(tab `valuable`) → "또 보자꾸나, 해리."
   - **`힘들어요`**: "그래, 꼭 즐겁지만은 않을지 몰라. 하지만 평범한 인생이란 것도 그런 거야. 꼭 어둠의 제왕과 대적하는 일이 아니라도 말이지." → "다만 이건 어디까지나 '포상'이니까 말이지, 힘든 부분은 조금은 건너뛰어도 괜찮겠지." → "받으렴. 도움이 될 거야." → 1버튼 **"활력 약과 진정제를 받는다."** → `add_item pepperup_potion` + `add_item calming_draught`(둘 다 tab `valuable`) → "또 보자꾸나, 해리."
   - 장면 종료 후 `hide_dialog` → `all_fade_out black` → `set_background dorm` → `show_stand`/`show_hub` → `all_fade_in black` → `run vacation_end`(카리나가 방학 끝내고 기숙사로 돌아온 느낌).
2) **`case "1"`(학교·호그스미드에 잔류) — 시간 경과 연출**: 기존 카리나 잔류 대사·보상(`_affection +5`, `net_house_family -5`)·도비 대사는 그대로 두고, 도비 대사 뒤 `hide_dialog` → `all_fade_out black` → `hide_stand` → `set_background hogsmeade` → `all_fade_in black` → `wait 1.2` → `all_fade_out black` → `set_background dorm` → `show_stand`/`show_hub` → `all_fade_in black` → `run vacation_end` 로 페이드·배경 전환만 추가.
- **검증**: `node tools/lint_triggers.js` **치명 오류 0**(트리거 1,090·경고 207·고아 67·슬라이드 키 없음 20 — 수정 전과 동일), JSON 파싱 OK. Playwright `/workspace/work/vacation_dumbledore_20261224/test_vacation.py` **59/59 PASS** — A) case 0 → 크롤 5줄 정확 일치·검은 배경에 스탠드/hub/대화 숨김 → 덤블도어 2버튼 → `즐거워요` → 1버튼 `사랑의 묘약을 받는다.` → `love_potion` ×1(pepperup/calming 0) → dorm 복귀 clean idle(vis stand/hub/control true·bg dorm·fade 0·dialog 닫힘·modal 없음·guardLog 0·`fired_vacation_order_year=1992`·`_cha +10`/`_stress +10`/`net_house_family +15`), B) `힘들어요` → `활력 약과 진정제를 받는다.` → `pepperup_potion` ×1 + `calming_draught` ×1 → clean idle, C) case 1 → `hogsmeade` 전환(스탠드 숨김) → `dorm` 복귀 clean idle(`_affection +5`·`net_house_family -5`·아이템 지급 0). 세 흐름 모두 console.error 0·pageerror 0·HTTP≥400 0·crash 0. 스크린샷 `/workspace/work/vacation_dumbledore_20261224/shots/01_text_crawl.png`, `02_dumbledore_choice.png`, `03_potions_accept.png`, `04_hogsmeade_stay.png`. `malfoy.html` BUILD_TAG 20261224-0932.


## 2026-12-24 10:55 외부 플레이테스트 #1~#4 버그·UX 일괄 수정 + 사용자 추가 지시 5건
1) **휴식 텀(`vac_rest_dorm`) 스탠딩 다리 노출**: `script_vacation.json` `vac_rest_dorm` 진입부에 `hide_stand` 추가(`vac_beach` 와 동일 패턴). 휴식 슬라이드 카드 뒤로 카리나 다리·구두가 보이지 않으며, 방학 종료 후 기존 `set_idle` 로 정상 복귀.
2) **스탯 모달 '다음 주요 일정' 날짜순 정렬**: `js/draw/modal_status.js` `drawEvents` — `nextEvent(ev).days` 오름차순(동률 시 원래 순서) 정렬. 10.01 기준 10.30 토너먼트 D-29 → 11.20 1차전 D-49 → 12.24 무도회 D-83 → 2.20 2차전 D-139 → 6.20 결승 D-257 순. `DEFAULT_EVENTS` 도 `config.json` 과 동일한 5종(토너먼트 10/30)으로 동기화.
3) **한글 대사 줄바꿈 금칙 처리**: `js/draw/draw_dialog.js`(색상 본문 경로)와 `js/core.js` `bodyText`(일반 본문 경로)에 금칙 세트 도입 — `) ] } ） 】 》 」 』 〉 ” ’ 、 。 . , ! ? … · : ; % ~ ' "` 는 줄 맨 앞에서 시작하지 않도록 직전 글자(들)를 함께 다음 줄로 넘기고, 여는 괄호 `( [ { （ 【 《 「 『 〈 “ ‘` 는 줄 끝에 남지 않게 처리. 텍스트 유실·중복 없음(단색/색상 경로 모두 원문 일치 검증).
4) **전투 버튼 클릭 좌표 어긋남(턴 종료 [E]·게임오버 '본게임으로 돌아가기')**: 원인은 Phaser 입력 변환이 부트 때 캐시한 `canvasBounds`·`displayScale` 에 의존하는데, iframe 이 숨겨지거나 크기·레이아웃이 바뀌면 캐시가 낡아 클릭 좌표가 표시 배율만큼 밀리는 것. `js/combat/bridge.js` 에서 `InputManager.transformPointer` 를 매 이벤트마다 live `getBoundingClientRect()` 기준 `(pageX - rect.left) * 1080/rect.width` 로 환산하도록 교체(하드닝). `js/minigame/combat_mount.js` `show(true)` 시 강제 레이아웃 → `scale.getParentBounds(true)` → `scale.refresh()` 로 숨김 동안 0으로 접힌 Phaser canvas 크기를 복원하고, 재사용 대기 시간을 1200→2500ms 로 늘려 재개봉 시 불필요한 전체 리로드를 줄임. `combat/index.html` 스크립트 캐시 쿼리 `?v=20261224a` 로 올림. Playwright(860×1340 등)에서 Phaser 캐시를 일부러 망가뜨린 상태에서도 정중앙 클릭으로 턴 종료·게임오버 복귀가 동작.
5) **토스트가 상단 HUD 를 덮음**: `js/layers.js` `DrawToast.draw` 시작 Y 를 HUD 하단(좌상단 날짜 카드+시즌 줄, 우상단 상태 카드 중 더 아래) +16 아래로 배치, 토스트 간격 16px·등장 슬라이드 -10px 로 조정. 두 토스트 동시 표시에도 HUD 미가림·상호 비겹침.
6) **모달 상단과 HUD 시즌 예고 줄 겹침**: 모달이 열리는 동안 `DrawHub.setSeasonalHidden(true)` 로 좌상단 시즌 예고 줄을 숨기고(버퍼 dirty 재렌더), 닫히면 즉시 복원. 스케줄·스탯 모달 모두 겹침 0.
7) **크롤 가독성·잔상**: `js/draw/draw_text_crawl.js` — 줄 블록 뒤 반투명 검정 암막 판(둥근 모서리, 은은한 금테) 추가, 텍스트를 더 밝은 금색 그라데이션 + 두꺼운 진한 외곽선/그림자가 있는 전용 렌더러로 교체, 자동 축소 최소 폰트 20→24·가용폭 96px 확대. `js/layers.js` `setVisible('text_crawl', false)` 시 `DrawTextCrawl.clear()` 를 항상 호출해 넛지(▼)·라인 잔상 원천 차단.
8) **레이더 6축 한글 이름**: `modal_status.js` `drawHex` — 각 꼭짓점 아이콘 배지 바깥쪽(오른쪽/왼쪽)에 공식 라벨(`지능·도덕성·체력·마법·매력·카리스마`, `statsMeta.hex.label`)을 18px 로 표시. 수치·레이더·바·탭과 겹침 없음.
9) **문구·오타·불일치**:
   - `script_system.json` 튜토리얼 `왼쪽은 연차·날짜·소지금` → `왼쪽은 연도·날짜·소지금`.
   - `script_system.json` `duel_club_tourney` 도비 대사 `결투 클럽 토너먼트 참가 여부를 묻는 듯합니다!` → `결투 클럽 토너먼트에 참가할지 여쭤보러 오신 것 같아요!`.
   - `config.json` `events` 결투 클럽 토너먼트 `day 15` → `day 30`(실제 발동은 10월 말 텀 종료 후). 스탯 모달·HUD 표기 일치.
   - 대화 선택지 버튼(`js/chips/chip_button_dialog.js`): `btn_dialog.png` 가 양끝 투명 검은 그라데이션뿐이라 어두운 화면에서 텍스트만 떠 보이던 문제 → 반투명 둥근 배경 + 얇은 금테(눌림 시 밝은 금테)를 공용 스타일로 보강.
   - `맞춰 공로도` 문장은 이미 이전 수정으로 `맞춘 공로도` 로 교정되어 잔존 0.
   - 하단 `?` 아이콘은 `icon_social.png`(사교 메뉴, `ui_social`)이고 `☰` 는 `icon_menu.png`(관리 장부, `ui_menu`)로 서로 다른 메뉴 — 중복 아님(의도된 구성, 변경 없음).
10) **추가 사용자 지시 — 녹턴앨리 술집 알바 일러스트 6장(_00/_01 50:50 랜덤)**: 원본 1088×1088 RGB PNG 6장을 그대로 복사해 `assets/image/slide/work_bar_{fail,progress,success}_{00,01}.png` 저장, `slideshows.json`/`slide.json` 에 6키 등록. `script_work.json` — `work_bar_pick_{progress,success,fail}` (`eval_chance` 50) + 각 `*_00`/`*_01` `set_slide` 트리거 9종을 추가하고 `work_bar`·`work_bar_day_succ`·`work_bar_day_fail` 의 기존 `set_slide` 를 picker 호출로 교체. 실제 `work_bar_day_succ/fail` 흐름과 picker 양분기 모두 `_00`/`_01` 렌더 확인(기존 `work_bar_*` 단일 키도 호환 유지).
11) **추가 사용자 지시 — 해변 바캉스(`vac_beach_slide`) 8장 랜덤 순서 켄번즈**: 원본 1088×1088 RGB PNG 8장을 `vac_beach_00..07.png` 로 그대로 복사, `slideshows.json` `vac_beach_slide` 에 `files`(8장)·`shuffle: true`·`kb: true` 설정. `js/draw/draw_slideshow.js` 에 다중 이미지 지원 추가(`files` 2장 이상 + `kb` → 셔플 순서로 한 장씩 켄번즈(4.8초) → 0.9초 디졸브로 다음 장, 한 바퀴 돌면 현재 장을 유지하고 나머지를 다시 셔플; 기존 단일 `file` 항목 동작 무영향). `debugState.multi` 로 검증용 상태 노출.
12) **추가 사용자 지시 — 퀴디치 우승 슬라이드 교체**: `slideshows.json` `ev_quidditch_champion` `file` → `ev_promo_flying_wronski.png`(기존 저장소 원본 1024×1024), `slide.json` 도 동일하게 정렬. 기존 `ev_quidditch_champion.png` 파일은 남겨 둠.
13) **추가 사용자 지시 — 마법수업 슬라이드 3장 교체**: 첨부 JPG(1088×1088 RGB)를 리사이즈 없이 동일 크기 RGB PNG 로 변환해 `class_magic_{fail,progress,success}.png` 덮어쓰기(매핑 이름 유지).
14) **추가 사용자 지시 — `end_hidden_karina_return` 매핑**: `slideshows.json` `end_hidden_karina_return.file` → `end_career_20_archwitch.png` (`slide.json` 에는 해당 키 없음, 기존 파일 유지).
15) **추가 사용자 지시 — 해리의 간호(`ev_harry_nursing_care`) 슬라이드 교체**: 첨부 JPG(1536×1536 RGB)를 리사이즈 없이 동일 크기 RGB PNG 로 변환해 `assets/image/slide/ev_harry_nursing_care.png` 덮어쓰기(기존 1024×1024 → 1536×1536, 매핑 이름 유지, `slideshows.json`/`slide.json` 변경 없음).
- **검증**: `tools/lint_triggers.js` (브라우저 실행, node 미설치 환경) **치명 오류 0** — 트리거 1,099·JSON 0·중복 0·깨진 참조 0·선택지 대기 누락 0·에셋 누락 0, 경고 207(슬라이드 키 없음 20·고아 67 등 기존 수준). 수정 JS 15종 `new Function` 문법 검사 전부 OK, JSON 6종 파싱 OK. Playwright `/workspace/work/playtest_fix_20261224/` — `verify_main.py` **21/21**, `verify_assets.py` **21/21**, `verify_combat.py` **5/5**, 전 세션 console.error 0·pageerror 0·HTTP≥400 0. 스크린샷: `shots/fix_01_status_modal.png`·`fix_02_schedule_modal.png`·`fix_03_toasts.png`·`fix_04_dialog_wrap.png`·`fix_05_dialog_buttons.png`·`fix_06_crawl_bright.png`·`fix_07_vac_rest_dorm.png`·`fix_08_vac_beach_1.png`·`fix_08_vac_beach_2.png`·`fix_09_work_bar_progress_00.png`·`fix_10_class_magic_progress.png`·`fix_11_quidditch_champion.png`·`fix_12_combat_turn_end.png`·`fix_13_combat_gameover.png`. `malfoy.html` BUILD_TAG 20261224-1055.

## 2026-12-24 10:44 기숙사 휴식(vac_rest_slide) 4장 셔플 켄번즈 슬라이드쇼
- **추가 사용자 지시 — `vac_rest_slide` 4장 셔플 켄번즈**: 첨부 JPG 3장(1024×1024 RGB)을 리사이즈 없이 동일 크기 RGB PNG 로 변환해 `assets/image/slide/vac_rest_01.png`(소파에 기대어 잠든 모습)·`vac_rest_02.png`(찻잔 마시는 모습)·`vac_rest_03.png`(하품·기지개)로 저장(기존 `vac_rest_slide.png` 유지). `slideshows.json` `vac_rest_slide` 에 `files`(4장)·`shuffle: true`·`kb: true` 설정(`fb0c63a` 다중 이미지 랜덤 켄번즈 그대로 활용). 검증: JSON 파싱 OK, Playwright `/workspace/work/vac_rest_20261224/verify_rest.py` **13/13 PASS** — `vac_rest_dorm` 진입 시 `hide_stand` 유지·slideshow modal·4장 로드(1024×1024)·켄번즈 이동·셔플 전환·4장 한 바퀴 순환 후 반복·flow 종료 후 `set_idle` 복귀, console.error 0·pageerror 0·HTTP≥400 0·crash 0. 스크린샷 `shots/rest_01_first.png`·`rest_02_second.png`·`rest_03_cycle.png`.

## 2026-12-24 11:11 복장별 기숙사 휴식 밸런스 + 실크파자마·블랙슬립 전용 셔플 켄번즈 슬라이드
1) **슬라이드 이미지 8장 추가 (1088×1088 RGB PNG, 리사이즈 없음)**: 첨부 JPG를 그대로 RGB PNG로 변환해 `assets/image/slide/`에 저장 — `silk_pajama`: `vac_rest_pajama_00.png`(잠든 모습)·`vac_rest_pajama_01.png`(하품·기지개)·`vac_rest_pajama_02.png`(찻잔 들고 응시)·`vac_rest_pajama_03.png`(차 마시는 모습), `black_slip`: `vac_rest_slip_00.png`(차 마시는 모습)·`vac_rest_slip_01.png`(하품·기지개)·`vac_rest_slip_02.png`(찻잔 들고 응시)·`vac_rest_slip_03.png`(잠든 모습 — 추가 지시로 4번째 컷 추가).
2) **`assets/json/slideshows.json`**: `vac_rest_pajama_slide`(4장)·`vac_rest_slip_slide`(4장) 추가, 각각 `shuffle: true`·`kb: true`. 기존 `vac_rest_slide`(4장)는 일반 복장용으로 유지.
3) **`assets/json/script_vacation.json` 복장별 슬라이드 선택**: `vac_rest_dorm`은 `hide_stand` 유지, `_cloth`에 따라 `black_slip` → `vac_rest_slip_slide` / `silk_pajama` → `vac_rest_pajama_slide` / 그 외 → `vac_rest_slide`.
4) **기숙사 휴식 회복량 개편** (기존 합계 피로 -60·스트레스 -40에서 일반 복장을 완화):
   - 일반 복장: 1턴 피로 -9·스트레스 -3 ×3 + 마무리 -3/-3 = **피로 -30 · 스트레스 -12**
   - `silk_pajama`: 1턴 -13/-8 ×3 + 마무리 -6/-4 = **피로 -45 · 스트레스 -28**
   - `black_slip`: 1턴 -16/-12 ×3 + 마무리 -7/-6 = **피로 -55 · 스트레스 -42**
   - 도비 마무리 대사(정확한 수치 + 복장 팁): 일반 `"【변동】 피로도 -30 · 스트레스 -12 (실크파자마·블랙슬립을 입으면 스트레스가 훨씬 더 잘 풀려요!)"` / 실크파자마 `"【변동】 피로도 -45 · 스트레스 -28 (실크파자마 보너스!)"` / 블랙슬립 `"【변동】 피로도 -55 · 스트레스 -42 (블랙슬립 보너스!)"`, 토스트 문구는 유지.
- **검증**: JSON 파싱 OK, `tools/lint_triggers.js` **치명 오류 0** (트리거 1,099·경고 207, 기존 수준). Playwright `/workspace/work/vac_rest_outfit_20261224/verify_outfits.py` **53/53 PASS** — 일반/`silk_pajama`/`black_slip` 3복장 실진입(`vac_rest`→`vac_rest_dorm`): 복장별 정확한 슬라이드 키·`hide_stand`·slideshow modal·다중 켄번즈·4장 로드(일반 1024×1024 / 파자마·슬립 1088×1088)·셔플 전환·4장 한 바퀴 순환 후 반복·셔플 다양성, 실제 `_fatigue`/`_stress` 차감 `-30/-12`·`-45/-28`·`-55/-42` 일치·도비 마무리 대사 정확 일치·토스트·`set_idle` 복귀. `black_slip`은 비패스트(실시간 클릭) 흐름으로도 `-55/-42`·마무리 대사·토스트 확인. 전 세션 console.error 0·pageerror 0·HTTP≥400 0·crash 0. 스크린샷 `/workspace/work/vac_rest_outfit_20261224/shots/` — `rest_uniform_01..04_end.png`·`rest_silk_pajama_01..04_end.png`·`rest_black_slip_01..04_end.png`·`rest_black_slip_04_summary.png`.

## 2026-12-24 12:35 텍스트 크롤 암막 배경 제거 + 디버그 UI 기본 숨김
1) **텍스트 크롤 반투명 검은 배경 원복** (`js/draw/draw_text_crawl.js`): `fb0c63a`에서 가독성 보강용으로 추가한 반투명 검정 암막 판(`drawPlate`, `rgba(0,0,0,0.56)` 둥근 사각형+금테)과 관련 상수(`FRAME_PAD_X/Y`)·판 크기 계산을 완전히 제거. 글자는 밝은 금색 그라데이션 + 얇은 진한 외곽선/그림자(`lineWidth = max(3, size*0.1)`, `shadowBlur 7`, `offsetY 2`)로만 그려 밝은 일러스트 위에서도 읽히게 유지. 줄 자동 축소(최소 24px·가용폭 `SCENE_W-96`)와 `layers.js`의 `setVisible('text_crawl', false)` 시 `DrawTextCrawl.clear()` 잔상 제거는 그대로 유지.
2) **상단 트리거 콤보박스(`#toolbar`)·하단 초록 로그(`#log`) 기본 숨김** (`malfoy.html`): `body.nodebug` 조건을 기본 적용으로 반전 — `if (!/[?&]debug=1\b/.test(location.search)) document.body.classList.add('nodebug');` (디버그 UI가 필요할 때만 `malfoy.html?debug=1`). `tools/editor.html`의 `?debug=0` 프레임도 그대로 숨김 유지.
- **검증**: Playwright `/workspace/work/revert_crawl_bg_20261224/verify_crawl.py` **21/21 PASS** — JS 2종 `new Function` 문법 OK, 기본 `malfoy.html`(쿼리 없음)에서 `body.nodebug`·`#toolbar display:none`·`#log display:none`·캔버스 뷰포트 540×960 가득, `?debug=1`에서 둘 다 표시, 실제 `opening` 트리거 크롤에서 암막 판 제거 확인(크롤 켠 프레임과 끈 프레임 비교 — 변경 픽셀 5.1%가 글자 영역에만 있고 구 암막 판 좌우 열 diff 0), 레이어 숨김 시 잔상 0, 전 세션 console.error 0·pageerror 0·HTTP≥400 0. 스크린샷 `shots/crawl_no_bg.png`·`shots/main_clean.png`. `malfoy.html` BUILD_TAG 20261224-1235.

## 2026-12-24 13:21 결투 클럽 토너먼트 1승 후 끊김 수정 + 슬라이드쇼 중 스탠드 노출 근본 차단
1) **결투 클럽 토너먼트 16강 승리 후 흐름 끊김** (`assets/json/script_system.json` `duel_club_fight`): `open_full_modal_adventure` 한 줄만 있어, 월말 체인(`sys_month_execute` → `sys_month_end_events_go` → `dual_prepare_entry` → `duel_club_tourney`) 위에서 전투가 끝나면 `FullModalAdventure.done()` 의 `resumeFromFullModal()` 뒤 상위 체인이 페이드/타이틀 대기로 멈춰 `I.running || I.waiting` 이 참이 되고 `on_result(duel_result → duel_club_result)` 폴백이 통째로 건너뛰어졌다(1승에서 `_tourney_active=1`, `_tourney_round=0` 인 채 정지). `duel_club_fight` 에 `{"cmd":"run","trigger_id":"duel_club_result"}` 를 명시적으로 붙여 전투 직후 승리/패배 분기가 항상 이어지게 했다. 이때 `duel_club_result → duel_club_victory/defeat` 가 대화 대기(`wait_for_dialog_touch`/`wait_for_dialog_button`)에 걸리므로 `done()` 의 `on_result` 폴백은 실행되지 않아 중복 실행은 없다(Playwright 로 4전·우승 보상 1회씩, `dual_cup_wins +1` 1회 확인).
   - **`arena_fight` 확인**: `open_full_modal_adventure` 뒤에 같은 프레임의 인라인 `run_if _adventure_result == 1 → arena_win/arena_lose` 가 이미 있어 결함 없음(수정 불요). 실플레이 4연전 우승 상금 +1,500 G 1회·중복 없음 확인.
   - **중단(Esc) 보강** (`js/draw/fullmodal_adventure.js` `done()` abort 경로): 중단 시 `_adventure_result` 를 0(패배)으로 기록해 직전 전투의 1 이 남아 승리로 처리되는 일을 막았다(Esc → `duel_club_defeat` 1회 → `_tourney_active=0`).
2) **승급 이벤트(`class_promo_*`) 슬라이드 중 카리나 스탠드 노출** (`assets/json/script_part3.json`): `class_promo_*` 20종 전부 `show_stand` 로 시작해 슬라이드 뒤로 스탠드가 보였다 — 19종의 `{"cmd":"show_stand"}` → `{"cmd":"hide_stand"}`, 매크로형 `class_promo_charms_mid` 는 `scene_start` 에 `"stand": false` 추가. 각 트리거는 `close_modal_slide`→`hide_dialog`→`set_idle`(또는 `scene_end`)로 끝나며 `set_idle` 이 스탠드를 다시 표시한다.
3) **슬라이드쇼 중 스탠드 렌더 레벨 근본 차단** (`js/layers.js`): `modalKind==='slideshow' && visible.modal` 인 동안 `logicalOn('stand')` 를 false, `drawFxLayer('stand')` 를 render skip(고스트 포함). `visible.stand` 플래그는 보존하므로 슬라이드가 닫히면 원래 상태대로 자동 복귀한다. 월간 일정 중에는 `fullmodal_quidditch.js` 의 이벤트씬 컷신(`isSlideCutscene`)이 양보(배경 유지)하므로 스탠드만 확실히 가려진다. `open_modal_slide` 이후 `show_stand` 를 되살리는 예외 트리거는 전수 스캔 0건.
- **검증**: `node tools/lint_triggers.js` **치명 오류 0**(트리거 1,099, JSON 0·중복 0·깨진 참조 0·선택지 대기 누락 0·에셋 누락 0, 경고 207 기존 수준), JSON 파싱 OK, `node --check` 수정 JS 3종 통과. Playwright 실UI(실제 대화 버튼 좌표 마우스 클릭 + 전투 iframe 폴리시) `/workspace/work/duel_fix_test/` — **결투 클럽(월말 체인 실진입 `sys_month_execute` 1995.10)**: 16강→보상→8강(1차 중단검증 `chain_r16_month.json`) / 16강→8강→4강→결승→우승→챔피언의 일격→`dual_cup_wins 1`→`_tourney_active 0`·`_tourney_round 4`→11월 idle 복귀(`chain_r16_full_month.json`, 전투 4회·보상 선택 4회·승리 대사 4회·우승 대사 1회·중복 0, `_chm 30→40`, `_int 30→42`) / 패배(`chain_defeat_month.json`·`chain_...`: `duel_club_defeat` 1회, `_tourney_active 0`, 월말 체인 정상 진행 후 11월 idle) / 루트 `duel_club_tourney` 패배 후 `set_idle` 복귀(`result_defeat_root.json`: control/stand/hub true·bg dorm) / Esc 중단 패배 처리(`chain_abort_root.json`, 직전 `_adventure_result=1` 이어도 승리 처리 안 됨). **녹턴앨리 투기장**(`chain_arena.json`): 4연전 우승, `_coin 1000→2500 (+1500)`, `_arena_active 0`, 중복 0. **승급 이벤트**: `class_promo_charms_mid`(scene_start `stand:false`)·`class_promo_dada_mid` 슬라이드 중 `stand=false`·`modalKind='slideshow'`, 종료 후 `stand=true`·`bg dorm`·modal null(`result_promo.json`). **레이어 가드(월간 일정 컨텍스트 재현)**: `class_promo_charms_mid`·`fatigue_hospitalization`(`ev_hospital_bed`)·`vac_rest_dorm` 3곳 모두 슬라이드 800ms 동안 `DrawStand.draw` 호출 0회(병원행은 `visible.stand` 플래그가 true 여도 렌더 0회로 가드 증명), 종료 후 스탠드 그리기 1프레임 이상 정상·`stand=true`. 스크린샷 `/workspace/work/duel_fix_test/hospital_no_stand.png`·`promo_class_promo_charms_mid.png`·`promo_class_promo_dada_mid.png`·`promo_charms_mid_layered.png`·`vac_rest_dorm_layered.png`. 전 세션 console.error 0·pageerror 0·HTTP≥400 0. `malfoy.html` BUILD_TAG 20261224-1321.

## 2026-12-24 13:25 바니걸 무대의상(obn/oba/obs/obk) 투명 WebM 4종 추가 + stage_costume 'b' 연결
`assets/webm/`에 `obn.webm`(neutral)·`oba.webm`(angry)·`obs.webm`(smile)·`obk.webm`(sick) 신규 추가 — 672×1344, 24fps, VP9 `yuva420p`, ALPHA_MODE=1, 무음 (428/428/428/445프레임). 첨부 MP4 4조각(b→s0→s1→s2)을 클립별 16×16 블록 공간 배경 모델 + 프레임별 이득장으로 크로마키(despill·엣지 소프트)하고, 스타트/엔드 프레임이 정확히 주어져 RIFE 보간·끝프레임 컷 없이 그대로 병합(경계 프레임 비동일 → 중복 제거 없음). `js/draw/draw_stand.js`: `stage_costume: 'd'` → `'b'`(바니걸 무대의상 전용 클립 obn/oba/obs/obk), `CLOTHS`에 `'b'` 추가·`CLOTH_AGES={b:['o']}`로 young(y) 분기 없이 o로 폴백, yb* 클립은 등록 제외(404 방지). 검증: 4종 libvpx 디코드 오류 0·알파 검수 이미지 `obn/oba/obs/obk_alpha_check.png`, Playwright `/workspace/work/ob_stand_check_20261224/check_stand.py` — stage_costume→prefix obn·영 나이도 obn 폴백·obn 재생·oba 전환 대기·구 4클립 앵커 4쌍 유지·신규 4종 앵커 3쌍(끝 포즈가 골든과 diff 0.025~0.029로 임계 0.02 살짝 넘어 마지막 구간은 영상 끝까지 재생 후 전환)·HTTP≥400 0·console.error 0.

## 2026-12-24 17:01 L3 퀴디치 컵 승점 판정 누락 수정 + 모험 맵 4지역 양피지 배경·위저딩월드 잉크 아이콘 5종 통일
1) **L3 퀴디치 컵 승점 판정** (`assets/json/script_part1.json`): `quididch_r3` 출전 분기가 3차전 승리(`_quididch_result == 1`)일 때만 `quididch_cup_judge` 로 가고 패배 시 `quididch_r3_lose` 로 직행해, 1·2차전을 모두 이겨 `_qdcup_pts = 6` 을 확보해도 결승전에서 지면 "트로피를 놓쳤다"고 오판하던 문제. 출전 분기는 이제 승패와 무관하게 `quididch_cup_judge` 로 가고(`_qdcup_pts >= 6 || (_qdcup_pts >= 5 && _qdcup_diff > 0)`), `quididch_cup_champ` 가 3차전 결과에 따라 대사만 분기한다 — 승리 `quididch_champ`(기존), 패배 `quididch_champ_pts`(신규 "결승전에서는 스니치를 놓쳤지만… 승점 1위"). 수여 버튼·보상 스위치·호감도 70 분기·`quididch_r3_end` 는 `quididch_champ_award` 로 분리해 모든 우승 연출이 공유. 3차전 기권(`case "1"`)도 승점 변동이 없으므로 같은 승점 조건으로 판정해 6점 보유 시 `quididch_champ_forfeit`("결승전은 기권했지만…") 우승, 미달 시 기존대로 `quididch_r3_end`.
   - **검증**: 실제 퀴디치 미니게임(자동 라인업 + 결과 고속 진행)으로 Playwright 5시나리오 — ① 6점+r3패 → 우승 대사·트로피·배지·`quididch_cup_wins 1`·스트레스 -20·소지금 +500(중복 0) ② 3점+r3패 → "트로피를 놓쳤어"·스트레스 +20·트로피 없음 ③ 6점+r3승 → 기존 승리 우승 경로 그대로 ④ 6점+기권 → 기권 우승 대사·보상 1회 ⑤ 3점+기권 → "트로피를 놓쳤어"·스트레스 +20·트로피 없음. 5건 모두 `season_qd_r3=1`·idle 복귀·console.error 0·pageerror 0. 결과 `/workspace/work/map_l3_update_20261224/l3_test_result.json`.
2) **모험 맵 4지역 양피지 배경** (`js/combat/region.js` `RegionRunScene.build`, `js/combat/scenes_main.js` preload): 기존 둥근 모서리 양피지 패널(위치·크기·테두리·제목·범례 배치 유지) 안에 지역 배경을 cover 크롭 + 세피아 틴트(`0xcbb48a`)로 깔고 `0xd8ccb0` α0.76 베이지 레이어 + 상·하·좌·우 세피아 비네트(`0x4a3a24`)를 geometryMask(둥근 모서리)로 잘라 덮었다. 배경 매핑은 본편 `sys_exec_adv_*` 의 `set_background` 와 동일 — south→`forest_south`, east→`forest_east`, north→`ruins_north`, west→`dungeon_west`(mode==='region' preload 에 4종 추가 로드). 양피지 위 저대비 보강: 비경로 선 `0x5b4b36` α0.6·경로 선 `0x7a5510` 4.5px, 도달 원 `0x7a5510` 3.5px α0.98, 제목 `#2f2617`, 노드 아이콘 뒤 은은한 크림 메달리온, 범례 아이콘 메달리온(r20) 추가.
3) **위저딩월드 잉크 아이콘 5종** (`assets/image/combat/enemies/normal/*MapIcon.png`): `work/pending_assets/icon_{monster,elite,rest,boss,event}_raw.png`(1024 흰 배경) → `#231c16` 잉크 단색 + 잉크 농도 기반 AA 알파 램프(내부 닫힌 흰 공간까지 투명), 가는 선 보강(블러-맥스 + 감마 0.82), 잉크 바운딩박스 정사각 크롭(여백 7%) → 512×512 RGBA LANCZOS 로 **Monster/Elite/Rest/Boss/EventMapIcon.png** 교체(구 128×128, EventMapIcon 은 `?` 양피지 두루마리). `ChestMapIcon.png` 파일은 유지하고 `js/combat/mapdata.js` `TREASURE.img` 를 `EventMapIcon.png` 로 바꿔 맵 노드·범례의 보물도 `?` 아이콘으로 통일.
- 검증: 이 환경에 `node` 가 없어 `tools/lint_triggers.js` 의 브라우저 코어(`TriggerLinter.analyze`)로 동일 검사 → **치명 오류 0**(트리거 1,102 / JSON·중복 ID·깨진 참조·선택지 대기 누락·잘못된 switch·에셋 누락 0, 경고 207 기존 수준), 수정 JS 3종 `new Function` 파싱 OK. Playwright 4지역 캡처 `/workspace/work/map_l3_update_20261224/map_{east,south,west,north}.png` + 진행 상태 `map_south_progress.png`(패널 밖 배경 누출 0 — 좌우·상단 여백 최대 휘도 48, console.error·pageerror·HTTP≥400 0). `combat/index.html` 스크립트 캐시버스터 `?v=20261224b`, `malfoy.html` BUILD_TAG 20261224-1701.

## 2026-12-24 17:04 모험 맵 노드 메달리온 제거 — 잉크 아이콘을 양피지 위에 직접 표시
`js/combat/region.js` `RegionRunScene.build`: 노드 아이콘 뒤에 깔던 크림/베이지 동그라미 메달리온(`0xe9dfc2` fillCircle, r30/보스 r46)을 제거해 잉크 아이콘이 양피지 배경 위에 직접 그려지게 했다. 클릭 가능한 다음 노드의 금색 외곽 링(`0x7a5510` strokeCircle r38/보스 r56)은 유지하되 안쪽 금색 채우기(`0xf0d489` α0.34)만 제거. 하단 범례의 작은 메달리온(r20)은 어두운 바깥 배경 위 가독성용이므로 그대로 유지. 검증: Playwright 캡처 `/workspace/work/map_medallion_removal_20261224/map_{south,west,south_progress}.png` 육안 검수 — 노드 뒤 원 없음·양피지 위 잉크 아이콘 직접 표시·도달 노드 금색 링·범례 메달리온 정상, console.error·pageerror·HTTP≥400 0, `region.js` `new Function` 파싱 OK. `combat/index.html` `?v=20261224c`, `malfoy.html` BUILD_TAG `20261224-1704`.


## 2026-12-25 15:13 BUGS_REPORT #1 상점 피치 카운터 분리 + #3 ROOT_RESET 가드 run() 승격

1) **상점 NPC 피치 대사 카운터 분리** (`assets/json/script_system.json` `sys_shop_pitch_{wand,potion,cloth,book}`): 네 트리거가 공유하던 `shop_pitch_i` 를 카테고리별 독립 카운터 `shop_pitch_{wand,potion,cloth,book}_i` 로 분리. 각자 자기 배열의 `[shop_pitch_<cat>_i || 0]` 번째 대사로 시작해 호출마다 1씩 증가(`((shop_pitch_<cat>_i || 0) + 1) % 4`) — 상점 간 상태 간섭 제거, 첫 방문도 0번째 대사부터. 기존 `shop_pitch_i` 를 읽는 다른 트리거·JS 는 없음(세이브에 남은 옛 변수는 무해).
2) **`ROOT_RESET_TRIGGERS` 가드를 `js/interpreter.js` `run()` 본체로 승격**:
   - 루트 프레임 교체를 `startRoot()` 단일 구현으로 모아 `run()`·`callSub()` 가 공유. `callSub` 경로(`run` 커맨드·`run_if`·`run_foreach`·버튼 등)에서 `ROOT_RESET_TRIGGERS`(`mainmenu_ng_plus`·`mainmenu_new_game`·`ui_main_menu`·`mainmenu_continue`)를 만나면 어느 경로든 루트 단일 프레임으로 교체하고, 액션 핸들러의 중복 리셋 블록은 제거.
   - `pump()` 재진입 플래그(`pumping`)로 pump 루프 안에서 루트 리셋이 일어나도 `pump()` 를 재귀 호출하지 않고 현재 루프가 이어서 실행(무한 재귀 방지).
   - `run()` 본체에 루트 리셋 가드 추가: 진행 중인 흐름(`running`/`waiting`/스택)이 있을 때는 `ROOT_RESET_TRIGGERS` 와 `ACTIVE_UI_RESTART_TRIGGERS`(상점·소유품·일정 모달의 탭/닫기/항목 클릭 갱신, 결투 클럽 토너먼트 전환 — `ModalShop`·`ModalInventory`·`ModalSchedule`·`FullModalAdventure` 가 외부 run/chooseButton 으로 부르는 트리거)만 루트를 교체할 수 있고, 그 밖의 외부 run(예: 진행 중 `ui_status`)은 스택을 날리지 않고 무시(경고 로그). `set_idle` 은 기존 `idleGuardReason` 가드 유지.
- **검증**: 이 환경에 `node` 가 없어 `tools/lint_triggers.js` 브라우저 코어(`TriggerLinter.analyze`)로 동일 검사 — **치명 오류 0**(트리거 1,102·JSON 0·중복 0·깨진 참조 0·선택지 대기 누락 0·에셋 누락 0), 경고 207(이전과 동일: 고아 67·슬라이드 키 없음 20·firedWriteOnly 28·readOnly 4·writeOnly 88). 수정 JS `new Function` 파싱 OK, `script_system.json` 파싱 OK. Playwright `/workspace/work/bugs_1_3_fix_20261225/verify.py` **66/66 PASS**: #1 4카테고리 독립 순환(첫 대사 0번째·카테고리 간 비간섭·wrap·세이브 저장) + 실제 상점 진입 UI(올리밴더 첫 피치 0번째 대사·탭 전환·나가기), #3 진행 중 `run(ui_status)` 차단(대기 보존·경고)·차단 후 흐름 정상 완료·idle 상태 `ui_status` 정상·`run_if`/`run` 커맨드/외부 호출 ROOT_RESET 루트 초기화·idle 가드 로그 0·`sys_confirm_new_game → mainmenu_new_game` 실제 오프닝 재시작, 모달 UI 재시작(상점 탭·소유품 탭/닫기) 무영향. 전 세션 console.error 0·pageerror 0·HTTP≥400 0. 회귀: `revert_crawl_bg_20261224/verify_crawl.py` **21/21**, `vac_rest_outfit_20261224/verify_outfits.py` **53/53** PASS. 스크린샷 `bugs_1_3_fix_20261225/shots/` — `shop_pitch_wand_0.png`·`shop_tab_sell.png`·`status_modal_idle.png`·`confirm_new_game.png`·`opening_after_newgame.png`·`inv_tab_magic.png`. `malfoy.html` BUILD_TAG `20261225-1513`.


## 2026-12-25 15:30 포션 중복 구매 허용 ("포션은 있어도 또 살수있게 해줘")

- **원인**: `js/draw/modal_shop.js` `entries()` 구매 탭 목록이 `!isOwned(e.itemId)` 로 이미 보유 중인 모든 아이템을 걸러내, 약방 포션 10종도 1개 보유하면 진열에서 사라지고 품절처럼 보였다. 또한 `js/interpreter.js` `check_inv_space` 가 같은 아이디를 보유 중이면 빈칸 검사를 통과시켜, 가방이 가득 찬 상태에서 포션을 다시 사면 골드만 빠지고 아이템이 증발할 수 있었다(중복 구매 허용 시 생기는 회귀).
- **수정**:
  - `js/data.js`: `isConsumableItem(itemId)` 추가 — `items.json` 스키마 기준으로 `potion` 필드(변신약 6종) 또는 `karinaModeInv`가 `use_*` 인 소모품(진정제·활력·이성·사랑 4종)을 소모품으로 판정. 약방 `sys_shop_enter_potion` 진열 10종과 정확히 일치(하드코딩 ID 목록 없음), 무기·의상·주문서·유물 상점 아이템은 전부 false.
  - `js/draw/modal_shop.js`: 구매 탭 필터를 `D.isConsumableItem(e.itemId) || !isOwned(e.itemId)` 로 변경 — 소모품은 보유 중이어도 진열·재구매 가능, 비소모품은 기존대로 보유 시 숨김(중복 구매 차단 유지).
  - `js/interpreter.js`: `check_inv_space` 의 `|| arr.some(same id)` 제거 — 중복 포션도 가방의 새 칸을 쓰므로 빈칸이 없으면 가방 가득 안내로 막고 골드는 차감하지 않는다.
- **수량 동작 확인**: 인벤토리는 아이템별 칸 슬롯 방식이라 중복 구매 시 귀중품 탭에 별도 칸으로 2개가 쌓이고, 판매 탭에는 보유 수량만큼(2칸) 표시되어 하나씩 2→1로 차감·판매(110G)된다. 포션 사용 시에도 `remove_item` 이 한 칸만 지워 2→1로 줄고 효과(진정제 스트레스 -25)는 정상 적용. 별도 수량(스택) UI 변경은 하지 않았다.
- **검증**: `node` 없어 브라우저 코어 린터 — **치명 오류 0**(트리거 1,102, 경고 207 이전과 동일). `js/data.js`·`interpreter.js`·`modal_shop.js`·`modal_inventory.js` `new Function` 파싱 OK, `script_system.json`·`items.json` 파싱 OK. Playwright `/workspace/work/potion_dup_buy_20261225/verify.py` **65/65 PASS**: 소모품 판정 집합=약방 10종 일치, 진정제 1개 보유 상태에서 약방 구매 탭에 그대로 진열·실제 클릭 구매 성공(5000→4780G, 1→2개), 판매 탭 2칸 표시 후 1개 판매(2→1, 4780→4890G), 추가 구매 후 인벤토리 귀중품 탭 2칸 표시·실제 사용(2→1, 스트레스 50→25), 지팡이 상점(보유 지팡이 손질 키트)·의상 상점(보유 스포츠수영복) 숨김 유지, 가방 96칸 가득+보유 포션 시 구매 차단(골드/수량 불변). 전 세션 console.error 0·pageerror 0·HTTP≥400 0·crash 0. 스크린샷 `potion_dup_buy_20261225/shots/` — `potion_owned_shop_available.png`·`inventory_potion_x2.png`·`potion_sell_2copies.png`·`wand_shop_owned_blocked.png`·`cloth_shop_owned_blocked.png`·`after_use_stress25.png`. `malfoy.html` BUILD_TAG `20261225-1530`.

## 2026-12-25 17:38 피브스(폴터가이스트) 월말 이벤트 재등장 제거 + 호그와트 금역 `?`·사교 가드 정리

- **원인**: 2026-12-23 `55e426e`에서 호그와트 금역 `?`로 옮기며 지웠던 피브스 월말 조우 호출(`sys_check_calendar_events` → `sys_peeves_corridor_event`, 35% 확률)이, 이후 디렉팅 일괄 패치(`2ecfe65`)에서 같은 줄이 되살아나 월말마다 복도 피브스 이벤트가 다시 떴다.
- **수정**:
  - `assets/json/script_system.json` `sys_check_calendar_events`: `sys_peeves_corridor_event` 호출 `run_if` 줄 삭제 + 고아가 된 `sys_peeves_corridor_event` 트리거 삭제(월말 35% 랜덤 조우 제거). 피브스는 `config.json` `adv.roots`·`script_part5.json` `adv_north_peeves`의 호그와트 금역 `?` 노드로만 등장한다.
  - `assets/json/script_system.json` `sys_visit_peeves`: `fired_visit_peeves_3 == 1`이면 새 `sys_visit_peeves_done`(보상 없는 짧은 완료 대사 — 피브스 "말포이 아가씨랑 서기 도련님, 우리 놀이는 이미 끝났잖아! 이제 장난은 호그와트 금역에서나 칠 테니 기대하라고!" / 카리나 "흥, 복도가 한결 조용해져서 좋네…")으로 빠지도록 가드. 미완료 분기는 기존 `peeves_meet_count + 1`과 1/2/3단계 분기를 그대로 `sys_visit_peeves_chk3`으로 옮겨 동작 동일. 사교 2페이지의 `'폴터가이스트 피브스'` 메뉴는 유지.
  - `assets/json/script_part5.json` `adv_north_peeves` 분기 조건: 브로치를 이미 들고 있는 창(사교 2단계 완료·3단계 전 `fired_visit_peeves_2 == 1 && fired_visit_peeves_3 != 1`)에 금역 `?`에서 같은 브로치를 한 장 더 받지 않도록 `peeves_heir_unlocked != 1 && (fired_visit_peeves_2 != 1 || fired_visit_peeves_3 == 1)`로 보강(브로치를 판 뒤 `fired_visit_peeves_3 == 1`이면 기존대로 `adv_north_peeves_relic` 재지급).
  - `assets/json/script_part2.json` `visit_peeves_2_main`: 금역 `?`에서 먼저 브로치를 받아 `peeves_heir_unlocked == 1`이면 사교 2단계가 브로치를 중복 지급하지 않도록 인라인 `if` 가드(매력 +20은 유지, 도비 보상 문구도 "이미 갖고 있어요!" 분기).
- **검증**: `node` 없어 브라우저 코어 린터 — **치명 오류 0**(트리거 1,103 = 기존 1,102 − 고아 1 + 신규 2, 경고 207 동일: firedWO 28→27·writeOnly 88→89 — `cal_ev_fired`는 이제 쓰기만), JSON 파싱 OK. Playwright `/workspace/work/peeves_fix_20261225/verify.py` **125/125 PASS**:
  - `sys_check_calendar_events`를 10·11·2월(`cal_ev_fired=0`, `_month != 9`)에 실행해도 스파이 로그에 `sys_peeves_corridor_event`·`sys_visit_peeves`·`visit_peeves_*` 0회, `peeves_meet_count=0`, `fired_visit_peeves_*` 미설정.
  - 사교 피브스 완료(`fired_visit_peeves_3=1`, 브로치 판매 후 `peeves_heir_unlocked=0`)에서 `sys_visit_peeves` 직접 실행 및 사교 2페이지 `'폴터가이스트 피브스'` 실제 클릭 → `sys_visit_peeves_done`만 실행, `_chm·_mor·_stress`·`peeves_meet_count`·브로치 수 불변, 완료 대사 후 idle 복귀.
  - 정상 3단계(9→10회): `visit_peeves_3_main` 실행·매력 +15·도덕 +10·스트레스 0·`peeves_heir_unlocked=1`·`fired_visit_peeves_3=1`, 완료 후 재호출은 가드.
  - `adv_north_peeves` 분기 검증: 신규→`relic`(브로치 1·heir 1·`adv_lose_hp_15`), 보유 중→`repeat`(매력 +2·스트레스 -5·브로치 중복 0), 사교 2↔3단계 사이→`repeat`(중복 0), 판매 후(`f3=1`, heir 0)→`relic` 재지급, 무시 선택→지능 +1. `visit_peeves_2_main` 중복 가드 양쪽 확인.
  - `regionNodes('north')`에 `adv_north_peeves`(event) 포함, `east` 미포함. 실제 `sys_exec_adv_north` 지역 런(`/workspace/work/peeves_fix_20261225/region_check.py` 전 항목 PASS): `evPool`에 `adv_north_peeves`·맵 `?` 노드 배정·진입·선택지 2개·브로치 본편 인벤 귀속·전투 RUN HP −15(70→55)·지역 맵 복귀·`console.error 0·pageerror 0·HTTP≥400 0`.
  - 전 세션 `console.error` 0·`pageerror` 0·HTTP ≥400 0. 스크린샷 `peeves_fix_20261225/shots/` — `peeves_social_menu.png`·`peeves_social_done.png`·`peeves_chain_complete_idle.png`·`adv_north_peeves_*.png`·`north_region_map.png`·`north_region_after_peeves.png`. `malfoy.html` BUILD_TAG `20261225-1738`.


## 2026-12-25 17:58 죽은 사교 페이지(2페이지)·피브스 사교 트리거 체인 삭제

- **배경**: 현재 사교 메뉴(`sys_social_open_menu`)는 6개 항목만 쓰고 `sys_social_special_page1`·`sys_social_special_page2`는 어디서도 호출되지 않는 죽은 페이지가 됐으며, 두 페이지에서만 이어지던 피브스 사교 방문 체인(`sys_visit_peeves*` → `visit_peeves_*`)도 함께 끊겨 있었다. 사용자 승인("ㅇㅇ 치워버려")대로 삭제.
- **삭제 13개** — `assets/json/script_system.json`: `sys_social_special_page1`, `sys_social_special_page2`, `sys_visit_peeves`, `sys_visit_peeves_chk2`, `sys_visit_peeves_chk3`, `sys_visit_peeves_done` / `assets/json/script_part2.json`: `visit_peeves_1`, `visit_peeves_1_main`, `visit_peeves_2`, `visit_peeves_2_main`, `visit_peeves_3`, `visit_peeves_3_main`, `visit_peeves_locked`.
- **참조 확인**: 삭제 대상 13개 ID의 저장소 전체(JS 포함) 참조는 서로 간의 호출뿐이었고, 어떤 실행 루트(`opening`·`set_idle`·JS 호출)에서도 도달하지 않았다. `adv_north_peeves`·`adv_north_peeves_relic`·`adv_north_peeves_repeat`·`sys_sold_peeves_brooch`는 유지.
- **`assets/json/script_part5.json` `adv_north_peeves`**: `fired_visit_peeves_2/3`을 쓰던 분기 조건을 `peeves_heir_unlocked != 1`로 단순화(사교 체인 삭제로 `fired_visit_peeves_2`는 항상 미설정 → 기존 동작과 동일: 브로치 미보유 시 `adv_north_peeves_relic`, `peeves_heir_unlocked == 1`이면 `adv_north_peeves_repeat`).
- **미변경**: `slideshows.json`·`ev_visit_peeves_*` 이미지, JS 파일, `sys_social_open_menu`·`sys_visit_prefect_chain` 등 다른 트리거 전부 유지.
- **검증**: `node` 없어 브라우저 코어 린터(`TriggerLinter.analyze`) — **치명 오류 0**(트리거 1,103 → 1,090, JSON·중복 ID·깨진 참조·선택지 대기 누락·잘못된 switch·에셋 누락 0). 경고 207 → 210: 고아 67 → 71(삭제 페이지에서만 호출되던 `sys_visit_captain_chain`·`sys_visit_mcgonagall_chk2`·`sys_visit_prefect_chain`·`sys_visit_slughorn_chk2`가 새 고아로 잡힘 — 이들도 삭제 전부터 루트에서 도달 불가였고 지시대로 유지), writeOnly 89 → 88(`peeves_forest_shortcut`), 나머지(슬라이드 누락키 20·firedWO 27·readOnly 4) 동일. 12개 `script_*.json` 파싱 OK. Playwright `malfoy.html` 로드: 트리거 1,090개·삭제 ID 0·유지 ID 존재·`ui_social` 실행 시 사교 메뉴 6버튼 정상, `console.error`·`pageerror`·HTTP≥400 0. 스크린샷 `/workspace/work/peeves_dead_cleanup_20261225/smoke_social_menu.png`. `malfoy.html` BUILD_TAG `20261225-1758`.


## 2026-12-25 17:59 결투 클럽 토너먼트·지하 투기장 승리 3택 1 보유주문 보상

- **요청**: "결투클럽 토너먼트나 지하투기장의 경우, 승리 보상이 모험모드 전투승리와 같이 3장의 주문중에 하나만 선택하는 식이야. 여기서 보상으로 등장 가능한 주문은 인벤토리에 있는 습득한 주문 중에서만 나와야 하고."
- **원인**:
  - `js/combat/combatui.js` `onVictory()` 가 `_report(true)`(→ `combat_result`)를 먼저 보내고 끝나서, `duel_tourney`·`arena` 는 모험모드의 `Reward`(3택 1 주문 보상) 화면을 거치지 않았다.
  - `js/draw/fullmodal_adventure.js` `buildParams()` 가 `arena` 면 `pool: []` 로 비워 버렸고(투기장은 보상 풀·드래프트·유물 없음), `duel_tourney` 의 `pool` 도 기본 세트가 섞인 `runPool` 이라 "인벤토리 습득 주문만"이라는 조건이 보장되지 않았다.
  - 서로 다른 주문이 같은 심볼을 쓰면 교체 확인 팝업(`코덱스 주문 교체`, `RewardScene._confirming`)이 뜨는데, Phaser 씬 인스턴스가 재시작돼도 `_confirming` 이 초기화되지 않아 한 번 확인한 뒤로는 다음 보상 화면 카드 클릭이 무시됐다(연승 중 2번째 교체에서 막힘).
- **수정**:
  - `js/draw/fullmodal_adventure.js`:
    - `buildParams()`: 토너먼트·투기장(`tourney`)이면 `pool = 인벤토리 마법 중 전투 카드로 존재하는 보유 주문(중복 제거)` 만 넘긴다(모험 모드는 기존 `runPool = 기본 세트 ∪ 습득 주문` 유지). `arena` 라고 `pool` 을 비우지 않는다.
    - `duelCarry { key, codex }` 모듈 상태 추가: 라운드 승리 시 자식이 보낸 `codexExtra`(기본 코덱스 외에 이번 런에 고른 보상 주문들)를 `done()` 에서 받아 저장하고, 다음 라운드 `buildParams().codex` 로 인계한다. 라운드 0(새 대회 시작) 또는 모드 변경 시 초기화. 시작 드래프트(지능)로 고른 주문도 같은 경로로 인계된다.
  - `js/combat/combatui.js`:
    - `onVictory()`: `q.embed && (q.mode === 'duel_tourney' || q.mode === 'arena')` 이면 `Reward` 씬(`duelReward:true`)으로 간다. 보상 후보가 0장이면 화면 없이 `_report(true, {pickedCard:null, codexExtra})` 로 승리 보고(무한 대기 없음).
    - `_report(win, extra)`: 추가 필드 병합 지원.
  - `js/combat/scenes_main.js`:
    - `duelCodexExtra()`·`finishDuelReward(scene, pickedId)`: 보상 선택/건너뛰기 후 `combat_result { win:true, hp, gold, pickedCard, codexExtra }` 를 부모로 보내 기존 `duel_club_result` / `arena_result` 흐름으로 복귀.
    - `leaveReward(scene, pickedId)`: 토너먼트·투기장이면 `finishDuelReward` 로 분기(모험·지역 런 동작은 그대로).
    - `RewardScene`: `duel_tourney`·`arena` 은 **보유 주문 3장 중 1장 선택**(부족하면 있는 만큼, 중복 없음) 화면 — 골드 자동획득·유물 보상 없음, 안내 문구 "인벤토리에 습득한 주문 중 1개를 선택하세요", 건너뛰기 버튼·같은 심볼 교체 확인은 모험모드와 동일. `init()` 에서 `_confirming = false` 초기화. 모험모드 보상(스킬 2 + 엘리트/보스 유물 1)은 변경 없음.
  - `js/combat/bridge.js`:
    - `arena`·`duel_tourney` 에서 `ENG.skillPool()` 을 감싸 후보를 `q.pool`(인벤토리 보유 주문) 밖으로 못 나가게 제한, `__combatReset` 때 `updateRewardOnly()` 재계산. 보상 후보가 미습득 주문으로 폴백하는 경로 없음(보유 0장이면 빈 배열 → 카드 보상 스킵).
- **검증**: `node` 없어 브라우저 코어 린터 — **치명 오류 0**(트리거 1,090, JSON·중복·깨진 참조·선택지 대기 누락·에셋 누락 0). 수정 JS 4개 `new Function` 파싱 OK. Playwright `/workspace/work/duel_reward_tests/verify.py`:
  - 결투 클럽 토너먼트 16→8→4→결승 **82/82 PASS**: 매 라운드 `mode=duel_tourney`·`pool ⊆ 인벤토리 보유 주문`·`skillPool` 120회 샘플 전부 보유 주문·Reward 3장 표시(전부 보유 주문·중복 0·현재 코덱스 제외)·같은 심볼 교체 확인 후에도 다음 라운드 클릭 정상·선택 주문(교체 반영) 다음 라운드 `codex` 인계·우승(`_tourney_active=0`, 매력 +10, 스트레스 -10, `dual_cup_wins+1`) 후 idle 복귀.
  - 지하 투기장 4연승 **80/80 PASS**: 동일 항목 + 우승 상금 1,500 G(`_coin 5000→6500`)·`_arena_active=0`.
  - 엣지 **23/23 PASS**: 보유 2장(arena) → 2장만 표시 → 1장 → 후보 0이면 Reward 없이 부모 복귀·보유 0장(tourney) → 즉시 승리 흐름·중복 3개 저장 → 1장만 표시.
  - 지능 드래프트(지능 45) **16/16 PASS**: Draft 후보 3장 전부 보유 주문 → 선택 주문 코덱스 등록·Reward 후보에서 제외·건너뛰기(pickedCard null, codexExtra 유지)·다음 라운드 인계.
  - 실제 카드 플레이(정책 전투) arena 승리 → Reward **9/9 PASS**.
  - 전 세션 `console.error` 0·`pageerror` 0·HTTP ≥400 0. 스크린샷 `/workspace/work/duel_reward_tests/shots/` — `tourney_1_reward.png`~`tourney_4_reward.png`, `arena_1_reward.png`~`arena_4_reward.png`, `edge2_reward.png`, `extra_draft.png`, `real_arena_reward.png`.
  - 참고: 모험모드 전투 승리 보상은 기존에도 일반전 주문 2장(정예·보스는 주문 2 + 유물 1)이라, 사용자가 말한 "3장"과 다른 점은 보고서에 적음(이번 변경은 토너먼트·투기장만 3장, 모험모드는 그대로). `malfoy.html` BUILD_TAG `20261225-1759`.


## 2026-12-25 18:14 슬라이드 매핑 교체 (새 그림 없이 기존 슬라이드 재연결 8건 + 폭염 키 누락 1건)

- **배경**: 전체 슬라이드 235장 전수 대조 감사(`work/slide_full_audit_20261225/AUDIT_SLIDES.md`)에서 `ev_visit_*` 방문 이벤트 15개 등이 한 칸씩 밀린 그림을 달고 있던 것 중, 저장소 안에 실제 장면 그림이 이미 있는 키를 새 그림 없이 교체.
- **`assets/json/slideshows.json` `map`만 수정**(이미지 파일명/파일은 변경·삭제 없음):
  - `ev_visit_dumbledore_fawkes` → `ev_visit_peeves_salute.png` (불사조 퍽스+황금 깃털)
  - `ev_visit_dumbledore_sherbet` → `ev_visit_dumbledore_destiny.png` (덤블도어+사탕 그릇)
  - `ev_visit_peeves_salute` → `ev_visit_dumbledore_sherbet.png` (피브스 방울모자 경례)
  - `ev_visit_official_minister_pass` → `ev_visit_minister_envoy.png` (황금 승강기+직통 패스)
  - `ev_visit_locked_door` → `ev_visit_ministry_official.png` (닫힌 문 앞 카리나·해리·집요정)
  - `ev_visit_official_consulting` → `ev_visit_mcgonagall_tea.png` (법전+금화 자문료 주머니)
  - `ev_visit_lucius_meeting` → `ev_visit_dumbledore_fawkes.png` (은 장식 지팡이 짚은 검은 로브 남성과 카리나 대면 — 백금발·해리 없음이지만 상장 수여식보다 근접)
  - `ev_visit_minister_envoy` → `ev_visit_lucius_meeting.png` (장관이 액자 임명장+문서 수여 — 해리 대신 스네이프가 뒤에 서지만 황금 승강기 패스보다 장면 일치)
  - `ev_season_heatwave` 키 신규 추가 → `ev_adv_holy_font.png` (성벽에서 손부채질 — `ev_promo_etiquette_mid`가 쓰던 파일과 공유, 맵에서 누락돼 슬라이드가 뜨지 않던 키)
- **검증**: JSON 파싱 OK(맵 키 226→227, 매핑 파일 누락 0). `node` 없어 브라우저 코어 린터(`TriggerLinter.analyze`) — **치명 오류 0**(트리거 1,090, JSON·중복 ID·깨진 참조·선택지 대기 누락·잘못된 switch·에셋 누락 0), 슬라이드 누락 경고 19→18키. Playwright `malfoy.html`에서 9개 키 전부 `DrawSlideshow.setSheet` 후 모달 표시·해당 그림 로드 확인(`/workspace/work/slide_swap_20261225/verify_slides.py`, 스크린샷 `shots/`·`verify_montage.jpg`), `console.error`·`pageerror`·HTTP≥400 모두 0. `malfoy.html` BUILD_TAG `20261225-1814`.


## 2026-12-25 21:56 슬라이드 재활용 17건 반영 (추천 11 + 임시 6, 새 그림 없이 기존 슬라이드 재연결·누락 키 추가)

- **배경**: 사용자 요청 "임시6건까지 때워줘". `work/slide_swap_20261225/REUSE_CANDIDATES.md`의 🟢 재활용 추천 11건 + 🟡 임시 가능 6건을 `assets/json/slideshows.json` `map`에 반영(이미지 파일명/파일은 변경·삭제 없음).
- **기존 키 덮어쓰기 5건**:
  - 🟢 `ev_visit_fail_madness` → `ev_visit_ministry_official.png` (닫힌 문 앞 도비·카리나·해리)
  - 🟢 `ev_acc_truancy_tree` → `ev_acc_cauldron_unstable.png` (벤치에 앉은 카리나에게 해리가 알사탕)
  - 🟢 `ev_visit_peeves_inkbomb`(미호출 키, `d7382e2` 사교 체인 삭제) → `ev_visit_official_minister_pass.png` (피브스가 샹들리에 거꾸로 매달려 검은 풍선, 카리나가 검지로 받침)
  - 🟡 `ev_visit_dumbledore_destiny` → `ev_visit_lucius_corridor_hand.png` (복도에서 카리나가 해리 손끝을 잡음 — 계단·깍지는 아님)
  - 🟡 `ev_promo_etiquette_mid` → `ev_promo_etiquette_master.png` (그레이트홀 예복 차림, 같은 예법 시리즈 — 찻잔·교사 없음)
- **누락 키 신규 추가 12건** (맵 키 227 → 239):
  - 🟢 `ev_acc_cauldron_boom_soot` → `class_potion_fail.png` (가마솥 검은 연기, 같은 트리거 `scene_start` 그림)
  - 🟢 `ev_adv_erised_blush` → `ev_adv_smuggler.png` (소망의 거울 앞 카리나·해리, 같은 트리거 직전 컷)
  - 🟢 `ev_job_owlery_tame` → `ev_job_owlery_peck.png` (눈 내리는 부엉이 탑 창가)
  - 🟢 `ev_job_pub_drunkard` → `ev_job_pub_harry_guard.png` (눈 내리는 거리, 해리 등 뒤에 바짝 붙은 카리나)
  - 🟢 `ev_job_tentacula_attack` → `ev_promo_herbology_master.png` (온실 악마의 덫 덩굴이 카리나를 감쌈)
  - 🟢 `ev_job_wraith_knight` → `end_career_life_general.png` (푸른 영혼 등불을 받아 드는 카리나)
  - 🟢 `ev_job_zonko_fireworks` → `end_career_45_joke_ceo.png` (마법 장난감 가게 진열창 앞 폭죽)
  - 🟢 `ev_promo_astronomy_master` → `ev_visit_locked_door.png` (천문학 탑 황동 망원경·성좌도 — `astronomy_mid` 그림 공유)
  - 🟡 `ev_acc_cauldron_protego_ok` → `class_magic_success.png` (교실 지팡이 녹색 마법광 성공 컷)
  - 🟡 `ev_adv_bounty_banista` → `ev_adv_bounty_castille.png` (폐허에서 수배 흑마법사와 거래/결전 — 늪지 아님)
  - 🟡 `ev_adv_pixie_chest` → `adv_forest_slide.png` (이끼 낀 바위 틈 보석·금화 발견)
  - 🟡 `ev_job_whisper_book` → `work_library_success.png` (서가에서 금빛으로 빛나는 책을 펼쳐 든 카리나 — 보랏빛은 아님)
- **검증**: JSON 파싱 OK(맵 키 227→239, 매핑 파일 누락 0, 신규 12키 모두 `assets/image/slide/`에 파일 존재). `node` 없어 브라우저 코어 린터(`TriggerLinter.analyze`) — **치명 오류 0**(트리거 1,090, JSON·중복 ID·깨진 참조·선택지 대기 누락·잘못된 switch·에셋 누락 0), 경고 209→196, 슬라이드 누락 경고 19→6회(고유 18→6키: `ev_adv_bowtruckle`·`ev_adv_moonherb_hill`·`ev_adv_redcap_stud`·`ev_job_borgin_necklace`·`ev_job_dorm_stash`·`ev_job_kitchen_elves`). Playwright `malfoy.html`에서 17개 키 전부 `GAME_LAYERS.showModal('slideshow')` + `DrawSlideshow.setSheet(key)` 후 `debugState.sheetKey` 일치·해당 파일 리소스 로드·스크린샷 표시 확인(`/workspace/work/slide_reuse_20261225/verify_slides.py`, `verify_results.json`, `shots/`, 모음판 `verify_17_montage.jpg`), `console.error` 0 · `pageerror` 0 · HTTP≥400 0. `malfoy.html` BUILD_TAG `20261225-2156`.

## 2026-12-25 23:30 업로드 슬라이드 5장 대조·반영 (기존 4장 재사용 + 라이벌 본드 엔딩 1장 신규)

- **배경**: 사용자가 슬라이드 이미지 5장을 업로드("헤르미온느 방문 / 해리와 결혼엔딩 / 도서관 이벤트 / 다크제너럴 엔딩 / 라이벌 본드 엔딩 이미지야. 이걸로 쓰면 돼. 기존에 에셋에 있던 이미지인지 확인해보고 기존에 있던거라면 매핑만 추가해주면 되고, 없으면 업로드 해 준 이미지로 추가 해.").
- **기존 에셋 대조**(업로드 5장 768×768 JPG ↔ `assets/image/slide/*.png` 235장, 32×32 RGB MAE + 육안 대조):
  - 헤르미온느 방문 → 기존 `end_career_10_azkaban.png`(1024×1024)와 동일 그림 (MAE 6.01, 상위 후보; 128px 상관 0.98) → 업로드본 미추가, 기존 PNG 재사용
  - 해리와 결혼엔딩 → 기존 `ev_adv_firenze_stars.png`(1024×1024)와 동일 (MAE 4.70) → 기존 `end_partner_01_wedding_harry` 연결 그대로
  - 도서관 이벤트 → 기존 `ev_adv_cat_sith.png`(1024×1024)와 동일 (MAE 3.12) → 기존 `ev_adv_ancient_library` 연결 그대로
  - 다크제너럴 엔딩 → 기존 `end_career_20_archwitch.png`(1024×1024)와 동일 (MAE 3.67) → 기존 `end_career_dark_general` 연결 그대로 (`end_hidden_karina_return`과 공유 유지)
  - 라이벌 본드 엔딩 → 기존 235장에 일치 후보 없음(최소 MAE 39.85 = `ev_promo_flying_mid.png`) → 업로드 JPG를 리사이즈 없이 RGB PNG로 변환해 신규 `end_partner_05_rivals_bond_v2.png`(768×768, 648 KB) 추가, `end_partner_05_rivals_bond` 매핑 교체(기존 `end_partner_05_rivals_bond.png`는 덮어쓰지 않고 파일 유지)
- **변경 내용**:
  - `assets/json/slideshows.json`: `ev_visit_hermione_library` 키 신규 추가 → `end_career_10_azkaban.png`(기존 `ev_rival_hermione_thesis`와 파일 공유), `end_partner_05_rivals_bond` → `end_partner_05_rivals_bond_v2.png`
  - `assets/json/script_system.json`: `sys_social_open_menu` `case "1"`(사교 '헤르미온느' 방문)의 `set_slide`를 `ev_rival_hermione_board` → `ev_visit_hermione_library`로 변경 (보드 대결 그림은 `rival_hermione_1/2_main`에 그대로 유지)
  - `assets/image/slide/end_partner_05_rivals_bond_v2.png` 신규 추가
- **검증**: JSON 파싱 OK(맵 키 239→240, 매핑 파일 누락 0). 브라우저 코어 린터(`TriggerLinter.analyze`) — 치명 오류 0(트리거 1,090개, 경고 196 유지, 슬라이드 누락키 6 그대로). Playwright `malfoy.html`에서 5개 키 전부 `showModal('slideshow')` + `DrawSlideshow.setSheet(key)` 후 `debugState.sheetKey` 일치·실제 리소스 로드·스크린샷 표시 확인(`/workspace/work/slide_upload5_20261225/verify_slides.py`, `verify_results.json`, `shots/`, 모음판 `verify_5_montage.jpg`), `console.error` 0 · `pageerror` 0 · HTTP≥400 0. `malfoy.html` BUILD_TAG `20261225-2330`.

## 2026-12-25 23:38 라이벌 본드 엔딩 슬라이드 원복 (상위 업로드분이 기존 고해상도 원본과 동일 → v2 제거)

- **배경**: 사용자가 라이벌 본드 엔딩 이미지를 다시 업로드(`39406-9e997a2c10a24a898451e3cef348b478.jpg`, 768×768)하며 "라이벌본드 이걸로 해줘."
- **대조 결과**: 새 업로드본은 직전 커밋(`c704996`)에서 `_v2`로 넣었던 악수 장면(768×768, MAE 46.05)이 아니라, 기존 고해상도 `assets/image/slide/end_partner_05_rivals_bond.png`(1024×1024, 12-22 배포분)와 같은 그림(32×32 RGB MAE 5.85, 64px 상관 0.97, 육안 일치 — 금발 슬리데린 교복·장갑·와인잔·호그와트 전경)이다.
- **변경 내용**:
  - `assets/json/slideshows.json`: `end_partner_05_rivals_bond` → `end_partner_05_rivals_bond.png`로 원복 (기존 해상도 높은 원본 사용)
  - `assets/image/slide/end_partner_05_rivals_bond_v2.png` 삭제(`git rm`) — 이제 어느 키도 참조하지 않음
  - 다른 4개 슬라이드(헤르미온느 방문·해리 결혼·도서관·다크제너럴) 및 `ev_visit_hermione_library` 매핑·`script_system.json` 변경은 그대로 유지
- **검증**: JSON 파싱 OK(맵 키 240, 매핑 파일 누락 0, `_v2` 참조 0). 브라우저 코어 린터(`TriggerLinter.analyze`) 치명 오류 0. Playwright `malfoy.html`에서 `end_partner_05_rivals_bond` → `end_partner_05_rivals_bond.png` 로드·표시 캡처(`/workspace/work/rivals_bond_revert_20261225/rivals_bond.png`), `console.error` 0 · `pageerror` 0 · HTTP≥400 0. `malfoy.html` BUILD_TAG `20261225-2338`.

## 2026-12-25 23:44 라이벌 본드 엔딩 슬라이드 교체 (새 업로드본으로 `end_partner_05_rivals_bond.png` 직접 교체)

- **배경**: 사용자가 라이벌 본드 엔딩 이미지를 다시 업로드(`39407-95ebdaae987d4d2981f17c2646c3a648.jpg`, 768×768, 116.9 KB)하며 "이게 좀 더 좋겠다 이걸로 해줘."
- **기존 에셋 대조**: 235장 전체와 32×32 RGB MAE — 일치 후보 없음(최소 MAE 40.81 = `ev_rival_ginny_sky.png`, 직전 원본 `end_partner_05_rivals_bond.png`와는 MAE 45.05). 육안으로도 다른 구도(정면에서 와인잔을 든 금발 여성 1인 클로즈업).
- **변경 내용**:
  - `assets/image/slide/end_partner_05_rivals_bond.png`: 업로드 JPG(768×768)를 리사이즈 없이 RGB PNG로 변환해 기존 파일을 그대로 교체(1,398,404 → 669,207 bytes). 이 파일명을 참조하는 키는 `end_partner_05_rivals_bond` 하나뿐(다른 키·`_v2` 참조 없음)이라 별도 파일명 없이 덮어씀. 구 파일은 git 이력(직전 커밋)에 남아 있음.
  - `malfoy.html`: BUILD_TAG `20261225-2338` → `20261225-2344`
- **검증**: JSON 26개 파일 파싱 OK. 브라우저 코어 린터(`TriggerLinter.analyze`) — 치명 오류 0(트리거 1,090개, JSON·중복 ID·깨진 참조·선택지 대기 누락·잘못된 switch·에셋 누락 0, 경고 196·슬라이드 누락키 6 그대로). Playwright `malfoy.html`에서 `end_partner_05_rivals_bond` → `end_partner_05_rivals_bond.png` 로드·표시 캡처(`/workspace/work/rivals_bond_toast_20261225/rivals_bond.png`), `console.error` 0 · `pageerror` 0 · HTTP≥400 0.

## 2026-12-25 23:48 드래곤 유스 청혼 슬라이드 교체 (`ev_proposal_dragon_youth.png`)

- **배경**: 사용자가 새 드래곤 유스 청혼 이미지를 업로드(`39408-de6cde1de48146cfa8f76ec34a399105.jpg`, 661×649, 121,819 bytes)하며 "드래곤 유스 청혼 이걸로".
- **기존 에셋 대조**: `assets/image/slide/*.png` 235장 전체와 32×32 RGB MAE — 일치 후보 없음(최소 MAE 24.31 = `ev_adv_water_spirit.png`, 직전 원본 `ev_proposal_dragon_youth.png`와는 MAE 45.85). 육안으로도 다른 그림(동굴 안의 금빛 드래곤과 검은 망토를 걸친 금발 여성).
- **변경 내용**:
  - `assets/image/slide/ev_proposal_dragon_youth.png`: 업로드 JPG(661×649)를 리사이즈 없이 RGB PNG로 변환해 기존 파일을 그대로 교체(1,231,170 → 676,145 bytes, 디코딩 픽셀 동일). 이 파일명을 참조하는 키는 `ev_proposal_dragon_youth` 하나뿐(다른 키·스크립트 참조 0)이라 별도 파일명 없이 덮어씀. 구 파일은 git 이력(직전 커밋)에 남아 있음. `slideshows.json` 매핑은 변경 없음.
  - `malfoy.html`: BUILD_TAG `20261225-2344` → `20261225-2348`
- **검증**: `assets/json/*.json` 23개 파일 파싱 OK, 슬라이드 맵 키 240·매핑 파일 누락 0. 브라우저 코어 린터(`TriggerLinter.analyze`) — 치명 오류 0(트리거 1,090개, JSON·중복 ID·깨진 참조·선택지 대기 누락·잘못된 switch·에셋 누락 0, 경고 196·슬라이드 누락키 6 그대로). Playwright `malfoy.html`에서 `ev_proposal_dragon_youth` → `ev_proposal_dragon_youth.png` 로드·표시 캡처(`/workspace/work/dragon_youth_20261225/dragon_youth.png`), `console.error` 0 · `pageerror` 0 · HTTP≥400 0.


## 2026-12-26 00:00 퀴디치 우승 슬라이드 업로드본 확인 (`ev_quidditch_champion` → 기존 `ev_promo_flying_wronski.png` 1024×1024 유지)

- **배경**: 사용자가 퀴디치 우승 이미지를 업로드(`attachments/2026-12-25/39409-3763268cd39947e49196a3043f448069.jpg`, 768×768 RGB JPEG, 120,542 bytes)하며 "퀴디치 우승은 이걸로 때워".
- **기존 에셋 대조**: `assets/image/slide/*.png` 235장 전체와 32×32 RGB MAE — 최소 MAE **2.27** = `ev_promo_flying_wronski.png`(1024×1024 RGB, 1,250,501 bytes), 다음 후보 `class_flying_fail.png` MAE 33.26. 768px 정렬 비교(위상상관 −1.45/+1.46px)에서도 같은 그림(육안 일치 — 금발 슬리데린 교복·장갑·빗자루를 든 카리나 말포이의 급강하 앵글, 호그와트 전경). 업로드본은 같은 그림의 768 JPEG 축소본으로 판단.
- **변경 내용**:
  - `assets/json/slideshows.json` 변경 없음: `ev_quidditch_champion`은 2026-12-24 10:55 패치에서 이미 `ev_promo_flying_wronski.png`를 가리키고 있음(고해상도 원본 재사용 유지). 새 파일 추가·기존 파일 덮어쓰기 없음.
  - `malfoy.html`: BUILD_TAG `20261225-2348` → `20261226-0000`
- **검증**: `assets/json/*.json` 파싱 OK, 슬라이드 맵 키 240·매핑 파일 누락 0. 브라우저 코어 린터(`TriggerLinter.analyze`) — 치명 오류 0(트리거 1,090개, 경고 196·슬라이드 누락키 6 그대로). Playwright `malfoy.html`에서 `ev_quidditch_champion` → `ev_promo_flying_wronski.png` 로드·표시 캡처(`/workspace/work/quidditch_champ_20261225/quidditch_champ.png`), `console.error` 0 · `pageerror` 0 · HTTP≥400 0.


## 2026-12-26 00:07 맥고나걸 방문 3종 슬라이드 교체 (`ev_visit_mcgonagall_tea/question/passcode` → 새 `ev_visit_mcgonagall_office.png`)

- **배경**: 사용자가 맥고나걸 이미지를 업로드(`attachments/2026-12-26/39410-6a4078db522f41c48a74fb42db569c88.jpg`, 768×768 RGB JPEG, 114,379 bytes)하며 "멕고나갈 3종은 세개 다 이걸로때워".
- **기존 에셋 대조**: `assets/image/slide/*.png` 235장 전체와 32×32 RGB MAE — 일치 후보 없음(최소 MAE 32.67 = `ev_visit_lucius_corridor_hand.png`, 다음 33.02 = `ev_visit_dumbledore_destiny.png`; 기존 `ev_visit_mcgonagall_tea.png` 38.24 · `_question.png` 35.15 · `_passcode.png` 40.29). 육안으로도 새 그림(찻잔을 건네는 맥고나걸과 책상에 기대 앉은 금발 슬리데린 학생).
- **변경 내용**:
  - `assets/image/slide/ev_visit_mcgonagall_office.png` 신규 추가: 업로드 JPG(768×768)를 리사이즈 없이 RGB PNG로 변환(657,963 bytes). 기존 `ev_visit_mcgonagall_*.png` 3장은 덮어쓰지 않고 그대로 보존(`059ccad`에서 `ev_visit_official_consulting`이 `ev_visit_mcgonagall_tea.png`를 공유, `ev_yule_partner_noble`→`ev_visit_mcgonagall_question.png`, `ev_yule_clocktower_kiss`→`ev_visit_mcgonagall_passcode.png`도 같은 파일을 참조 중).
  - `assets/json/slideshows.json`: `map`의 `ev_visit_mcgonagall_tea`, `ev_visit_mcgonagall_question`, `ev_visit_mcgonagall_passcode` 3키만 `ev_visit_mcgonagall_office.png`로 변경(3줄 diff). `ev_visit_official_consulting` 등 다른 키·참조는 변경 없음.
  - `malfoy.html`: BUILD_TAG `20261226-0000` → `20261226-0007`
- **검증**: `assets/json/slideshows.json` 파싱 OK, 슬라이드 맵 키 240·매핑 파일 누락 0. 브라우저 코어 린터(`TriggerLinter.analyze`) — 치명 오류 0(트리거 1,090개, JSON·중복 ID·깨진 참조·선택지 대기 누락·잘못된 switch·에셋 누락 0, 경고 196·슬라이드 누락키 6 그대로). Playwright `malfoy.html`에서 3키 모두 `ev_visit_mcgonagall_office.png`(transferSize 658,263) 로드·표시 PASS, `ev_visit_official_consulting`은 기존 `ev_visit_mcgonagall_tea.png`(1,293,665) 유지 PASS, 캡처 `/workspace/work/mcgonagall_20261226/mcgonagall.png`(2×2 몽타주, 개별 `shots/*.png`), 전 세션 `console.error` 0 · `pageerror` 0 · HTTP≥400 0.


## 2026-12-26 00:11 마법부 고위 관료 슬라이드 교체 (`ev_visit_ministry_official` → 새 `ev_visit_ministry_official_tea.png`)

- **배경**: 사용자가 마법부 고위 관료 이미지를 업로드(`attachments/2026-12-26/39411-5797f8d26f064519bbed1815bc61bf11.jpg`, 768×768 RGB JPEG, 112,624 bytes)하며 "마법 고위관료는 이걸로".
- **기존 에셋 대조**: `assets/image/slide/*.png` 236장 전체와 32×32 RGB MAE — 일치 후보 없음(최소 MAE 26.95 = `ev_visit_dumbledore_fawkes.png`, 다음 27.15 = `ev_visit_prefect_recommend.png`; 기존 `ev_visit_ministry_official.png` 31.47). 육안으로도 새 그림(찻잔을 든 마법부 고위 관료와 벽난로 앞에서 차를 마시는 금발 슬리데린 학생).
- **변경 내용**:
  - `assets/image/slide/ev_visit_ministry_official_tea.png` 신규 추가: 업로드 JPG(768×768)를 리사이즈 없이 RGB PNG로 변환(660,414 bytes). 기존 `ev_visit_ministry_official.png`(1024×1024, 1,161,350 bytes)는 덮어쓰지 않고 그대로 보존(`ev_visit_locked_door`, `ev_visit_fail_madness` 2키가 공유 중).
  - `assets/json/slideshows.json`: `map`의 `ev_visit_ministry_official` 1키만 `ev_visit_ministry_official_tea.png`로 변경(1줄 diff). `ev_visit_locked_door`·`ev_visit_fail_madness`는 `ev_visit_ministry_official.png` 유지.
  - `malfoy.html`: BUILD_TAG `20261226-0007` → `20261226-0012`
- **검증**: `assets/json/*.json` 파싱 OK, 슬라이드 맵 키 240·매핑 파일 누락 0. 브라우저 코어 린터(`TriggerLinter.analyze`) — 치명 오류 0(트리거 1,090개, JSON·중복 ID·깨진 참조·선택지 대기 누락·잘못된 switch·에셋 누락 0, 경고 196·슬라이드 누락키 6 그대로). Playwright `malfoy.html`에서 `ev_visit_ministry_official` → `ev_visit_ministry_official_tea.png`(transferSize 660,714) 로드·표시 PASS, `ev_visit_locked_door`·`ev_visit_fail_madness` → `ev_visit_ministry_official.png`(1,161,650) 유지 PASS, 캡처 `/workspace/work/ministry_official_20261226/ministry_official.png`(1×3 몽타주, 개별 `shots/*.png`), 전 세션 `console.error` 0 · `pageerror` 0 · HTTP≥400 0.


## 2026-12-26 00:37 고아 트리거 153개 정리 + 슬라이드 흰색 띠 19장 크롭 + 결투 클럽 배경 페이드·승리 보상 다이얼로그 간소화

### A) 죽은 고아 트리거 153개 삭제 (`assets/json/script_*.json`)
- 요청: "죽은 고아 트리거는 싹 정리해줘". 브라우저 코어 `TriggerLinter.analyze`의 `warnings.orphans.list`(71개) 기준 → 삭제 후 새로 고아가 되는 자식까지 **fixed-point 반복**(round1 71 → round2 61 → round3 19 → round4 2)으로 총 **153개** 제거. 텍스트 범위 삭제(들여쓰기·서식 유지, 삭제 2,325줄 / 추가 0줄).
- 파일별: `script_part1.json` 18(`OWL`·`NEWT`·`dual_*` 16) · `script_part2.json` 3(`visit_fail*`) · `script_part3.json` 20(`class_acc_*`) · `script_part4.json` 40(`job_*`) · `script_part5.json` 4(`adv_west_water_spirit_repay`·`adv_common_*`) · `script_part6.json` 16(`season_*`·`winter_lake_outing_gag`·`visit_trelawney_fortune`·`dobby_urgent_warning`·`delinquent_temptation`·`corrupt_sponsor_offer`·`phoenix_egg_choice`) · `script_system.json` 49(`sys_talk_*`·`sys_social_minister_*`·`sys_visit_*_chk2`·`sys_settle_*`·`sys_menu_help`·`class_*_high/mid`·`quididch_match_entry`·`adv_rewards_toast` 등) · `script_vacation.json` 3(`adv_forest*`). 전체 ID 목록: `work/cleanup_20261226/removed_orphans.txt`.
- 삭제 전 안전 확인: 153개 ID 모두 `js/**`·`config.json`·`items.json`·`slideshows.json`·`talks.json`·`shops.json`·`tools/editor.html`·`combat/` 등 전 파일에서 문자열 참조 0건(유일한 히트 `tools/editor.html`의 skip 정규식은 표시용 · 무해), `dynamicRefs` 대상(`sys_skip_term` 등) 아님, `run` 명령의 `id` 폴백 필드 사용 0건. 살아 있는 모험 이벤트 33+건·`config.json` 참조 87·JS 참조 38·루트 `opening`/`set_idle`는 그대로.
- 린터: 트리거 1,090 → **935**, 경고 196 → 94, 고아 71 → **0**, 슬라이드 키 없음 6 → **3**(`adv_east_bowtruckle`·`adv_south_moonherb_hill`·`adv_south_redcap_win`만 잔여 — 살아 있는 모험 이벤트, 전용 일러스트 없음 폴백), 치명 오류 0.

### B) 슬라이드 가장자리 흰색 띠 제거 (`assets/image/slide/*.png` 19장)
- 요청: "슬라이드 중에 가장자리 흰색 띠 남아있는거는 띠 제거해줘 깔끔하게 / 그림이 좀 잘려도 좋으니까". `js/draw/draw_slideshow.js` 확인 결과 표시 영역은 960×960 정사각(정적 `contain`, 켄번즈 `cover`) → **1:1 정사각 유지**로 중앙 기준 크롭.
- 237장 전수 스캔(상·하·좌·우 가장자리 40px, 행/열 평균 밝기·표준편차·흰 픽셀 비율). "가장자리에 붙은 균일하고 주변보다 확 밝은 1~7px 띠(안티앨리어싱 꼬리 포함)" 검출 → **흰 띠 18장 + 밝은 회색 테두리 1장(`adv_forest_slide.png`)**. 띠 깊이 + 2px 여유 크롭, 반대쪽 축은 정사각 유지용 대칭 크롭. RGB PNG 무손실 저장.
- 오탐 제외: `ev_adv_erised_blush.png`(상단 설경)·`ev_promo_flying_wronski.png`(상단 안갯빛)·`vac_beach_03/07.png`(우측 하늘/머리카락)·`ev_acc_mandrake_scream.png`·`ev_acc_cauldron_harry_hug.png` 등 자연스러운 밝은 배경은 육안 확인 후 미수정.
- 목록(전→후, 띠 방향): `end_partner_05_rivals_bond` 768→760(B,R) · `ev_visit_mcgonagall_office` 768→760(B,R) · `ev_visit_ministry_official_tea` 768→758(T,B,L,R) · `ev_visit_minister_envoy` 1024→1015(B,R) · `ev_visit_dumbledore_destiny` 1024→1016(B,L) · `ev_visit_captain_tactics` 1024→1018(R) · `ev_visit_snape_acknowledge` 1024→1018(R) · `ev_visit_snape_office` 1024→1018(R) · `ev_visit_draco_confront` 1024→1019(R) · `ev_visit_draco_defeated` 1024→1019(R) · `ev_visit_peeves_salute` 1024→1019(R) · `ev_visit_captain_scout` 1024→1019(L) · `class_potion_success` 1024→1019(R) · `class_potion_fail` 1024→1019(L) · `adv_duel_slide` 1024→1019(B) · `class_flying_progress` 1024→1020(R) · `work_library_progress` 1024→1020(R) · `work_library_success` 1024→1021(R) · `adv_forest_slide` 1024→1020(B, 회색 1~2px). 크롭 후 재스캔 잔여 띠 0건, before/after 모음 `work/cleanup_20261226/white_border_before_after.jpg`.

### C) 결투 클럽 토너먼트 진입 배경 페이드 + 라운드 승리 다이얼로그 선택지 제거 (`assets/json/script_system.json`)
- 요청1: "결투클럽 토너먼트 경기에 입장 다이얼로그 버튼 누르면 페이드 아웃-인으로 결투클럽 배경으로 넘어가서 배경을 dual club으로". `duel_club_tourney`의 `"16강 시작"` 분기(`idx_selected` 0)에 표준 방식으로 `all_fade_out(black)` → `set_background(duel_club)` → `all_fade_in(black)` → `duel_club_start_round` 추가. 진행요원 대사도 "이길 때마다 주문 보상을 하나 고르고"로 문구 정리. "나가겠다"·`set_idle`(dorm 복귀)은 그대로.
- 요청2: "결투클럽 토너먼트 매 경기마다 지능+3같은 지능 다이얼로그 박스로 선택하는거 없애버려. 각 라운드 승리 보상은 주문 혹은 회복 둘 중 하나야 결국". `duel_club_victory`에서 `add_dialog_button` 3종([지식 — 지능 +3, 마법 +3]/[유물 — 펠릭스 펠리시스 원액]/[상금 — 금화 +800, 스트레스 -5])·`wait_for_dialog_button`·`switch`와 미사용 `duel_club_relic_grant`·`duel_club_relic_dup` 트리거 삭제. 승리 대사("…다음 상대가 기다리고 있네.") → `duel_club_next`로 바로 이어짐. 라운드 보상은 전투 `Reward` 씬의 **인벤토리 보유 주문 3택 1(또는 건너뛰기)** 하나만 남음(12-25 `9beff2d` 구현 그대로). 결투 클럽은 원래 라운드 간 체력 회복 요소가 없어(체력 이월만) 회복 선택지는 추가하지 않음. 우승 보상(매력 +10·스트레스 -10·챔피언의 일격 플래그)과 `arena`(지하 투기장) 흐름은 변경 없음.
- 트리거 수 937 → 935(삭제 2개), 치명 오류 0·고아 0.

### 검증
- JSON 파싱 OK, `node tools/lint_triggers.js` · 브라우저 코어 `TriggerLinter.analyze` — 치명 오류 0, 트리거 935, 고아 0, 슬라이드 키 없음 3, 경고 94.
- Playwright `malfoy.html?debug=0`: 슬라이드 8키 라이브 표시(모음 `work/cleanup_20261226/cropped_live_verify.jpg`) 흰 띠 없음, 사교·일정·외출→지팡이 상점·메뉴·대화 스모크 정상, 결투 클럽 토너먼트 실제 16→8→4→결승 4라운드 65/65 PASS(진입 페이드 alpha 0→1→0·암전 중 `duel_club` 전환·16강 대사, 라운드마다 주문 3택1 Reward·지식/유물/상금 선택지 0회·스탯 변화 0·우승 보상·idle 복귀). 전 세션 `console.error` 0·`pageerror` 0·HTTP ≥400 0.
- `malfoy.html`: BUILD_TAG `20261226-0012` → `20261226-0037`.


## 2026-12-26 09:46 1줄 run_if 래퍼 사슬 인라인 병합 (`script_part7.json`·`script_item.json`, 동작 100% 동일)

- 요청: 사용자 "ㅇㅇ 병합 시작해줘" — 직전 제안(엔딩 판정 사슬부터 `if`/`switch`로 인라인 병합) 승인.
- **A) `assets/json/script_part7.json` (108 → 59 트리거, 래퍼 49개 삭제)**
  - 1줄 `run_if` 래퍼 50개 중 49개 삭제. 진입점 `ending_judge`(3 hide 뒤 마지막 `run_if`)와 `partner_judge`(진로 45개 트리거가 공유 호출)는 트리거를 유지하고 몸통을 `if`/`else` 사슬로 교체.
  - `ending_judge`: 광기(≥75) → 어둠 6단 → 진로 01~04 → 카테고리(결투·마법·사교·생활) → 노멀 3단의 elif 사슬을 중첩 `if`/`else`로 펼침(조건 문자열·판정 순서·리프 `career_01~45` 호출 그대로).
  - `partner_judge`: 드래곤 신부 → 인연 01 → 07(광기·진로 5~11) → 03 → 04 → 02 → 05 → 08 순서의 7단 `if`/`else` 사슬(`partner_01~08`).
- **B) `assets/json/script_item.json` (53 → 35 트리거, 래퍼 18개 삭제)**
  - 1줄 `run_if` 래퍼 19개 중 18개 삭제. `inv_info_fallback_by_tab`은 `resolve_item_info`가 런타임에 동적으로 부르는 진입점이라 유지하고 몸통만 `if`/`else` 사슬로 교체.
  - `inv_on_tab_change`: 탭 안내 문구 4종 선택을 `if`/`else` 사슬로. `inv_on_item_click`: 마지막 `run inv_present_choice`를 인라인 `if`/`else` 사슬(장착/해제/연령 게이트/소모품/보기 전용)로 펼침. `inv_ask_equip` `idx_pushed_btn` 1(응) 분기의 장착 분기(`inv_do_equip_cloth`/`inv_do_equip_chk_magic`)를 `if`/`else` 사슬로.
- **트리거 수**: 935 → **868** (삭제 67 = part7 49 + item 18, 삭제된 래퍼의 외부 참조 0).
- **검증**:
  - 브라우저 코어 `TriggerLinter.analyze`: 치명 오류 **0**(중복 ID 0 · 깨진 참조 0 · 선택지 대기 누락 0 · 잘못된 switch 0 · 에셋 누락 0), 고아 **0**, 경고 **94**(병합 전과 동일 — 슬라이드 키 없음 3, 변수 경고 목록 동일).
  - 동등성(실제 `js/interpreter.js`를 Playwright로 실행, 13e47b2 구 트리거 vs 병합 후): `script_part7.json` **10,559케이스**(엔딩 판정 경계값 스윕+랜덤 — 진로 45종·인연 8종 전부 도달) **0 diff**, `script_item.json` **1,159케이스**(탭 4종·아이템 26종×장착/나이/변신약 조합·텍스트 버튼 응/아니/닫기 실제 클릭) **0 diff** — 실행 트레이스(변수 쓰기·대화·버튼·도달 리프) 완전 일치.
  - Playwright 스모크 `malfoy.html?debug=0`: 인벤토리 탭 4종 안내 문구, `silk_dress` 장착(청소년 게이트 → `_cloth` 반영·장착 완료 토스트), 성인 의상 거부, 댓글 없는 유물 폴백(`inv_info_fallback_by_tab` → relic 문구), 유물 장착/해제, 진정제 사용 프롬프트→사용, `ending_judge` → `career_12` → `partner_08` → `game_cleared` → `ending_cookie_seen` → 메인 메뉴 복귀 전부 PASS. 전 세션 `console.error` 0 · `pageerror` 0 · HTTP ≥400 0.
- `malfoy.html`: BUILD_TAG `20261226-0037` → `20261226-0946`.


## 2026-12-26 10:59 1줄 `run_if` 래퍼 2차 병합 + `run` 별칭·소형 리프 인라인 + `if` 멀티라인 포맷 + 진입점 `comment` 주석

- 요청: 사용자 "ㅇㅇ 진행해줘"(2차 run_if 병합 승인) → 추가 지시 2건 — ① 순수 `run` 1줄 징검다리 13개·소형(1~3줄) 단일 호출 리프를 호출부로 인라인 ② "지금 if도 한줄에 다 쓰고있잖아 … then에 개행 후 들여쓰기, else 들여쓰기 … 이벤트는 넣지 말고 cmd에 comment 라는 걸 넣어서 언제 실행되는지 추적에 용의하도록 주석만".
- **A) 1줄 `run_if` 래퍼 120개 정리 (8개 파일)** — 래퍼 **69개 삭제**(호출부로 인라인), **51개는 트리거 ID 유지(anchor)**
  - 유지 51 = 진입점 44개(몸통을 `if`/`else` 사슬로 교체) + 원형 유지 7개.
  - 삭제 69개(파일별): `script_system` 32 · `script_part2` 16 · `script_part6` 15 · `script_part1` 4 · `script_part3` 1 · `script_part5` 1.
  - anchor 44개: `js/`·`config.json` 호출(`status_hex_info`=모달 상태 6각, `duel_result`=config `on_result`), `run`/`run_foreach` 호출 대상(`sys_pass_one_day`, `sys_month_end_events`, `sys_check_graduation_or_events`, `arena_start_round`, `duel_club_start_round`, `duel_club_result`, `sys_quid_prac_house_inc`, `quididch_cup_judge`, `sys_sched_after_assign`, `yule_kiss`, `class_*_day`·`work_*_day` 10개 `run_foreach`), 그리고 아래 CALLER_KEEP 대상 22개.
  - **원형 유지 7개**(이유): `adv_east_unicorn`·`adv_east_firenze_shrine`·`adv_south_fairy_party`·`adv_west_cat_sith`·`adv_west_parseltongue`·`adv_west_sealed_wraith`·`adv_west_water_spirit` — `js/draw/fullmodal_adventure.js` `advRootRunnable()` 이 `actions[0].cmd === 'run_if'` 와 `.condition` 을 직접 읽어, 선행조건 미충족 이벤트를 모험 풀에서 제외한다(js 보존 대상이라 수정하지 않음).
  - **호출부 `run_if` 유지 6개**(이유): `sys_visit_dumbledore`·`sys_social_ministry_route`·`sys_social_mcgonagall_route`·`sys_post_term_visit_events`·`birthday_main`·`sys_day_tick_effects` — 연속 `run_if` 중 앞 가지가 실행된 뒤 남은 `run_if` 가 거짓이면 `js/interpreter.js` `pendingWorkAbove()` 가 "남은 작업 없음"으로 판정해 잎의 `set_idle` 이 진짜 idle 로 복귀한다. `if` 로 바꾸면 `pendingWorkAbove()` 가 남은 작업 있음으로 판정해 `set_idle` 이 `sub_call` 가드에 걸린다 → 이 6개 호출부는 `run_if` 를 그대로 두고, 대상 래퍼 22개(`harry_birthday`, `sys_day_wage_work_*` 5, `visit_dumbledore_3`·`sys_visit_dumbledore_chk2`·`sys_visit_dumbledore_done`·`sys_visit_minister_chain`·`sys_visit_official_chain`, `visit_slughorn_1~3`, `visit_mcgonagall_1~3`, `visit_prefect_2/3`, `visit_captain_1~3`)를 anchor 로 유지(몸통 `if`/`else` 펼침).
- **B) 순수 `run` 1줄 별칭 13개 삭제** — 호출부 `trigger_id` 를 최종 대상으로 직결: `class_acc_boggart_appear→class_acc_boggart`, `class_acc_broom_wild→class_acc_wild_broom`, `class_acc_potion_explode→class_acc_cauldron_boom`, `class_acc_transfig_goblet→class_acc_golden_goblet`, `dual_prepare_entry→duel_club_tourney`, `job_common_harry_help→job_common_harry_cover`, `job_lib_forbidden_whisper→job_library_whisper_book`, `job_potion_rare_herb→job_potions_rare_herb`, `national_exam_start→national_exam`, `yule_ball_main→yule_queen`, `visit_draco_1→visit_draco`, `quididch_cup_second→quididch_r3_lose`, `adv_east_banazard_lose_check→adv_bounty_lose_check`.
- **C) 소형(1~3줄) 단일 호출 리프 40개 인라인·삭제**
  - `script_item` 16: `inv_tab_msg_*`(4) · `inv_fallback_*`(4) · `inv_do_equip_magic/relic` · `inv_do_unequip_magic/relic` · `inv_present_view_only` · `inv_resolve_item_info` · `inv_greet_dobby/karina`
  - 인사·안내 대사 14: `sys_talk_greet_tired/warm/normal` · `sys_sched_ask_term1/2/3` · `sys_sched_warn_overwork` · `sys_sched_confirm_normal` · `sys_menu_cond_bad/good` · `sys_outing_greet_dobby/karina` · `sys_social_greet_dobby/karina`
  - 병합 사슬 내 1~3줄 상태/분기 리프 10: `sys_quid_house_inc_G/R/H` · `harry_birthday_skip` · `class_acc_boggart_skip` · `yule_kiss_skip` · `sys_sched_auto_next_1/2/3` · `sys_sched_all_filled`
  - **의도적 유지**(같은 결의 소형 단일 호출 트리거 32개 + anchor 7): 보상·정산 단위 `class_bonus_*`(3)·`work_bonus_*`(5)·`sys_day_wage_work_*_ok/ng`(10), 정산 도우미 `sys_settle_brief_gold/stats`·`sys_sched_warn_tuition`·`vac_outing_pay/free_fallback`, 흐름 단계 `sys_shop_buy_no/sell_no`·`visit_lucius_1/2`·`harry_birthday_end`·`duel_club_next`·`ending_router`, 확률 분기 `work_bar_pick_success/fail`, anchor `quididch_cup_judge`·`yule_kiss`·`sys_visit_snape`·`sys_visit_malfoy_kin`·`sys_sched_after_assign`·`sys_check_graduation_or_events`·`sys_month_end_events`.
- **D) `if` 액션 멀티라인 포맷** (1차 `script_part7`·`script_item` 포함 전 파일): `if` 노드를 `{`/`"cmd"`/`"cond"`/`"then": [`(개행·들여쓰기)/`"else": [`(개행·들여쓰기) 블록으로 펼침. 일반 단일 액션은 기존 1줄 JSON 유지. `if` 보유 트리거 **71개**·`if` 노드 **229개**(`script_system` 31/113 · `script_item` 6/23 · `script_part2` 13/15 · `script_part1` 4/8 · `script_class` 5/5 · `script_work` 5/5 · `script_vacation` 3/6 · `script_part7` 2/51 · `script_part3` 1/1 · `script_part5` 1/2). 새로 쓴 트리거는 총 **127개**(위 `if` 보유 + `comment` 추가 56개). 데이터(JSON 구조) 변경 없는 파일: `script_part7`(포맷만)·`script_vacation`(포맷만)·`script_part3`(포맷만).
- **E) 진입점 트리거 첫 액션 `comment` 주석 65개** — 기존 `comment` 관례(`set_slide` 액션에 설명 문자열)와 동일하게 `cmd` 객체의 필드로 추가(새 `cmd` 아님; 인터프리터 `exec()` 는 `act.cmd` 핸들러만 보고, 린터도 `comment` 필드를 읽지 않음 → 치명 오류 0). 예: `{"cmd": "show_dialog", "comment": "[진입] js/draw/modal_schedule.js - 스케줄 시작(start) 클릭 시"}`, `if` 첫 액션이면 `"cond"` 바로 뒤에 `"comment"`. 대상: 루트 2(`opening`, `set_idle`) · `js/` 호출 29(하단 콘솔 `ui_*` 6, 인벤토리 6, 상점 5, 스케줄 3, 메인메뉴 4(`ui_main_menu` 포함), 상태창·입력 3, 결투 클럽 1, 스킵 1) · `config.json` 34(adv.roots 33 + `duel_result`).
- **트리거 수**: 868 → **746** (삭제 122 = 래퍼 69 + 별칭 13 + 리프 40).
- **검증**:
  - 브라우저 코어 `TriggerLinter.analyze`: 치명 오류 **0**(중복 ID 0 · 깨진 참조 0 · 선택지 대기 누락 0 · 잘못된 switch 0 · 에셋 누락 0), 고아 **0**, 경고 **94**(전과 동일 — 슬라이드 키 없음 3, 변수·동적참조 목록 동일).
  - 동등성(실제 `js/interpreter.js` Playwright 실행, `42fa3f0` 구 vs 변환 후 신): 변경 트리거 **67개**(로직 변경) 전부에 랜덤+경계 상태 샘플링 **14,982케이스** — 실행 트레이스(변수 쓰기·대화·버튼·도달 리프)·`idleGuardLog` 가드 판정까지 **0 diff**. (헤더 제외 리프는 `[set_var __leaf, run set_idle]` 스텁으로 판별.)
  - Playwright 스모크 `malfoy.html?debug=0`: 사교 메뉴 → 스네이프 교수 방문(`fired_visit_snape_1`=1)·덤블도어 교장 방문(`fired_visit_dumbledore_2`=1), 스케줄 텀1 알바(도서관 정리)·텀2 수업(마법학)·텀3 기타(휴식) → 스케줄시작 → 월간 실행(`_month` 9→10, `cnt_class_magic`=1, `cnt_work_library`=1, `eval_magic` 9, `eval_life` 3, `_coin` 4966), 외출 → 지팡이 상점 입장 → 판매 탭 전환, 상태 6각 `status_hex_2`(체력)·`status_hex_5`(카리스마) 대화, 인벤토리 유물 탭 문구 — 전부 PASS. 전 세션 `console.error` 0 · `pageerror` 0 · HTTP ≥400 0 · 인터프리터 경고(흐름 보호/트리거 없음/알 수 없는 cmd) 0.
- `malfoy.html`: BUILD_TAG `20261226-0946` → `20261226-1059`.


## 2026-12-26 14:48 1~3학년 12월 율무도회 문전박대 안내 (`yule_underage` 신규)

- 요청: 사용자 "그럼 사교이벤트의 문전박대 이벤트 일러스트 써서 나이가 안되서 못들어간다는 도비의 안내 해줘".
- **A) `assets/json/script_system.json` — 12월 월말 조건 확장**
  - `sys_month_end_events`의 12월 분기 조건 `(_month == 12 && _grade >= 4 && fired_yule_ball_year != _year)` → `(_month == 12 && fired_yule_ball_year != _year)`. 1~3학년 12월에도 `sys_month_end_events_go`로 진입.
  - `sys_month_end_events_go`의 연속 `run_if` 체인에 `{"cmd": "run_if", "condition": "_month == 12 && _grade < 4 && fired_yule_ball_year != _year", "trigger_id_true": "yule_underage"}`를 기존 `_grade >= 4` → `sys_run_yule_ball_sequence` 줄 바로 뒤에 추가(기존 분기·`run_if` 체인 형태 그대로, `pendingWorkAbove()` idle 복귀 로직 무변경).
- **B) `assets/json/script_part2.json` — `yule_underage` 신규 트리거**(`yule_kiss_confess` 뒤, `visit_locked_generic` 앞)
  - `fired_yule_ball_year = _year` → `hide_control` → `set_background corridor` → `_mood 'neutral'` → `hide_stand` → `show_hub` → `set_slide ev_visit_locked_door`(사교 문전박대 일러스트=닫힌 문 앞 도비·카리나·해리) → `open_modal_slide` → `show_dialog`
  - 도비(`dobby_01`): "서기님, 아가씨… 죄송해요. 크리스마스 무도회는 4학년 이상만 들어갈 수 있답니다. 아직 어린 아가씨는 문전에서 돌아서야 해요." (3줄) → `wait_for_dialog_touch`
  - `_mood 'angry'` → 카리나 말포이(`karina_angry`): "…뭐어?! 아직 4학년이 아니라니! 나보고 문 앞에서 돌아가라는 거야? 흥, 내년엔 무도회장 문을 내 발로 열어젖히고 말 거야!" (3줄) → `wait_for_dialog_touch`
  - `close_modal_slide` → `hide_dialog` → `run set_idle` (호출부 `sys_month_end_events_go` 끝 `set_idle`이 정상 idle 복귀). `sys_month_quip_12`·`config.json` events는 변경 없음.
- **C) `malfoy.html`**: BUILD_TAG `20261226-1059` → `20261226-1448`.
- **검증**
  - JSON 파싱 OK. 브라우저 코어 `TriggerLinter.analyze`: 트리거 746 → **747**, 치명 오류 **0**(중복 ID 0·깨진 참조 0·선택지 대기 누락 0·잘못된 switch 0·에셋 누락 0·배경 `corridor` 존재), 고아 **0**, 경고 **94**(전과 동일, diff 0), 슬라이드 키 없음 3(회귀 없음).
  - 대화 2줄 모두 실제 대화창 폰트(30px)로 3줄 이내(측정: 71자/1602~1668px, 폭 728px 기준 3줄) 확인.
  - Playwright 실화면 `malfoy.html?debug=0`(스케줄 UI로 3텀 배정 → 스케줄 시작 실제 클릭, 월말 이벤트는 대화 터치로 진행):
    - **1학년 12월(1991)**: 월간 실행 끝 `ev_visit_locked_door` 슬라이드 표시 + 도비 안내 → 카리나 반응(`karina_angry`) → `fired_yule_ball_year` 1991 설정(도비 대사 시점 확인) → `_month` 12→1, `_year` 1991→1992 정상. 스크린샷 `work/yule_underage_20261226/shots/yule_underage.png`·`yule_underage_karina.png`.
    - **3학년 12월(1993)**: 동일 흐름, `fired_yule_ball_year` 1993 → `_month` 1, `_year` 1994. 스크린샷 `shots/yule_underage_grade3.png`.
    - **같은 해 중복 가드**: 2학년 12월·`fired_yule_ball_year == _year` 상태로 `sys_month_end_events` 실행 → 슬라이드 0·대화 0(재발동 없음).
    - **4학년 12월(1994) 회귀**: 기존 `sys_run_yule_ball_sequence` 정상 — `ev_yule_dress_shop` → `ev_yule_dress_emerald` → `ev_yule_entrance_hall` → `ev_yule_partner_solo` → `ev_yule_queen_lose` 순서로 표시, `_month` 1·`_year` 1995. 스크린샷 `shots/yule_dress_grade4.png`.
    - 3세션 전부 `console.error` 0 · `pageerror` 0 · HTTP ≥400 0 · 인터프리터 경고(흐름 보호/트리거 없음/알 수 없는 cmd) 0.


## 2026-12-26 22:55 BGM·효과음 전체 사운드 시스템 추가 (BGM 13곡 · SFX 25종)

- 요청: 사용자 "말포이키우기 사운드 추가해줘. bgm이랑 효과음까지 싹 다. 인터넷에 돌아다니는 무료 브금이나 효과음중에 적당한걸로 일단 쭉 채워줘".
- **A) 무료 음원 수집·재인코딩 (`assets/audio/`, 총 18.68MB = BGM 18.05MB + SFX 0.63MB, 38파일)**
  - BGM 13곡 — Kevin MacLeod (incompetech.com), **CC BY 4.0**. 역할: `title` Magistar · `dorm` Teller of the Tales · `class` Angevin B · `shop` Mystery Bazaar · `work` Folk Round · `social` Village Consort · `ball` Ancient Mystery Waltz (Presto) · `adventure` The Path of the Goblin King v2 · `tension` The Descent · `battle` Clenched Teeth · `boss` Final Battle of the Dark Wizards · `ending` Long Road Ahead · `ending_dark` The Pyre. 원본(160~320kbps) → 양끝 무음 트림 + `loudnorm I=-18` → libmp3lame **64kbps 스테레오** 44.1kHz(곡당 0.68~2.11MB, 86~270초). ID3 에 원곡명·제작자·CC BY 4.0 링크 내장.
  - SFX 25종 — Kenney Interface Sounds(CC0)·Kenney RPG Sound Pack(CC0)·JaggedStone magic-spell-sfx(CC0)·StarNinjas 10 impact/shield blocks(CC0)·Incompetech 발췌 2종(CC BY 4.0). `ui_click` `ui_cancel` `ui_tab` `modal_open` `dialog_next` `ui_error` `coin` `buy` `sell` `item_get` `stat_up` `success` `fail` `door` `card_play` `spell_cast` `hit` `shield` `heal` `turn` `card_merge` `equip` `potion` `victory`(The Curtain Rises 0:00~0:24 페이드아웃) `defeat`(Heartbreaking 0:01~0:13). 원본 → `loudnorm I=-16` → libmp3lame **96kbps 모노** (총 0.63MB).
  - `assets/audio/CREDITS.md`: 38파일 전체의 원곡명·제작자·출처 URL·라이선스·용도·재인코딩 기록 + CC BY 4.0 고지 문구.
  - 실파일 검증: 전 38파일 `ffprobe`(mp3·44.1kHz·길이) + `volumedetect`(무음 0, mean −27.1~−14.0dB) + 브라우저 `decodeAudioData` 38/38 OK · HTTP 200(206 Range 포함).
- **B) 오디오 엔진 `js/audio.js` (`window.GameAudio`) + `assets/json/audio.json`**
  - audio.json 이 단일 설정 원천: `bgm`(13) `sfx`(25) 파일 경로·기본 볼륨, `bgToBgm`(배경 37키 → BGM), `ending`(happy/dark 트리거 목록), `combat`(battle/boss·bossModes), `storageKey: karina.malfoy.audio.v1`.
  - 자동재생 제한: 첫 `pointerdown/touchend/mousedown/keydown`(capture) 에서 언락, 그 전에 요청된 BGM 은 언락 즉시 시작.
  - BGM: `HTMLAudioElement` 2대 크로스페이드(기본 650ms) · `loop=true` · 같은 곡 재요청 시 재시작 안 함 · 탭 hidden 시 pause / 복귀 시 resume · `lock`(전투 BGM 잠금) 중에는 `set_background` 요청이 `desiredBgm` 만 갱신하고 덮어쓰지 않음 → `unlockBgm()` 때 문맥 BGM 복귀.
  - SFX: 이름별 풀(최대 4) + 같은 이름 쿨다운 60ms · 볼륨/음소거는 `localStorage['karina.malfoy.audio.v1']`(세이브 키 `karina.save.v2`·`karina.meta.v1` 와 분리) · `preloadAll()` 전체 디코드 검증 함수 · `state()` 진단.
  - HUD 토글: 캔버스 최상단 중앙(상단 두 카드 사이 빈칸, 논리 456,18 168×60)에 딥그린+골드 알약 버튼(`소리 켜짐/꺼짐`, 스피커 아이콘). `layers.compose` 최상단에 그리고 `input.onDown` 최우선으로 히트테스트(페이드 중에도 동작). 클릭=음소거 토글, `M` 키도 토글.
- **C) 게임 훅**
  - `js/interpreter.js`: `play_bgm` `stop_bgm` `play_sfx` 명령 추가. `set_background` → `GameAudio.onBackground(bg, {endingMode, isOpening})` 로 자동 BGM 전환(스택의 `career_05~11`=다크, `career_*`/`partner_*`/`hidden_ending_*`/`ending_*`=엔딩, `opening`=타이틀). `open_modal_mainmenu`→title. `_coin` 증가 시 `coin`(상점 판매 분기는 `sell`). `grant_reward`→`stat_up`/`item_get`/`coin`. 트리거 진입 SFX 표: `sys_shop_buy_exec`→buy, 부족/가방가득/품절/장착불가류→ui_error, `inv_equip_success`·`inv_do_equip_cloth_apply`·`inv_equip_other_done`→equip, `sys_sched_on_start`→success, `sys_sched_on_reset`·`sys_shop_buy_no`·`sys_shop_sell_no`→ui_cancel, 포션 사용류→potion, `sys_shop_exit_to_street`·`ui_outing`·`visit_*`→door.
  - `assets/json/script_work.json` 5개(`work_clerk/library/herb/potion/bar`)·`script_class.json` 5개(`class_magic/trans/potion/flying/manner`)의 `set_background` 바로 뒤에 `{"cmd":"play_bgm","bgm":"work"|"class"}` 1줄씩 추가(배경만으로 구분 안 되는 알바=work, 비행술·제왕예절=class). 트리거 수·ID 변경 없음.
  - `js/layers.js`: `showModal`(slideshow 제외)→modal_open, `closeModalKind`→ui_cancel. `js/input.js`: control/custom-btn/choice/dialog_btn/text_btn/modal-* 클릭→ui_click, tab→ui_tab, advance→dialog_next, 잔액부족 선택지→ui_error, toggle→음소거.
  - 전투 앱(iframe): `js/combat/bridge.js` 에 `window.CAFX`(부모 `GameAudio` 브리지). `CombatScene.create`→`enterBattle(enc)` (일반 `battle` / `enc.kind==='boss'`·`duel_tourney`·`arena`→`boss`, lock). `onVictory`/`onDeath`→`finishBattle(win)`(victory/defeat 스팅 + unlockBgm). `RegionScene`·`RegionRunScene`→`mapBgm()`(adventure). SFX: tapHand→card_play, fireAt→spell_cast, mergeFlourish→card_merge, hurtEnemy/damagePlayer→hit, gainBlock→shield, castSkill heal/maxHp→heal, startPlayerTurn(2턴~)→turn, UI.btn/circleBtn→ui_click, Reward 선택→item_get, Rest 휴식→heal·단련→stat_up, Chest 열기→door, Draft 선택→card_play.
  - `js/minigame/combat_mount.js`: `close()` 시 lock 잠금 해제. `js/draw/fullmodal_quidditch.js`: 경기/시리즈 종료→success/fail. `js/minigame/quidditch_mount.js`: 퀴디치 UI `<button>` 클릭→ui_click.
  - `malfoy.html`: FILES 에 `js/audio.js`(layers.js 뒤) 추가. BUILD_TAG `20261226-1448` → `20261226-2255`.
- **검증**
  - JSON 파싱 OK. 브라우저 코어 `TriggerLinter.analyze`: 트리거 **747**, 치명 오류 **0**(중복 ID 0·깨진 참조 0·선택지 대기 누락 0·잘못된 switch 0·에셋 누락 0), 고아 **0**, 경고 **94**(전과 동일·회귀 0, 슬라이드 키 없음 3 그대로).
  - Playwright 실화면 `malfoy.html?debug=0` (chromium headless, canvas fallback):
    - `GameAudio.preloadAll()`: **38/38** 파일 HTTP 200·디코드 OK(무음 0).
    - BGM 전환: 부팅 메인 메뉴 `title`(언락 전 대기) → 첫 클릭에 언락·재생 시작 → 이어하기 `dorm` → 하단 '외출' 실제 캔버스 클릭 `ui_click`+`door` · 다이건 앨리 `shop` → 지팡이 상점 모달 `modal_open` 유지 → 첫 상품 구매 `buy`(코인 5000→4400) → 가게 나가기 → 기숙사 복귀 `dorm` → 모험(달빛 초원 지역 런 iframe `RegionRun`) `adventure` → 중단·idle `dorm` → 결투 클럽 토너먼트 iframe `Combat`(mode `duel_tourney`) **`boss` + lock** → 일반 결투(세션 B, mode `duel`) **`battle` + lock** → 카드 배치 `card_play` · 발동 `spell_cast`/`hit`(또는 `shield`) → 강제 승리 `victory` → 잠금 해제 후 `dorm` 복귀.
    - 음소거 토글: 캔버스 버튼 클릭 → `muted:true`, `localStorage['karina.malfoy.audio.v1']={"muted":true,...}` 저장 → 재클릭 `false` → `true` 로 저장 후 페이지 새로고침 → `muted:true` 복원·타이틀 BGM 대기 확인. 스크린샷 `work/audio_test/shots/A1_idle_hud_sound_button.png`(소리 켜짐) · `A2_muted_toggle.png`(소리 꺼짐) · `A3_shop.png` · `A4_adventure_region.png` · `A5_duel_combat.png` · `B1_duel_normal_battle.png` · `B2_after_victory.png` · `A6_reload_muted_restored.png`.
    - `visibilitychange`: hidden → BGM pause(playing=false), visible → resume(playing=true).
    - 전 세션 `console.error` **0** · `pageerror` **0** · HTTP ≥ 400 **0**.


## 2026-12-27 00:01 PNG→WebP 일괄 변환 · 캐시 강제 리프레시는 JSON·JS만

- 요청: 사용자 "png 전부다 webP로 바꿔줘. webM 강제리프레시도 없애주고. json이랑 js 만 매번 강제리프레시 하자".
- **A) 저장소 전체 PNG 719개 → WebP 719개 일괄 변환** (`assets/image/` 아래 전부, 루트 favicon·OG 이미지 없음 — `index.html`·`malfoy.html` 모두 `<link rel="icon" href="data:,">`)
  - **총 용량 429,520,047 B (409.6MB) → 43,216,958 B (41.2MB) = 10.06% (90.0% 절감, 386,303,089 B ≈ 368.4MB 감소)**
  - 디렉터리별: slide 237장 272.1MB→21.5MB(7.9%) · background 41장 82.9MB→8.7MB(10.5%) · ui 94장 9.8MB→1.2MB(12.2%) · ui/spell_hex 122장 7.6MB→2.6MB(34.8%) · ui/quidditch 48장 8.3MB→0.7MB(8.5%) · items 78장 5.9MB→1.5MB(25.9%) · combat/enemies/world 62장 15.3MB→3.7MB(24.5%) · combat/ui 17장 2.5MB→0.3MB(14.0%) · combat/arena 4장 3.8MB→0.3MB(8.5%) · combat/enemies/normal 6장 0.5MB→0.3MB(56.9%) · item 9장 0.8MB→0.2MB(21.3%) · combat/characters/illustration 1장 0.1MB→0.02MB(20.7%).
  - 인코딩 기준(Pillow WebP): 알파 미사용 403장은 `quality=88, method=6`(알파 채널 제거). 알파 사용 313장은 `quality=92, method=6, alpha_quality=100`(알파 완전 보존). 압축 손실이 큰 작은 UI 버튼·프레임 13장(`ui/btn_long_push`·`btn_text`·`btn_text_push`·`button_bottom`·`button_bottom_push`·`icon_status`·`inven_cell_selected`·`modal_close`·`scroll_bar`·`year`, `combat/ui/btn_long_push`·`btn_text`·`btn_text_push`)은 `lossless=True`로 전환(q92에서도 가시 PSNR<36dB → 무손실).
  - 전 719장 자동 검산: WebP 디코드 OK, 해상도 일치, 알파 사용 313장 알파 채널 최대 오차 **0**(무손실 알파), 가시 합성(회색 128 배경) PSNR 최저 **36.27dB**(`combat/ui/btn_long.webp`).
  - `*.png` 원본 719개 `git rm`.
- **B) 참조 일괄 갱신 (22파일, `.png`→`.webp` 819곳)**: `assets/json/{backgrounds,config,items,magic,slideshows}.json`, `js/core.js`, `js/combat/{combatui,data,filelist,mapdata,region,relicimg,scenes_main,ui}.js`, `js/draw/{draw_hub,draw_stand,modal_slideshow,modal_status}.js`, `js/chips/chip_button_dialog.js`, `js/minigame/{quidditch_core,quidditch_mount}.js`, `tools/gen_spell_hex.py`. 동적 확장자(`+ '.webp'`, `'.webp'`) 포함 전부. `PATCH_NOTES.md` 이력 텍스트는 무변경. 잔존 `.png` 참조 0건. (`js/combat/data.js`의 `../assets/image/combat/cards/*.webp` 150건은 원래 PNG 때부터 없는 파일 — 종전과 동일.)
- **C) 캐시 강제 리프레시 정리 — JSON·JS만 매번, 이미지·webm·mp3는 캐시**
  - `malfoy.html`: `bust()`가 `.json`/`.js`만 `?v=BUILD(Date.now())`를 붙이도록 축소. `WEBM_VER`·webm `?v=1` 제거. `HTMLImageElement.src` 가로채기 제거(이미지 쿼리 없음). 스크립트 로더(`FILES[i] + '?v=' + BUILD`) 유지.
  - `js/audio.js`: mp3에 붙던 `ver()`(`?v=BUILD_TAG`) 제거(3곳) — mp3는 쿼리 없음. `preloadAll`의 mp3 fetch `cache:'no-cache'` 제거.
  - `combat/index.html`: 고정 `?v=20261224c` 스크립트 13개(phaser 포함) → `window.COMBAT_BUILD`(= 부모 `__BUILD`, 없으면 `Date.now()`)로 `?v=` 동적 로더(`document.write`, 순서 유지). Phaser XHR이 읽는 `.json`/`.js`에만 `?v=COMBAT_BUILD`를 붙이는 `XMLHttpRequest.open` 래퍼 추가.
  - `js/minigame/combat_mount.js`: 전투 iframe URL의 `&t=Date.now()` 제거.
  - JSON (`data.js` fetchJson, `draw_stand` stand_params, `quidditch.json`, `encounters.json`, `audio.json`)은 `?v=BUILD` + 기존 `cache:'no-store'/'no-cache'` 유지.
- `malfoy.html`: BUILD_TAG `20261226-2255` → `20261227-0001`.
- **검증**
  - JSON 파싱: 전 `.json` OK. 참조 `.webp` 존재 검증: 정적 참조 전부 해소(위 `combat/cards` 제외).
  - 브라우저 코어 `TriggerLinter.analyze`: 변환 전(`31ad92c`) 기준과 **완전 동일** — 치명 오류 **0**(중복 ID 0·깨진 참조 0·선택지 대기 누락 0·잘못된 switch 0·에셋 누락 0), 고아 **0**, 경고 **94**(슬라이드 키 없음 3, 변수 19+72 — 회귀 0), 트리거 747.
  - Playwright 실화면 `malfoy.html?debug=0`(메인메뉴→기숙사→상점→슬라이드 `ev_visit_locked_door`→전투 iframe→모험):
    - **이미지 `.webp` 215요청 — 쿼리스트링 0건, 전부 HTTP 200**.
    - **영상 `.webm` 36요청 — 쿼리스트링 0건, 전부 HTTP 200**.
    - **`.json` 26요청·`.js` 47요청 — 전부 `?v=1798297210442`(페이지 BUILD), HTTP 200** (전투 iframe 안 `phaser.min.js`·`combat/*.js`·`cards.json`·`tooltips.json` 포함).
    - `.mp3` 8요청 — 쿼리 없음, 200/206.
    - 전 세션 `console.error` **0** · `pageerror` **0** · HTTP ≥ 400 **0**. (전투 영상 스캔용 blob URL 중단은 정상 동작.)
    - 스크린샷: `work/png2webp/verify/shots/{01_mainmenu,02_dorm,03_shop,04_slideshow,05_combat,06_adventure,07_adventure_map}.png` — 기숙사(스탠딩 webm·배경·HUD), 상점(아이콘·프레임), 슬라이드(액자), 전투(배경·캐릭터·적·카드/타일 아이콘) 모두 깨짐·알파 테두리 결함 없음.


## 2026-12-27 01:00 결투 클럽 토너먼트 방어 3건 — 스테일 승리 플래그 · combat_reuse ack 레이스 · 스킵 모드 인트로 자동 종료

- 배경: "결투클럽 토너먼트 2차전 시작하자마자 자동 승리로 넘어감" 제보 재현 조사(`work/duel_r2_repro`, 빌드 `31ad92c`)에서 잡은 결함 2건과 스테일 플래그 방어 수정.
- **A) 스테일 승리 플래그 차단** (`assets/json/script_system.json`)
  - `duel_club_fight`·`arena_fight`의 첫 액션으로 `{"cmd":"set_system_var","var":"_adventure_result","val":0}` 추가.
  - 정상 흐름은 전투 종료 시 `done()`(`js/draw/fullmodal_adventure.js`)이 새 결과(1 또는 0)로 다시 세팅하므로 영향 없음. 어떤 경로로든 이전 라운드의 승리 플래그(1)가 남아 자동 승리 분기로 타는 것을 원천 차단.
- **B) `combat_reuse` ack 지연 레이스** (`js/combat/bridge.js` + `js/minigame/combat_mount.js`)
  - `js/combat/bridge.js`: `combat_reuse` 수신 처리에서 `__combatReset` 성공 시점에만 `window.__combatReuseToken = d.token` 세팅.
  - `js/minigame/combat_mount.js`: `combat_reuse_ack` 핸들러에 `if (d.token !== reuseToken) return;` 추가. 2.5초 `reuseTimer` 콜백은 `if (!open || reuseToken !== token) return;` + 자식 `frame.contentWindow.__combatReuseToken === token` 이면 재로드하지 않고 반환.
  - 실측 3.4초 ack 지연에서 성공한 8강 전투 iframe을 타이머가 재로드해 갈아엎던 버그 차단.
- **C) 스킵 모드(`_fast=1`) 인트로 자동 종료 방어** (`assets/json/script_system.json`)
  - `duel_club_tourney` 첫 액션에 `{"cmd":"fast_forward","on":0}` 추가 (`js/interpreter.js`의 `fast_forward` 명령이 `set_var _fast`와 동일하게 `_fast`를 0으로 리셋).
  - `_fast=1`이 남은 상태에서 인트로 `wait_for_dialog_button`이 마지막 버튼 "나가겠다"를 자동 선택해 토너먼트가 시작도 못 하고 종료되던 버그 차단. 정상 월말 체인에서는 `sys_dispatch_term_act`·`sys_term_settlement`이 이미 `_fast=0`으로 되돌리므로 평소 흐름 영향 없음.
- `malfoy.html`: BUILD_TAG `20261227-0001` → `20261227-0100`.
- **검증** (스크립트·덤프: `work/duel_fix_20261227/`)
  - JSON 파싱 OK. 브라우저 코어 `TriggerLinter.analyze`: 파일 12 · 트리거 **747**, 치명 오류 **0**(중복 ID 0·깨진 참조 0·선택지 대기 누락 0·잘못된 switch 0·버튼 없는 대기 0·에셋 누락 0), 고아 **0**, 경고 **94** — 수정 전 `097e9d1`과 warnings/errors 배열 완전 동일(회귀 0).
  - Playwright 실화면 `malfoy.html?debug=0`:
    - **4라운드 완주(owned1)**: 16강 `DUEL_LUCIAN_WARREN`(hp 50) → 8강 `DUEL_DORIS_CARROW`(60) → 4강 `DUEL_ALEX_ROWLE`(72) → 결승 `DUEL_CEDRIC_DIGGORY`(90) → 우승. `_tourney_round 4` · `_tourney_active 0` · `dual_cup_wins 1` · `_adventure_result 1`, 4라운드 매 전투의 `CombatGame.open` 시점 `_adventure_result=0` (기록: 라운드마다 0 → 승리로 1). 수정 전 재현 덤프(`repro_full.py owned1`)와 라운드별 진행 동일.
    - **ack 3.5초 지연**: 부모 `window.postMessage` 래퍼로 `combat_reuse_ack`만 3.5초 지연. 8강 open t=37285 → 자식 리셋 성공·`__combatReuseToken=1` t=38647 → ack 도착 t=42880(타이머 예정 t≈39785보다 늦음). 0.9/1.9/2.9/3.9/4.9초 샘플 전부 같은 문서(`performance.timeOrigin` 동일)·Combat 활성·`DUEL_DORIS_CARROW` hp 60, iframe load 이벤트는 16강 초기 로딩 1회뿐(재로드 0). 이어 8강 정상 승리. 같은 테스트를 수정 전 `097e9d1`에 돌리면 2.5초 시점 iframe src 변경+재로드(scenes `[]`, 문서 교체)로 버그가 재현됨.
    - **`_fast=1` 진입**: `_fast` 1→0 리셋 확인, 1.5초 무입력에도 `dialog_touch` 대기·`_tourney_active 1` 유지(자동 종료 없음), 버튼 `["16강 시작","나가겠다"]` 정상 표시 → `16강 시작` 선택 → 16강 Combat `DUEL_LUCIAN_WARREN` 진입. 수정 전 `097e9d1`에서는 같은 조건에서 즉시 종료(`active 0`, `wait null`).
    - **`arena_fight` 스테일 리셋**: `_adventure_result=1` 시드 후 실행 → 트리거가 0으로 리셋(기록 1→0), `CombatGame.open` 시점 `resAtOpen 0`, arena `MUGGER` 전투 정상 오픈.
    - 전 세션 `console.error` **0** · `pageerror` **0** · HTTP ≥ 400 **0**.
