import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { PlayerStats, BADGES, ALL_GAME_IDS, Badge, CREATIVE_BADGE_GOALS } from '@/types/badge';
import { GameResult } from '@/types/game';
import type { CreativeResultDetail } from '@/types/creative';
import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';
import { getActiveProfileId, readPersistedProfileId } from '@/lib/profileScope';
import { useCreativeStore } from '@/stores/creativeStore';

/**
 * gamesPlayed key of a creativity-mode game: 'create:mole-math'. Kept apart
 * from the classic keys ('mole-math'), which drive the per-game badges and the
 * master badge (ALL_GAME_IDS) — creative play never counts toward those.
 */
export const creativePlayKey = (gameId: string) => `create:${gameId}`;

/** The creative round being saved, for the badges judged on a single round ("새로운 생각") */
export type CreativeRound = Pick<CreativeResultDetail, 'newIdeas'>;

/**
 * "새로운 생각" counts a round only when this profile already had an idea
 * recorded for the game before it, so a first-ever round (where every idea
 * is new) does not unlock it. finish() records the round's ideas before
 * /result checks, so the ones from before are the recorded ones minus the
 * round's new ones (the 300-per-game cap drops only old ones, which leaves
 * that count above 0 anyway).
 */
function hadIdeasBefore(profileId: string, gameId: string, newIdeas: number): boolean {
  const ideas = useCreativeStore.getState().getProfile(profileId).ideas as Record<string, string[] | undefined>;
  return (ideas[gameId]?.length ?? 0) - newIdeas > 0;
}

/**
 * What the creative badges count, read from the creative store: the round's
 * ideas and works are recorded there by the game's finish(), before /result
 * saves the play, so a check from the result screen already sees them.
 * null without the release flag — there is no creative data then, and the
 * creative badges stay locked.
 */
function creativeTotals(profileId: string) {
  if (!CREATIVE_MODE_RELEASED) return null;
  const profile = useCreativeStore.getState().getProfile(profileId);
  return {
    ideas: Object.values(profile.ideas).reduce((sum, keys) => sum + (keys?.length ?? 0), 0),
    artworks: profile.artworks.length,
    rhythms: profile.rhythms.length,
  };
}

interface PlayerState {
  /** Stats keyed by profile id. Never mutate — replace the bucket. */
  byProfile: Record<string, PlayerStats>;
  getStats: (profileId?: string) => PlayerStats;
  addGameResult: (gameId: string, result: GameResult) => string[];
  /**
   * A creativity-mode round (docs/planning/creative-mode.html §6, decision 5):
   * +1 total play and +1 under creativePlayKey(gameId); score, combo and the
   * classic per-game count stay as they were. Returns newly earned badges,
   * the creative ones included (`round` is the result's creative detail).
   */
  addCreativePlay: (gameId: string, round?: CreativeRound) => string[];
  /**
   * Unlock every badge whose condition now holds; returns the new ones.
   * `round` and its game id are only passed for a creative round (addCreativePlay).
   */
  checkBadges: (round?: CreativeRound, creativeGameId?: string) => string[];
  getUnlockedBadges: () => Badge[];
  getLockedBadges: () => Badge[];
  resetStats: () => void;
  clearProfile: (profileId: string) => void;
  transferProfile: (from: string, to: string) => void;
}

/**
 * Shared fallback for profiles with no stats yet. Must be a stable reference so
 * selectors reading a missing bucket don't produce a new snapshot every render.
 */
const EMPTY_STATS: PlayerStats = {
  totalGamesPlayed: 0,
  totalScore: 0,
  highestScore: 0,
  maxCombo: 0,
  gamesPlayed: {},
  consecutiveCorrect: 0,
  badges: [],
};

export const usePlayerStore = create<PlayerState>()(
  persist(
    (set, get) => ({
      byProfile: {},

      getStats: (profileId) => {
        const key = profileId ?? getActiveProfileId();
        return get().byProfile[key] ?? EMPTY_STATS;
      },

      addGameResult: (gameId: string, result: GameResult) => {
        const profileId = getActiveProfileId();

        set((state) => {
          const stats = state.byProfile[profileId] ?? EMPTY_STATS;

          const updated: PlayerStats = {
            ...stats,
            totalGamesPlayed: stats.totalGamesPlayed + 1,
            totalScore: stats.totalScore + result.score,
            highestScore: Math.max(stats.highestScore, result.score),
            maxCombo: Math.max(stats.maxCombo, result.maxCombo),
            gamesPlayed: {
              ...stats.gamesPlayed,
              [gameId]: (stats.gamesPlayed[gameId] || 0) + 1,
            },
            consecutiveCorrect: Math.max(stats.consecutiveCorrect, result.maxCombo),
          };

          return { byProfile: { ...state.byProfile, [profileId]: updated } };
        });

        // Check for new badges
        return get().checkBadges();
      },

      addCreativePlay: (gameId: string, round?: CreativeRound) => {
        const profileId = getActiveProfileId();
        const key = creativePlayKey(gameId);

        set((state) => {
          const stats = state.byProfile[profileId] ?? EMPTY_STATS;
          const updated: PlayerStats = {
            ...stats,
            totalGamesPlayed: stats.totalGamesPlayed + 1,
            gamesPlayed: { ...stats.gamesPlayed, [key]: (stats.gamesPlayed[key] || 0) + 1 },
          };
          return { byProfile: { ...state.byProfile, [profileId]: updated } };
        });

        return get().checkBadges(round, gameId);
      },

      checkBadges: (round?: CreativeRound, creativeGameId?: string) => {
        const profileId = getActiveProfileId();
        const stats = get().getStats(profileId);
        const creative = creativeTotals(profileId);
        const newBadges: string[] = [];

        BADGES.forEach((badge) => {
          if (stats.badges.includes(badge.id)) return;

          let unlocked = false;

          switch (badge.id) {
            case 'first-step':
              unlocked = stats.totalGamesPlayed >= 1;
              break;
            case 'combo-king':
              unlocked = stats.maxCombo >= 10;
              break;
            case 'genius':
              unlocked = stats.highestScore >= 100;
              break;
            case 'master':
              unlocked = ALL_GAME_IDS.every((id) => (stats.gamesPlayed[id] || 0) >= 1);
              break;
            case 'math-lover':
              unlocked = (stats.gamesPlayed['math-pop'] || 0) >= 5;
              break;
            case 'memory-master':
              unlocked = (stats.gamesPlayed['memory-match'] || 0) >= 5;
              break;
            case 'word-wizard':
              unlocked = (stats.gamesPlayed['word-hunt'] || 0) >= 5;
              break;
            case 'color-expert':
              unlocked = (stats.gamesPlayed['color-touch'] || 0) >= 5;
              break;
            case 'score-hunter':
              unlocked = stats.totalScore >= 1000;
              break;
            case 'dedicated':
              unlocked = stats.totalGamesPlayed >= 20;
              break;
            case 'shape-expert':
              unlocked = (stats.gamesPlayed['shape-match'] || 0) >= 5;
              break;
            case 'mole-hunter':
              unlocked = (stats.gamesPlayed['mole-math'] || 0) >= 5;
              break;
            case 'sequence-master':
              unlocked = (stats.gamesPlayed['sequence'] || 0) >= 5;
              break;
            case 'idea-bank':
              unlocked = !!creative && creative.ideas >= CREATIVE_BADGE_GOALS.ideas;
              break;
            case 'new-thinker':
              unlocked =
                !!creative &&
                !!round &&
                !!creativeGameId &&
                round.newIdeas >= CREATIVE_BADGE_GOALS.newIdeasInRound &&
                hadIdeasBefore(profileId, creativeGameId, round.newIdeas);
              break;
            case 'little-painter':
              unlocked = !!creative && creative.artworks >= CREATIVE_BADGE_GOALS.artworks;
              break;
            case 'little-composer':
              unlocked = !!creative && creative.rhythms >= CREATIVE_BADGE_GOALS.rhythms;
              break;
          }

          if (unlocked) {
            newBadges.push(badge.id);
          }
        });

        if (newBadges.length > 0) {
          set((state) => {
            const current = state.byProfile[profileId] ?? EMPTY_STATS;
            return {
              byProfile: {
                ...state.byProfile,
                [profileId]: { ...current, badges: [...current.badges, ...newBadges] },
              },
            };
          });
        }

        return newBadges;
      },

      getUnlockedBadges: () => {
        const { badges } = get().getStats();
        return BADGES.filter((badge) => badges.includes(badge.id));
      },

      getLockedBadges: () => {
        const { badges } = get().getStats();
        return BADGES.filter((badge) => !badges.includes(badge.id));
      },

      resetStats: () => {
        get().clearProfile(getActiveProfileId());
      },

      clearProfile: (profileId: string) => {
        set((state) => {
          if (!(profileId in state.byProfile)) return state;
          const next = { ...state.byProfile };
          delete next[profileId];
          return { byProfile: next };
        });
      },

      // Hand a bucket over to another profile. No-op when the target already
      // has stats — merging two histories has no sensible answer.
      transferProfile: (from: string, to: string) => {
        set((state) => {
          const source = state.byProfile[from];
          if (!source || from === to || state.byProfile[to]) return state;

          const next = { ...state.byProfile, [to]: source };
          delete next[from];
          return { byProfile: next };
        });
      },
    }),
    {
      name: 'kiply-player-stats',
      version: 2,
      // v1 stored one flat set of stats shared by every profile. Hand it to
      // whichever profile was active when the app last ran.
      migrate: (persisted, version) => {
        if (version >= 2) return persisted as PlayerState;

        const legacy = persisted as Partial<PlayerStats> | undefined;
        if (!legacy || !legacy.totalGamesPlayed) return { byProfile: {} } as PlayerState;

        return {
          byProfile: {
            [readPersistedProfileId()]: { ...EMPTY_STATS, ...legacy },
          },
        } as PlayerState;
      },
    }
  )
);
