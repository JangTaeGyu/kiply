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
  └─ endGame(): useGameStore.setResult(GameResult) → router.push('/result')
       (gameStore는 persist 없는 순수 메모리 전달용 슬롯)

app/result/page.tsx  ── useEffect + hasSaved 가드로 정확히 1회 실행
  ├─ playerStore.addGameResult()     → 누적 통계 + 배지 해금
  ├─ leaderboardStore.addEntry()     → 랭킹 엔트리
  ├─ reportStore.addHistoryEntry()   → 학부모 리포트용 히스토리
  └─ achievementStore                → 업적 해금 / 연속 플레이일 기록
```

`GameResult`(`types/game.ts`)의 `gameName`은 **한글 이름 문자열**이고, 결과 화면이 이를 `GAME_ID_MAP` / `GAME_PATH_MAP`(`app/result/page.tsx` 상단)으로 게임 id와 경로에 역매핑합니다. 이름이 어긋나면 통계가 조용히 유실됩니다.

### 새 게임을 추가할 때 건드려야 하는 곳

1. `app/games/<id>/page.tsx` — 게임 구현
2. `types/game.ts`의 `GAMES` 배열 — 홈 화면 카드가 여기서 생성됨
3. `types/badge.ts`의 `ALL_GAME_IDS` — "마스터" 배지(모든 게임 플레이) 조건
4. `app/result/page.tsx`의 `GAME_ID_MAP`, `GAME_PATH_MAP` — 한글 이름 ↔ id/경로
5. 게임별 배지를 넣는다면 `types/badge.ts`의 `BADGES` + `stores/playerStore.ts`의 `checkBadges()` switch

### 게임 페이지 관례

각 게임 페이지는 자체 게임 루프를 통째로 갖는 `'use client'` 컴포넌트입니다. 공유되는 것은 상태가 아니라 패턴입니다:

- `const [gameState, setGameState] = useState<'ready' | 'playing' | 'ended'>('ready')` — `ready`에서 난이도/모드 선택 화면을 렌더링하고, 그 외에는 게임 화면
- `score` / `combo` / `maxCombo` / `correctCount` / `wrongCount` / `startTimeRef` — `GameResult`를 채우기 위한 최소 집합
- `<GameHeader>`에 score, lives, timeLeft, stage를 넘김. `<DifficultySelector>` / `<ModeSelector>`는 ready 화면용
- `endGame`은 `useCallback`으로 감싸고, 종료 조건(라이프 0, 타이머 0)은 `useEffect`에서 감지

`math-pop`(숫자 팡팡)만 예외적으로 고도화되어 있습니다 — 1300줄에 4가지 게임 모드(`classic`/`timeAttack`/`endless`/`stage`), 파워업 풍선, 동적 난이도 조절, 키보드 조작, 접근성 설정 연동이 들어 있습니다. 나머지 6개 게임은 270~410줄의 기본 구현이며 게임 모드와 파워업이 없습니다. 다른 게임을 고도화할 때는 `math-pop`을 참고 구현으로 삼되, 그 파일의 크기와 로컬 상태 밀도를 그대로 복제하지는 마세요.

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

**Hydration**: persist된 값을 첫 렌더에서 바로 읽는 스토어(`userStore`, `accessibilityStore`)는 `_hasHydrated` 플래그 + `onRehydrateStorage` 패턴을 씁니다. UI는 `_hasHydrated`가 true가 될 때까지 서버 렌더와 동일한 fallback을 보여줘야 합니다(`app/page.tsx`의 프로필 표시 참고). 새로 만드는 persist 스토어가 초기 렌더에 영향을 준다면 같은 패턴을 따르세요.

### 프로필 스코프

통계·배지·업적·리포트는 프로필별로 격리됩니다. **리더보드만 의도적으로 공유**입니다(형제끼리 순위를 겨루는 화면).

- `lib/profileScope.ts`가 단일 진입점입니다. 스토어 액션 안에서는 `getActiveProfileId()`를, 컴포넌트에서는 `useActiveProfileId()`를 쓰세요. 활성 프로필은 언제든 바뀌므로 모듈 스코프에 캡처하면 안 됩니다.
- 프로필이 없을 때의 플레이는 `DEFAULT_PROFILE_KEY`(`__guest__`) 버킷에 쌓이고, **첫 프로필을 만들 때** 그 프로필로 인계됩니다(`lib/profileData.ts`).
- 저장 형태는 두 가지입니다. 집계형(`playerStore`, `achievementStore`)은 `byProfile: Record<profileId, T>`, 목록형(`reportStore`, `leaderboardStore`)은 엔트리에 `profileId` 필드를 달고 게터에서 필터링합니다.
- 프로필 삭제는 반드시 `deleteProfileWithData()`를 거쳐야 합니다. `userStore.deleteProfile()`을 직접 부르면 데이터가 고아로 남습니다. 스토어 간 조작이 `lib/profileData.ts`에 따로 있는 이유는 데이터 스토어들이 `userStore`에 의존하기 때문입니다 — 반대 방향 import는 순환이 됩니다.

**컴포넌트 반응성 주의**: 프로필이 바뀌어도 데이터 스토어의 state는 그대로이므로 리렌더가 걸리지 않습니다. 프로필별 데이터를 표시하는 페이지는 `useActiveProfileId()`를 함께 구독해야 합니다(`app/report/page.tsx` 참고).

**마이그레이션**: 격리 이전 데이터는 각 스토어의 `version: 2` + `migrate`로 옮겨집니다. 스토어를 처음 import하는 페이지에 진입할 때 지연 실행되므로, 스토어마다 이관 시점이 다릅니다. 참고로 zustand는 저장값의 `version`이 **숫자일 때만** `migrate`를 호출합니다 — 손으로 테스트 데이터를 심을 때 `version`을 빼먹으면 마이그레이션이 조용히 건너뛰어집니다.

## Styling

`app/globals.css`의 CSS 변수가 단일 색상 소스입니다(Fresh Mint 팔레트, `--primary: #2DD4BF`). 하드코딩 hex 대신 Tailwind 유틸(`bg-primary`, `text-text-secondary`, `bg-gradient-candy`, `shadow-candy`)을 쓰세요. 게임 내 파티클/풍선처럼 JS가 계산해야 하는 색만 예외입니다.

접근성 모드는 클래스 토글로 동작합니다 — `.high-contrast`(변수 재정의), `.large-text`(폰트 스케일), `.reduced-motion`. `app/components/AccessibilityProvider.tsx`가 `accessibilityStore`를 읽어 hydration 후 `document.body`에 클래스를 붙입니다.

아동 대상이므로 터치 타깃은 `touch-target`(48px) / `touch-target-lg`(64px) 클래스를 사용합니다.

## Conventions

- import는 `@/*` 절대 경로, 배럴 파일(`components/ui/index.ts`, `hooks/index.ts` 등) 경유
- 게임 카탈로그·난이도·모드·배지·업적은 전부 `types/`의 `const` 객체/배열로 선언됩니다. 새 항목은 컴포넌트가 아니라 이 상수 테이블에 추가하세요
- 아이콘은 이미지가 아니라 이모지 문자열
- 커밋 메시지: `feat:` / `fix:` / `chore:` / `style:` 프리픽스, 제목과 본문 모두 영어 (UI 텍스트만 한국어)

## Docs

- `plans/kiply-game-plan.md` — 브랜드/게임 기획, 로드맵 (gitignore 처리되어 있음)
- `tasks/001-math-pop-enhancement.md` — math-pop Phase 1~7 고도화 체크리스트 (전부 완료 상태)
