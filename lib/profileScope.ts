import { useUserStore } from '@/stores/userStore';

/**
 * Bucket used when no profile has been created yet. Play is allowed without a
 * profile, so that data still needs somewhere to live.
 */
export const DEFAULT_PROFILE_KEY = '__guest__';

/**
 * Resolve the profile that owns data written right now. Call this inside store
 * actions rather than capturing it at module scope — the active profile can
 * change at any time.
 */
export function getActiveProfileId(): string {
  return useUserStore.getState().currentProfileId ?? DEFAULT_PROFILE_KEY;
}

/**
 * Reactive version for components: re-renders when the user switches profiles.
 */
export function useActiveProfileId(): string {
  return useUserStore((state) => state.currentProfileId ?? DEFAULT_PROFILE_KEY);
}

/**
 * Read the persisted active profile straight from localStorage.
 *
 * Store migrations run while the store is being created, which can happen
 * before the userStore module has evaluated, so `getActiveProfileId()` is not
 * safe there. Migrations use this instead.
 */
export function readPersistedProfileId(): string {
  if (typeof window === 'undefined') return DEFAULT_PROFILE_KEY;

  try {
    const raw = window.localStorage.getItem('kiply-users');
    if (!raw) return DEFAULT_PROFILE_KEY;

    const parsed = JSON.parse(raw) as { state?: { currentProfileId?: string | null } };
    return parsed.state?.currentProfileId ?? DEFAULT_PROFILE_KEY;
  } catch {
    return DEFAULT_PROFILE_KEY;
  }
}
