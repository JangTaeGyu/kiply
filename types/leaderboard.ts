import { Difficulty, GameMode } from './game';

export interface LeaderboardEntry {
  id: string;
  playerName: string;
  /**
   * Profile that set this score. The leaderboard itself stays shared across
   * profiles — this only lets a deleted profile's scores be cleaned up.
   * Absent on entries recorded before profile scoping existed.
   */
  profileId?: string;
  gameId: string;
  score: number;
  date: number;
  maxCombo: number;
  difficulty?: Difficulty;
  gameMode?: GameMode;
  correctCount?: number;
  wrongCount?: number;
}

export interface LeaderboardFilter {
  gameId: string | 'all';
  timeRange: 'all' | 'day' | 'week' | 'month';
  difficulty?: Difficulty | 'all';
  gameMode?: GameMode | 'all';
}
