export interface GameHistoryEntry {
  id: string;
  /** Profile that played this game. See lib/profileScope.ts. */
  profileId: string;
  gameId: string;
  score: number;
  maxCombo: number;
  correctCount: number;
  wrongCount: number;
  timeSpent: number;
  date: number;
  difficulty?: string;
  /**
   * 'creative' for a creativity-mode round: `score` is then its idea count
   * and the score views (progress, weekly score) leave it out. Unset for the
   * classic games, including every entry saved before creativity mode.
   */
  kind?: 'creative';
  /** Creative rounds only: what the round made, for the report's creativity section. */
  creative?: CreativeHistoryDetail;
}

export interface CreativeHistoryDetail {
  /** Ideas this profile had never made before */
  newIdeas: number;
  /** Number of different methods used */
  methods: number;
  /** Labels of the methods used ("두 마리", "덧셈") */
  methodLabels?: string[];
  /** Saved artwork or rhythm id (making games) */
  savedId?: string;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  gamesPlayed: number;
  totalScore: number;
  totalTime: number;
}

export interface GameProgress {
  gameId: string;
  totalGames: number;
  averageScore: number;
  bestScore: number;
  recentScores: number[];
  trend: 'up' | 'down' | 'stable';
}

export interface LearningInsight {
  id: string;
  type: 'achievement' | 'improvement' | 'suggestion';
  title: string;
  description: string;
  icon: string;
}
