'use client';

import { Fragment, useEffect, useState, useMemo, useRef, useId, type ReactNode, type RefObject } from 'react';
import { motion, AnimatePresence, useReducedMotionConfig } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { GameArt } from '@/components/art';
import { CloseIcon, HomeIcon, PlayIcon } from '@/components/icons';
import { Button } from '@/components/ui';
import { useGameStore } from '@/stores/gameStore';
import { usePlayerStore } from '@/stores/playerStore';
import { useLeaderboardStore } from '@/stores/leaderboardStore';
import { useReportStore } from '@/stores/reportStore';
import { useUserStore } from '@/stores/userStore';
import { useAchievementStore } from '@/stores/achievementStore';
import { BADGES } from '@/types/badge';
import { getAchievement, RARITY_LABELS, Achievement, AchievementId } from '@/types/achievement';
import { DIFFICULTIES, GAME_MODES } from '@/types/game';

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
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const panel = panelRef.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const fallback = fallbackFocusRef.current;
    panel?.querySelector<HTMLElement>('[data-autofocus]')?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      // Two dialogs can be up at once: only the one holding focus reacts
      if (!panel || !panel.contains(document.activeElement)) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;

      const focusables = Array.from(panel.querySelectorAll<HTMLElement>('button:not(:disabled)'));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previous && previous !== document.body && previous.isConnected) previous.focus();
      else fallback?.focus();
    };
  }, [fallbackFocusRef]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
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
        initial={{ scale: 0.85, opacity: 0 }}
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

export default function ResultPage() {
  const router = useRouter();
  const currentResult = useGameStore((s) => s.currentResult);
  const clearResult = useGameStore((s) => s.clearResult);
  const claimSave = useGameStore((s) => s.claimSave);
  const { addGameResult } = usePlayerStore();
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
  }, [currentResult, claimSave, addGameResult, addEntry, addHistoryEntry, getCurrentProfile, checkAndUnlockAchievements, recordPlayDate]);

  // Score count-up and confetti. Kept apart from the save effect so that it
  // restarts after StrictMode's cleanup instead of being skipped by the save
  // guard, which left the score stuck at 0 in development.
  const resultId = currentResult?.resultId;
  const targetScore = currentResult?.score ?? 0;
  useEffect(() => {
    if (!resultId) return;

    const duration = 1500;
    const steps = 60;
    const increment = targetScore / steps;
    let step = 0;

    const timer = setInterval(() => {
      step++;
      setDisplayScore(Math.min(Math.round(increment * step), targetScore));
      if (step >= steps) clearInterval(timer);
    }, duration / steps);

    const confettiTimer = setTimeout(() => setShowConfetti(false), 4000);

    return () => {
      clearInterval(timer);
      clearTimeout(confettiTimer);
    };
  }, [resultId, targetScore]);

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

  const leaveTo = (path: string) => {
    isLeavingRef.current = true;
    router.push(path);
    clearResult();
  };

  const handlePlayAgain = () => {
    leaveTo(GAME_PATH_MAP[baseGameName] || '/');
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

      {/* Game-color header band: name, count-up score, grade + message, art.
          It takes the screen's spare height (flex-1), so on a tall phone the
          band grows and the score sits on its bottom edge, right above the
          records and the buttons, instead of a gap opening between them. */}
      <header
        className="relative flex flex-1 flex-col overflow-hidden px-5 pt-6 pb-7 text-ink"
        style={{ backgroundColor: bandColor }}
      >
        {gameId && <GameArt gameId={gameId} size={140} className="absolute top-0 right-0" />}

        <span className="relative text-xs font-extrabold">{playInfo}</span>
        <h1 ref={headingRef} tabIndex={-1} className="relative mt-1 text-[28px] leading-[1.15]">
          {baseGameName}
        </h1>

        {/* The count-up is visual only; screen readers get the final score once */}
        <div aria-hidden="true" className="relative mt-auto flex items-baseline gap-1 pt-3 font-display tabular-nums">
          <div className="text-[64px] leading-none">{displayScore}</div>
          <div className="text-2xl leading-none">점</div>
        </div>
        <p className="sr-only">최종 점수 {currentResult.score}점</p>

        <div className="relative mt-5 flex items-center gap-4">
          <motion.div
            initial={{ scale: 0, rotate: -30 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 1.8, type: 'spring', bounce: 0.6 }}
            className="flex h-16 w-16 shrink-0 items-center justify-center bg-ink font-display text-[36px] leading-none text-on-dark"
          >
            <span className="sr-only">등급 </span>
            {grade}
          </motion.div>
          <motion.div
            initial={{ opacity: 0 }}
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
        initial={{ opacity: 0, y: 12 }}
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
                initial={{ x: -24, opacity: 0 }}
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
                  initial={{ x: -24, opacity: 0 }}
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
