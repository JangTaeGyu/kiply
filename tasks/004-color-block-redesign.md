# 004 — 컬러 블록 그림책 리디자인 (명세 + 실행 계획)

> 작성일: 2026-12-11 · 상태: 진행 중
> 원천 시안: `tasks/004-color-block/` 의 `C-Block.dc.html`(홈) · `C-Detail.dc.html`(게임 준비) · `C-Play.dc.html`(게임 플레이). 브라우저로 열면 마크업과 인라인 스타일로 값을 그대로 읽을 수 있다(디자인 캔버스용 포맷이라 `support.js`가 없어 렌더는 깨질 수 있음 — 값의 출처로만 쓴다).
> 이전 디자인(스티커북, `002`/`003` 문서)을 대체한다. 게임 로직·스토어·라우트·저장 데이터는 바꾸지 않는다 — 표면만 교체.

---

## 1. 컨셉: 컬러 블록 그림책

그림책과 바우하우스 어린이 포스터처럼 **넓은 단색 면 + 아주 큰 글자 + 기하 도형 그림**으로 화면을 만든다. 게임마다 자기 색 띠(블록)를 가지며, 아이는 색과 도형으로 게임을 기억한다.

**5가지 규칙**
1. **면으로 나눈다** — 카드 테두리·그림자·그라디언트를 쓰지 않는다. 영역은 색 면의 경계로만 구분한다. (예외: 포커스 링, 고대비 모드의 외곽선, 빈 슬롯의 점선)
2. **모서리는 직각, 둥근 건 원뿐** — 블록은 `border-radius: 0`. 둥근 것은 완전한 원(아바타, 원형 버튼, 풍선, 점)만.
3. **글자가 그림이다** — 화면 제목·점수·게임 이름은 Black Han Sans로 크게. 장식이 필요하면 글자를 키우거나 도형을 놓는다. 이모지 장식 금지.
4. **색 블록 위 글자는 항상 남색(ink)** — 유일한 예외는 코발트(`--block-cobalt`)와 남색(`--ink`) 면 위의 크림색 글자.
5. **움직임은 반응으로만** — 무한 반복 장식 애니메이션 금지. 탭·정답·화면 진입에 대한 반응만. 게임 메커니즘으로 움직이는 것(떠오르는 풍선, 튀어나오는 두더지)은 예외.

---

## 2. 컬러 토큰 (`app/globals.css`가 단일 소스)

### 2.1 역할 토큰
| 토큰 | 값 | 용도 |
|---|---|---|
| `--ground` | `#FFF4D6` | 앱 바탕(크림) |
| `--surface` | `#FFFFFF` | 선택 안 된 선택지 블록, 입력칸 |
| `--ink` | `#10213A` | 기본 글자, 크롬 바(탭바·게임 헤더·시작 바), 선택된 블록 |
| `--ink-soft` | `#45546E` | 보조 글자 — **크림/흰 바탕 위에서만** (크림 6.98:1, 흰 7.65:1). 색 블록 위 보조 글자는 `--ink` + 작은 크기/굵기로 구분 |
| `--on-dark` | `#FFF4D6` | 남색·코발트 면 위 글자 |
| `--focus` | `#10213A` | 포커스 링 (3px 실선 + 2px 크림 오프셋) |

### 2.2 블록 팔레트
| 토큰 | 값 | ink 대비 | 비고 |
|---|---|---|---|
| `--block-cobalt` | `#2B44E8` | 2.38 ✗ → **크림 글자 6.19** | 홈 히어로 전용 |
| `--block-yellow` | `#FFC83D` | 10.44 | 강조, 점수, 콤보 |
| `--block-pink` | `#FF8FB8` | 7.59 | 하트 |
| `--block-orange` | `#FF8A3D` | 6.88 | |
| `--block-sky` | `#4CC3FF` | 8.12 | |
| `--block-lavender` | `#B9A4FF` | 7.55 | |
| `--block-green` | `#3DD47A` | 8.38 | 정답 피드백 |
| `--block-teal` | `#12B5A5` | 6.29 | |
| `--block-blue` | `#7FB2FF` | 7.47 | |
| `--block-red` | `#FF6B6B` | 5.82 | 오답 피드백, 위험 동작 |

### 2.3 게임 색 (`--game-<id>`, `types/game.ts`의 `GAMES[].color`도 같은 값)
| 게임 | 토큰 값 | 분류 라벨(`category`) | 그림(GameArt) |
|---|---|---|---|
| 숫자 팡팡 `math-pop` | `#12B5A5` teal | 덧셈 뺄셈 | 크림 원 안에 숫자 7 + 작은 노랑 원 |
| 짝꿍 찾기 `memory-match` | `#B9A4FF` lavender | 기억력 | 기울어진 카드 2장(크림, 남색) |
| 단어 퍼즐 `word-hunt` | `#3DD47A` green | 어휘력 | 글자 타일 "가"(크림)·"나"(남색) |
| 색깔 터치 `color-touch` | `#4CC3FF` sky | 집중력 | 원 3개(노랑, 분홍, 크림) |
| 두더지 암산 `mole-math` | `#FF8A3D` orange | 암산 | 남색 반원 두더지 + 크림 눈 + 땅선 |
| 순서 맞추기 `sequence` | `#FFC83D` yellow | 패턴 기억 | 계단 블록 3개(크림, 남색, 주황) |
| 도형 맞추기 `shape-match` | `#7FB2FF` blue | 공간 지각력 | 남색 삼각형 + 크림 원 + 노랑 사각형 |

그림의 정확한 좌표는 `C-Block.dc.html`의 각 띠 `<svg class="art">`를 그대로 옮긴다.

### 2.4 페이지 색 (상단 헤더 띠)
홈 `--block-cobalt`(크림 글자) · 랭킹 `--block-yellow` · 리포트 `--block-sky` · 나(프로필) `--block-pink` · 설정 `--block-lavender` · 결과 = 그 게임 색 · 소개/개인정보/약관 = `--ink`(크림 글자).

### 2.5 모드·난이도 색
- 모드(`GAME_MODES[].color`): 클래식 `--block-green`, 타임어택 `--block-pink`, 무한 `--block-lavender`, 스테이지 `--block-yellow`. **선택된 모드는 색과 무관하게 `--ink` 면 + 크림 글자 + 오른쪽 위 노랑 원 체크.**
- 난이도: 선택 안 됨 `--surface`, 선택됨 `--ink`. 난이도 점(쉬움 1·보통 2·어려움 3) 색은 green / yellow / orange.

### 2.6 고대비 모드 (`.high-contrast`)
- 글자 `--ink`를 `#000000`으로, `--ink-soft`를 `#1F2A3D`로.
- 모든 인터랙티브 블록(버튼·링크 블록·선택지)에 `outline: 2px solid #000; outline-offset: -2px`.
- 코발트 히어로는 `#1E33C4`로 한 단계 진하게(크림 글자 대비 ≥ 8:1 확인).
- 목표: 모든 글자 대비 ≥ 7:1. 구현자가 실제 쌍을 계산해 표로 남긴다.

### 2.7 금지
- 컴포넌트 안 하드코딩 hex 금지 — 토큰 유틸(`bg-block-yellow`, `text-ink`, `bg-game-math-pop` 등)이나 `var(--…)`만. 예외: JS가 계산하는 파티클/풍선 색(그 경우도 이 표의 값만).
- Tailwind 기본 팔레트 유틸(`bg-yellow-400` 등) 금지 — 토큰 이름에 `block-` 접두사를 둔 이유.

---

## 3. 타이포그래피

| 역할 | 폰트 | 로딩 | 사용처 |
|---|---|---|---|
| 디스플레이 | **Black Han Sans** (400 단일) | `next/font/google`, 변수 `--font-black-han-sans`, `<html>`에 클래스 | 화면 제목, 게임 이름, 점수·숫자, 버튼 라벨, 문제 |
| 본문/UI | **Pretendard Variable** (기존 셀프호스팅 유지) | 기존 그대로 | 설명, 라벨, 목록, 법률 문서 |

- Jua는 제거한다. Gothic A1/Noto Sans KR은 시안 캔버스 제약 때문에 쓴 대체 폰트일 뿐 — 앱에 넣지 않는다.
- 디스플레이 스케일(px): 18 · 22 · 28 · 34 · 44 · 64. 본문: 12 · 14 · 16(기본) · 18. 라벨은 12px/800.
- 큰 제목은 `clamp()`로 좁은 화면과 `.large-text`에서 넘치지 않게. 숫자(점수·타이머)는 `font-variant-numeric: tabular-nums`.
- Black Han Sans는 단일 웨이트 — `font-weight: 400` 강제(가짜 볼드 방지).

---

## 4. 형태 · 인터랙션 · 모션

- **반경**: `--radius-none: 0`(블록), `--radius-round: 999px`(원). 그 외 값 금지.
- **그림자·테두리·그라디언트**: 없음(§1 규칙 1의 예외만).
- **누름 피드백** `.press`: `transition: transform 80ms`, `:active { transform: translateY(2px) }`. 블록 전체가 눌리는 것으로 충분하다. 비활성은 `opacity: .45`.
- **포커스**: 모든 인터랙티브 요소 `:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; box-shadow: 0 0 0 2px var(--ground) }`(남색 면 위에서는 크림 링).
- **터치 타깃**: 최소 48×48(`touch-target`), 주요 동작 64 이상. 시안의 44px 원형 버튼은 48로 키운다.
- **모션 감소**: `AccessibilityProvider`에서 Framer Motion `<MotionConfig reducedMotion>`을 `accessibilityStore`의 설정 + OS `prefers-reduced-motion`에 연결한다(현재 CSS만 적용돼 Framer Motion 무한 애니메이션이 멈추지 않는 문제를 함께 해결).
- **confetti**(canvas-confetti) 팔레트는 §2.2 블록 색으로 교체. 모션 감소 시 생략(이미 그렇다면 유지).

---

## 5. 아이콘 · 일러스트

- **`components/icons/`** — 선 아이콘 세트(24 viewBox, `stroke="currentColor"`, 굵기 2.4~2.8, 둥근 끝). 필요한 것: home, trophy, chart, user, settings, back(chevron-left), pause, help, play, arrow-right, check, close, heart, clock(stopwatch), infinity, flag, snowflake, bomb, eye, bulb, skip, share, link, lock, star. 장식이면 `aria-hidden`, 의미가 있으면 `role="img"` + `aria-label`.
- **`components/art/GameArt.tsx`** — 게임별 기하 그림(§2.3), `gameId`와 크기(prop)를 받는 순수 SVG. 홈 띠·게임 준비 헤더·결과 헤더에서 재사용.
- **이모지 정책 변경**: UI 크롬(모드·아이템·내비·버튼) 아이콘은 SVG로 바꾼다. **콘텐츠 이모지(프로필 아바타, 배지·업적 아이콘)는 유지**한다 — 아이가 고른 것/수집하는 것이므로.
- `public/images/games/*.svg`(기존 게임 아이콘)는 GameArt로 대체되면 Phase 4에서 사용처 0건 확인 후 삭제. `public/images/badges/*.svg`(이미 미사용)도 함께.

---

## 6. 레이아웃 · 내비게이션

- **상단 Nav(로고 바) 제거** → 홈은 히어로 안에 워드마크, 하위 페이지는 `PageHeader` 띠.
- **하단 `TabBar`** 신설: 홈 `/` · 랭킹 `/leaderboard` · 리포트 `/report` · 나 `/profile`. 남색 바, 크림 아이콘·라벨(11px/800), 현재 탭은 노랑(`aria-current="page"`). 높이 76 + `env(safe-area-inset-bottom)`. **`/games/*`와 `/result`에서는 숨김.** 설정은 "나" 화면에서 진입(헤더 오른쪽 설정 버튼 + 목록 항목).
- **`PageHeader`** 신설: 페이지 색 띠, 왼쪽 원형 뒤로가기(크림, 48), 큰 제목(Black Han Sans 34~44), 선택적 부제·오른쪽 액션·도형 장식 슬롯.
- **Footer**: 평평한 스타일로 유지(소개/개인정보/약관 링크 + 저작권), 게임·결과 화면에서는 숨김, 탭바에 가리지 않게 하단 여백 확보.
- **폭**: 모바일 우선. 640px 이상에서는 앱 열을 `max-width: 560px` 가운데 정렬(바깥은 `--ground`), 탭바도 같은 폭으로 가운데.
- 본문 영역은 탭바 높이만큼 `padding-bottom`.

---

## 7. 화면별 명세

### 7.1 홈 `app/page.tsx` — 시안 `C-Block`
- 코발트 히어로(높이 ~260): 워드마크 "Kiply"(크림, 24), 오른쪽 원형 크림 아바타 버튼(현재 프로필 아바타 이모지, 누르면 기존 ProfileSwitcher 동작/프로필 관리). 제목: 프로필 있으면 "{이름}야,\n뭐하고 놀까?"(받침에 따라 "아/야" 처리 — 받침 있으면 "아") / 없으면 "오늘은\n뭐하고 놀까?". 부제: "게임 7개" + 연속 플레이일이 1 이상이면 " · N일째 연속 플레이 중". 도형 장식(노랑 원·분홍 삼각형·하늘 사각형)은 글자와 겹치지 않게.
- 게임 띠 목록: 게임마다 높이 104, 게임 색 면, 왼쪽 "0N · 분류"(12/800) + 게임 이름(Black Han Sans 30), 오른쪽 GameArt. 띠 전체가 링크(`aria-label="{이름} 게임 시작하기 - {설명}"`).
- 그 아래 ShareCard(평평한 블록 스타일)와 Footer.
- hydration: 프로필·연속일은 `_hasHydrated` 전에는 서버와 같은 기본값.

### 7.2 게임 준비 화면 — 시안 `C-Detail`, 공용 `components/game/GameReadyScreen.tsx`
- 7개 게임의 `ready` 화면을 이 컴포넌트 하나로 통일한다. 게임별 옵션(예: 색깔 터치의 진행 방식)은 `children` 슬롯.
- 구성: 게임 색 헤더 띠(뒤로가기 원형 버튼 → `/`, "0N · 분류", 제목 64px 두 줄 가능, 설명 한 줄, GameArt 크게) → 기록 띠 2칸(노랑 "최고 기록 N점", 분홍 "최고 콤보 N연속" — 현재 프로필의 그 게임 리더보드 기록에서 계산, hydration 전·기록 없음은 "—"와 "아직 기록이 없어요") → 모드 2×2 블록 → 난이도 3칸 → (게임별 옵션) → 모드 설명 한 줄 → 하단 고정 남색 시작 바("시작하기" 노랑 28 + 화살표, 높이 76 + safe-area).
- 지원하지 않는 모드는 목록에서 빠진다(`session.supportedModes`). math-pop은 공용 코어를 쓰지 않으므로 같은 컴포넌트를 자기 상태로 연결한다.

### 7.3 게임 플레이 셸 — 시안 `C-Play`
- **GameHeader**: 남색 바(높이 72): 왼쪽 원형 크림 일시정지/나가기 버튼(48), 가운데 점수(노랑 Black Han Sans 32 + "점"), 오른쪽 하트(분홍 채움/크림 외곽선) 또는 타이머 칩(10초 이하 노랑, 5초 이하 빨강 블록) · 스테이지 진행. 증감 표시("+10")는 실제 증감값으로(현재 항상 +10인 버그 수정).
- **문제/지시 블록**: 크림 면, 큰 글자(Black Han Sans 48~64). 콤보 배지는 노랑 직사각형 "콤보 ×N"을 블록 오른쪽 아래에 걸친다.
- **플레이 영역**: 바탕 = 게임 색. 게임 요소(풍선·카드·타일·원·두더지·패드·도형)는 평평한 면 + 남색 글자, 그림자·광택 없음. 정답 강조는 `--block-green`, 오답은 `--block-red` 면/외곽 플래시.
- **아이템 칸(PowerUpTray)**: 하단 크림 바(높이 100 + safe-area), "아이템" 라벨, 64×64 정사각 블록(아이템별 블록 색 + SVG 아이콘 + 10px 라벨), 빈 칸은 남색 점선. 활성 아이템은 남색 면 + 남은 시간 막대.
- **FloatingScores**: Black Han Sans, 남색(어두운 면 위에서는 크림).
- 모든 게임 화면에서 탭바·Footer 숨김.

### 7.4 결과 `app/result/page.tsx`
- 게임 색 헤더 띠: 게임 이름, 큰 점수(64, 카운트업), 등급/메시지, GameArt.
- 기록 블록 2×2(정답·오답·최고 콤보·걸린 시간), 새 배지/업적은 평평한 모달(크림 면, 남색 제목, 닫기 48).
- 하단 버튼: "다시 하기"(남색 블록, 크림 글자) · "홈으로"(흰 블록, 남색 글자), 각각 높이 64 이상.
- 저장 로직(`resultId`, `claimSave`, 이동 순서)은 건드리지 않는다.

### 7.5 하위 페이지
- **랭킹**(노랑 헤더): 필터(게임/기간/난이도)는 평평한 칩 블록(선택 = 남색), 순위 목록은 줄 단위 블록(1~3위 노랑/파랑/주황 원형 순위 배지), 내 기록 강조 = 크림 면 + 남색 왼쪽 굵은 막대 금지(§1 규칙 1) → 대신 행 전체를 노랑 면으로.
- **리포트**(하늘 헤더): ParentLock은 크림 화면 + 큰 문제 + 숫자 입력 블록. 주간 차트는 막대 = 블록 색, 축/눈금 최소화. 게임별 진행 카드 = 게임 색 띠. 인사이트 = 흰 블록.
- **나/프로필**(분홍 헤더, 오른쪽 설정 버튼): 프로필 카드 = 큰 아바타 원 + 이름, 프로필 목록·추가는 블록, 삭제는 빨강 블록(확인 대화 유지).
- **설정**(라벤더 헤더): 항목 = 흰 블록 행, 토글은 평평한 스위치(켜짐 = 남색 트랙 + 노랑 손잡이), 슬라이더 평평하게.
- **소개/개인정보/약관**(남색 헤더, 크림 글자): 본문은 크림 바탕 + Pretendard 16/1.7, 섹션 제목 Black Han Sans 22.

---

## 8. 그 밖에

- `public/manifest.json`·`viewport.themeColor`: `theme_color`/`background_color` = `#FFF4D6`.
- OG 이미지(`app/opengraph-image.tsx`, `lib/gameMetadata.tsx`): 홈은 코발트 + 크림 글자 + 도형, 게임별은 게임 색 + 남색 글자 + GameArt 도형. 기존 폰트 로딩 방식은 유지.
- 아이콘 파일(`app/icon.png` 등 여우 마크)은 바꾸지 않는다.
- `CLAUDE.md`의 Styling·Conventions(이모지 아이콘 정책, 토큰 이름, 팔레트 이름)를 새 체계로 갱신.

## 9. 바꾸지 않는 것
스토어와 persist 키·마이그레이션, 게임 규칙·점수 계산·타이머, 라우트, `GameResult` 파이프라인, 사운드, 서비스 워커, 프로필 스코프. 화면 구조를 바꾸다 로직을 건드려야 하면 멈추고 보고한다.

---

## 10. 실행 계획 (Phase)

통합 브랜치 `design/color-block`. 각 Phase의 워커는 그 시점의 통합 브랜치에서 자기 워크트리를 만들고, 끝나면 코디네이터가 통합 브랜치에 일렬로 쌓는다. Phase 사이마다 통합 트리에서 `npm run build` + `npm run lint`(에러 0, 새 경고 0) + 스크린샷 검토.

| Phase | 내용 | 파일 범위 |
|---|---|---|
| 1 기반 | 토큰·폰트·`.press`/포커스 유틸, `components/icons`, `components/art/GameArt`, `Button`, `TabBar`, `PageHeader`, Nav 제거·Footer, `layout.tsx`, `types/game.ts`(색·category·모드 색), MotionConfig, 구 클래스는 **임시 별칭으로 유지** | globals.css, layout.tsx, types/game.ts, components/{icons,art}, components/ui/{Button,TabBar,PageHeader,Nav,Footer,index}, AccessibilityProvider |
| 2A 홈·결과 | 7.1, 7.4, GameCard→띠, ShareCard | app/page.tsx, app/result/page.tsx, components/ui/{GameCard,ShareCard} |
| 2B 하위 페이지 | 7.5 | app/{leaderboard,report,profile,settings,about,privacy,terms}, components/{leaderboard,report,user,accessibility} |
| 2C 게임 셸 | 7.2, 7.3 공용 부분 + 파일럿 1개(순서 맞추기) | components/game/GameReadyScreen, components/ui/{GameHeader,ModeSelector,DifficultySelector,PowerUpTray,ComboBadge,FloatingScores}, hooks/useGameEffects(색만), app/games/sequence |
| 3 게임 6개 | 각 게임 ready→GameReadyScreen, 플레이 요소 평면화 | 3A math-pop · 3B mole-math, memory-match · 3C word-hunt, color-touch, shape-match |
| 4 정리·QA | 구 클래스/토큰/폰트/에셋 삭제, 접근성 3모드 전수 점검, 대비표, manifest/OG, CLAUDE.md, 전 화면 스크린샷 | 전역 |
| 5 독립 리뷰 | 명세 대비 전체 diff 리뷰 → 수정 | 리뷰 결과에 따름 |

### 공통 완료 기준
- `npm run build` 통과, `npm run lint` 에러 0 · 이 브랜치가 만든 새 경고 0.
- 맡은 화면을 390×844와 1280×800에서 스크린샷(가능하면 `.high-contrast`, `.large-text` 켠 상태도) — 파일 경로를 보고.
- 하드코딩 hex 0건(§2.7 예외 제외), Tailwind 기본 팔레트 유틸 0건, `box-shadow`/`border-radius`(0·999 외)/`gradient` 신규 0건.
- 터치 타깃 48 이상, 포커스 링 보임, 대비 기준 충족.
- 커밋 메시지 영어, `feat:`/`fix:`/`style:`/`chore:` 프리픽스(CLAUDE.md).

---

## 11. 구현 노트 — Phase 1

### 토큰 (`app/globals.css`)
- 역할: `--ground` `--surface` `--ink` `--ink-soft` `--on-dark` `--focus` `--focus-gap`(포커스 링 안쪽 틈 색)
- 블록: `--block-{cobalt,yellow,pink,orange,sky,lavender,green,teal,blue,red}`
- 게임: `--game-{math-pop,memory-match,word-hunt,color-touch,mole-math,sequence,shape-match}` (= 블록 토큰 참조)
- 반경: `--radius-none`(0) `--radius-round`(999px). 레이아웃: `--tabbar-height`(76px) `--app-column-width`(560px)
- 폰트: `--font-display-stack`(Black Han Sans, `next/font` 변수 `--font-black-han-sans`), `--font-body-stack`(Pretendard)
- Tailwind 유틸: `bg-/text-` + `ground` `surface` `ink` `ink-soft` `on-dark` `focus` `block-*` `game-*`, `rounded-round`, `font-display`
- `.high-contrast`: `--ink:#000` `--ink-soft:#1F2A3D` `--block-cobalt:#1E33C4`. 파생 토큰(게임색·포커스·레거시)은 `:root, .high-contrast`에 함께 선언 — body에 붙는 고대비 클래스에서 다시 계산되게.
- 레거시(Phase 4에서 삭제, 전부 `/* legacy: removed in Phase 4 */`): `--paper` `--paper-raised` `--ink-faint` `--line` `--primary(-light/-deep)` `--secondary(…)` `--accent(…)` `--success(…)` `--error(…)` `--radius-{chip,btn,card,pill}` `--shadow-{sticker,lifted}`(none) `--gradient-candy`(코발트 단색) 와 클래스 `.sticker` `.game-sticker` `.press-tile` `.press-tile-selected` `.chip-sticker` `.btn-press` `.bg-gradient-candy` — 테두리·그림자 없이 평평하게, 모서리 0. `-deep` 계열은 전부 `--ink`.

### 유틸리티
- `press` — `transform 80ms`, `:active` 2px 내려감, `:disabled`/`[aria-disabled=true]` opacity .45. 모든 탭 가능한 블록에.
- 포커스 — 전역 `:focus-visible { outline 3px var(--focus); offset 2px; box-shadow 0 0 0 2px var(--focus-gap) }`.
- `on-dark` — 남색·코발트 면 컨테이너에 붙이면 안쪽 포커스 링이 크림으로 바뀜(TabBar, 어두운 PageHeader는 자동).
- `app-column` — 폭 100%, 640px 이상에서 560px 가운데.
- `touch-target`(48) / `touch-target-lg`(64) 유지. 고대비에서 `button`, `[role=button|radio|switch|tab]`, 입력칸, `.press` 등에 2px 검정 외곽선이 자동으로 붙음.

### 컴포넌트
- **`Button`** (`@/components/ui`): `variant` `'primary'`(남색+크림) `'accent'`(노랑) `'surface'`(흰) `'danger'`(빨강) `'game'`(+`gameId` → `var(--game-<id>)`); 레거시 `secondary`/`ghost`→surface, `candy`→primary, `success`→accent. `size` `'sm'|'md'|'lg'` = 최소 높이 48/56/64, 글자 Black Han Sans 18/22/28. `fullWidth`, `icon?: ReactNode`, 그 밖의 `<button>` 속성 전부(`aria-*`, `disabled`, `onClick`…).
- **`TabBar`** (`@/components/ui`, 레이아웃이 이미 렌더함 — 페이지에서 쓰지 말 것): props 없음. 홈 `/` · 랭킹 `/leaderboard` · 리포트 `/report` · 나 `/profile`(`/settings`에서도 켜짐, `aria-current="true"`). 현재 페이지는 `aria-current="page"`. `/games/*`·`/result`에서는 안 보임(`lib/appChrome.ts`의 `hidesAppChrome`).
- **`PageHeader`** (`@/components/ui`): `title: ReactNode`, `subtitle?`, `tone?: 'cobalt'|'ink'|'yellow'|'pink'|'orange'|'sky'|'lavender'|'green'|'teal'|'blue'|'red'`(기본 yellow, cobalt·ink는 크림 글자+`on-dark`), `gameId?`(게임색 띠, tone 무시), `backHref?: string|null`(기본 `/`, null이면 버튼 없음), `onBack?`(있으면 `<button>`), `backLabel?`(기본 '뒤로 가기'), `action?: ReactNode`(오른쪽 위), `decoration?: ReactNode`(글자 뒤 절대 배치, aria-hidden), `className?`. 제목은 `<h1>` `clamp(34px,10vw,44px)`.
- **`Footer`**: 레이아웃이 렌더, 게임·결과에서 숨김. 앱 셸은 `app/components/AppShell.tsx`(열 폭, 탭바 높이+safe-area만큼 하단 여백).
- **`GameArt`** (`@/components/art`): `gameId`, `size?`(너비 px, 기본 140, 높이 = 너비×104/140), `className?`, `label?`(주면 `role="img"`, 없으면 aria-hidden), `palette?: 'css'|'hex'`(기본 css = 토큰 색이라 고대비 반영; hex는 CSS 변수 없는 렌더러용 — OG 이미지). `GAME_ART_WIDTH`/`GAME_ART_HEIGHT` 상수.
- **아이콘** (`@/components/icons`): `HomeIcon` `TrophyIcon` `ChartIcon` `UserIcon` `SettingsIcon` `BackIcon` `ArrowRightIcon` `PauseIcon` `PlayIcon` `HelpIcon` `CheckIcon` `CloseIcon` `ShareIcon` `LinkIcon` `LockIcon` `HeartIcon` `StarIcon` `ClockIcon` `InfinityIcon` `FlagIcon` `SnowflakeIcon` `BombIcon` `EyeIcon` `BulbIcon` `SkipIcon` `DoubleIcon`(×2 글자). 공통 props `IconProps`: `size?`(기본 24), `label?`(주면 `role="img"`+`aria-label`, 없으면 `aria-hidden`), `strokeWidth?`(기본 2.4), 그 밖의 SVG 속성(`className`, `fill="currentColor"`로 채운 하트 등). 색은 `currentColor`.
- **`ModeIcon`**: `mode: GameMode` + `IconProps`. classic→하트, timeAttack→스톱워치, endless→∞, stage→깃발. 표 `MODE_ICONS`.
- **`PowerUpIcon`**: `powerUp: PowerUpId | null | undefined`(null이면 렌더 안 함) + `IconProps`. freeze→눈송이, bomb→폭탄, heart→하트, double→×2, peek→눈, hint→전구, skip→건너뛰기. math-pop의 `PowerUpType`도 같은 id라 그대로 넘기면 됨. 표 `POWER_UP_ICONS`.

### 데이터 (`types/game.ts`)
- `GAMES[].color` = §2.3 hex(OG·캔버스용 리터럴 — 컴포넌트는 `var(--game-<id>)`), `GAMES[].category` = §2.3 분류 라벨.
- `GAME_MODES[].color` = `var(--block-green|pink|lavender|yellow)`(CSS 값). 기존 필드(`icon` 이모지 포함)는 그대로.

### 모션
- `AccessibilityProvider`가 `<MotionConfig reducedMotion>`로 감쌈: 앱 설정 켜짐 → `'always'`, 아니면 `'user'`(OS 설정). hydration 전에는 `'user'`.

### 대비 (WCAG, 계산값)
| 글자 / 바탕 | 기본 | 고대비 |
|---|---|---|
| ink / ground · surface | 14.73 · 16.15 | 19.16 · 21.00 |
| ink-soft / ground · surface | 6.98 · 7.65 | 13.15 · 14.41 |
| on-dark / ink | 14.73 | 19.16 |
| block-yellow / ink (현재 탭·점수) | 10.44 | 13.58 |
| on-dark / block-cobalt | 6.19 | 8.24 |
| ink / yellow · pink · orange · sky · lavender | 10.44 · 7.59 · 6.88 · 8.12 · 7.55 | 13.58 · 9.87 · 8.95 · 10.56 · 9.82 |
| ink / green · teal · blue · red | 8.38 · 6.29 · 7.47 · 5.82 | 10.90 · 8.18 · 9.71 · 7.57 |

기본 모드에서 7 미만인 쌍(ink/teal·orange·red)은 명세 §2.2가 허용한 값이고, 고대비에서는 모두 7 이상. ink-soft를 색 블록 위에 쓰면 2.98~4.95로 떨어지므로 금지(§2.1) — 레거시 `.game-sticker`는 그래서 옅은 색(18%)을 유지한다.

---

## 12. 구현 노트 — Phase 2C (게임 셸)

파일럿: `app/games/sequence/page.tsx`(순서 맞추기)가 아래 컴포넌트만으로 준비·플레이 화면을 그린다. Phase 3에서 옮길 때 그대로 따라 하면 된다.

### 12.1 준비 화면 — `@/components/game`

**`GameReadyScreen`** (시안 C-Detail, §7.2)
| prop | 타입 | 설명 |
|---|---|---|
| `gameId` | `string` | `GAMES[].id`. 번호("06"), 분류, 이름(첫 공백에서 두 줄), 헤더 색 `var(--game-<id>)`, GameArt(180) |
| `description?` | `string` | 제목 아래 한 줄. 기본 `GAMES[].description`. 게임이 쓰던 준비 화면 문구를 넘기면 된다 |
| `modes` | `GameMode[]` | 보여줄 모드(순서 그대로). `session.supportedModes`. math-pop은 `getSupportedModes('math-pop')` |
| `mode` / `onModeChange` | | 선택 모드 / `session.setMode` |
| `modeCaptions?` | `Partial<Record<GameMode,string>>` | 모드 블록 아래 12px 캡션 덮어쓰기. 기본은 게임 규칙에서 계산(`modeCaption`): 스테이지 "N문제씩"(없으면 "한 판씩 클리어") → 시간 "N초 도전" → 라이프 "라이프 N개" → 무한 "끝없이 도전" → "끝까지 도전해요" |
| `difficulty?` / `onDifficultyChange?` | | **둘 다** 넘길 때만 난이도 줄이 나온다. 스테이지 모드에서 숨기려면 `difficulty={session.isStageMode ? undefined : session.difficulty}` |
| `children?` | `ReactNode` | 게임별 옵션. 난이도 다음에 놓인다. `ReadyOptionGroup` / `ReadySection`으로 만든다 |
| `modeDescription?` | `ReactNode` | 선택 모드 설명 한 줄(모드 원형 아이콘 + "라벨 · 설명"). 기본 `describeMode(gameId, mode)` |
| `modeNote?` | `ReactNode` | 그 아래 12px 보조 줄(ink-soft). 게임이 모드 설명 상자에 덧붙이던 문장을 여기로 |
| `onStart` | `() => void` | 하단 고정 시작 바 |
| `startLabel?` / `startDisabled?` | | 기본 "시작하기" / false |
| `backHref?` | `string` | 기본 `/`(원형 뒤로가기, aria-label "홈으로") |

- 기록 띠: `useBestRecord(gameId)` → `{ score, combo } | null`. 리더보드에서 `gameId` 일치 + `profileId === useActiveProfileId()`인 엔트리의 최고 점수·최고 `maxCombo`(서로 다른 판일 수 있음). 마운트 전·`userStore._hasHydrated` 전·기록 없음은 null → "—" + "아직 기록이 없어요". `profileId`가 없는 옛 엔트리는 누구 것인지 알 수 없어 세지 않는다.
- 시작 바: `app-column fixed bottom-0`, 높이 76 + safe-area, 본문은 그만큼 `padding-bottom`.

**`ReadySection`** — `title`, `children`, `headingId?`. h2(22) 제목 + 내용. 놀이 방법 같은 자유 내용용.

**`ReadyOptionGroup<T>`** — `title`, `options: { value, label, caption?, icon? }[]`, `value`, `onChange`, `columns?`(기본 옵션 개수). 난이도와 같은 블록(흰 면 / 선택 시 남색 + 크림 글자), `role="radiogroup"` + 제목으로 이름. color-touch "진행 방식", memory-match "카드 수"·"테마"용.

**`ModeSelector`**(`@/components/ui`, 준비 화면이 내부에서 사용) — 기존 `selected` `onSelect` `modes?` + 추가 `gameId?`(캡션을 게임 규칙에서), `captions?`, `labelledBy?`. 2열 블록 높이 88: ModeIcon 22, 라벨 Black Han Sans 20, 캡션 12/800. 선택 = 남색 + 크림 + 노랑 원 체크(오른쪽 위). `gameId` 없이 쓰면 `GAME_MODES[].description`을 캡션으로.

**`DifficultySelector`** — `selected` `onSelect` + 추가 `labelledBy?`. `color`는 무시(남겨 둔 호환용, @deprecated). 3칸 높이 64, 라벨 18, 점 green/yellow/orange 1·2·3개. 설명 문구는 시안에 없어 `sr-only`로만 남겼다.

### 12.2 플레이 셸

화면 구조(위→아래): `GameHeader` → `QuestionBlock` → `GamePlayArea`(flex-1) → `PowerUpTray`. 루트는 `<div className="flex flex-1 flex-col">`.

**`GameHeader`**(`@/components/ui`) — props 그대로: `title`(시각적으로 숨긴 h1), `score`, `lives?`, `maxLives?`(기본 3), `timeLeft?`, `showBack?`(기본 true), `stage?`, `stageProgress?: { current, total }`. `session.headerProps`를 펼쳐 넣으면 된다.
- 남색 바 72: 왼쪽 크림 원형 버튼 48(오늘과 같이 `/`로 나가기, BackIcon, "홈으로 돌아가기"), 가운데 점수(노랑 32 + "점"), 오른쪽 하트(분홍 채움/크림 외곽선, `max(maxLives, lives)`칸, 4칸 이상이면 18px) 또는 타이머 칩(ClockIcon + 숫자; 기본 크림 블록, 10초 이하 노랑, 5초 이하 빨강, `role="timer"`).
- 점수 증감 표시: 직전 점수와의 실제 차이(+15, +60, −5)를 "점" 오른쪽에 띄운다(기존 "+10" 고정 버그 수정).
- `stage`/`stageProgress`가 있으면 바 아래 노랑 띠(높이 40): "스테이지 N" + 진행 칸(남색/크림 사각형) + "n/N".

**`QuestionBlock`**(`@/components/game`) — `children`(문제/지시, Black Han Sans), `label?`(위 12px 줄), `footer?`(아래 줄: 진행 점 등), `combo?` + `comboThreshold?`(기본 3) + `comboTone?: 'yellow' | 'ink'`, `size?: 'lg'(48–64 clamp) | 'md'(48)`, `contentKey?`(바뀌면 등장 애니메이션 재생), `className?`. 크림 면, 최소 높이 128, 글자는 안정된 `aria-live="polite"` 영역 안. 콤보 배지는 블록 오른쪽 아래에 반쯤 걸친다(z-10).
- 문장형 지시(순서 맞추기 "따라 해보세요!")는 `size="md"`.
- `children`에는 `<span>`을 쓰지 말 것 — `.large-text span`이 1.1rem을 강제한다(§12.4).

**`ComboBadge`**(`@/components/ui`) — 기존 `combo` `threshold?` + 추가 `tone?`(`'yellow'` 기본, `'ink'` = 남색 면 + 노랑 글자), `className?`. 노랑 직사각형 높이 40 "콤보 ×N", 콤보마다 한 번 튐. 게임 색이 노랑(sequence)이면 `tone="ink"`.

**`GamePlayArea`**(`@/components/game`) — `gameId`, `flash?: 'correct' | 'wrong' | null`, 그 밖의 div 속성. 배경 `var(--game-<id>)`, `flash`가 있는 동안 `--block-green` / `--block-red`로 바뀐다(150ms 색 전환, 움직임 없음). `relative flex flex-1 flex-col overflow-hidden`. 흔들기(`effects.shakeControls`)는 안쪽 `motion.div`에.

**`PowerUpTray`**(`@/components/ui`) — 기존 `held` `active` `onActivate` + 추가 `slots?`(기본 3 = usePowerUps 최대 보유 수). 크림 바(최소 100 + safe-area): 왼쪽 "아이템"(+ 비었을 때 "3콤보마다 아이템을 받아요"), 오른쪽 64×64 칸. 보유 아이템 = 아이템별 블록 색(얼리기 sky · 폭탄 orange · 하트 pink · 2배 yellow · 미리보기 lavender · 힌트 green · 건너뛰기 blue) + PowerUpIcon + 10px 라벨. 사용 중 = 남색 블록 + 크림 아이콘 + 아래 노랑 남은 시간 막대(`duration`, 즉시형은 1초). 빈 칸 = 남색 점선. 칸 수는 `slots`로 고정(사용 중 + 보유 + 빈 칸).

**`FloatingScores`** — 기존 `scores` + 추가 `tone?: 'ink' | 'cream'`(어두운 면 위). Black Han Sans 34, "+N".

**`useGameEffects`** — API 그대로. confetti 색 = §2.2 블록 색: `burst(x, y, color)`는 넘긴 색을 가장 가까운 블록 색으로 맞춘 뒤(옛 hex를 넘겨도 팔레트 밖 색이 안 나옴) 노랑(노랑이면 분홍)을 섞는다. `starBurst` 노랑·주황·분홍, `celebrate` 블록 10색. 앱 "모션 줄이기"는 그대로 생략, OS 모션 감소도 `disableForReducedMotion`으로 생략.

### 12.3 게임 페이지 옮기기 체크리스트 (Phase 3)

1. **준비 화면**: `if (session.state === 'ready')` 블록 전체를 `<GameReadyScreen>` 하나로. `Image`·`Button`·`ModeSelector`·`DifficultySelector`·`GAME_MODES` 아이콘 사용을 지운다.
   - 설명 문구 → `description`, 모드 설명 상자의 추가 문장 → `modeNote`(난이도별 문장도 여기).
   - 난이도가 스테이지 모드에서 숨던 게임은 `difficulty={session.isStageMode ? undefined : session.difficulty}`.
   - 게임 옵션(진행 방식·카드 수·테마) → `children`에 `ReadyOptionGroup`. 이모지 아이콘은 UI 크롬이면 SVG 아이콘으로(§5), 콘텐츠면 유지.
   - math-pop: `useGameSession`이 없으므로 자기 상태(`gameMode`, `difficulty`, `startGame`)를 그대로 연결. 모드 설명은 지금 문장을 `modeDescription`으로.
2. **헤더**: `<GameHeader {...session.headerProps} />` 그대로(math-pop은 `getHeaderProps()` 그대로).
3. **문제/지시**: 기존 `bg-paper-raised border-b-2 …` 줄과 그 안의 `ComboBadge`를 `<QuestionBlock combo={session.combo} comboThreshold={…}>`로. 패턴 길이·단계 같은 작은 정보는 `label`, 진행 점·답 칸은 `footer`.
4. **플레이 영역**: 보드를 `<GamePlayArea gameId={GAME_ID} flash={…}>`로 감싼다. 기존 `feedback` 상태가 있으면 `flash={feedback?.type ?? null}`. 게임 요소는 평평한 블록/원(`bg-block-*`, `rounded-round`은 원만) + 남색 글자, 그림자·테두리·그라디언트·광택 없음. hex 팔레트(`PALETTES` 등)는 `bg-block-*` 클래스 표로 바꾸고, 색각 모드(`a11y.colorMode`)가 있으면 블록 색 안에서 대응표를 유지(예: red/green → orange/teal). 게임 색과 같은 색 요소가 배경에 묻히면 남색 판 위에 올린다(sequence의 노랑 패드).
5. **아이템**: `<PowerUpTray … />`를 화면 맨 아래(플레이 영역 다음)로 옮긴다.
6. **효과**: `effects.burst(…, color)`에는 블록 색 hex를 넘긴다(아니어도 근사되지만). `<FloatingScores>`는 그대로, 어두운 면 위면 `tone="cream"`.
7. **정리**: 레거시 클래스/토큰(§규칙 3) 0건, 이모지 장식 제거(지시문 끝의 👀👆🎉💪 등), 크기가 중요한 글자는 `div`(§12.4), `npm run build` + `npm run lint`, 390×844·1280×800·고대비·큰 글씨 스크린샷.

### 12.4 명세에 없어 정한 것

- **큰 글씨 모드**: 전역 `.large-text`가 `h1`을 2rem, `p`/`span`을 1.1rem으로 `!important` 강제한다(그대로면 64px 제목·32px 점수가 줄어든다). 셸에서는 크기가 디자인인 글자(점수·타이머·모드 라벨·아이템 라벨·문제)는 `div`로, 커져도 되는 설명·라벨은 `p`/`span`으로 썼고, 준비 화면 h1 제목만 `text-[…]!`(layered important가 unlayered important를 이김)로 고정했다. 규칙 자체 정리는 Phase 4 몫.
- **나가기 버튼**: 시안의 일시정지 아이콘 대신 BackIcon — 동작이 "홈으로 나가기"라서 일시정지 모양이면 아이가 판을 잃는다. 일시정지 기능은 어느 게임에도 없다.
- **스테이지 진행**: 하트 5칸과 스테이지 칩이 가운데 점수와 한 줄에 들어가지 않아 헤더 바 아래 노랑 띠로 뺐다.
- **타이머 칩 기본색**: 크림 블록(남색 글자) → 노랑 → 빨강. 5초 이하 무한 맥동은 없애고 초마다 한 번 튀게.
- **하트 칸 수**: `useGameSession`은 `maxLives = 라이프 + 2`(하트 아이템 여유분)라 클래식은 채운 3 + 빈 2. 라이프가 `maxLives`보다 많으면 칸을 늘린다(예전엔 안 보였다).
- **모드 블록**: 시안엔 아이콘이 없지만 과제가 ModeIcon을 요구해 라벨 위에 22px로 두었다(블록 높이 72 → 88).
- **노랑 게임(sequence)**: 콤보 배지는 `tone="ink"`, 패드는 남색 판 위. 기록 띠의 노랑 칸은 명세 색을 지켜 노랑 헤더와 이어져 보인다.
- **패드**: 기호 ▲●■★ 글리프를 같은 모양의 SVG로 교체(폰트마다 크기가 달라서). 불 켜짐 = 패드 가운데가 크림으로 바뀌고 색은 테두리처럼 남음. 정답/오답은 `GamePlayArea` 전체가 1초(기존 단계 길이) 초록/빨강.
- **아이템 색**: `types/powerup.ts`의 `color`(옛 hex)는 쓰지 않고 `PowerUpTray` 안 표로 블록 색을 정했다(위 목록).
- **진행 점**: 남은 칸은 `bg-ink/20`(토큰 + 불투명도) — 크림 위 흰 점은 보이지 않아서.
- **미이전 페이지**: 6개 게임은 새 셸 부품을 이전 레이아웃 안에서 그대로 쓴다. 그 사이 어색한 점(카드 안 흰 난이도 블록이 흰 카드와 붙어 보임, 아이템 바가 화면 중간에 있음)은 Phase 3에서 사라진다.

---

## 13. 구현 노트 — Phase 4

정리·접근성 단계. 게임 로직·스토어·저장 데이터·라우트·사운드·SW는 그대로다. 이 절이 §11·§12의 다음 내용을 대체한다: §11 `Button` 레거시 variant, §11 `GAME_MODES[].icon` 유지, §12.2 "`QuestionBlock` children에 `<span>` 금지", §12.4 큰 글씨 모드, §12.4 `types/powerup.ts`의 `color`.

### 13.1 지운 것
- **레거시 토큰·클래스**(§11 목록 전부): `--paper` `--paper-raised` `--ink-faint` `--line` `--primary/secondary/accent/success/error(…)` `--radius-{chip,btn,card,pill}` `--shadow-{sticker,lifted}` `--gradient-candy`와 그 `--color-*`, 클래스 `.sticker` `.game-sticker` `.press-tile(-selected)` `.chip-sticker` `.btn-press` `.bg-gradient-candy`. 고대비 외곽선 목록은 `.press`만 남음.
- **`Button` 레거시 variant**(`secondary` `ghost` `candy` `success`) — 쓰는 곳이 없어 별칭 표째 삭제. variant는 `primary` `accent` `surface` `danger` `game`.
- **데이터**: `GAMES[].iconImage` `GAMES[].icon`(이모지) `GAME_MODES[].icon`, `types/powerup.ts`의 `icon` `color` `glowColor`, `ACCESSIBLE_COLORS`(`types/accessibility.ts`), `RARITY_COLORS`(`types/achievement.ts`) — 전부 사용처 0건.
- **자산**: `public/images/games/*.svg`(7개), `public/images/badges/*.svg`(6개). 앱 아이콘(`public/icon-*.png`)은 그대로.

### 13.2 큰 글씨(`.large-text`) — 키우기만
`h1`/`p`/`span`에 `!important`를 걸던 규칙을 없애고, 크기 토큰을 다시 선언한다. Tailwind v4의 `--text-*`는 plain `@theme`에 있어 유틸이 요소에서 `var()`로 읽으므로 body의 클래스 하나로 전부 바뀐다.

| 유틸 | 기본 | 큰 글씨 | 증가 |
|---|---|---|---|
| `text-3xs`(신규) | 10 | 12 | 20% |
| `text-2xs`(신규) | 11 | 13 | 18% |
| `text-xs` | 12 | 14 | 17% |
| `text-sm` | 14 | 16.5 | 18% |
| `text-base` / 크기 없는 글자 | 16 | 19 | 19% |
| `text-lg` | 18 | 21 | 17% |
| `text-xl` 이상, px 값, `clamp()` | — | 그대로 | 0 |

- 본문 크기에 쓰이던 임의 px를 표준 유틸로: `text-[10px]`→`text-3xs`, `[11px]`→`text-2xs`, `[13px]`→`text-sm`, `[15px]`→`text-base`, `[17px]`→`text-lg`.
- 우회책 제거: 준비 화면 제목의 `text-[…]!`, 점수·이름을 `div`로 쓰던 것(GameCard, LeaderboardTable), 관련 주석.
- 큰 글씨에서 좁아지는 곳: `ReadyOptionGroup` 캡션과 리더보드 필터 칩에 `break-keep`(단어 중간 줄바꿈 방지), 리더보드 4열 칩은 `compact`(좌우 4px) — 원래 `px-1`을 넘겼지만 기본 `px-4`와 충돌해 적용되지 않던 것.
- math-pop 필드 위치는 큰 글씨에서도 같다(문제 블록 높이 108 고정): 390×844·375×667 모두 클래식 180, 스테이지 220.
- memory-match 5×4 보드는 320×568 큰 글씨에서도 스크롤 없이 들어간다.

### 13.3 OG 이미지
- 홈: 코발트 면 + 크림 글자, 히어로와 같은 도형(노랑 원·하늘 사각·분홍 삼각), 아래 7개 게임 색 띠.
- 게임: 게임 색 면 + 오른쪽 아래 `GameArt`(600, `palette="hex"`), "번호 · 분류", 두 줄 이름, 설명, "Kiply" 워드마크.
- 폰트: `lib/ogImage.ts` — Black Han Sans는 기존처럼 Google Fonts `text=` 부분집합을 받아 오고, Pretendard(400·800)는 `node_modules/pretendard` OTF를 읽는다. Satori는 글리프가 있는 아무 폰트나 고르므로 본문 폰트를 명시하지 않으면 디스플레이 부분집합이 본문에 섞인다. 둘 다 실패해도 빌드는 된다(빈 배열).
- `GameArt`: Satori가 SVG 안 fragment와 `<text>`를 못 그려서 그림은 `<g>`로, 글자(math-pop "7", word-hunt "가/나")는 `GLYPHS` 표로 뺐다. css 모드는 `<text>`, hex 모드는 SVG 위에 절대 배치한 div로 그린다. `gameArtText(id)`가 필요한 글자를 돌려준다(폰트 부분집합용).
- `themeColor`·manifest `theme_color`/`background_color` = `#FFF4D6`(`--ground`).

### 13.4 결과 화면
390×844에서 기록 블록과 버튼 사이 빈 공간을 없앴다: 헤더가 `flex-1`로 남는 높이를 가져가고 점수는 헤더 아래쪽(`mt-auto`), 버튼은 기록 바로 아래. 로직은 그대로.

### 13.5 리뷰 반영(Phase 4B 리뷰 2·5·6·7)
- **포커스가 하단 바에 가려짐**: `html { scroll-padding-bottom: 탭바 높이 + safe-area + 8px }` — 탭바와 시작 바가 같은 높이라 하나로 된다.
- **아이템 시간 막대가 다시 가득 참**: `usePowerUps`의 `active`에 `startedAt`·`seconds`(표시용)를 실었고, 막대는 남은 비율에서 시작한다. 막대는 `PowerUpTimeBar`(`@/components/ui`)로 `PowerUpTray`와 math-pop `PowerUpBar`가 함께 쓴다.
- **프로필 대화상자 포커스**: `useModalFocus(panelRef, onClose, fallbackRef?)`(`@/hooks`) — 열 때 `[data-autofocus]` 또는 패널, Tab/Shift+Tab 순환, Escape, 닫을 때 원래 버튼으로(삭제로 버튼이 사라졌으면 `fallbackRef` = 프로필 목록). 결과 화면 `ResultModal`도 같은 훅으로.
- **320px에서 "아이템" 라벨 겹침**: 보유 3 + 사용 중 1(칸 4개)일 때 400px 미만에서 라벨을 `sr-only`로.
- **320px 스테이지 띠·아이템 안내**(Phase 5 작업자 제보): `GameHeader` 스테이지 띠에서 "스테이지 N"과 "n/N"은 줄지도 줄바꿈되지도 않고, 진행 칸이 정사각형을 유지한 채 줄어든다(`aspect-square` + `min-w-0`; 320px에서 12칸이 9.3px, 큰 글씨 7.6px). 띠 높이 40은 그대로. `PowerUpTray`는 400px 미만에서 좌우 여백 16·칸 간격 6으로 좁혀 빈 트레이 안내가 세 줄 대신 두 줄(큰 글씨는 세 줄).

### 13.6 고대비 · 모션 감소 점검
- **고대비**: 모든 화면·상태(모달, 대화상자, 스위처, 잠금, 각 게임 준비·플레이)를 계산으로 검사(글자 7:1, 외곽선이 배경과 같은 색인지, 잘림). 걸린 것은 이모지 글리프(대비 계산 대상 아님)와 의도된 가로 스크롤 칩뿐.
- **모션 감소**(앱 설정·OS 각각): 무한 애니메이션 0. 화면을 30ms 간격으로 샘플링해 중간 프레임이 있는지 봤고, 남은 움직임은 math-pop 풍선(게임 메커니즘, §1 규칙 5 예외)뿐.
  - Framer `MotionConfig reducedMotion`은 transform·크기·위치만 즉시로 바꾸고 opacity는 그대로 페이드한다. 장식적 등장은 `useReducedMotionConfig()`가 true면 `initial={false}`: QuestionBlock, ProfileSwitcher, 프로필 대화상자, ResultModal, 결과 화면 메시지·기록·배지·업적·등급, ShareCard 상태 줄, PowerUpTray·PowerUpBar 칸, math-pop 풍선, 두더지 정답 표시.
  - 결과 점수 카운트업(1.5초)은 모션 감소면 최종 점수를 바로 보여 준다.
  - 같은 이유로 너비 애니메이션인 아이템 시간 막대가 모션 감소에서 처음부터 0%로 보였다 → `PowerUpTimeBar`가 250ms마다 단계적으로 줄인다(정보라서).
  - `useGameEffects().reducedMotion`이 앱 설정만 읽어 OS 설정에서는 confetti·흔들기·떠오르는 점수가 남았다 → `useReducedMotionConfig()`(앱 설정 또는 OS)로.
- 남은 것(이번 단계에서 손대지 않은 게임 파일): 정답/오답 표시의 opacity 페이드 — color-touch·word-hunt·shape-match의 `feedback` 표시, math-pop의 얼리기 덮개와 `feedback` 표시. 같은 방식(`initial={reducedMotion ? false : …}`)으로 끄면 된다.
