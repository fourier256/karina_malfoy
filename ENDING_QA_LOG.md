# ENDING QA LOG — karina_malfoy 전 엔딩(53종) 도달 가능화 & 검증

- 작성 시각: 2026-12-23 02:24 (local) / 라이브 검증: 20261223-0216
- 대상 저장소: `fourier256/karina_malfoy` · 라이브: https://fourier256.github.io/karina_malfoy/malfoy.html
- 기준 커밋: `23e52b9` (BUILD_TAG `20261223-0125`) → 수정 커밋 **`74b0cf7`** (BUILD_TAG `20261223-0216`)

## 1. 요약

| 항목 | 수치 |
|---|---|
| 전체 엔딩 | 53종 (진로 45 + 인연 8) |
| 정적 분석 결과 도달 불가였던 엔딩 | **14종** (진로 10: 01·02·12·13·14·15·24·29·43·45 / 인연 4: 01·03·04·05) |
| 수정 후 도달 가능 | **53 / 53** |
| 로컬(패치본) 실화면 검증 | **53 / 53 PASS** (pageerror/console.error/4xx 0) |
| 라이브 GitHub Pages 검증 | **53 / 53 PASS** |
| 수정된 파일 | `assets/json/script_system.json`, `script_part1.json`, `script_part2.json`, `script_part6.json`, `script_part7.json`, `malfoy.html` (BUILD_TAG) |

### 로컬/라이브 검증 방법
- `verify_endings.py`: 각 엔딩별로 상태를 리셋한 뒤 **그 엔딩에 도달하는 조건값(능력치 0~100·평가치·플래그, 모두 게임 내 상한/실제 획득 경로 범위)을 세팅하고 `ending_judge`를 실제 인터프리터로 실행** → 대사(`set_dialog`)·일러스트(`set_slide`)·`game_complete_credits`(FIN)까지 드라이브하며 `career_ending_id`, `game_cleared`, 표시된 슬라이드 키, `console.error/pageerror/4xx`를 검사.
- `natural_routes.py`: 엔딩 조건 변수를 **자연 플레이 흐름**으로 획득하는 대표 루트 4종 검증(아래 §4).
- 검증 스크립트 사본: `/workspace/work/ending_qa/` (`verify_endings.py`, `natural_routes.py`, `report_local.json`, `report_live.json`, `natural_local.json`, `natural_live.json`).

## 2. 발견된 근본 원인과 수정 내역 (커밋 `74b0cf7`)

| # | 원인 | 수정 | 위치 |
|---|---|---|---|
| 1 | `dual_cup_wins` 쓰는 곳 없음 → career_13 불가 | `duel_club_champion`에 `dual_cup_wins + 1` 추가 | `script_system.json` L9462 |
| 2 | `quididch_cup_wins` 쓰는 곳 없음 → career_14·15 불가. 게다가 캘린더가 `quididch_match_entry → quididch_r1_play`로만 연결해 시즌(2·3차전·컵 판정)이 통째로 고아 | 캘린더에 `_month==11→quididch_r1`, `_month==2&&fired_quididch_r1→quididch_r2`, `_month==6&&fired_quididch_r2→quididch_r3` 추가(월 3 결투 클럽처럼 **배열 끝**에 배치해 선택지 버튼 유지). `quididch_champ`에 `quididch_cup_wins + 1` 추가 | `script_system.json` L7250-7263, `script_part1.json` L2075+ |
| 3 | `ollivander_deck_upgrade` 쓰는 곳 없음 → career_24 불가 | 지팡이 상점에서 `wand_polish_kit` 구매 시 `sys_shop_wand_upgrade` 실행 → `ollivander_deck_upgrade=1` + 토스트 | `script_system.json` L1945, L11167 |
| 4 | NPC 3단계 방문 사슬의 호감도 문턱(60/90 등)이 한 번의 1단계 지급(+10~15)만으로는 절대 도달 불가(월간 소셜이 없는 NPC들) → dumbledore 2·3단계(flag_guidance_of_time, career_02), minister 2단계(minister_career_unlocked, career_01), slughorn 3단계(net_ministry), official·captain·prefect 사슬 전부 잠김 | 각 단계가 다음 문턱만큼 호감/인맥을 지급하도록 문턱·지급량 정렬: prefect +20/+30(10→30→60), captain +30/+40(10→40→80), slughorn +25/+30(15→40→70), official +35/+35(15→50→85), minister +45/+30(15→60→90), dumbledore +45/+30(15→60→90). **3단계 방문은 기존 구조대로 매월 반복 가능** → slughorn_3 반복으로 `net_ministry +10/월` 획득( career_12·29·partner_04 ) | `script_part2.json` (visit_* 13곳) |
| 5 | `peeves_meet_count`를 올리는 곳이 없음 → visit_peeves_1/2/3 전부 잠김 → career_45 불가 | `sys_visit_peeves` 첫 액션에 `peeves_meet_count + 1` 추가(월 1회 예방 = 1회, 7/14/21회 문턱) | `script_system.json` L3747 |
| 6 | 율무도회: `yule_ball_main`이 점수 심사(`yule_queen`)를 건너뛰고 항상 `yule_champ`, `yule_kiss`는 호출처 없음(flag_clocktower·partner_01 불가). 또한 yule_dress/yule_partner/yule_kiss_main은 `add_dialog_button` 뒤 `wait_for_dialog_choice`가 없어 선택지가 다음 단계로 덮여 실행됨 | `yule_ball_main → yule_queen`, 시퀀스 끝에 `yule_kiss` 추가, yule_dress/yule_partner/yule_kiss_main 끝에 `wait_for_dialog_choice` 추가 | `script_system.json` L9736, L7294 / `script_part2.json` |
| 7 | 순수혈통 청혼(`proposal_pureblood_suitor`)·라이벌전(`rival_*`)이 고아 트리거 → partner_03·partner_05 불가. dragon 청혼도 선택지 대기 누락 | `sys_check_special_milestones` 끝에 rival_cedric/hermione 1→2→3 및 `proposal_pureblood_suitor`(grade≥5·chm≥75) 트리거 연결, proposal_pureblood_accept/reject에 `fired_proposal_pureblood=1` 추가, proposal_pureblood_suitor·proposal_dragon_main에 `wait_for_dialog_choice` 추가 | `script_system.json` L7423-7454 / `script_part6.json` |
| 8 | `net_house_family`는 초기 100이고 감소 수단이 7월 여름방학(-5)뿐인데 `career_43`은 `<30`을 요구 → 불가. 7월 여름방학(`vacation_order`) 자체도 캘린더에 미연결 | 7월에 `vacation_order` 연결, `ej_norm_2` 문턱을 `net_house_family < 100`으로 보정 | `script_system.json` L7266 / `script_part7.json` |

### 정적 분석 결과 메모
- 수정 전(23e52b9) 정적 분석: 엔딩 판정 변수 중 `dual_cup_wins`, `quididch_cup_wins`, `ollivander_deck_upgrade`, `peeves_meet_count`는 작성 지점 0; `fav_dumbledore` 최대 15(문턱 90), `fav_minister` 최대 15(문턱 60/90), `net_ministry` 최대 40(문턱 100/120), `net_house_family` 최소 100(문턱 <30), `flag_clocktower`·`partner_pureblood_fiance`·`cedric_final_defeated`·`hermione_exam_defeated` 작성 경로가 고아 트리거.
- 수정 후(`74b0cf7`) 도달 가능 트리거 1,139 / 1,400, 끊긴 참조 0, JSON 6종 파싱 OK, `node`는 이 환경에 없어 정적 검증은 파이썬 파서 + 브라우저 부팅으로 대체.
- 남은 고아 트리거 251개는 이번 범위 밖: 수업 사고 `class_acc_*`(75), 미연결 알바 `job_*`(54), 구 결투 클럽 3연전 `dual_*`(25), 퀴디치 동반 이벤트(부러진 빗자루/반칙/비밀특훈 등 18), 라이벌 지니·팬시 시리즈(12) 등. 엔딩 도달에 직접 쓰이지 않음. (`class_acc_*`의 eval_life 보조 보상은 없어도 work_clerk/library/herb/potion 반복으로 eval_life 300~320 도달 가능 — 계산 근거: 3텀/월×82개월 중 36텀 성공 시 +324).

## 3. 엔딩 전수 판정표 (53종)

| ID | 이름 | 계열 | 조건(핵심) | 판정·수정 | 로컬 | 라이브 | 증거 |
|---|---|---|---|---|---|---|---|
| career_01 | 마법부 장관 | 상단 특권(TOP) | `eval_magic >= 400 && eval_duel >= 400 && eval_social >= 400 && eval_life >= 300 && _cha >= 90 && minister_career_unlocked == 1 && _madness < 35` | 수정: 방문 사슬 복구(visit_minister_2 문턱 60→15·호감 +45) → minister_career_unlocked 획득 가능 | PASS | PASS | career=1, cleared=1, slides=end_career_01_minister,end_partner_08_proud_solo |
| career_02 | 호그와트 교장 | 상단 특권(TOP) | `eval_magic >= 350 && eval_social >= 350 && eval_life >= 250 && _int >= 95 && fav_dumbledore >= 90 && _mor >= 80` | 수정: 방문 사슬 복구(visit_dumbledore_2/3 문턱·호감 +45/+30, 최대 90) | PASS | PASS | career=2, cleared=1, slides=end_career_02_headmistress,end_partner_08_proud_solo |
| career_03 | 국제마법사연맹 최고 의장 | 상단 특권(TOP) | `eval_social >= 450 && _int >= 90 && _cha >= 90 && top_career_unlocked == 1` | 기존 도달 가능 — 검증 | PASS | PASS | career=3, cleared=1, slides=end_career_03_icw_supreme,end_partner_08_proud_solo |
| career_04 | 말포이 가문 당주 | 상단 특권(TOP) | `net_house_family >= 150 && eval_social >= 350 && _cha >= 85 && stipend_cut != 1` | 기존 도달 가능(가문 인맥 150, 율무도회·루시우스·월간 소셜) — 검증 | PASS | PASS | career=4, cleared=1, slides=end_career_04_matriarch,end_partner_08_proud_solo |
| career_05 | 어둠의 여제 | 어둠(광기≥75) | `eval_magic >= 350 && eval_duel >= 350 && _madness >= 90 && _mor <= 5` | 기존 도달 가능 — 검증 | PASS | PASS | career=5, cleared=1, slides=end_career_05_dark_lady,end_partner_07_abyss_accomplice |
| career_06 | 막후의 그림자 실세 | 어둠(광기≥75) | `eval_social >= 280 && _madness >= 85` | 기존 도달 가능 — 검증 | PASS | PASS | career=6, cleared=1, slides=end_career_dark_general,end_partner_07_abyss_accomplice |
| career_07 | 금기 마법 연구가 | 어둠(광기≥75) | `eval_magic >= 300 && _int >= 80 && _madness >= 80` | 기존 도달 가능 — 검증 | PASS | PASS | career=7, cleared=1, slides=end_career_dark_general,end_partner_07_abyss_accomplice |
| career_08 | 녹턴 앨리의 대모 | 어둠(광기≥75) | `_cha >= 75 && _madness >= 80 && _coin >= 5000` | 기존 도달 가능 — 검증 | PASS | PASS | career=8, cleared=1, slides=end_career_dark_general,end_partner_07_abyss_accomplice |
| career_09 | 냉혹한 현상금 사냥꾼 | 어둠(광기≥75) | `eval_duel >= 300 && _madness >= 80` | 기존 도달 가능 — 검증 | PASS | PASS | career=9, cleared=1, slides=end_career_dark_general,end_partner_07_abyss_accomplice |
| career_10 | 아즈카반 수감자 | 어둠(광기≥75) | `_madness >= 95 && eval_magic < 200 && eval_duel < 200` | 기존 도달 가능 — 검증 | PASS | PASS | career=10, cleared=1, slides=end_career_10_azkaban,end_partner_07_abyss_accomplice |
| career_11 | 방랑하는 흑마녀 | 어둠(광기≥75) | `_madness >= 75` | 기존 도달 가능 — 검증 | PASS | PASS | career=11, cleared=1, slides=end_career_dark_general,end_partner_08_proud_solo |
| career_12 | 마법부 오러 본부장 | 상단 특권(TOP) | `eval_duel >= 420 && _mor >= 75 && net_ministry >= 100` | 수정: 방문 사슬 복구(슬러그혼 3단계 반복 +10/월, 공식·장관 방문) → net_ministry 100 도달 | PASS | PASS | career=12, cleared=1, slides=end_career_12_auror_chief,end_partner_08_proud_solo |
| career_13 | 세계 결투 그랜드 챔피언 | 상단 특권(TOP) | `eval_duel >= 420 && dual_cup_wins >= 4` | 수정: duel_club_champion → dual_cup_wins +1 연결 | PASS | PASS | career=13, cleared=1, slides=end_career_duel_general,end_partner_08_proud_solo |
| career_14 | 퀴디치 월드컵 슈퍼스타 | 상단 특권(TOP) | `eval_duel >= 380 && _sta >= 90 && quididch_cup_wins >= 3` | 수정: 11/2/6월 퀴디치 시즌(r1/r2/r3) 캘린더 연결 + quididch_champ → quididch_cup_wins +1 | PASS | PASS | career=14, cleared=1, slides=end_career_14_quidditch_star,end_partner_08_proud_solo |
| career_15 | 프로 퀴디치 명장 감독 | 상단 특권(TOP) | `eval_duel >= 330 && eval_social >= 250 && quididch_cup_wins >= 2` | 수정: 퀴디치 시즌·cup_wins 연결(14와 동일) | PASS | PASS | career=15, cleared=1, slides=end_career_duel_general,end_partner_08_proud_solo |
| career_16 | 마법부 정예 오러 | 상단 특권(TOP) | `eval_duel >= 280 && _mor >= 65` | 기존 도달 가능 — 검증 | PASS | PASS | career=16, cleared=1, slides=end_career_duel_general,end_partner_08_proud_solo |
| career_17 | 특급 저주 해체사 | 상단 특권(TOP) | `eval_duel >= 280 && any_boss_cleared_once == 1` | 기존 도달 가능 — 검증 | PASS | PASS | career=17, cleared=1, slides=end_career_duel_general,end_partner_08_proud_solo |
| career_18 | 왕립 드래곤 조련사 | 상단 특권(TOP) | `eval_duel >= 240 && _sta >= 75` | 기존 도달 가능 — 검증 | PASS | PASS | career=18, cleared=1, slides=end_career_duel_general,end_partner_08_proud_solo |
| career_19 | 결투 클럽 사범 | 상단 특권(TOP) | `eval_duel >= eval_magic && eval_duel >= eval_social && eval_duel >= eval_life && eval_duel >= 200` | 기존 도달 가능 — 검증 | PASS | PASS | career=19, cleared=1, slides=end_career_duel_general,end_partner_08_proud_solo |
| career_20 | 세기의 대마녀(멀린 1등급) | 상단 특권(TOP) | `eval_magic >= 450 && _int >= 95 && _mag >= 95` | 기존 도달 가능 — 검증 | PASS | PASS | career=20, cleared=1, slides=end_career_20_archwitch,end_partner_08_proud_solo |
| career_21 | 미스터리 부서 수석 연구관 | 상단 특권(TOP) | `eval_magic >= 400 && _int >= 92` | 기존 도달 가능 — 검증 | PASS | PASS | career=21, cleared=1, slides=end_career_magic_general,end_partner_08_proud_solo |
| career_22 | 왕립 마법약학회 마스터 | 상단 특권(TOP) | `eval_magic >= 360 && fav_snape >= 90` | 기존 도달 가능 — 검증 | PASS | PASS | career=22, cleared=1, slides=end_career_magic_general,end_partner_08_proud_solo |
| career_23 | 호그와트 전임 교수 | 상단 특권(TOP) | `eval_magic >= 360 && fav_mcgonagall >= 80` | 기존 도달 가능 — 검증 | PASS | PASS | career=23, cleared=1, slides=end_career_magic_general,end_partner_08_proud_solo |
| career_24 | 명장 지팡이 제작자 | 상단 특권(TOP) | `eval_magic >= 320 && _chm >= 80 && ollivander_deck_upgrade == 1` | 수정: 올리밴더 지팡이 손질 키트 구매 → ollivander_deck_upgrade=1 연결(sys_shop_wand_upgrade) | PASS | PASS | career=24, cleared=1, slides=end_career_magic_general,end_partner_08_proud_solo |
| career_25 | 베스트셀러 마법 저술가 | 상단 특권(TOP) | `eval_magic >= 280 && _chm >= 75 && _int >= 80` | 기존 도달 가능 — 검증 | PASS | PASS | career=25, cleared=1, slides=end_career_magic_general,end_partner_08_proud_solo |
| career_26 | 성 뭉고 병원 수석 치유사 | 상단 특권(TOP) | `eval_magic >= 320 && eval_life >= 220 && _mor >= 75` | 기존 도달 가능 — 검증 | PASS | PASS | career=26, cleared=1, slides=end_career_magic_general,end_partner_08_proud_solo |
| career_27 | 왕립 마법 학예관 | 상단 특권(TOP) | `eval_magic >= eval_duel && eval_magic >= eval_social && eval_magic >= eval_life && eval_magic >= 250` | 기존 도달 가능 — 검증 | PASS | PASS | career=27, cleared=1, slides=end_career_magic_general,end_partner_08_proud_solo |
| career_28 | 유럽 사교계의 절대 여왕 | 상단 특권(TOP) | `eval_social >= 450 && _chm >= 92 && _cha >= 92 && yule_queen_won == 1` | 수정: yule_ball_main을 점수 심사(yule_queen)로 복구 → yule_queen_won 정상 루트 | PASS | PASS | career=28, cleared=1, slides=end_career_28_social_queen,end_partner_08_proud_solo |
| career_29 | 국제 마법 외교 대사 | 상단 특권(TOP) | `eval_social >= 400 && _cha >= 85 && net_ministry >= 120` | 수정: 방문 사슬 복구로 slughorn_3 반복 → net_ministry 120 도달 | PASS | PASS | career=29, cleared=1, slides=end_career_social_general,end_partner_04_ministry_elite |
| career_30 | 위젠가모트 최고 법관 | 상단 특권(TOP) | `eval_social >= 320 && _cha >= 85 && _int >= 75` | 기존 도달 가능 — 검증 | PASS | PASS | career=30, cleared=1, slides=end_career_social_general,end_partner_08_proud_solo |
| career_31 | 마법 금융 재벌 총수 | 상단 특권(TOP) | `eval_social >= 320 && _int >= 80 && _coin >= 10000` | 기존 도달 가능 — 검증 | PASS | PASS | career=31, cleared=1, slides=end_career_social_general,end_partner_08_proud_solo |
| career_32 | 마법 패션계 아이콘 | 상단 특권(TOP) | `eval_social >= 300 && _chm >= 88` | 기존 도달 가능 — 검증 | PASS | PASS | career=32, cleared=1, slides=end_career_social_general,end_partner_08_proud_solo |
| career_33 | 예언자 일보 편집장 | 상단 특권(TOP) | `eval_social >= 240 && _cha >= 70` | 기존 도달 가능 — 검증 | PASS | PASS | career=33, cleared=1, slides=end_career_social_general,end_partner_08_proud_solo |
| career_34 | 귀족 사교 살롱 후원자 | 상단 특권(TOP) | `eval_social >= eval_duel && eval_social >= eval_magic && eval_social >= eval_life && eval_social >= 200` | 기존 도달 가능 — 검증 | PASS | PASS | career=34, cleared=1, slides=end_career_social_general,end_partner_08_proud_solo |
| career_35 | 세계 마법동물 보호학자 | 상단 특권(TOP) | `eval_life >= 320 && _mor >= 85 && any_boss_cleared_once == 1` | 기존 도달 가능 — 검증 | PASS | PASS | career=35, cleared=1, slides=end_career_life_general,end_partner_08_proud_solo |
| career_36 | 마법 자선재단 이사장 | 상단 특권(TOP) | `eval_life >= 300 && _mor >= 85` | 기존 도달 가능 — 검증 | PASS | PASS | career=36, cleared=1, slides=end_career_life_general,end_partner_08_proud_solo |
| career_37 | 왕실 납품 티하우스 오너 | 상단 특권(TOP) | `eval_life >= 260 && eval_social >= 220` | 기존 도달 가능 — 검증 | PASS | PASS | career=37, cleared=1, slides=end_career_life_general,end_partner_08_proud_solo |
| career_38 | 마법 향수·미용 연금술사 | 상단 특권(TOP) | `eval_life >= 230 && _chm >= 85` | 기존 도달 가능 — 검증 | PASS | PASS | career=38, cleared=1, slides=end_career_life_general,end_partner_08_proud_solo |
| career_39 | 마법부 수석 행정관 | 상단 특권(TOP) | `eval_life >= 210 && _int >= 80` | 기존 도달 가능 — 검증 | PASS | PASS | career=39, cleared=1, slides=end_career_life_general,end_partner_08_proud_solo |
| career_40 | 마법 보타니컬 원예가 | 상단 특권(TOP) | `eval_life >= 180 && _chm >= 75` | 기존 도달 가능 — 검증 | PASS | PASS | career=40, cleared=1, slides=end_career_life_general,end_partner_08_proud_solo |
| career_41 | 마법 도서관 사서 | 상단 특권(TOP) | `eval_life >= 150` | 기존 도달 가능 — 검증 | PASS | PASS | career=41, cleared=1, slides=end_career_life_general,end_partner_08_proud_solo |
| career_42 | 유유자적 금수저 한량 | 상단 특권(TOP) | `_coin >= 3000` | 기존 도달 가능 — 검증 | PASS | PASS | career=42, cleared=1, slides=end_career_normal_general,end_partner_08_proud_solo |
| career_43 | 머글 세계 문화 탐방가 | 상단 특권(TOP) | `_chm >= 80 && net_ministry < 30 && net_house_family < 100` | 수정: net_house_family <30 → <100(초기값 100) + 7월 vacation_order 캘린더 연결 | PASS | PASS | career=43, cleared=1, slides=end_career_normal_general,end_partner_08_proud_solo |
| career_44 | 평범한 자유 마녀 | 상단 특권(TOP) | `` | 기존 도달 가능 — 검증 | PASS | PASS | career=44, cleared=1, slides=end_career_normal_general,end_partner_08_proud_solo |
| career_45 | 전설의 장난감 발명왕(히든) | 상단 특권(TOP) | `peeves_heir_unlocked == 1 && _chm >= 80 && _cha < 45` | 수정: sys_visit_peeves에서 peeves_meet_count +1 누적(7/14/21회 문턱) | PASS | PASS | career=45, cleared=1, slides=end_career_45_joke_ceo,end_partner_08_proud_solo |
| partner_01 | 진엔딩: 해리와의 결혼 (평화로운 7년, 그리고 영원) | 인연 | `_affection >= 95 && flag_clocktower == 1 && flag_guidance_of_time == 1 && flag_night_called_name == 1` | 수정: yule_kiss 연결(flag_clocktower)·dumbledore 3단계 복구(flag_guidance_of_time)·기존(flag_night_called_name) | PASS | PASS | career=42, cleared=1, slides=end_career_normal_general,end_partner_01_wedding_harry |
| partner_02 | 영원한 전속 파트너 | 인연 | `_affection >= 75` | 기존 도달 가능 — 검증 | PASS | PASS | career=42, cleared=1, slides=end_career_normal_general,end_partner_02_lifelong_partner |
| partner_03 | 명문가 정략결혼 | 인연 | `partner_pureblood_fiance == 1 && _cha >= 75 && net_house_family >= 120` | 수정: proposal_pureblood_suitor 월간 이벤트 연결 + 선택지 대기 추가 | PASS | PASS | career=42, cleared=1, slides=end_career_normal_general,end_partner_03_noble_marriage |
| partner_04 | 정계 엘리트와의 결합 | 인연 | `net_ministry >= 120 && eval_social >= 350` | 수정: net_ministry 사슬 복구(방문 사슬) | PASS | PASS | career=34, cleared=1, slides=end_career_social_general,end_partner_04_ministry_elite |
| partner_05 | 7년의 호적수들과 함께 | 인연 | `_affection < 70 && (cedric_final_defeated == 1 \|\| ginny_wins >= 2 \|\| hermione_exam_defeated == 1)` | 수정: rival_cedric_1→2→3 / rival_hermione_1→2→3 월간 이벤트 연결 | PASS | PASS | career=42, cleared=1, slides=end_career_normal_general,end_partner_05_rivals_bond |
| partner_06 | 드래곤의 신부 | 인연 | `partner_dragon_bride == 1` | 기존 연결(proposal_dragon_youth) + 선택지 대기(wait_for_dialog_choice) 추가로 버튼 유지 | PASS | PASS | career=42, cleared=1, slides=end_career_normal_general,end_partner_06_dragon_bride |
| partner_07 | 심연의 공범자 | 인연 | `_madness >= 80 && career_ending_id >= 5 && career_ending_id <= 11` | 기존 도달 가능 — 검증 | PASS | PASS | career=11, cleared=1, slides=end_career_dark_general,end_partner_07_abyss_accomplice |
| partner_08 | 고고한 독신 귀족 | 인연 | `기본 분기(위 모든 인연 조건 불충족)` | 기존 도달 가능 — 검증 | PASS | PASS | career=42, cleared=1, slides=end_career_normal_general,end_partner_08_proud_solo |

> 판정: 로컬=패치본 로컬 서버에서 `ending_judge` 실화면 검증, 라이브=GitHub Pages(74b0cf7) 실화면 검증.
> 라이브 검증 당시 전 케이스 `console.error` 0, `pageerror` 0, HTTP 4xx/5xx 0. (경고 `[DrawStand] 구간 수 불일치`는 기존 영상 메타 경고로 오류 아님.)

## 4. 자연 획득 흐름 검증 (엔딩 조건 변수)

| 루트 | 흐름 | 로컬 결과 | 라이브 결과 |
|---|---|---|---|
| A. 퀴디치 시즌 → 컵 우승 | 11월 캘린더→`quididch_r1`(로테이션 선택)→미니게임 승 → 2월 `quididch_r2` 승 → 6월 `quididch_r3` 승 → 컵 판정 → 우승 | `_qdcup_pts 3→6→9`, `quididch_cup_wins=1`, 트로피·스니치 지급, 이후 career_14(경계값 3승 세팅) 판정 확인 | PASS — pts 3→6→9, `quididch_cup_wins=1`, relic `quidditch_cup_trophy`·`golden_snitch_badge`, career_14 판정 확인 |
| B. 결투 클럽 우승 | `_tourney_round=3`→`duel_club_next`→`duel_club_champion`(4라운드 우승 상당) | `dual_cup_wins 0→1`, `_tourney_active=0`, `round=4`, 챔피언의 일격 지급, career_13 판정 | PASS — `dual_cup_wins=1`, round 4, `claimed_champions_strike=1`, career_13 판정 확인 |
| C. 율무도회 | 12월(4학년) 캘린더→드레스 구매→해리 파트너 선택→`yule_queen` 점수→`yule_champ`→`yule_kiss`→수락 | `yule_queen_won=1`, `yule_harry_partner=1`, `flag_clocktower=1` | PASS — `yule_queen_won=1`, `yule_harry_partner=1`, `flag_clocktower=1`, `fired_yule_kiss=1` |
| D. 피브스/덤블도어/지팡이 | `sys_visit_peeves` 21회 반복→3단계 / `sys_visit_dumbledore` 3회 / `wand_polish_kit` 구매 | peeves 7·14·21회에 fired1·2·`peeves_heir_unlocked=1`; dumbledore fav 15→60→90·`flag_guidance_of_time=1`; `ollivander_deck_upgrade=1` | PASS — peeves 7회 f1=1·14회 f2=1·21회 `peeves_heir_unlocked=1`; dumbledore fav 15→60→90·flag=1; wand 구매 `ollivander_deck_upgrade=1` |
| E. 방문 사슬(prefect→slughorn→official→minister) | 각 `sys_visit_*` 3단계(및 3단계 반복) | prefect 10→30→60(captain·slughorn 해금), slughorn 15→40→70·반복 +10 net_ministry, official 15→50→85, minister 15→60→90·`minister_career_unlocked=1` | PASS — 라이브(`natural_extra_live.json`)에서 동일 수치 확인, 오류 0 |

### 라이브 자연 루트 원문 요약
```json
{
 "A_quidditch_season": {
  "r1_intro_btns": [],
  "r1_dialog": "올해 퀴디치 리그의 향방을 가를 11월 개막전이에요! 서기님, 총괄 매니저로서 오늘 선발 로스터랑 전술 기조를 정해 주세요!",
  "r1_qd_open": true,
  "r1_match": {
   "ff": {
    "n": 1711,
    "ended": true,
    "score": [
     320,
     25
    ],
    "gtime": 82.36579999999746
   },
   "result": {
    "host": true,
    "screen": "match",
    "resultOn": true,
    "backText": "본편으로",
    "quitDisplay": "none",
    "title": "승리!",
    "score": "슬리데린 320 : 25 래번클로",
    "startDisabled": false,
    "lineup": [
     true,
     true,
     true,
     true,
     true,
     true,
     true
    ]
   }
  },
  "r1_after": {
   "res": 1,
   "pts": 3,
   "diff": 295,
   "fired1": 1,
   "run": false,
   "wait": null
  },
  "r1_drive": {
   "done": true,
   "steps": 3
  },
  "r2_intro_btns": [],
  "r2_qd_open": true,
  "r2_match": {
   "ff": {
    "n": 644,
    "ended": true,
    "score": [
     310,
     35
    ],
    "gtime": 29.132300000000274
   },
   "result": {
    "host": true,
    "screen": "match",
    "resultOn": true,
    "backText": "본편으로",
    "quitDisplay": "none",
    "title": "승리!",
    "score": "슬리데린 310 : 35 그리핀도르",
    "startDisabled": false,
    "lineup": [
     true,
     true,
     true,
     true,
     true,
     true,
     true
    ]
   }
  },
  "r2_after": {
   "res": 1,
   "pts": 6,
   "diff": 570,
   "fired2": 1,
   "run": false
  },
  "r2_drive": {
   "done": true,
   "steps": 3
  },
  "r3_qd_open": true,
  "r3_match": {
   "ff": {
    "n": 552,
    "ended": true,
    "score": [
     325,
     10
    ],
    "gtime": 26.582300000000238
   },
   "result": {
    "host": true,
    "screen": "match",
    "resultOn": true,
    "backText": "본편으로",
    "quitDisplay": "none",
    "title": "승리!",
    "score": "슬리데린 325 : 10 그리핀도르",
    "startDisabled": false,
    "lineup": [
     true,
     true,
     true,
     true,
     true,
     true,
     true
    ]
   }
  },
  "r3_drive": {
   "done": true,
   "steps": 5
  },
  "r3_final": {
   "res": 1,
   "pts": 9,
   "cup_wins": 1,
   "fired3": 1,
   "relic": [
    "hawthorn_wand",
    "quidditch_cup_trophy",
    "golden_snitch_badge"
   ],
   "run": false,
   "wait": null
  },
  "ending_14": {
   "career": 14,
   "cleared": 1,
   "slide": "end_partner_08_proud_solo"
  }
 },
 "B_duel_club_champion": {
  "drive": {
   "done": true,
   "steps": 3
  },
  "after": {
   "dual_cup_wins": 1,
   "tourney": 0,
   "round": 4,
   "claimed": 1,
   "chm": 40,
   "stress": 10,
   "run": false,
   "wait": null
  },
  "ending_13": {
   "career": 13,
   "cleared": 1,
   "slide": "end_partner_08_proud_solo"
  }
 },
 "C_yule_ball": {
  "dress_btns": [],
  "partner_btns": [
   "해리가 예복 차림으로 손을 내민다",
   "순수혈통 귀족 영식과 입장",
   "홀로 여왕처럼 당당히 입장"
  ],
  "after": {
   "yule_queen_won": 1,
   "flag_clocktower": 1,
   "yule_harry_partner": 1,
   "fired_yule_ball_year": 1994,
   "fired_yule_kiss": 1,
   "aff": 100,
   "run": false,
   "wait": null
  }
 },
 "D_peeves_dumbledore_wand": {
  "peeves_seq": [
   [
    1,
    {
     "cnt": 1,
     "f1": null,
     "f2": null,
     "heir": null,
     "chm": 30
    }
   ],
   [
    7,
    {
     "cnt": 7,
     "f1": 1,
     "f2": null,
     "heir": null,
     "chm": 30
    }
   ],
   [
    14,
    {
     "cnt": 14,
     "f1": 1,
     "f2": 1,
     "heir": null,
     "chm": 50
    }
   ],
   [
    21,
    {
     "cnt": 21,
     "f1": 1,
     "f2": 1,
     "heir": 1,
     "chm": 65
    }
   ]
  ],
  "dumbledore_seq": [
   [
    1,
    {
     "fav": 15,
     "f1": 1,
     "f2": null,
     "f3": null,
     "flag": null
    }
   ],
   [
    2,
    {
     "fav": 60,
     "f1": 1,
     "f2": 1,
     "f3": null,
     "flag": null
    }
   ],
   [
    3,
    {
     "fav": 90,
     "f1": 1,
     "f2": 1,
     "f3": 1,
     "flag": 1
    }
   ]
  ],
  "wand_shop": {
   "upgrade": 1,
   "coin": 4400,
   "inv": [
    "hawthorn_wand",
    "wand_polish_kit"
   ]
  }
 }
}
```

## 5. 재현 방법
```bash
cd /workspace/work/ending_qa
# 로컬 패치본 (work/gh_malfoy_web) 53종 + 자연 루트
QA_ROOT=/workspace/work/gh_malfoy_web python3 verify_endings.py local
QA_ROOT=/workspace/work/gh_malfoy_web python3 natural_routes.py local
# 라이브 GitHub Pages 53종 + 자연 루트
python3 verify_endings.py live
python3 natural_routes.py live
```

## 6. 남은 권장 작업
- `△` 퀴디치 동반 이벤트(`quididch_broken_*`, `quididch_foul_*`, `quididch_secret_training`)와 라이벌 지니/팬시 시리즈는 여전히 고아 — 엔딩과 무관하나 서사 누락.
- 구 결투 클럽 3연전(`dual_r1/dual_prepare/dual_champ/dual_lose_tune`, `wand_tuned`) 및 `graduation`(졸업 대사 후 ending_judge) 미연결 — 지금은 `ending_router→ending_judge` 직행.
- 율무도회 `yule_queen`은 자체 대사(`set_dialog`)가 없어 점수 화면 대사가 비어 있음(연출 개선 여지).
- `config.events` 표시 일정(퀴디치컵 결승 11.20, 결투 클럽 10.15)과 실제 트리거 월(6월/3월) 불일치 — 표시 전용.
