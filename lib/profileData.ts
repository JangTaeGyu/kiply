import { usePlayerStore } from '@/stores/playerStore';
import { useReportStore } from '@/stores/reportStore';
import { useAchievementStore } from '@/stores/achievementStore';
import { useLeaderboardStore } from '@/stores/leaderboardStore';
import { useUserStore } from '@/stores/userStore';
import { useCreativeStore } from '@/stores/creativeStore';
import { CREATIVE_MODE_RELEASED } from '@/lib/creativeFlag';
import { DEFAULT_PROFILE_KEY } from '@/lib/profileScope';

/**
 * Cross-store operations on a profile's data.
 *
 * These live here rather than in userStore so the data stores can depend on
 * userStore (for the active profile) without a circular import.
 */

/**
 * Delete a profile along with every trace of it. The delete confirmation
 * promises "모든 게임 기록이 삭제됩니다" — this is what makes that true.
 */
export function deleteProfileWithData(profileId: string): void {
  usePlayerStore.getState().clearProfile(profileId);
  useReportStore.getState().clearProfile(profileId);
  useAchievementStore.getState().clearProfile(profileId);
  useLeaderboardStore.getState().clearProfile(profileId);
  // Without the release flag there is no creative data, and the store's set
  // would write an empty kiply-creative key (see stores/creativeStore.ts)
  if (CREATIVE_MODE_RELEASED) useCreativeStore.getState().clearProfile(profileId);
  useUserStore.getState().deleteProfile(profileId);
}

/**
 * Create a profile, handing it any play data recorded before profiles existed.
 *
 * Without this, a returning player who finally creates their first profile
 * would watch their whole history disappear: it is filed under the guest
 * bucket, and the new profile starts empty. Only the *first* profile inherits
 * it — later profiles are different kids.
 */
export function createProfileWithGuestData(name: string, avatar: string) {
  const userStore = useUserStore.getState();
  const isFirstProfile = userStore.profiles.length === 0;

  const profile = userStore.createProfile(name, avatar);
  if (!profile || !isFirstProfile) return profile;

  usePlayerStore.getState().transferProfile(DEFAULT_PROFILE_KEY, profile.id);
  useReportStore.getState().transferProfile(DEFAULT_PROFILE_KEY, profile.id);
  useAchievementStore.getState().transferProfile(DEFAULT_PROFILE_KEY, profile.id);
  useLeaderboardStore.getState().transferProfile(DEFAULT_PROFILE_KEY, profile.id, profile.name);
  if (CREATIVE_MODE_RELEASED) useCreativeStore.getState().transferProfile(DEFAULT_PROFILE_KEY, profile.id);

  return profile;
}
