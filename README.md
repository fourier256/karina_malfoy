# Malfoy Web Game

말포이 웹게임 (Malfoy) — 소스·에셋·전투(`combat/`) 포함 전체 빌드.

- **플레이:** https://fourier256.github.io/karina_malfoy/
- 직접 열기: https://fourier256.github.io/karina_malfoy/malfoy.html

## 구성

| 경로 | 내용 |
|---|---|
| `malfoy.html` | 게임 진입점 (루트 `index.html`은 여기로 리다이렉트) |
| `js/` | 본편 스크립트 · `js/combat/` 결투·모험 미니게임 (Phaser 3) 스크립트 |
| `assets/` | 이미지(`image/`, `image/combat/`), JSON 데이터(`json/`, `json/combat/`), 캐릭터 WebM(`webm/`) |
| `combat/` | 결투·모험 미니게임 진입점 (`combat/index.html`) |
| `tools/` | 개발용 테스트·유틸 스크립트 |
| `PATCH_NOTES.md` | 패치 노트 |

## 호스팅

GitHub Pages (`main` 브랜치 루트) — `.nojekyll` 포함.

## 퀴디치 미니게임

- 경기 결과 화면에는 `재경기` 버튼이 없다 (`#againBtn` 제거).
- 선수 배치 화면 `#exitSelBtn` 과 경기 결과 화면 `#seriesQuitBtn` 의 `기권` 버튼은 **현재 3판 2선승제 매치업 1회만 기권(패배)으로 종료**한다 — 이번 `series.wins/losses` 를 2패 기권 패배로 마무리하고 `series = null`, `_quididch_result = 0`(패배)으로 본편에 돌려보낸다. 컵 시즌의 다른 라운드 경기나 시즌 승점은 강제로 전패 처리하지 않는다.
