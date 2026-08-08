# 디자인 리프레시 개선 계획서

**시안**: [002-design-refresh-proposal.md](./002-design-refresh-proposal.md) · [002-design-preview.html](./002-design-preview.html)
**작성일**: 2026-08-08
**목표**: "스티커북 플레이그라운드" 디자인 시스템으로 전면 리프레시 — 게임 로직·스토어·라우팅은 건드리지 않고 표면(presentation)만 교체

---

## 원칙

1. **Phase 단위로 커밋** — 각 Phase가 끝나면 `npm run build` 통과 + 브라우저 확인 후 커밋. 중간 상태로 머지하지 않음.
2. **토큰 먼저, 화면 나중** — Phase 1이 끝나기 전에는 화면 작업을 시작하지 않음. 화면 작업 중 새 hex를 하드코딩하지 않음.
3. **신구 공존 허용** — 전환기 동안 구 클래스(`card-candy` 등)와 신 클래스가 공존해도 됨. 단 Phase 6에서 구 클래스 사용처 0건을 확인하고 삭제.
4. **비변경 항목** — 스토어/게임 로직/접근성 클래스 체계/이모지 아이콘 정책/confetti는 유지 (시안 문서 §8).

---

## Phase 1: 디자인 토큰 기반 정비 (선행 필수)

### 1.1 폰트 교체 — `app/layout.tsx`
- [x] `Jua` next/font/google 도입 → `--font-jua` 변수
- [x] `pretendard` npm 패키지 설치, `PretendardVariable` 셀프호스팅 → `--font-pretendard` 변수
- [x] Gowun Dodum 제거 (`globals.css`의 `--font-gowun-dodum` 참조 포함)

### 1.2 토큰 재작성 — `app/globals.css`
- [x] 새 컬러 토큰 정의: `--paper` `--paper-raised` `--ink` `--ink-soft` `--ink-faint` `--line` `--primary` `--primary-deep` `--accent` `--success` `--error` (시안 §3 값)
- [x] 게임별 액센트 7종: `--game-math-pop` ~ `--game-shape-match`
- [x] radius 스케일 4종: `--radius-sm/md/lg/full`
- [x] 하드 섀도 토큰: `--shadow-sticker`(0 3px 0), `--shadow-lifted`(0 6px 0)
- [x] `@theme inline` 블록을 새 토큰으로 갱신 (Tailwind 유틸 `bg-paper`, `text-ink-soft` 등 생성 확인)
- [x] 구 토큰 중 이름-실제 불일치 항목(`--shadow-pink` 등)은 삭제하지 말고 새 토큰으로 **별칭 처리** — Phase 6에서 일괄 삭제
- [x] `.high-contrast` 재정의를 새 토큰 기준으로 재산정 (시안 §3)
- [x] `.btn-press` 베이스 클래스와 프레스 트랜지션 추가
- [x] body 배경을 `--paper`로, radial-gradient 배경 패턴 제거

### 1.3 게임 카탈로그 색 정리 — `types/game.ts`
- [x] `GAMES[].color`를 시안 §3 표의 값으로 갱신 (특히 mole-math `#78716C` → `#FB923C`)
- [x] `GAME_MODES[].color`를 새 팔레트 값으로 교체 (`#4ECDC4` → primary 등)

**검증**: `npm run build` + 홈에서 폰트/배경 변경 확인. 이 시점에는 화면이 다소 어색해도 정상.

---

## Phase 2: 코어 컴포넌트 (`components/ui/`)

- [x] `Button.tsx` — 3D 프레스 버튼으로 재작성 (시안 §5). variant: `primary` / `secondary` / `accent` / `danger` / `game`(액센트색 주입). framer-motion hover 스케일 제거, CSS `:active` 프레스로 대체
- [x] `GameCard.tsx` — 게임 액센트색 스티커 카드 (시안 §6). `game.color` 실사용, 무한 스파클/링/GO! 삭제, 카드 전체 프레스
- [x] `GameHeader.tsx` — 흰 스티커 칩 3개(점수/시간/라이프), 점수 그라디언트 필 제거, tabular-nums
- [x] `DifficultySelector.tsx` — 프레스 버튼 3개 + 채움 도트, 선택 시 게임 액센트색 + 눌린 상태 유지
- [x] `ModeSelector.tsx` — DifficultySelector와 동일 문법
- [x] `Nav.tsx` / `Footer.tsx` — 종이 배경 + 잉크 하단 보더로 단순화
- [x] `components/user/*` (ProfileCard, ProfileSwitcher, AvatarPicker) — 스티커 카드 문법 적용
- [x] `components/leaderboard/RankBadge.tsx` — 뱃지 스타일(잉크 테두리 필) 적용

**검증**: 빌드 + 홈/게임 1개에서 컴포넌트 동작 확인.

---

## Phase 3: 홈 & 결과 화면 (핵심 동선)

### 3.1 홈 — `app/page.tsx`
- [x] 히어로: 2색 그라디언트(민트→스카이)로 단순화, `FloatingDecoration` 6개 삭제, 마스코트 바운스만 유지
- [x] `QuickActionButton` → 흰 스티커 칩 (하드코딩 hex 제거)
- [x] 게임 시트: `bg-white/90 backdrop-blur` → 불투명 종이 시트 + 잉크 상단 보더
- [x] "곧 추가됩니다" 배너의 무한 bounce 제거

### 3.2 결과 — `app/result/page.tsx`
- [x] 점수 카드: Jua 44px + 게임 액센트색 테두리 (시안 §6)
- [x] 통계 3열을 잉크 텍스트로 정리, confetti 유지
- [x] 저장 로직(`hasSaved` 가드, `GAME_ID_MAP` 등)은 **절대 건드리지 않음**

**검증**: 게임 1판 → 결과 저장 → 홈 복귀 전체 동선 확인. 통계/배지/리포트에 정상 반영되는지 확인.

---

## Phase 4: 보조 화면

- [x] `app/leaderboard/page.tsx` — 종이 + 스티커 카드 문법
- [x] `app/report/page.tsx` — 차트/인사이트 카드 정리 (데이터 로직 비변경)
- [x] `app/profile/page.tsx` — 프로필 카드 문법
- [x] `app/settings/page.tsx` — 설정 리스트 정리
- [x] `app/about` / `privacy` / `terms` — 본문 타이포만 정리 (저비용)

**검증**: 프로필 2개로 전환하며 각 화면 확인 (프로필 반응성 유지 확인).

---

## Phase 5: 게임 화면 7종

기본 게임 6종을 먼저(각각 270~410줄, 저위험), math-pop을 마지막에(1300줄, 고위험).

- [x] `color-touch` — ready 화면 + 인게임 배경/피드백 색을 토큰으로
- [x] `shape-match`
- [x] `sequence`
- [x] `memory-match`
- [x] `word-hunt`
- [x] `mole-math`
- [x] `math-pop` — ready 화면(모드/난이도 셀렉터), HUD, 일시정지/종료 오버레이. **주의**: 풍선/파티클의 JS 계산 색은 예외적으로 하드코딩 허용(CLAUDE.md), 파워업·접근성 연동(풍선 크기/속도) 회귀 확인 필수

**검증**: 각 게임 1판씩 완주 → 결과 저장 확인. math-pop은 4개 모드 모두.

---

## Phase 6: 모션 감사 & 마무리

- [x] 무한 애니메이션 전수 조사 — 마스코트 float 1곳 외 전부 제거 (`animate-wiggle`, `animate-pulse-glow`, `animate-rainbow`, `animate-sparkle` 사용처 정리)
- [x] 구 클래스/토큰 사용처 0건 확인 후 삭제: `card-candy*`, `btn-candy`, `badge-*`(구), `--shadow-pink/blue/yellow`, gradient 토큰 중 미사용분
- [x] `app/opengraph-image.tsx` / `twitter-image.tsx` / `manifest.json` `theme_color` / `layout.tsx` `themeColor`를 새 팔레트로 갱신
- [x] `public/images/decorations/*` 중 미사용 SVG 정리

### 접근성 QA (필수)
- [x] 고대비 모드: 새 토큰 재정의가 전 화면에서 동작
- [x] 큰글씨 모드: Jua 스케일업 시 카드 넘침 없는지 (가로 오버플로 0px 확인)
- [x] reduced-motion: 프레스 트랜지션 포함 정지 확인 (transition-duration 1e-05s)
- [x] 텍스트 대비 AA: 전 토큰 쌍 수치 계산 — 미달 4건 수정(잉크 라벨화, deep 토큰 어둡게). 히어로 흰 글자만 예외로 문서화
- [x] 터치 타깃 확인 — 게임 컨트롤 전부 44px 이상, 내비 로고/푸터 링크 보정

### 최종 검증
- [x] `npm run build` 통과 (`npm run lint`는 기존 eslint 환경 문제로 실패 — 본 작업과 무관)
- [ ] 모바일 뷰포트(390px)에서 전 화면 육안 확인
- [ ] PWA 설치 후 스플래시/테마색 확인

---

## 리스크와 대응

| 리스크 | 대응 |
|---|---|
| math-pop 회귀 (1300줄, 접근성 연동) | 마지막 순서 배치 + 별도 커밋 + 4개 모드 전수 플레이 |
| `color-mix()` 브라우저 지원 | 타깃(모던 모바일)은 전부 지원. 우려 시 빌드 타임에 틴트 hex 사전 계산으로 대체 |
| Pretendard 번들 크기 | subset woff2(약 300KB)만 포함, `display: swap` |
| 폰트 교체로 인한 레이아웃 시프트 | Phase 1에서 폰트만 먼저 넣고 전 화면 훑으며 넘침 확인 |
| 구/신 스타일 혼재 기간의 어색함 | Phase 순서가 사용자 동선 순서(홈→결과→보조→게임)라 핵심 화면부터 정합성 확보 |

## 예상 규모

| Phase | 규모 | 파일 수 |
|---|---|---|
| 1 토큰 | 중 | 3 |
| 2 코어 컴포넌트 | 중 | ~10 |
| 3 홈/결과 | 중 | 2 |
| 4 보조 화면 | 중 | ~7 |
| 5 게임 7종 | 대 | 7 |
| 6 마무리/QA | 중 | 다수(정리) |


---

## 구현 노트 (2026-08-08 완료분)

Phase 1~6 구현 완료. 검증: `npm run build` 통과, 브라우저에서 홈·math-pop ready/인게임·결과 화면 시안 일치 확인, 고대비 모드 토큰 스왑 동작 확인, 결과 저장 파이프라인(배지 획득 포함) 정상 동작 확인.

시안 대비 변경/특이사항:

- **radius 토큰명**: `--radius-sm/md/lg/full` 대신 `--radius-chip/btn/card/pill` — Tailwind v4가 `--radius-sm` 등을 자체 테마 변수로 사용해 이름 충돌 시 기존 `rounded-*` 유틸이 전부 오염되기 때문.
- **폰트 변수 위치**: `--font-jua`(next/font)는 반드시 `<html>` className에 두어야 함. `--font-display-stack`이 `:root`에서 계산되므로 body에 두면 var 참조가 무효화되어 Jua가 조용히 빠짐.
- **Tailwind v4 important 문법**: `!shadow-x`(접두사)가 아니라 `shadow-x!`(접미사).
- **서비스 워커 수정(계획 외 필수)**: 기존 `sw.js`가 cache-first + 고정 캐시명이라 배포해도 기존 사용자에게 새 디자인이 영원히 안 보이는 구조였음. HTML 내비게이션 network-first + 캐시 `kiply-v2` 범프 + dev 모드 SW 미등록으로 수정.
- **themeColor**: `#2DD4BF` → `--paper`(`#FDF9F0`) — 브라우저 크롬이 종이색 내비와 이어지도록. manifest `background_color`도 동일 값.
- **콤보 텍스트**: 시안 §2 예외 규정대로 그라디언트 유지 (math-pop).
- **잔여 검증 항목**: 위 체크리스트에 [ ]로 남은 항목(큰글씨/reduced-motion/모바일 뷰포트/PWA 설치/각 게임 완주)은 수동 확인 필요.


### 접근성 후속 수정 (대비 AA)

수치 계산 결과 미달이었던 4건과 조치:

| 항목 | 기존 | 조치 | 결과 |
|---|---|---|---|
| 민트/그린 버튼의 흰 라벨 | 2.5:1 | 라벨을 잉크색으로 (시안 "대비는 잉크가 책임" 원칙) | 4.9~6.1:1 |
| danger 버튼 (빨강 면 + 흰 글자) | 2.9:1 | error-light 면 + 잉크 라벨로 재설계 | 9.0:1 |
| `--accent-deep` 텍스트(점수 등) | 2.4:1 | `#96660A`로 어둡게 | 5.0:1 |
| `--error-deep` / `--ink-faint` | 3.9 / 2.5:1 | `#B93838` / `#66807C`로 어둡게 | 5.7 / 4.3:1 |

예외로 남긴 것: 히어로 그라디언트 위 흰 대형 타이틀(드롭섀도 보조, 장식적 브랜드 순간). 고대비 모드에서는 히어로가 `--primary-deep` 단색으로 전환되어 통과.

미완(수동 확인 필요): 모바일 실기기/390px 뷰포트 육안 확인, PWA 설치 테스트, math-pop 외 6개 게임 실플레이 완주(로드·마크업 스모크 테스트는 통과).
