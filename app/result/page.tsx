'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui';
import { useGameStore } from '@/stores/gameStore';
import { usePlayerStore } from '@/stores/playerStore';
import { useLeaderboardStore } from '@/stores/leaderboardStore';
import { useReportStore } from '@/stores/reportStore';
import { useUserStore } from '@/stores/userStore';
import { useAchievementStore } from '@/stores/achievementStore';
import { BADGES } from '@/types/badge';
import { getAchievement, RARITY_COLORS, AchievementId } from '@/types/achievement';

const getResultMessage = (score: number): { message: string; emoji: string; subMessage: string } => {
  if (score >= 91) return {
    message: '와! 천재인걸?',
    subMessage: '완벽해!',
    emoji: '👑'
  };
  if (score >= 61) return {
    message: '대단해!',
    subMessage: '정말 잘하는구나!',
    emoji: '🎉'
  };
  if (score >= 31) return {
    message: '잘했어!',
    subMessage: '조금만 더 연습하자!',
    emoji: '🌟'
  };
  return {
    message: '좋은 시작이야!',
    subMessage: '다시 해볼까?',
    emoji: '💪'
  };
};

const getScoreGrade = (score: number): { grade: string; bg: string } => {
  if (score >= 91) return { grade: 'S', bg: 'var(--accent)' };
  if (score >= 71) return { grade: 'A', bg: 'var(--success)' };
  if (score >= 51) return { grade: 'B', bg: 'var(--secondary)' };
  if (score >= 31) return { grade: 'C', bg: 'var(--game-memory-match)' };
  return { grade: 'D', bg: 'var(--error)' };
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

// Confetti piece component
function ConfettiPiece({ delay, x }: { delay: number; x: number }) {
  const colors = ['#2DD4BF', '#38BDF8', '#FFB637', '#3ECF8E', '#A78BFA', '#FF6B6B'];
  const color = colors[Math.floor(Math.random() * colors.length)];

  return (
    <motion.div
      className="absolute w-3 h-3 rounded-sm"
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
        duration: 3 + Math.random() * 2,
        delay,
        ease: 'linear',
      }}
    />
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

  // Generate confetti pieces
  const confettiPieces = useMemo(() =>
    Array.from({ length: 50 }).map((_, i) => ({
      id: i,
      delay: Math.random() * 1,
      x: Math.random() * 100,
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

  const { message, emoji, subMessage } = getResultMessage(currentResult.score);
  const { grade, bg: gradeBg } = getScoreGrade(currentResult.score);
  const baseGameName = getBaseGameName(currentResult.gameName);
  const gameId = GAME_ID_MAP[baseGameName] || GAME_ID_MAP[currentResult.gameName] || '';
  const gameAccent = gameId ? `var(--game-${gameId})` : 'var(--primary)';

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

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 gap-5 relative overflow-hidden">
      {/* Confetti */}
      {showConfetti && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {confettiPieces.map((piece) => (
            <ConfettiPiece key={piece.id} delay={piece.delay} x={piece.x} />
          ))}
        </div>
      )}

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center gap-5 w-full max-w-sm">
        {/* Game Name Badge */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="chip-sticker flex items-center gap-1.5 px-4 py-1.5 text-sm font-bold text-ink rounded-[var(--radius-pill)]!"
        >
          <span>🎮</span>
          <span>{currentResult.gameName}</span>
        </motion.div>

        {/* Result Emoji with bounce */}
        <motion.div
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', bounce: 0.6, delay: 0.2 }}
          className="relative"
        >
          <div className="text-8xl">{emoji}</div>
        </motion.div>

        {/* Message */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="text-center"
        >
          <h1 className="text-3xl text-ink mb-1">{message}</h1>
          <p className="text-lg text-ink-soft">{subMessage}</p>
        </motion.div>

        {/* Score Card */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.6, type: 'spring' }}
          className="relative w-full"
        >
          <div
            className="bg-paper-raised p-6 flex flex-col items-center gap-2"
            style={{
              border: `2px solid ${gameAccent}`,
              borderRadius: 'var(--radius-card)',
              boxShadow: `0 5px 0 color-mix(in srgb, ${gameAccent} 55%, var(--ink))`,
            }}
          >
            <span className="text-ink-soft text-sm font-medium">최종 점수</span>
            <div className="flex items-baseline gap-2">
              <motion.span
                className="font-display text-[44px] leading-tight text-ink tabular-nums"
                key={displayScore}
              >
                {displayScore}
              </motion.span>
              <span className="text-2xl text-ink-soft mb-1">점</span>
            </div>

            {/* Grade Badge */}
            <motion.div
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 1.8, type: 'spring', bounce: 0.6 }}
              className="absolute -top-5 -right-3 w-16 h-16 flex items-center justify-center
                         font-display text-3xl text-ink border-2 border-ink"
              style={{
                background: gradeBg,
                borderRadius: 'var(--radius-btn)',
                boxShadow: 'var(--shadow-sticker)',
              }}
            >
              {grade}
            </motion.div>
          </div>
        </motion.div>

        {/* Stats Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="grid grid-cols-3 gap-3 w-full"
        >
          {[
            { value: currentResult.correctCount, label: '✓ 정답', delay: 1 },
            { value: currentResult.maxCombo, label: '🔥 콤보', delay: 1.1 },
            { value: `${currentResult.timeSpent}s`, label: '⏱️ 시간', delay: 1.2 },
          ].map((stat) => (
            <div key={stat.label} className="chip-sticker p-3 text-center">
              <motion.div
                className="font-display text-2xl text-ink tabular-nums"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: stat.delay, type: 'spring' }}
              >
                {stat.value}
              </motion.div>
              <div className="text-xs text-ink-soft font-medium">{stat.label}</div>
            </div>
          ))}
        </motion.div>

        {/* Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
          className="w-full space-y-3 mt-2"
        >
          <Button onClick={handlePlayAgain} fullWidth size="lg" variant="candy" icon="🔄">
            다시 하기
          </Button>
          <Button onClick={handleGoHome} variant="ghost" fullWidth icon="🏠">
            홈으로
          </Button>
        </motion.div>
      </div>

      {/* Badge Modal */}
      <AnimatePresence>
        {showBadgeModal && earnedBadgeDetails.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-6"
            onClick={() => setShowBadgeModal(false)}
          >
            <motion.div
              initial={{ scale: 0.5, opacity: 0, rotate: -10 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={{ type: 'spring', bounce: 0.4 }}
              className="sticker border-ink! shadow-[var(--shadow-lifted)]! p-6 max-w-sm w-full text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <motion.div
                className="text-6xl mb-3"
                animate={{ rotate: [0, -10, 10, 0], scale: [1, 1.1, 1] }}
                transition={{ duration: 0.5, repeat: 3 }}
              >
                🎊
              </motion.div>
              <h2 className="text-2xl text-ink mb-1">축하해요!</h2>
              <p className="text-ink-soft mb-4">새 배지를 획득했어요!</p>

              <div className="space-y-3">
                {earnedBadgeDetails.map((badge, index) => badge && (
                  <motion.div
                    key={badge.id}
                    initial={{ x: -30, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: index * 0.15 }}
                    className="chip-sticker flex items-center gap-3 p-4"
                  >
                    <motion.div
                      className="text-4xl"
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ duration: 1, repeat: 2, delay: index * 0.2 }}
                    >
                      {badge.icon}
                    </motion.div>
                    <div className="text-left">
                      <div className="font-bold text-ink">{badge.name}</div>
                      <div className="text-sm text-ink-soft">{badge.description}</div>
                    </div>
                  </motion.div>
                ))}
              </div>

              <Button onClick={() => setShowBadgeModal(false)} className="mt-5" fullWidth variant="candy">
                확인 ✨
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Achievement Modal */}
      <AnimatePresence>
        {showAchievementModal && newAchievements.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-6"
            onClick={() => {
              setShowAchievementModal(false);
              clearNewlyUnlocked();
            }}
          >
            <motion.div
              initial={{ scale: 0.5, opacity: 0, rotate: -10 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              exit={{ scale: 0.5, opacity: 0 }}
              transition={{ type: 'spring', bounce: 0.4 }}
              className="sticker border-accent! shadow-[var(--shadow-lifted)]! p-6 max-w-sm w-full text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <motion.div
                className="text-6xl mb-3"
                animate={{ rotate: [0, -10, 10, 0], scale: [1, 1.1, 1] }}
                transition={{ duration: 0.5, repeat: 3 }}
              >
                🏅
              </motion.div>
              <h2 className="text-2xl text-ink mb-1">도전 과제 달성!</h2>
              <p className="text-ink-soft mb-4">새로운 도전 과제를 달성했어요!</p>

              <div className="space-y-3">
                {newAchievements.map((achievementId, index) => {
                  const achievement = getAchievement(achievementId);
                  if (!achievement) return null;

                  return (
                    <motion.div
                      key={achievement.id}
                      initial={{ x: -30, opacity: 0 }}
                      animate={{ x: 0, opacity: 1 }}
                      transition={{ delay: index * 0.15 }}
                      className="flex items-center gap-3 rounded-2xl p-4 border-2"
                      style={{
                        backgroundColor: `${RARITY_COLORS[achievement.rarity]}15`,
                        borderColor: `${RARITY_COLORS[achievement.rarity]}50`,
                      }}
                    >
                      <motion.div
                        className="text-4xl"
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ duration: 1, repeat: 2, delay: index * 0.2 }}
                      >
                        {achievement.icon}
                      </motion.div>
                      <div className="text-left flex-1">
                        <div className="font-bold text-ink">{achievement.title}</div>
                        <div className="text-sm text-ink-soft">{achievement.description}</div>
                      </div>
                      <span
                        className="text-xs font-bold px-2 py-1 rounded-full text-white"
                        style={{ backgroundColor: RARITY_COLORS[achievement.rarity] }}
                      >
                        {achievement.rarity === 'common' ? '일반' :
                         achievement.rarity === 'rare' ? '희귀' :
                         achievement.rarity === 'epic' ? '영웅' : '전설'}
                      </span>
                    </motion.div>
                  );
                })}
              </div>

              <Button
                onClick={() => {
                  setShowAchievementModal(false);
                  clearNewlyUnlocked();
                }}
                className="mt-5"
                fullWidth
                variant="candy"
              >
                멋져요! 🏆
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
