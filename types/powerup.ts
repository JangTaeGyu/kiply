// Shared power-up catalogue.
//
// math-pop spawns power-ups as extra balloons, which only works for a game with
// falling objects. Every other game earns them from combos and keeps them in a
// tray until the child taps one, so a game only has to say what a power-up does
// — never how it appears.

export type PowerUpId =
  | 'freeze'  // pause the countdown / hold the board still
  | 'bomb'    // clear the wrong answers from the board
  | 'heart'   // one more life
  | 'double'  // double points for a short while
  | 'peek'    // reveal the board briefly
  | 'hint'    // solve one step
  | 'skip';   // move to the next question for free

export interface PowerUpConfig {
  id: PowerUpId;
  icon: string;
  label: string;
  description: string;
  color: string;
  glowColor: string;
  /** Seconds the effect lasts. Omit for instant power-ups. */
  duration?: number;
}

export const POWER_UPS: Record<PowerUpId, PowerUpConfig> = {
  freeze: {
    id: 'freeze',
    icon: '❄️',
    label: '얼리기',
    description: '잠깐 시간이 멈춰요',
    color: '#00BFFF',
    glowColor: 'rgba(0, 191, 255, 0.5)',
    duration: 5,
  },
  bomb: {
    id: 'bomb',
    icon: '💣',
    label: '폭탄',
    description: '오답을 없애줘요',
    color: '#FF4500',
    glowColor: 'rgba(255, 69, 0, 0.5)',
  },
  heart: {
    id: 'heart',
    icon: '💖',
    label: '하트',
    description: '라이프가 하나 늘어요',
    color: '#FF69B4',
    glowColor: 'rgba(255, 105, 180, 0.5)',
  },
  double: {
    id: 'double',
    icon: '⭐',
    label: '2배 점수',
    description: '점수를 두 배로 받아요',
    color: '#FFD700',
    glowColor: 'rgba(255, 215, 0, 0.5)',
    duration: 8,
  },
  peek: {
    id: 'peek',
    icon: '👀',
    label: '미리보기',
    // Wording stays generic: memory-match reveals the board, sequence replays
    // the pattern
    description: '잠깐 다시 보여줘요',
    color: '#8B5CF6',
    glowColor: 'rgba(139, 92, 246, 0.5)',
    duration: 2,
  },
  hint: {
    id: 'hint',
    icon: '💡',
    label: '힌트',
    description: '하나를 알려줘요',
    color: '#FBBF24',
    glowColor: 'rgba(251, 191, 36, 0.5)',
  },
  skip: {
    id: 'skip',
    icon: '⏭️',
    label: '건너뛰기',
    description: '이 문제를 넘겨요',
    color: '#34D399',
    glowColor: 'rgba(52, 211, 153, 0.5)',
  },
};

/** Which power-ups each game can drop. Order is only cosmetic. */
export const GAME_POWER_UPS: Record<string, PowerUpId[]> = {
  'mole-math': ['freeze', 'bomb', 'heart'],
  'memory-match': ['peek', 'hint'],
  'color-touch': ['freeze', 'double'],
  'shape-match': ['skip', 'double'],
  'word-hunt': ['hint', 'skip'],
  sequence: ['peek', 'heart'],
};

export const getGamePowerUps = (gameId: string): PowerUpId[] =>
  GAME_POWER_UPS[gameId] ?? [];
