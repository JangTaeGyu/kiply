import type { PowerUpId } from '@/types/powerup';
import type { IconComponent, IconProps } from './Icon';
import {
  BombIcon,
  BulbIcon,
  DoubleIcon,
  EyeIcon,
  HeartIcon,
  SkipIcon,
  SnowflakeIcon,
} from './icons';

/**
 * Covers the shared catalogue in types/powerup.ts and math-pop's own
 * balloons (app/games/math-pop/page.tsx: freeze 시간 정지, bomb 폭탄,
 * heart 라이프, double 2배 점수), which use the same ids.
 */
export const POWER_UP_ICONS: Record<PowerUpId, IconComponent> = {
  freeze: SnowflakeIcon,
  bomb: BombIcon,
  heart: HeartIcon,
  double: DoubleIcon,
  peek: EyeIcon,
  hint: BulbIcon,
  skip: SkipIcon,
};

export interface PowerUpIconProps extends IconProps {
  /** Power-up id. null/undefined renders nothing (math-pop's PowerUpType includes null). */
  powerUp: PowerUpId | null | undefined;
}

export function PowerUpIcon({ powerUp, ...props }: PowerUpIconProps) {
  if (!powerUp) return null;
  const Icon = POWER_UP_ICONS[powerUp];
  return <Icon {...props} />;
}
