import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';
import { getActiveProfileId } from '@/lib/profileScope';
import {
  Artwork,
  CREATIVE_LIMITS,
  CreativeGameId,
  Rhythm,
} from '@/types/creative';

/**
 * Creativity mode data, per profile (docs/planning/creative-mode.html §6).
 *
 * - enabled: the home-screen toggle. Per profile, so siblings can differ.
 * - ideas: normalized keys of every idea a profile has had accepted, per game.
 *   Used to tell "새 아이디어" (never made before by this profile) apart.
 * - artworks / rhythms: saved works of the making games.
 */
export interface CreativeProfile {
  enabled: boolean;
  ideas: Partial<Record<CreativeGameId, string[]>>;
  artworks: Artwork[];
  rhythms: Rhythm[];
}

interface CreativeState {
  /** Data keyed by profile id. Never mutate — replace the bucket. */
  byProfile: Record<string, CreativeProfile>;
  _hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;

  getProfile: (profileId?: string) => CreativeProfile;
  setEnabled: (enabled: boolean) => void;
  /**
   * Record accepted idea keys for a game. Returns the keys this profile had
   * never recorded before (in the order given). Keys already known are kept
   * where they were; the list is capped at CREATIVE_LIMITS.ideasPerGame,
   * dropping the oldest first.
   */
  recordIdeas: (gameId: CreativeGameId, keys: string[]) => string[];
  /** Keys this profile already has for a game (for live "새" tags during a round). */
  knownIdeas: (gameId: CreativeGameId, profileId?: string) => string[];
  addArtwork: (artwork: Omit<Artwork, 'id' | 'createdAt'>) => Artwork;
  removeArtwork: (id: string) => void;
  addRhythm: (steps: number[]) => Rhythm;
  removeRhythm: (id: string) => void;
  clearProfile: (profileId: string) => void;
  transferProfile: (from: string, to: string) => void;
}

/** Stable fallback for profiles with no creative data yet (selectors must not get a new object per render). */
const EMPTY_PROFILE: CreativeProfile = {
  enabled: false,
  ideas: {},
  artworks: [],
  rhythms: [],
};

const EMPTY_KEYS: string[] = [];

const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const useCreativeStore = create<CreativeState>()(
  persist(
    (set, get) => {
      const update = (profileId: string, fn: (p: CreativeProfile) => CreativeProfile) =>
        set((state) => ({
          byProfile: {
            ...state.byProfile,
            [profileId]: fn(state.byProfile[profileId] ?? EMPTY_PROFILE),
          },
        }));

      return {
        byProfile: {},
        _hasHydrated: false,
        setHasHydrated: (state) => set({ _hasHydrated: state }),

        getProfile: (profileId) => get().byProfile[profileId ?? getActiveProfileId()] ?? EMPTY_PROFILE,

        setEnabled: (enabled) => update(getActiveProfileId(), (p) => ({ ...p, enabled })),

        knownIdeas: (gameId, profileId) =>
          get().getProfile(profileId).ideas[gameId] ?? EMPTY_KEYS,

        recordIdeas: (gameId, keys) => {
          const profileId = getActiveProfileId();
          const known = new Set(get().getProfile(profileId).ideas[gameId] ?? []);
          const fresh: string[] = [];
          for (const key of keys) {
            if (!known.has(key) && !fresh.includes(key)) fresh.push(key);
          }
          if (fresh.length === 0) return fresh;
          update(profileId, (p) => {
            const list = [...(p.ideas[gameId] ?? []), ...fresh];
            const capped = list.slice(Math.max(0, list.length - CREATIVE_LIMITS.ideasPerGame));
            return { ...p, ideas: { ...p.ideas, [gameId]: capped } };
          });
          return fresh;
        },

        addArtwork: (artwork) => {
          const saved: Artwork = { ...artwork, id: newId(), createdAt: Date.now() };
          update(getActiveProfileId(), (p) => {
            const list = [...p.artworks, saved];
            return { ...p, artworks: list.slice(Math.max(0, list.length - CREATIVE_LIMITS.artworks)) };
          });
          return saved;
        },

        removeArtwork: (id) =>
          update(getActiveProfileId(), (p) => ({ ...p, artworks: p.artworks.filter((a) => a.id !== id) })),

        addRhythm: (steps) => {
          const saved: Rhythm = { id: newId(), createdAt: Date.now(), steps: [...steps] };
          update(getActiveProfileId(), (p) => {
            const list = [...p.rhythms, saved];
            return { ...p, rhythms: list.slice(Math.max(0, list.length - CREATIVE_LIMITS.rhythms)) };
          });
          return saved;
        },

        removeRhythm: (id) =>
          update(getActiveProfileId(), (p) => ({ ...p, rhythms: p.rhythms.filter((r) => r.id !== id) })),

        clearProfile: (profileId) =>
          set((state) => {
            if (!state.byProfile[profileId]) return state;
            const next = { ...state.byProfile };
            delete next[profileId];
            return { byProfile: next };
          }),

        // Same rule as the other stores: no-op when the target already has data.
        transferProfile: (from, to) =>
          set((state) => {
            const source = state.byProfile[from];
            if (!source || from === to || state.byProfile[to]) return state;
            const next = { ...state.byProfile, [to]: source };
            delete next[from];
            return { byProfile: next };
          }),
      };
    },
    {
      name: 'kiply-creative',
      version: 1,
      // _hasHydrated is runtime-only.
      partialize: (state) => ({ byProfile: state.byProfile }),
      // Without the release flag the module still loads on most pages (the
      // @/hooks barrel re-exports useCreativeSession), and hydrating would
      // write an empty kiply-creative key. Nothing creative renders then.
      skipHydration: !CREATIVE_MODE_RELEASED,
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
