'use client';

import { Fragment, useEffect, useState, useMemo, useRef, useId, type ReactNode, type RefObject } from 'react';
import { motion, AnimatePresence, useReducedMotionConfig } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { GameArt } from '@/components/art';
import { CloseIcon, HomeIcon, PlayIcon } from '@/components/icons';
import { Button } from '@/components/ui';
import { useModalFocus } from '@/hooks';
import { useGameStore } from '@/stores/gameStore';
import { usePlayerStore } from '@/stores/playerStore';
import { useLeaderboardStore } from '@/stores/leaderboardStore';
import { useReportStore } from '@/stores/reportStore';
import { useUserStore } from '@/stores/userStore';
import { useAchievementStore } from '@/stores/achievementStore';
import { BADGES } from '@/types/badge';
import { getAchievement, RARITY_LABELS, Achievement, AchievementId } from '@/types/achievement';
import { DIFFICULTIES, GAME_MODES } from '@/types/game';
import { CREATIVE_GAMES, CreativeGameId, CreativeResultDetail, isCreativeGameId } from '@/types/creative';
// The few creative pieces this page draws, imported one by one: the
// @/components/creative barrel is one concatenated module that would bring
// every creative screen part into this chunk
import { ArtworkView, describeArtwork, useProfileArtworks } from '@/components/creative/ArtworkView';
import { IdeaLabel } from '@/components/creative/IdeaLabel';
import { CREATIVE_RECORD_BLOCKS } from '@/components/creative/recordBlocks';
import { RhythmView } from '@/components/creative/RhythmView';
import type { StoredGameResult } from '@/stores/gameStore';

const getResultMessage = (score: number): { message: string; subMessage: string } => {
  if (score >= 91) return {
    message: '와! 천재인걸?',
    subMessage: '완벽해!',
  };
  if (score >= 61) return {
    message: '대단해!',
    subMessage: '정말 잘하는구나!',
  };
  if (score >= 31) return {
    message: '잘했어!',
    subMessage: '조금만 더 연습하자!',
  };
  return {
    message: '좋은 시작이야!',
    subMessage: '다시 해볼까?',
  };
};

const getScoreGrade = (score: number): string => {
  if (score >= 91) return 'S';
  if (score >= 71) return 'A';
  if (score >= 51) return 'B';
  if (score >= 31) return 'C';
  return 'D';
};

const GAME_PATH_MAP: Record<string, string> = {
  '숫자 팡팡': '/games/math-pop',
  '짝꿍 찾기': '/games/memory-match',
  '단어 퍼즐': '/games/word-hunt',
  '색깔 터치': '/games/color-touch',
  '두더지 암산': '/games/mole-math',
  '순서 맞추기': '/games/sequence',
  '도형 맞추기': '/games/shape-match',
};

const GAME_ID_MAP: Record<string, string> = {
  '숫자 팡팡': 'math-pop',
  '짝꿍 찾기': 'memory-match',
  '단어 퍼즐': 'word-hunt',
  '색깔 터치': 'color-touch',
  '두더지 암산': 'mole-math',
  '순서 맞추기': 'sequence',
  '도형 맞추기': 'shape-match',
};

// Games send their name with a mode suffix, e.g. "숫자 팡팡 (클래식)"; the maps
// above are keyed by the bare name.
const getBaseGameName = (gameName: string) => gameName.split(' (')[0];

/** Confetti palette: the §2.2 block colors, as tokens (high-contrast follows) */
const CONFETTI_COLORS = [
  'var(--block-yellow)',
  'var(--block-pink)',
  'var(--block-orange)',
  'var(--block-sky)',
  'var(--block-lavender)',
  'var(--block-green)',
  'var(--block-teal)',
  'var(--block-blue)',
  'var(--block-red)',
  'var(--block-cobalt)',
];

/** Achievement rarity → block color for its row in the modal */
const RARITY_BLOCK: Record<Achievement['rarity'], string> = {
  common: 'bg-surface',
  rare: 'bg-block-sky',
  epic: 'bg-block-lavender',
  legendary: 'bg-block-yellow',
};

/** "42초" or "1분 35초", split so the numbers can be set larger than the units */
const durationParts = (seconds: number): Array<[number, string]> => {
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return [[total, '초']];
  return [
    [Math.floor(total / 60), '분'],
    [total % 60, '초'],
  ];
};

/** A creative round's numbers from the last time this profile played the same creative game */
interface PreviousRound {
  ideas: number;
  newIdeas: number;
}

/**
 * Previous rounds by result id. Read in the save effect, before this round is
 * added to the history; kept outside the component so that revisiting /result
 * (browser back) still shows the comparison the save effect worked out.
 */
const previousRounds = new Map<string, PreviousRound | null>();

/**
 * The praise line of a creative result (plan §5, decision 6): no grades,
 * praise for flexibility and originality, numbers only against this child's
 * own last round.
 */
function creativePraise(
  count: number,
  detail: CreativeResultDetail | undefined,
  previous: PreviousRound | null | undefined,
  making: boolean
): { main: string; sub?: string } {
  const fresh = detail?.newIdeas ?? 0;
  const labels = detail?.methodLabels ?? [];

  if (making) return { main: '멋진 작품이 완성됐어요!' };
  if (count === 0) return { main: '다음엔 하나 찾아볼까?', sub: '천천히 생각해도 괜찮아요' };

  let main: string;
  let saidFresh = false;
  if (labels.length >= 2) {
    main = `${labels.join(', ')}까지 다 써 봤어!`;
  } else if (fresh > 0) {
    main = `새 아이디어 ${fresh}개!`;
    saidFresh = true;
  } else if (count >= 3) {
    main = '여러 가지를 찾았네!';
  } else {
    main = '좋은 생각이야!';
  }

  let sub: string | undefined;
  if (previous && fresh > previous.newIdeas) {
    sub = `지난번보다 새 아이디어가 ${fresh - previous.newIdeas}개 늘었어요`;
  } else if (previous && count > previous.ideas) {
    sub = `지난번보다 아이디어가 ${count - previous.ideas}개 늘었어요`;
  } else if (fresh > 0 && !saidFresh) {
    sub = `처음 찾은 아이디어가 ${fresh}개예요`;
  } else if (fresh === 0) {
    sub = '다음엔 또 다른 방법을 찾아볼까?';
  }
  return { main, sub };
}

/** Record blocks of a creative result: judged games' four, or a making game's own (detail). */
function creativeRecordBlocks(result: StoredGameResult): Array<{ label: string; parts: Array<[number, string]> }> {
  const detail = result.creative;
  const time = { label: '걸린 시간', parts: durationParts(result.timeSpent) };
  const own = Object.entries(detail?.detail ?? {});

  if (own.length > 0) {
    return [
      ...own.slice(0, 3).map(([key, value]) => {
        const block = CREATIVE_RECORD_BLOCKS[key] ?? { label: key, unit: '' };
        return { label: block.label, parts: [[value, block.unit]] as Array<[number, string]> };
      }),
      time,
    ];
  }

  return [
    { label: '아이디어', parts: [[result.score, '개']] },
    { label: '새 아이디어', parts: [[detail?.newIdeas ?? 0, '개']] },
    { label: '쓴 방법', parts: [[detail?.methods ?? 0, '가지']] },
    time,
  ];
}

const CREATIVE_BLOCK_COLORS = ['bg-block-yellow', 'bg-block-pink', 'bg-block-lavender', 'bg-block-sky'];

// Confetti piece component — a flat square or circle in a block color
function ConfettiPiece({
  delay,
  x,
  color,
  duration,
  round,
}: {
  delay: number;
  x: number;
  color: string;
  duration: number;
  round: boolean;
}) {
  return (
    <motion.div
      className={`absolute h-3 w-3 ${round ? 'rounded-round' : ''}`}
      style={{
        left: `${x}%`,
        top: '-5%',
        backgroundColor: color,
      }}
      initial={{ y: 0, rotate: 0, opacity: 1 }}
      animate={{
        y: '120vh',
        rotate: 720,
        opacity: [1, 1, 0],
      }}
      transition={{
        duration,
        delay,
        ease: 'linear',
      }}
    />
  );
}

/** One record block in the 2×2 grid: label (12/800) over a big number */
function StatBlock({ label, parts, className }: { label: string; parts: Array<[number, string]>; className: string }) {
  return (
    <div className={`px-4 py-3.5 text-ink ${className}`}>
      <dt className="text-xs font-extrabold">{label}</dt>
      <dd className="mt-0.5 font-display text-[32px] leading-[38px] tabular-nums">
        {parts.map(([value, unit]) => (
          <Fragment key={unit}>
            {value}
            <span className="mr-1.5 ml-0.5 text-base last:mr-0">{unit}</span>
          </Fragment>
        ))}
      </dd>
    </div>
  );
}

interface ResultModalProps {
  title: string;
  description: string;
  confirmLabel: string;
  onClose: () => void;
  /** Where focus goes on close when nothing was focused before the modal opened */
  fallbackFocusRef: RefObject<HTMLElement | null>;
  children: ReactNode;
}

/**
 * Flat dialog for new badges and achievements: cream panel on an ink scrim,
 * ink title, round close button (48) and a full-width confirm block.
 * Focus moves to the confirm button on open, Tab stays inside, Escape closes,
 * and focus goes back to where it was when the dialog closes.
 */
function ResultModal({ title, description, confirmLabel, onClose, fallbackFocusRef, children }: ResultModalProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  useModalFocus(panelRef, onClose, fallbackFocusRef);
  const reduceMotion = useReducedMotionConfig();

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-6"
      onClick={onClose}
    >
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        initial={reduceMotion ? false : { scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        // A short tween out: a spring exit keeps the closed dialog (and focus) around for ~1s
        exit={{ scale: 0.95, opacity: 0, transition: { duration: 0.15 } }}
        transition={{ type: 'spring', bounce: 0.35 }}
        className="relative max-h-full w-full max-w-sm overflow-y-auto bg-ground p-6 text-ink"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="press touch-target absolute top-3 right-3 flex h-12 w-12 items-center justify-center rounded-round bg-surface text-ink"
        >
          <CloseIcon size={22} strokeWidth={2.8} />
        </button>

        <h2 id={titleId} className="pr-14 text-[34px] leading-[1.1]">
          {title}
        </h2>
        <p id={descriptionId} className="mt-1.5 text-sm font-extrabold text-ink-soft">
          {description}
        </p>

        <ul className="mt-5 flex flex-col gap-2">{children}</ul>

        <Button onClick={onClose} variant="primary" size="lg" fullWidth className="mt-5" data-autofocus>
          {confirmLabel}
        </Button>
      </motion.div>
    </motion.div>
  );
}

interface CreativeResultBodyProps {
  result: StoredGameResult;
  gameId: CreativeGameId;
  /** Count-up value of the idea count */
  displayCount: number;
  previous: PreviousRound | null | undefined;
  headingRef: RefObject<HTMLHeadingElement>;
  reduceMotion: boolean;
  onAgain: () => void;
  onHome: () => void;
}

/**
 * "오늘 만든 작품": the artwork a making game saved this round, drawn again
 * from its data on a block of the game color. Read after hydration from the
 * active profile's artworks; nothing when the id is not there (a rhythm, or
 * an artwork the 30-artwork cap has dropped since).
 */
function SavedArtwork({ savedId, gameId }: { savedId: string; gameId: CreativeGameId }) {
  const headingId = useId();
  const artwork = useProfileArtworks()?.find((a) => a.id === savedId);
  if (!artwork) return null;

  return (
    <section aria-labelledby={headingId} className="px-5 pt-5">
      <h2 id={headingId} className="mb-2 font-sans text-xs font-extrabold">
        오늘 만든 작품
      </h2>
      <div className="flex justify-center p-3" style={{ backgroundColor: `var(--game-${gameId})` }}>
        <ArtworkView artwork={artwork} size={200} label={describeArtwork(artwork)} />
      </div>
    </section>
  );
}

/**
 * The creative result (plan §5, mockup board 10): the game-color band with
 * the idea count and a praise line instead of a score and grade, the round's
 * record blocks, today's ideas with their "새" tags, and 다시 만들기 / 홈으로.
 */
function CreativeResultBody({
  result,
  gameId,
  displayCount,
  previous,
  headingRef,
  reduceMotion,
  onAgain,
  onHome,
}: CreativeResultBodyProps) {
  const listHeadingId = useId();
  const game = CREATIVE_GAMES[gameId];
  const making = game.kind === 'making';
  const detail = result.creative;
  const praise = creativePraise(result.score, detail, previous, making);
  const blocks = creativeRecordBlocks(result);
  const ideas = detail?.ideas ?? [];
  const flags = detail?.newFlags ?? [];

  return (
    <>
      <header
        className="relative flex flex-col overflow-hidden px-5 pt-6 pb-7 text-ink"
        style={{ backgroundColor: `var(--game-${gameId})` }}
      >
        <GameArt gameId={gameId} variant="create" size={140} className="absolute top-0 right-0" />

        <span className="relative max-w-[calc(100%-120px)] text-xs font-extrabold">창의력 결과 · {game.nameKo}</span>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="relative mt-1 max-w-[calc(100%-120px)] text-[28px] leading-[1.15] break-keep"
        >
          {game.nameKo}
        </h1>

        {making ? (
          <div className="relative mt-8 font-display text-[48px] leading-none">작품 완성</div>
        ) : (
          <>
            {/* The count-up is visual only; screen readers get the final count once */}
            <div aria-hidden="true" className="relative mt-8 flex items-baseline gap-1.5 font-display tabular-nums">
              <div className="text-[64px] leading-none">{reduceMotion ? result.score : displayCount}</div>
              <div className="text-2xl leading-none">개 아이디어</div>
            </div>
            <p className="sr-only">아이디어 {result.score}개</p>
          </>
        )}

        <motion.div
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="relative mt-4"
        >
          <div className="font-display text-[22px] leading-tight break-keep">{praise.main}</div>
          {praise.sub && <p className="mt-1 text-sm font-extrabold break-keep">{praise.sub}</p>}
        </motion.div>
      </header>

      <motion.dl
        aria-label="이번 놀이 기록"
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="grid grid-cols-2 gap-2 px-5 pt-5"
      >
        {blocks.map((block, i) => (
          <StatBlock
            key={block.label}
            label={block.label}
            parts={block.parts}
            className={CREATIVE_BLOCK_COLORS[i % CREATIVE_BLOCK_COLORS.length]}
          />
        ))}
      </motion.dl>

      {making && detail?.savedId && gameId !== 'sequence' && <SavedArtwork savedId={detail.savedId} gameId={gameId} />}
      {making && detail?.savedId && gameId === 'sequence' && (
        <RhythmView rhythmId={detail.savedId} label="오늘 만든 리듬" labelAs="h2" size="lg" playable className="px-5 pt-5" />
      )}

      {ideas.length > 0 && (
        <section aria-labelledby={listHeadingId} className="px-5 pt-5">
          <h2 id={listHeadingId} className="mb-2 font-sans text-xs font-extrabold">
            오늘 찾은 아이디어
          </h2>
          <ul className="flex flex-wrap gap-2">
            {ideas.map((label, i) => (
              <li
                key={`${label}-${i}`}
                className={`flex h-10 items-center gap-1.5 px-3 text-ink ${flags[i] ? 'bg-block-yellow' : 'bg-surface'}`}
              >
                <IdeaLabel label={label} className="whitespace-nowrap font-display text-xl leading-none tabular-nums" />
                {flags[i] && (
                  <span className="bg-ink px-1 py-px text-2xs font-extrabold leading-tight text-on-dark">새</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-auto flex flex-col gap-2 px-5 pt-5 pb-[calc(20px+env(safe-area-inset-bottom))]">
        <Button onClick={onAgain} fullWidth size="lg" variant="primary" icon={<PlayIcon size={24} />}>
          다시 만들기
        </Button>
        <Button onClick={onHome} fullWidth size="lg" variant="surface" icon={<HomeIcon size={24} />}>
          홈으로
        </Button>
      </div>
    </>
  );
}

export default function ResultPage() {
  const router = useRouter();
  const currentResult = useGameStore((s) => s.currentResult);
  const clearResult = useGameStore((s) => s.clearResult);
  const claimSave = useGameStore((s) => s.claimSave);
  const { addGameResult, addCreativePlay } = usePlayerStore();
  const { addEntry } = useLeaderboardStore();
  const { addHistoryEntry } = useReportStore();
  const { getCurrentProfile } = useUserStore();
  const { checkAndUnlockAchievements, recordPlayDate, clearNewlyUnlocked } = useAchievementStore();
  const [displayScore, setDisplayScore] = useState(0);
  const [newBadges, setNewBadges] = useState<string[]>([]);
  const [newAchievements, setNewAchievements] = useState<AchievementId[]>([]);
  const [showBadgeModal, setShowBadgeModal] = useState(false);
  const [showAchievementModal, setShowAchievementModal] = useState(false);
  const [showConfetti, setShowConfetti] = useState(true);
  // Creative results: the same game's last round, worked out before saving this one
  const [previousRound, setPreviousRound] = useState<PreviousRound | null | undefined>(() =>
    currentResult ? previousRounds.get(currentResult.resultId) : undefined
  );
  // Set by the buttons before they clear the result, so the redirect below
  // does not fire on the re-render and overtake their own navigation.
  const isLeavingRef = useRef(false);
  // Confetti is skipped when reduced motion is on (app setting or OS)
  const reduceMotion = useReducedMotionConfig();
  // Focus lands here when a modal closes and nothing was focused before it
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Generate confetti pieces
  const confettiPieces = useMemo(() =>
    Array.from({ length: 50 }).map((_, i) => ({
      id: i,
      delay: Math.random() * 1,
      x: Math.random() * 100,
      // Picked once here, not in render: the count-up re-renders every 25ms
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      duration: 3 + Math.random() * 2,
      round: i % 3 === 0,
    })), []);

  // Nothing to show (direct visit or reload): go home. replace, not push, so
  // browser back does not return here and bounce home again.
  useEffect(() => {
    if (!currentResult && !isLeavingRef.current) router.replace('/');
  }, [currentResult, router]);

  // Save the result. The guard lives in gameStore, not in this component:
  // a ref resets on every mount, so leaving /result and coming back with
  // browser back used to save the same result again. claimSave also covers
  // StrictMode's double-invoked effects in development.
  useEffect(() => {
    if (!currentResult || !claimSave(currentResult.resultId)) return;

    // Creativity mode (plan §6): counts as a play and a play day, never as a
    // score — no leaderboard entry, no score stats, and a report entry marked
    // creative so the report's score views leave it out. The release flag is
    // compared inline (lib/creativeFlag.ts) so flag-off bundles drop this branch.
    if (process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && currentResult.kind === 'creative') {
      const gameId = currentResult.gameId;
      if (!gameId) return;

      const last = useReportStore
        .getState()
        .getProfileHistory()
        .filter((entry) => entry.kind === 'creative' && entry.gameId === gameId)
        .pop();
      const previous = last ? { ideas: last.score, newIdeas: last.creative?.newIdeas ?? 0 } : null;
      previousRounds.set(currentResult.resultId, previous);
      setPreviousRound(previous);

      recordPlayDate();

      // Total play count only, plus the game's 'create:<id>' count: score
      // stats and the classic per-game counts (badges) stay as they were
      const earnedBadges = addCreativePlay(gameId, currentResult.creative);
      if (earnedBadges.length > 0) {
        setNewBadges(earnedBadges);
        setTimeout(() => setShowBadgeModal(true), 2500);
      }

      // Only the play-streak achievements can follow from a creative round
      const earnedAchievements = checkAndUnlockAchievements({
        score: 0,
        maxCombo: 0,
        correctCount: 0,
        wrongCount: 0,
        difficulty: currentResult.difficulty || 'easy',
        gameMode: 'classic',
        gameId,
      });
      if (earnedAchievements.length > 0) {
        setNewAchievements(earnedAchievements);
        setTimeout(() => setShowAchievementModal(true), earnedBadges.length > 0 ? 5000 : 2500);
      }

      const detail = currentResult.creative;
      addHistoryEntry({
        gameId,
        score: currentResult.score,
        maxCombo: 0,
        correctCount: 0,
        wrongCount: 0,
        timeSpent: currentResult.timeSpent,
        ...(currentResult.difficulty ? { difficulty: currentResult.difficulty } : {}),
        kind: 'creative',
        creative: {
          newIdeas: detail?.newIdeas ?? 0,
          methods: detail?.methods ?? 0,
          ...(detail?.methodLabels?.length ? { methodLabels: detail.methodLabels } : {}),
          ...(detail?.savedId ? { savedId: detail.savedId } : {}),
        },
      });
      return;
    }

    const baseGameName = getBaseGameName(currentResult.gameName);
    const gameId = GAME_ID_MAP[baseGameName] || GAME_ID_MAP[currentResult.gameName] || '';

    if (gameId) {
      // Record play date for streak tracking
      recordPlayDate();

      // Check for new badges
      const earnedBadges = addGameResult(gameId, currentResult);
      if (earnedBadges.length > 0) {
        setNewBadges(earnedBadges);
        setTimeout(() => setShowBadgeModal(true), 2500);
      }

      // Check for new achievements
      const earnedAchievements = checkAndUnlockAchievements({
        score: currentResult.score,
        maxCombo: currentResult.maxCombo,
        correctCount: currentResult.correctCount,
        wrongCount: currentResult.wrongCount,
        difficulty: currentResult.difficulty || 'easy',
        gameMode: currentResult.gameMode || 'classic',
        gameId,
      });

      if (earnedAchievements.length > 0) {
        setNewAchievements(earnedAchievements);
        // Show achievements after badges (or immediately if no badges)
        const achievementDelay = earnedBadges.length > 0 ? 5000 : 2500;
        setTimeout(() => setShowAchievementModal(true), achievementDelay);
      }

      const currentProfile = getCurrentProfile();
      addEntry({
        playerName: currentProfile?.name || '플레이어',
        gameId,
        score: currentResult.score,
        maxCombo: currentResult.maxCombo,
        difficulty: currentResult.difficulty,
        gameMode: currentResult.gameMode,
        correctCount: currentResult.correctCount,
        wrongCount: currentResult.wrongCount,
      });

      addHistoryEntry({
        gameId,
        score: currentResult.score,
        maxCombo: currentResult.maxCombo,
        correctCount: currentResult.correctCount,
        wrongCount: currentResult.wrongCount,
        timeSpent: currentResult.timeSpent,
      });
    }
    // The modal timeouts above are deliberately not cleared: under StrictMode
    // the cleanup would cancel them and claimSave stops the re-run from
    // scheduling them again.
  }, [currentResult, claimSave, addGameResult, addCreativePlay, addEntry, addHistoryEntry, getCurrentProfile, checkAndUnlockAchievements, recordPlayDate]);

  // Score count-up and confetti. Kept apart from the save effect so that it
  // restarts after StrictMode's cleanup instead of being skipped by the save
  // guard, which left the score stuck at 0 in development.
  const resultId = currentResult?.resultId;
  const targetScore = currentResult?.score ?? 0;
  useEffect(() => {
    if (!resultId) return;

    const confettiTimer = setTimeout(() => setShowConfetti(false), 4000);
    // Reduced motion: no count-up, the final score is shown at once (below)
    if (reduceMotion) return () => clearTimeout(confettiTimer);

    const duration = 1500;
    const steps = 60;
    const increment = targetScore / steps;
    let step = 0;

    const timer = setInterval(() => {
      step++;
      setDisplayScore(Math.min(Math.round(increment * step), targetScore));
      if (step >= steps) clearInterval(timer);
    }, duration / steps);

    return () => {
      clearInterval(timer);
      clearTimeout(confettiTimer);
    };
  }, [resultId, targetScore, reduceMotion]);

  if (!currentResult) {
    return null;
  }

  const { message, subMessage } = getResultMessage(currentResult.score);
  const grade = getScoreGrade(currentResult.score);
  const baseGameName = getBaseGameName(currentResult.gameName);
  const gameId = GAME_ID_MAP[baseGameName] || GAME_ID_MAP[currentResult.gameName] || '';
  const bandColor = gameId ? `var(--game-${gameId})` : 'var(--block-yellow)';
  const playInfo = [
    '게임 결과',
    currentResult.gameMode ? GAME_MODES[currentResult.gameMode]?.label : null,
    currentResult.difficulty ? DIFFICULTIES[currentResult.difficulty]?.label : null,
  ]
    .filter(Boolean)
    .join(' · ');

  // Creative results carry their game id (plan §6), no name lookup
  const creativeId =
    process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' &&
    currentResult.kind === 'creative' &&
    currentResult.gameId &&
    isCreativeGameId(currentResult.gameId)
      ? currentResult.gameId
      : null;

  const leaveTo = (path: string) => {
    isLeavingRef.current = true;
    router.push(path);
    clearResult();
  };

  const handlePlayAgain = () => {
    leaveTo(creativeId ? CREATIVE_GAMES[creativeId].path : GAME_PATH_MAP[baseGameName] || '/');
  };

  const handleGoHome = () => {
    leaveTo('/');
  };

  const earnedBadgeDetails = newBadges.map(id => BADGES.find(b => b.id === id)).filter(Boolean);

  const closeBadgeModal = () => setShowBadgeModal(false);
  const closeAchievementModal = () => {
    setShowAchievementModal(false);
    clearNewlyUnlocked();
  };

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      {/* Confetti — over the blocks (they are opaque), under the modals */}
      {showConfetti && !reduceMotion && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
          {confettiPieces.map((piece) => (
            <ConfettiPiece
              key={piece.id}
              delay={piece.delay}
              x={piece.x}
              color={piece.color}
              duration={piece.duration}
              round={piece.round}
            />
          ))}
        </div>
      )}

      {process.env.NEXT_PUBLIC_CREATIVE_MODE === 'on' && creativeId ? (
        <CreativeResultBody
          result={currentResult}
          gameId={creativeId}
          displayCount={displayScore}
          previous={previousRound}
          headingRef={headingRef}
          reduceMotion={!!reduceMotion}
          onAgain={handlePlayAgain}
          onHome={handleGoHome}
        />
      ) : (
      <>
      {/* Game-color header band: name, count-up score, grade + message, art.
          It takes the screen's spare height (flex-1), so on a tall phone the
          band grows and the score sits on its bottom edge, right above the
          records and the buttons, instead of a gap opening between them.
          On tall screens that spare height holds the game's art drawn large
          (as on the ready screen); on short ones the art stays small in the
          top-right corner. */}
      <header
        className="relative flex flex-1 flex-col overflow-hidden px-5 pt-6 pb-7 text-ink"
        style={{ backgroundColor: bandColor }}
      >
        {gameId && (
          <GameArt gameId={gameId} size={140} className="absolute top-0 right-0 [@media(min-height:780px)]:hidden" />
        )}

        <span className="relative text-xs font-extrabold">{playInfo}</span>
        <h1 ref={headingRef} tabIndex={-1} className="relative mt-1 text-[28px] leading-[1.15]">
          {baseGameName}
        </h1>

        {gameId && (
          <div className="relative hidden flex-1 items-center justify-end pt-4 [@media(min-height:780px)]:flex">
            <GameArt gameId={gameId} size={220} />
          </div>
        )}

        {/* The count-up is visual only; screen readers get the final score once */}
        <div aria-hidden="true" className="relative mt-auto flex items-baseline gap-1 pt-3 font-display tabular-nums">
          <div className="text-[64px] leading-none">{reduceMotion ? targetScore : displayScore}</div>
          <div className="text-2xl leading-none">점</div>
        </div>
        <p className="sr-only">최종 점수 {currentResult.score}점</p>

        <div className="relative mt-5 flex items-center gap-4">
          <motion.div
            initial={reduceMotion ? false : { scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 1.8, type: 'spring', bounce: 0.6 }}
            className="flex h-16 w-16 shrink-0 items-center justify-center bg-ink font-display text-[36px] leading-none text-on-dark"
          >
            <span className="sr-only">등급 </span>
            {grade}
          </motion.div>
          <motion.div
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="min-w-0"
          >
            <div className="font-display text-[22px] leading-tight">{message}</div>
            <p className="mt-0.5 text-sm font-extrabold">{subMessage}</p>
          </motion.div>
        </div>
      </header>

      {/* Record blocks 2×2 */}
      <motion.dl
        aria-label="이번 게임 기록"
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="grid grid-cols-2 gap-2 px-5 pt-5"
      >
        <StatBlock label="정답" parts={[[currentResult.correctCount, '개']]} className="bg-block-green" />
        <StatBlock label="오답" parts={[[currentResult.wrongCount, '개']]} className="bg-block-red" />
        <StatBlock label="최고 콤보" parts={[[currentResult.maxCombo, '연속']]} className="bg-block-yellow" />
        <StatBlock label="걸린 시간" parts={durationParts(currentResult.timeSpent)} className="bg-block-sky" />
      </motion.dl>

      {/* Actions right under the records, at the bottom of the screen */}
      <div className="flex flex-col gap-2 px-5 pt-5 pb-[calc(20px+env(safe-area-inset-bottom))]">
        <Button onClick={handlePlayAgain} fullWidth size="lg" variant="primary" icon={<PlayIcon size={24} />}>
          다시 하기
        </Button>
        <Button onClick={handleGoHome} fullWidth size="lg" variant="surface" icon={<HomeIcon size={24} />}>
          홈으로
        </Button>
      </div>
      </>
      )}

      {/* Badge Modal */}
      <AnimatePresence>
        {showBadgeModal && earnedBadgeDetails.length > 0 && (
          <ResultModal
            title="축하해요!"
            description="새 배지를 획득했어요!"
            confirmLabel="확인"
            onClose={closeBadgeModal}
            fallbackFocusRef={headingRef}
          >
            {earnedBadgeDetails.map((badge, index) => badge && (
              <motion.li
                key={badge.id}
                initial={reduceMotion ? false : { x: -24, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ delay: index * 0.15 }}
                className="flex items-center gap-3 bg-block-yellow p-4 text-ink"
              >
                <motion.div
                  className="text-4xl leading-none"
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ duration: 1, repeat: 2, delay: index * 0.2 }}
                  aria-hidden="true"
                >
                  {badge.icon}
                </motion.div>
                <div className="min-w-0 text-left">
                  <div className="font-display text-xl leading-tight">{badge.name}</div>
                  <div className="text-sm font-bold">{badge.description}</div>
                </div>
              </motion.li>
            ))}
          </ResultModal>
        )}
      </AnimatePresence>

      {/* Achievement Modal */}
      <AnimatePresence>
        {showAchievementModal && newAchievements.length > 0 && (
          <ResultModal
            title="도전 과제 달성!"
            description="새로운 도전 과제를 달성했어요!"
            confirmLabel="멋져요!"
            onClose={closeAchievementModal}
            fallbackFocusRef={headingRef}
          >
            {newAchievements.map((achievementId, index) => {
              const achievement = getAchievement(achievementId);
              if (!achievement) return null;

              return (
                <motion.li
                  key={achievement.id}
                  initial={reduceMotion ? false : { x: -24, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: index * 0.15 }}
                  className={`flex items-center gap-3 p-4 text-ink ${RARITY_BLOCK[achievement.rarity]}`}
                >
                  <motion.div
                    className="text-4xl leading-none"
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 1, repeat: 2, delay: index * 0.2 }}
                    aria-hidden="true"
                  >
                    {achievement.icon}
                  </motion.div>
                  <div className="min-w-0 flex-1 text-left">
                    <div className="font-display text-xl leading-tight">{achievement.title}</div>
                    <div className="text-sm font-bold">{achievement.description}</div>
                  </div>
                  <div className="shrink-0 bg-ink px-2 py-1 text-xs font-extrabold text-on-dark">
                    {RARITY_LABELS[achievement.rarity]}
                  </div>
                </motion.li>
              );
            })}
          </ResultModal>
        )}
      </AnimatePresence>
    </div>
  );
}
