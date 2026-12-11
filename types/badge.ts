import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  condition: string;
  unlockedAt?: number;
}

export interface PlayerStats {
  totalGamesPlayed: number;
  totalScore: number;
  highestScore: number;
  maxCombo: number;
  gamesPlayed: Record<string, number>;
  consecutiveCorrect: number;
  badges: string[];
}

const CLASSIC_BADGES: Badge[] = [
  {
    id: 'first-step',
    name: '첫 걸음',
    description: '첫 게임을 완료했어요!',
    icon: '🌟',
    condition: 'totalGamesPlayed >= 1',
  },
  {
    id: 'combo-king',
    name: '연속왕',
    description: '10연속 정답을 달성했어요!',
    icon: '🔥',
    condition: 'maxCombo >= 10',
  },
  {
    id: 'genius',
    name: '천재',
    description: '100점 이상 획득했어요!',
    icon: '🧠',
    condition: 'highestScore >= 100',
  },
  {
    id: 'master',
    name: '마스터',
    description: '모든 게임을 플레이했어요!',
    icon: '👑',
    condition: 'allGamesPlayed',
  },
  {
    id: 'math-lover',
    name: '수학 달인',
    description: '숫자 팡팡을 5번 플레이했어요!',
    icon: '🧮',
    condition: 'gamesPlayed.math-pop >= 5',
  },
  {
    id: 'memory-master',
    name: '기억력 마스터',
    description: '짝꿍 찾기를 5번 플레이했어요!',
    icon: '🃏',
    condition: 'gamesPlayed.memory-match >= 5',
  },
  {
    id: 'word-wizard',
    name: '단어 마법사',
    description: '단어 퍼즐을 5번 플레이했어요!',
    icon: '🔤',
    condition: 'gamesPlayed.word-hunt >= 5',
  },
  {
    id: 'color-expert',
    name: '색깔 전문가',
    description: '색깔 터치를 5번 플레이했어요!',
    icon: '🎨',
    condition: 'gamesPlayed.color-touch >= 5',
  },
  {
    id: 'score-hunter',
    name: '점수 사냥꾼',
    description: '총 1000점을 획득했어요!',
    icon: '🎯',
    condition: 'totalScore >= 1000',
  },
  {
    id: 'dedicated',
    name: '열정 만점',
    description: '게임을 20번 플레이했어요!',
    icon: '💪',
    condition: 'totalGamesPlayed >= 20',
  },
  {
    id: 'shape-expert',
    name: '도형 박사',
    description: '도형 맞추기를 5번 플레이했어요!',
    icon: '🔷',
    condition: 'gamesPlayed.shape-match >= 5',
  },
  {
    id: 'mole-hunter',
    name: '두더지 헌터',
    description: '두더지 암산을 5번 플레이했어요!',
    icon: '🐹',
    condition: 'gamesPlayed.mole-math >= 5',
  },
  {
    id: 'sequence-master',
    name: '순서 마스터',
    description: '순서 맞추기를 5번 플레이했어요!',
    icon: '🧩',
    condition: 'gamesPlayed.sequence >= 5',
  },
];

/**
 * Creativity mode (docs/planning/creative-mode.html §6), counted from the
 * creative store by playerStore.checkBadges(). Part of BADGES only in builds
 * with the release flag, so badge lists and counts stay as before without it.
 */
const CREATIVE_BADGES: Badge[] = [
  {
    id: 'idea-bank',
    name: '아이디어 뱅크',
    description: '아이디어를 50개 모았어요!',
    icon: '💡',
    condition: 'creative ideas >= 50',
  },
  {
    id: 'new-thinker',
    name: '새로운 생각',
    description: '한 판에서 새 아이디어를 5개 찾았어요!',
    icon: '🌱',
    condition: 'new ideas in one round >= 5, the profile having had ideas in that game before the round',
  },
  {
    id: 'little-painter',
    name: '꼬마 화가',
    description: '그림 작품을 5개 만들었어요!',
    icon: '🖌️',
    condition: 'artworks >= 5',
  },
  {
    id: 'little-composer',
    name: '꼬마 작곡가',
    description: '나만의 리듬을 5개 만들었어요!',
    icon: '🎵',
    condition: 'rhythms >= 5',
  },
];

/** Every badge this build can award: 13, or 17 with creativity mode */
export const BADGES: Badge[] = CREATIVE_MODE_RELEASED ? [...CLASSIC_BADGES, ...CREATIVE_BADGES] : CLASSIC_BADGES;

/**
 * Goals of the creative badges. Ideas are the unique accepted ideas of every
 * creative game together; works are the saved artworks / rhythms a profile
 * has now (the store keeps the newest 30 / 20).
 */
export const CREATIVE_BADGE_GOALS = {
  ideas: 50,
  newIdeasInRound: 5,
  artworks: 5,
  rhythms: 5,
} as const;

export const ALL_GAME_IDS = [
  'math-pop',
  'memory-match',
  'word-hunt',
  'color-touch',
  'mole-math',
  'sequence',
  'shape-match',
];
