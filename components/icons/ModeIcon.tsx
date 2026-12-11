import type { GameMode } from '@/types/game';
import type { IconComponent, IconProps } from './Icon';
import { ClockIcon, FlagIcon, HeartIcon, InfinityIcon } from './icons';

/** classic = lives (heart), timeAttack = stopwatch, endless = ∞, stage = flag */
export const MODE_ICONS: Record<GameMode, IconComponent> = {
  classic: HeartIcon,
  timeAttack: ClockIcon,
  endless: InfinityIcon,
  stage: FlagIcon,
};

export interface ModeIconProps extends IconProps {
  mode: GameMode;
}

export function ModeIcon({ mode, ...props }: ModeIconProps) {
  const Icon = MODE_ICONS[mode];
  return <Icon {...props} />;
}
