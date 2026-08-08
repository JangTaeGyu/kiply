import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { LeaderboardEntry, LeaderboardFilter } from '@/types/leaderboard';
import { getActiveProfileId } from '@/lib/profileScope';

/**
 * The leaderboard is deliberately shared across profiles — siblings compare
 * scores here. Entries carry a profileId only so a deleted profile's scores can
 * be removed with it.
 */
interface LeaderboardState {
  entries: LeaderboardEntry[];
  addEntry: (entry: Omit<LeaderboardEntry, 'id' | 'date' | 'profileId'>) => void;
  getFilteredEntries: (filter: LeaderboardFilter) => LeaderboardEntry[];
  getTopEntries: (gameId: string | 'all', limit?: number) => LeaderboardEntry[];
  getPlayerRank: (playerName: string, gameId: string | 'all') => number | null;
  clearEntries: () => void;
  clearProfile: (profileId: string) => void;
  transferProfile: (from: string, to: string, playerName: string) => void;
}

export const useLeaderboardStore = create<LeaderboardState>()(
  persist(
    (set, get) => ({
      entries: [],

      addEntry: (entry) => {
        const newEntry: LeaderboardEntry = {
          ...entry,
          id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          profileId: getActiveProfileId(),
          date: Date.now(),
        };

        set((state) => ({
          entries: [...state.entries, newEntry],
        }));
      },

      getFilteredEntries: (filter) => {
        const { entries } = get();
        let filtered = [...entries];

        // Filter by game
        if (filter.gameId !== 'all') {
          filtered = filtered.filter((e) => e.gameId === filter.gameId);
        }

        // Filter by difficulty
        if (filter.difficulty && filter.difficulty !== 'all') {
          filtered = filtered.filter((e) => e.difficulty === filter.difficulty);
        }

        // Filter by game mode
        if (filter.gameMode && filter.gameMode !== 'all') {
          filtered = filtered.filter((e) => e.gameMode === filter.gameMode);
        }

        // Filter by time range
        const now = Date.now();
        if (filter.timeRange === 'day') {
          const dayAgo = now - 24 * 60 * 60 * 1000;
          filtered = filtered.filter((e) => e.date >= dayAgo);
        } else if (filter.timeRange === 'week') {
          const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
          filtered = filtered.filter((e) => e.date >= weekAgo);
        } else if (filter.timeRange === 'month') {
          const monthAgo = now - 30 * 24 * 60 * 60 * 1000;
          filtered = filtered.filter((e) => e.date >= monthAgo);
        }

        // Sort by score descending
        return filtered.sort((a, b) => b.score - a.score);
      },

      getTopEntries: (gameId, limit = 10) => {
        const { getFilteredEntries } = get();
        return getFilteredEntries({ gameId, timeRange: 'all' }).slice(0, limit);
      },

      getPlayerRank: (playerName, gameId) => {
        const { getFilteredEntries } = get();
        const entries = getFilteredEntries({ gameId, timeRange: 'all' });

        // Get best score per player
        const playerBests = new Map<string, number>();
        entries.forEach((e) => {
          const current = playerBests.get(e.playerName) || 0;
          if (e.score > current) {
            playerBests.set(e.playerName, e.score);
          }
        });

        // Sort players by their best score
        const sortedPlayers = Array.from(playerBests.entries())
          .sort((a, b) => b[1] - a[1]);

        const rank = sortedPlayers.findIndex(([name]) => name === playerName);
        return rank >= 0 ? rank + 1 : null;
      },

      clearEntries: () => {
        set({ entries: [] });
      },

      clearProfile: (profileId: string) => {
        set((state) => ({
          entries: state.entries.filter((e) => e.profileId !== profileId),
        }));
      },

      // Also relabels playerName, since leaderboard rows are shown by name and
      // the transferred scores were recorded before the profile had one.
      transferProfile: (from: string, to: string, playerName: string) => {
        if (from === to) return;
        set((state) => ({
          entries: state.entries.map((e) =>
            e.profileId === from ? { ...e, profileId: to, playerName } : e
          ),
        }));
      },
    }),
    {
      name: 'kiply-leaderboard',
    }
  )
);
