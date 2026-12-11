'use client';

import {
  BulbIcon,
  ChartIcon,
  FlagIcon,
  HeartIcon,
  StarIcon,
  TrophyIcon,
  type IconComponent,
} from '@/components/icons';
import { LearningInsight } from '@/types/report';

interface InsightCardProps {
  insight: LearningInsight;
}

const TYPE_BG: Record<LearningInsight['type'], string> = {
  achievement: 'bg-block-yellow',
  improvement: 'bg-block-green',
  suggestion: 'bg-block-sky',
};

// The store still carries an emoji per insight; the screen draws a line icon
// instead (spec §5). Keyed by insight id, with a per-type fallback.
const ICON_BY_ID: Record<string, IconComponent> = {
  'games-10': FlagIcon,
  'games-20': HeartIcon,
  improving: ChartIcon,
  'high-score': TrophyIcon,
  'try-new': BulbIcon,
  'weekly-consistency': StarIcon,
};

const ICON_BY_TYPE: Record<LearningInsight['type'], IconComponent> = {
  achievement: StarIcon,
  improvement: ChartIcon,
  suggestion: BulbIcon,
};

/** White block, ink text, icon in a small color block */
export function InsightCard({ insight }: InsightCardProps) {
  const Icon = ICON_BY_ID[insight.id] ?? ICON_BY_TYPE[insight.type];

  return (
    <div className="flex items-center gap-3 bg-surface p-3">
      <div
        className={`flex h-12 w-12 shrink-0 items-center justify-center text-ink ${TYPE_BG[insight.type]}`}
      >
        <Icon size={26} strokeWidth={2.6} />
      </div>
      <div className="min-w-0 flex-1">
        <h3 className="text-lg leading-tight text-ink">{insight.title}</h3>
        <p className="mt-0.5 text-sm break-keep text-ink-soft">{insight.description}</p>
      </div>
    </div>
  );
}
