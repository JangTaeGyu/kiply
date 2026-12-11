export interface GameResult {
  gameName: string;
  score: number;
  maxCombo: number;
  correctCount: number;
  wrongCount: number;
  timeSpent: number;
  difficulty?: Difficulty;
  gameMode?: GameMode;
}

export interface GameConfig {
  id: string;
  name: string;
  nameKo: string;
  description: string;
  icon: string;
  iconImage: string;
  /** Block color hex — same value as the --game-<id> token (spec §2.3).
   *  Components should paint with var(--game-<id>); this literal is for
   *  places without CSS variables (OG images, canvas). */
  color: string;
  /** Short skill label shown on the home band and ready screen, e.g. 덧셈 뺄셈 */
  category: string;
  path: string;
}

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface DifficultyConfig {
  label: string;
  stars: number;
  description: string;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyConfig> = {
  easy: { label: '쉬움', stars: 1, description: '처음 시작하기 좋아요' },
  medium: { label: '보통', stars: 2, description: '조금 더 도전해봐요' },
  hard: { label: '어려움', stars: 3, description: '실력을 뽐내봐요' },
};

// Game Modes
export type GameMode = 'classic' | 'timeAttack' | 'endless' | 'stage';

export interface GameModeConfig {
  label: string;
  icon: string;
  description: string;
  /** CSS color: a block token, e.g. var(--block-green) (spec §2.5) */
  color: string;
}

export const GAME_MODES: Record<GameMode, GameModeConfig> = {
  classic: {
    label: '클래식',
    icon: '🎮',
    description: '라이프 3개로 플레이해요',
    color: 'var(--block-green)',
  },
  timeAttack: {
    label: '타임어택',
    icon: '⏱️',
    description: '60초 안에 최대 점수 도전!',
    color: 'var(--block-pink)',
  },
  endless: {
    label: '무한 모드',
    icon: '♾️',
    description: '끝없이 도전해요',
    color: 'var(--block-lavender)',
  },
  stage: {
    label: '스테이지',
    icon: '🏆',
    description: '10문제씩 클리어해요',
    color: 'var(--block-yellow)',
  },
};

export const GAMES: GameConfig[] = [
  {
    id: 'math-pop',
    name: 'Math Pop',
    nameKo: '숫자 팡팡',
    description: '풍선을 터뜨려 정답을 맞춰봐요!',
    icon: '🧮',
    iconImage: '/images/games/math-pop.svg',
    color: '#12B5A5',
    category: '덧셈 뺄셈',
    path: '/games/math-pop',
  },
  {
    id: 'memory-match',
    name: 'Memory Match',
    nameKo: '짝꿍 찾기',
    description: '같은 그림을 찾아봐요!',
    icon: '🃏',
    iconImage: '/images/games/memory-match.svg',
    color: '#B9A4FF',
    category: '기억력',
    path: '/games/memory-match',
  },
  {
    id: 'word-hunt',
    name: 'Word Hunt',
    nameKo: '단어 퍼즐',
    description: '글자를 모아 단어를 완성해요!',
    icon: '🔤',
    iconImage: '/images/games/word-hunt.svg',
    color: '#3DD47A',
    category: '어휘력',
    path: '/games/word-hunt',
  },
  {
    id: 'color-touch',
    name: 'Color Touch',
    nameKo: '색깔 터치',
    description: '지시한 색깔을 빠르게 터치해요!',
    icon: '🎨',
    iconImage: '/images/games/color-touch.svg',
    color: '#4CC3FF',
    category: '집중력',
    path: '/games/color-touch',
  },
  {
    id: 'mole-math',
    name: 'Mole Math',
    nameKo: '두더지 암산',
    description: '정답 두더지를 잡아요!',
    icon: '🐹',
    iconImage: '/images/games/mole-math.svg',
    color: '#FF8A3D',
    category: '암산',
    path: '/games/mole-math',
  },
  {
    id: 'sequence',
    name: 'Sequence',
    nameKo: '순서 맞추기',
    description: '패턴을 기억하고 따라해요!',
    icon: '🧩',
    iconImage: '/images/games/sequence.svg',
    color: '#FFC83D',
    category: '패턴 기억',
    path: '/games/sequence',
  },
  {
    id: 'shape-match',
    name: 'Shape Match',
    nameKo: '도형 맞추기',
    description: '같은 도형을 찾아봐요!',
    icon: '🔷',
    iconImage: '/images/games/shape-match.svg',
    color: '#7FB2FF',
    category: '공간 지각력',
    path: '/games/shape-match',
  },
];
