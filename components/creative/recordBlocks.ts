/**
 * Record blocks a making game can put on the creative result screen through
 * `finish({ detail })` (GameResult.creative.detail). Keyed like the detail;
 * a key missing here still shows, with the key as its label and no unit.
 * Add a row here when a game needs a new block — not in the result page.
 */
export const CREATIVE_RECORD_BLOCKS: Record<string, { label: string; unit: string }> = {
  colorsUsed: { label: '쓴 색', unit: '가지' },
  cells: { label: '칠한 칸', unit: '칸' },
  shapes: { label: '도형', unit: '개' },
  steps: { label: '리듬 길이', unit: '칸' },
  pads: { label: '쓴 소리', unit: '가지' },
  regionsFilled: { label: '칠한 칸', unit: '칸' },
  regionsTotal: { label: '그림의 칸', unit: '칸' },
};
