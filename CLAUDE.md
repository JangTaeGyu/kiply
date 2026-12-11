# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Kiply ("Kids + Play") — 6~12세 어린이용 교육 미니게임 PWA. 모든 UI 텍스트는 한국어, 코드/주석은 영어로 작성합니다.

## Commands

```bash
npm run dev      # 개발 서버 (http://localhost:3000)
npm run build    # 프로덕션 빌드 — 타입 체크가 여기서 일어남
npm run start    # 프로덕션 서버
npm run lint     # eslint (flat config, next/core-web-vitals + next/typescript)
```

테스트 프레임워크는 설정되어 있지 않습니다. 검증은 `npm run build`(타입 에러 검출) + 브라우저 수동 확인으로 합니다.

## Stack

Next.js 15.5.9 (App Router) · React 18 · TypeScript · Tailwind CSS v4 · Framer Motion · Zustand · canvas-confetti · Vercel 배포(`kiply.jubrolab.dev`).

백엔드/DB/인증이 없습니다. 모든 영속 데이터는 `zustand/middleware`의 `persist`를 통해 `localStorage`에 저장됩니다. `howler`가 의존성에 있지만 사용하지 않으며, 사운드는 `hooks/useSound.ts`가 Web Audio API 오실레이터로 직접 합성합니다(음원 파일 없음). `next-pwa`도 쓰지 않고 `app/components/PWARegister.tsx`가 서비스 워커를 직접 등록합니다.

## Architecture

### 게임 → 결과 파이프라인

이 앱의 중심 흐름입니다. 게임 페이지는 자기 점수만 알고, **저장은 전부 결과 화면 한 곳에서** 일어납니다.

```
app/games/<game>/page.tsx
  └─ session.endGame() (hooks/useGameSession.ts; math-pop은 자체 endGame)
       → useGameStore.setResult(GameResult) → router.push('/result')
       (gameStore는 persist 없는 순수 메모리 전달용 슬롯)

app/result/page.tsx  ── useEffect + hasSaved 가드로 정확히 1회 실행
  ├─ playerStore.addGameResult()     → 누적 통계 + 배지 해금
  ├─ leaderboardStore.addEntry()     → 랭킹 엔트리
  ├─ reportStore.addHistoryEntry()   → 학부모 리포트용 히스토리
  └─ achievementStore                → 업적 해금 / 연속 플레이일 기록
```

`GameResult`(`types/game.ts`)의 `gameName`은 **한글 이름 문자열**이고, 결과 화면이 이를 `GAME_ID_MAP` / `GAME_PATH_MAP`(`app/result/page.tsx` 상단)으로 게임 id와 경로에 역매핑합니다. 이름이 어긋나면 통계가 조용히 유실됩니다.

### 새 게임을 추가할 때 건드려야 하는 곳

1. `app/games/<id>/page.tsx` — 게임 구현(아래 "게임 페이지 관례"의 셸로)
2. `app/games/<id>/layout.tsx` · `opengraph-image.tsx` · `twitter-image.tsx` — `lib/gameMetadata.tsx`의 `gameMetadata` / `gameOgImage` / `gameOgAlt`를 부르는 세 줄짜리 파일. 기존 게임 폴더를 복사하면 된다
3. `types/game.ts`의 `GAMES` 배열 — 홈 화면 띠가 여기서 생성됨. `color`(hex 리터럴, OG용)와 `category`
4. 게임 색 — `app/globals.css`에 `--game-<id>`(블록 토큰 참조, `:root, .high-contrast` 블록)와 `@theme inline`의 `--color-game-<id>`, `components/ui/GameCard.tsx`의 `BAND_BG` 표
5. 그림 — `components/art/GameArt.tsx`의 `ART` 항목(글자가 들어가면 `GLYPHS`에도)
6. `types/gameMode.ts`의 `GAME_MODE_RULES` — 지원 모드와 라이프·시간·스테이지 수치. 아이템을 쓰면 `types/powerup.ts`의 `GAME_POWER_UPS`
7. `types/badge.ts`의 `ALL_GAME_IDS` — "마스터" 배지(모든 게임 플레이) 조건
8. `app/result/page.tsx`의 `GAME_ID_MAP`, `GAME_PATH_MAP` — 한글 이름 ↔ id/경로
9. 게임별 배지를 넣는다면 `types/badge.ts`의 `BADGES` + `stores/playerStore.ts`의 `checkBadges()` switch

### 게임 페이지 관례

각 게임 페이지는 `'use client'` 컴포넌트이고, 점수 엔진과 화면 셸은 공유합니다. 게임이 직접 갖는 것은 보드·문제·게임 고유 연출뿐입니다.

- **점수 엔진** `useGameSession({ gameId, gameName })`(`@/hooks`) — 모드·난이도, `state`(`'ready' | 'playing' | 'ended'`), 점수·콤보·라이프·타이머·스테이지·동적 난이도, `registerCorrect()` / `registerWrong()`, `endGame()`(결과 저장 파이프라인으로 넘김), `headerProps`. 모드별 수치는 `types/gameMode.ts`의 `GAME_MODE_RULES`에서 읽습니다.
- **준비 화면** `state === 'ready'`이면 `<GameReadyScreen>`(`@/components/game`) 하나 — 게임 색 헤더, 기록 띠, 모드·난이도, 게임별 옵션(`ReadyOptionGroup` / `ReadySection`을 children으로), 하단 고정 시작 바.
- **플레이 셸** 위에서 아래로 `<GameHeader {...session.headerProps} />` → `<QuestionBlock>`(문제/지시, 콤보 배지) → `<GamePlayArea gameId flash>`(게임 색 판, 정답/오답 색 전환) → `<PowerUpTray>`(아이템 칸).
- **아이템** `usePowerUps({ gameId, combo, onActivate, onExpire })` — 콤보마다 보유 아이템 지급, 사용 중인 아이템과 남은 시간(`active.startedAt` / `seconds`, 표시용).
- **효과** `useGameEffects()` — confetti(블록 색으로 맞춤), 흔들기, 떠오르는 점수. `reducedMotion`(앱 설정 또는 OS)이면 전부 생략하고, 게임도 이 값으로 자기 연출을 끈다.
- 가장 작은 참고 구현은 `app/games/sequence/page.tsx`. 셸 부품의 props와 옮기기 체크리스트는 `docs/design/color-block-spec.html` §12.

`math-pop`(숫자 팡팡, 약 1070줄)만 예외입니다. 준비 화면과 플레이 셸(`GameReadyScreen`, `GameHeader`, `QuestionBlock`, `GamePlayArea`)은 똑같이 쓰지만 **`useGameSession`은 쓰지 않고** 점수·라이프·타이머·스테이지·동적 난이도를 자체 상태로 갖습니다. 아이템도 보유형 `PowerUpTray` 대신 풍선 속 아이템을 바로 터뜨리는 자체 `PowerUpBar`(`app/games/math-pop/PowerUpBar.tsx`)를 씁니다. 풍선 속도 설정 연동은 이 게임에만 있습니다(키보드 조작·풍선 크기·색각 모드는 몇몇 게임도 `accessibilityStore`에서 읽음). 다른 게임을 고도화할 때 기능은 참고하되 그 파일의 크기와 로컬 상태 밀도를 복제하지 말고 `useGameSession` 위에 얹으세요.

### Stores (`stores/`)

| Store | persist key | 역할 |
|---|---|---|
| `gameStore` | 없음 (메모리) | 게임 → 결과 화면 1회성 전달 |
| `playerStore` | `kiply-player-stats` | 누적 통계, 배지 해금 — 프로필별 |
| `userStore` | `kiply-users` | 프로필 최대 4개, 현재 프로필 |
| `leaderboardStore` | `kiply-leaderboard` | 랭킹 엔트리(게임/기간/난이도 필터) — 프로필 공유 |
| `reportStore` | `kiply-report` | 플레이 히스토리, 주간 활동, 학습 인사이트 — 프로필별 |
| `achievementStore` | `kiply-achievements` | 업적, 연속 플레이일 — 프로필별 |
| `accessibilityStore` | `kiply-accessibility` | 고대비/큰글씨/음성/풍선 크기·속도 등 |
| `settingsStore` | `kiply-settings` | 사운드 on/off, 볼륨 |
| `creativeStore` | `kiply-creative` | 창의력 모드: 홈 토글 상태, 인정된 아이디어 키("새" 판정), 작품·리듬 — 프로필별. 공개 스위치가 꺼진 빌드에서는 읽지도 쓰지도 않음(`skipHydration`) |

**Hydration**: persist된 값을 첫 렌더에서 바로 읽는 스토어(`userStore`, `accessibilityStore`)는 `_hasHydrated` 플래그 + `onRehydrateStorage` 패턴을 씁니다. UI는 `_hasHydrated`가 true가 될 때까지 서버 렌더와 동일한 fallback을 보여줘야 합니다(`app/page.tsx`의 프로필 표시 참고). 새로 만드는 persist 스토어가 초기 렌더에 영향을 준다면 같은 패턴을 따르세요.

### 창의력 모드 (`/create/*`)

홈 머리 영역의 "창의력 모드" 토글을 켜면 7개 게임 띠가 정답이 여러 개인 창의 게임(식 만들기 · 나만의 짝꿍 · 단어 만들기 · 색칠 놀이 · 10 만들기 두더지 · 나만의 리듬 · 도형 그림 만들기)으로 바뀝니다. 기획·구현 노트·공개 방법은 `docs/planning/creative-mode.html`(§12 셸 API, §13 구현 결과), 화면은 `docs/planning/creative-screens.html`.

- **공개 스위치**: 빌드 시점 환경 변수 `NEXT_PUBLIC_CREATIVE_MODE=on`일 때만 토글·`/create/*`·창의 배지·공유 이미지가 존재합니다(`lib/creativeFlag.ts`, `next.config.ts`). 꺼져 있으면 `/create/*`는 404이고 저장소에도 흔적이 없습니다. 로컬에서 보려면 `NEXT_PUBLIC_CREATIVE_MODE=on npm run dev`.
- **구조**: 카탈로그는 `types/creative.ts`, 콘텐츠(어휘·카드 태그·그림·식 규칙)는 `types/creative-content/`, 공용 셸은 `components/creative/`(`CreativeReadyScreen` · `IdeaHeader` · `IdeaTray` · `ArtworkView` · `ShapeCanvas` · `RhythmView`)와 `hooks/useCreativeSession.ts`(`@/hooks` 배럴에서는 빠져 있음 — 직접 import). 게임 화면은 `app/create/<id>/`.
- **결과 저장 규칙**: `GameResult.kind === 'creative'`이면 결과 화면이 랭킹에 넣지 않고 점수 통계도 건드리지 않습니다. `totalGamesPlayed`와 연속 플레이일만 늘고, 게임별 횟수는 `gamesPlayed['create:<id>']`에 따로 쌓여 기존 게임별 배지와 섞이지 않습니다. 리포트 엔트리는 `kind: 'creative'`로 남고 점수 그래프에서 빠집니다.

### 프로필 스코프

통계·배지·업적·리포트는 프로필별로 격리됩니다. **리더보드만 의도적으로 공유**입니다(형제끼리 순위를 겨루는 화면).

- `lib/profileScope.ts`가 단일 진입점입니다. 스토어 액션 안에서는 `getActiveProfileId()`를, 컴포넌트에서는 `useActiveProfileId()`를 쓰세요. 활성 프로필은 언제든 바뀌므로 모듈 스코프에 캡처하면 안 됩니다.
- 프로필이 없을 때의 플레이는 `DEFAULT_PROFILE_KEY`(`__guest__`) 버킷에 쌓이고, **첫 프로필을 만들 때** 그 프로필로 인계됩니다(`lib/profileData.ts`).
- 저장 형태는 두 가지입니다. 집계형(`playerStore`, `achievementStore`)은 `byProfile: Record<profileId, T>`, 목록형(`reportStore`, `leaderboardStore`)은 엔트리에 `profileId` 필드를 달고 게터에서 필터링합니다.
- 프로필 삭제는 반드시 `deleteProfileWithData()`를 거쳐야 합니다. `userStore.deleteProfile()`을 직접 부르면 데이터가 고아로 남습니다. 스토어 간 조작이 `lib/profileData.ts`에 따로 있는 이유는 데이터 스토어들이 `userStore`에 의존하기 때문입니다 — 반대 방향 import는 순환이 됩니다.

**컴포넌트 반응성 주의**: 프로필이 바뀌어도 데이터 스토어의 state는 그대로이므로 리렌더가 걸리지 않습니다. 프로필별 데이터를 표시하는 페이지는 `useActiveProfileId()`를 함께 구독해야 합니다(`app/report/page.tsx` 참고).

**마이그레이션**: 격리 이전 데이터는 각 스토어의 `version: 2` + `migrate`로 옮겨집니다. 스토어를 처음 import하는 페이지에 진입할 때 지연 실행되므로, 스토어마다 이관 시점이 다릅니다. 참고로 zustand는 저장값의 `version`이 **숫자일 때만** `migrate`를 호출합니다 — 손으로 테스트 데이터를 심을 때 `version`을 빼먹으면 마이그레이션이 조용히 건너뛰어집니다.

## Styling

컬러 블록 그림책 디자인입니다. 명세는 `docs/design/color-block-spec.html`(§1 규칙, §2 토큰, §11–§13 구현 노트). 디자인을 바꾸면 이 HTML을 직접 고칩니다.

**다섯 규칙** (§1)
1. 면으로 나눈다 — 테두리·그림자·그라디언트 없음. 예외는 포커스 링, 고대비 외곽선, 빈 슬롯 점선뿐.
2. 모서리는 직각, 둥근 건 원뿐 — `rounded-none`(기본) 아니면 `rounded-round`(완전한 원).
3. 글자가 그림이다 — 제목·점수·게임 이름은 Black Han Sans로 크게. 장식 이모지 금지.
4. 색 블록 위 글자는 항상 `text-ink`. 크림 글자(`text-on-dark`)는 `bg-ink`·`bg-block-cobalt` 위에서만.
5. 움직임은 반응으로만 — 무한 반복 장식 애니메이션 금지. 게임 메커니즘(풍선, 두더지)만 예외.

**토큰** — `app/globals.css`의 CSS 변수가 단일 소스이고 Tailwind 유틸로 씁니다.
- 역할: `ground`(크림 바탕 #FFF4D6) `surface`(흰 블록) `ink`(글자·크롬 바) `ink-soft`(보조 글자, 크림/흰 위에서만) `on-dark`(남색·코발트 위 글자) → `bg-ground` `text-ink` 등
- 블록 팔레트: `block-{cobalt,yellow,pink,orange,sky,lavender,green,teal,blue,red}` → `bg-block-yellow`
- 게임 색: `game-<id>` → `bg-game-math-pop`, 인라인은 `var(--game-<id>)`
- 반경 `rounded-round`, 폰트 `font-display`(Black Han Sans) / 기본 `font-sans`(Pretendard)
- 작은 라벨 크기 `text-3xs`(10px) `text-2xs`(11px)를 추가로 둡니다
- **금지**: 컴포넌트 안 hex, Tailwind 기본 팔레트 유틸(`bg-yellow-400` 등), 새 그림자·그라디언트·반경 값. hex가 허용되는 곳은 JS가 색을 계산해야 하는 곳뿐입니다 — `GAMES[].color`, 풍선·confetti·파티클 색(`useGameEffects`, 게임별 burst 색), `GameArt`의 `palette="hex"`, OG 이미지(`lib/ogImage.ts`), color-touch의 색각/고대비 스와치 표. 값은 명세 §2의 블록 색만.

**폰트** — 디스플레이는 Black Han Sans(`next/font/google`, 변수 `--font-black-han-sans`, 단일 웨이트라 400 강제). 본문은 셀프호스팅 Pretendard Variable. 이 둘 말고 다른 폰트는 넣지 않습니다. OG 이미지는 `lib/ogImage.ts`가 같은 두 폰트를 따로 불러옵니다.

**유틸리티**
- `press` — 탭 가능한 블록 전부. 누르면 2px 내려가고, `:disabled`/`aria-disabled`는 opacity .45
- `on-dark` — 남색·코발트 면 컨테이너에. 안쪽 포커스 링이 크림으로 바뀜
- `touch-target`(48px) / `touch-target-lg`(64px) — 아동 대상이라 터치 타깃은 최소 48
- `app-column` — 640px 이상에서 560px 가운데 열
- 포커스는 전역 `:focus-visible`(3px 링 + 2px 틈)이 처리하므로 따로 스타일링하지 않습니다

**접근성 모드** — `app/components/AccessibilityProvider.tsx`가 hydration 후 `document.body`에 클래스를 붙입니다.
- `.high-contrast` — `--ink`를 검정으로 바꾸는 등 변수 재정의 + 인터랙티브 블록에 2px 검정 외곽선. 모든 글자 7:1 이상.
- `.large-text` — 키우기만 합니다. 18px 이하 본문·라벨 크기(`text-3xs`…`text-lg`, 크기 미지정 글자)만 약 17–20% 커지고, 20px 이상 디스플레이 크기(`text-xl` 이상, px 값, `clamp()`)는 그대로라 제목·점수·보드 배치가 유지됩니다. 크기 유틸을 쓰면 자동으로 따라오므로 `!important`나 태그 선택으로 피해 갈 필요가 없습니다. 본문 크기를 임의 px(`text-[15px]`)로 쓰면 큰 글씨에서 커지지 않으니 표준 크기 유틸을 쓰세요.
- `.reduced-motion` / OS `prefers-reduced-motion` — CSS 애니메이션·트랜지션은 전역으로 즉시 끝납니다. Framer Motion은 `MotionConfig`가 움직임(transform·크기·위치)을 즉시로 바꾸지만 opacity 페이드는 남기므로, 장식적 등장은 `useReducedMotionConfig()`가 true일 때 `initial={false}`로 둡니다. 남은 시간 막대처럼 정보인 것은 단계적으로 줄어들게(`PowerUpTimeBar`).
- 모달은 `useModalFocus(panelRef, onClose, fallbackRef?)`(`@/hooks`) — Tab 가두기, Escape, 닫을 때 포커스 복귀.

## Conventions

- import는 `@/*` 절대 경로, 배럴 파일(`components/ui/index.ts`, `components/game/index.ts`, `hooks/index.ts` 등) 경유
- 게임 카탈로그·난이도·모드·모드 규칙·아이템·배지·업적은 전부 `types/`의 `const` 객체/배열로 선언됩니다. 새 항목은 컴포넌트가 아니라 이 상수 테이블에 추가하세요
- **아이콘 정책**: UI 크롬(내비, 버튼, 모드, 아이템)은 `@/components/icons`의 SVG 선 아이콘(`currentColor`, 의미가 있으면 `label`). 게임 그림은 `@/components/art`의 `GameArt`. 이모지는 아이가 고르거나 모으는 콘텐츠(프로필 아바타, 배지·업적 아이콘, 게임 속 카드 그림)에만. 이미지 파일 아이콘은 쓰지 않습니다(`public/`에는 앱 아이콘만)
- 커밋 메시지: `feat:` / `fix:` / `chore:` / `style:` 프리픽스, 제목과 본문 모두 영어 (UI 텍스트만 한국어)

## Docs

- `docs/` — 프로젝트 문서(기획·설계·리포트)는 정적 HTML로 여기에 둡니다. 시작점은 `docs/index.html`
  - `docs/design/color-block-spec.html` — 현재 디자인(컬러 블록) 명세와 Phase별 구현 노트(§11–§13)
  - `docs/design/mockups/c-*.html` — 채택 시안(홈 · 게임 준비 · 게임 플레이), `docs/design/proposals.html` — 시안 3종 비교
  - `docs/maintenance-review.html` — 2026-12 유지보수 점검과 남은 과제, `docs/redesign/` — 리뉴얼 진행 기록과 화면 모음
  - `docs/planning/` — 창의력 모드 기획·시안·구현 결과·화면 모음 (`plans/`라는 이름은 `.gitignore`에 걸리므로 쓰지 않음)
- `plans/kiply-game-plan.md` — 브랜드/게임 기획, 로드맵 (gitignore 처리되어 있음)
- `tasks/001-math-pop-enhancement.md` — math-pop Phase 1~7 고도화 체크리스트 (전부 완료 상태)
