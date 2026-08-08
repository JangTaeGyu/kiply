'use client';

import { motion } from 'framer-motion';
import { LearningInsight } from '@/types/report';

interface InsightCardProps {
  insight: LearningInsight;
  index: number;
}

const TYPE_STYLES = {
  achievement: {
    iconBg: 'bg-accent-light',
  },
  improvement: {
    iconBg: 'bg-success-light',
  },
  suggestion: {
    iconBg: 'bg-secondary-light',
  },
};

export function InsightCard({ insight, index }: InsightCardProps) {
  const style = TYPE_STYLES[insight.type];

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      className="sticker p-4 flex items-center gap-3"
    >
      <div className={`w-12 h-12 ${style.iconBg} rounded-[var(--radius-chip)] flex items-center justify-center text-2xl`}>
        {insight.icon}
      </div>
      <div className="flex-1">
        <h4 className="font-bold text-ink text-sm">{insight.title}</h4>
        <p className="text-ink-soft text-xs">{insight.description}</p>
      </div>
    </motion.div>
  );
}
