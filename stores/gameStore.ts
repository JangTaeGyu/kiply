import { create } from 'zustand';
import { GameResult } from '@/types/game';

/** A game result as held by the store: stamped with an id when it is set. */
export type StoredGameResult = GameResult & { resultId: string };

interface GameState {
  currentResult: StoredGameResult | null;
  /**
   * Id of the last result the result page saved. Memory only, like the result
   * itself: it outlives a single mount of the result page, so revisiting
   * /result (browser back, StrictMode's double effects) cannot save twice.
   */
  savedResultId: string | null;
  setResult: (result: GameResult) => void;
  clearResult: () => void;
  /** Returns true exactly once per result id; later calls return false. */
  claimSave: (resultId: string) => boolean;
}

let resultSeq = 0;

// Not crypto.randomUUID(): it is missing outside secure contexts, e.g. when
// the dev server is opened from a phone over plain http on the LAN.
const nextResultId = () => `${Date.now().toString(36)}-${++resultSeq}`;

export const useGameStore = create<GameState>((set, get) => ({
  currentResult: null,
  savedResultId: null,
  setResult: (result) => set({ currentResult: { ...result, resultId: nextResultId() } }),
  clearResult: () => set({ currentResult: null }),
  claimSave: (resultId) => {
    if (get().savedResultId === resultId) return false;
    set({ savedResultId: resultId });
    return true;
  },
}));
