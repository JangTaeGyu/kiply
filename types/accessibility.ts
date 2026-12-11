// Accessibility settings types

export type BalloonSize = 'small' | 'medium' | 'large';
export type BalloonSpeed = 'slow' | 'normal' | 'fast';
export type ColorMode = 'default' | 'colorblind' | 'highContrast';

export interface AccessibilitySettings {
  voiceEnabled: boolean;
  highContrast: boolean;
  largeText: boolean;
  reducedMotion: boolean;
  // Game-specific accessibility
  colorMode: ColorMode;
  balloonSize: BalloonSize;
  balloonSpeed: BalloonSpeed;
  enlargedTouchArea: boolean;
  keyboardEnabled: boolean;
}

export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings = {
  voiceEnabled: false,
  highContrast: false,
  largeText: false,
  reducedMotion: false,
  // Game-specific defaults
  colorMode: 'default',
  balloonSize: 'medium',
  balloonSpeed: 'normal',
  enlargedTouchArea: false,
  keyboardEnabled: false,
};

// Balloon size configurations
export const BALLOON_SIZE_CONFIG: Record<BalloonSize, { width: number; height: number; fontSize: string }> = {
  small: { width: 56, height: 70, fontSize: 'text-lg' },
  medium: { width: 64, height: 80, fontSize: 'text-xl' },
  large: { width: 80, height: 100, fontSize: 'text-2xl' },
};

// Balloon speed configurations (multiplier)
export const BALLOON_SPEED_CONFIG: Record<BalloonSpeed, number> = {
  slow: 0.6,
  normal: 1.0,
  fast: 1.4,
};

// Balloon colors for each color mode (math-pop only). Spec §2.2 block colors
// as hex because the balloons are colored from JS (spec §2.7). Left out of
// every set: teal (the play area itself), green / red (the correct / wrong
// flash) and cobalt (ink on it is 2.38:1). Ink numbers on every color ≥ 6.88:1.
// Default: a varied set
export const BALLOON_COLORS_DEFAULT = [
  '#FFC83D', // block-yellow   ink 10.44:1
  '#FF8FB8', // block-pink     ink 7.59:1
  '#FF8A3D', // block-orange   ink 6.88:1
  '#4CC3FF', // block-sky      ink 8.12:1
  '#B9A4FF', // block-lavender ink 7.55:1
  '#7FB2FF', // block-blue     ink 7.47:1
];

// Colorblind: stays apart for red-green color blindness (simulated deutan /
// protan ΔE ≥ 13.9 between colors and against the teal play area); sky,
// lavender and blue merge for deutans, so only sky is kept of the three
export const BALLOON_COLORS_COLORBLIND = [
  '#FFC83D', // block-yellow  ink 10.44:1
  '#FF8A3D', // block-orange  ink 6.88:1
  '#4CC3FF', // block-sky     ink 8.12:1
  '#FF8FB8', // block-pink    ink 7.59:1
];

// High contrast: the block colors with the strongest ink contrast (≥ 7.5:1);
// the balloons also get an ink edge in this mode
export const BALLOON_COLORS_HIGH_CONTRAST = [
  '#FFC83D', // block-yellow   ink 10.44:1
  '#4CC3FF', // block-sky      ink 8.12:1
  '#FF8FB8', // block-pink     ink 7.59:1
  '#B9A4FF', // block-lavender ink 7.55:1
];

// Get balloon colors based on color mode
export const getBalloonColors = (colorMode: ColorMode): string[] => {
  switch (colorMode) {
    case 'colorblind':
      return BALLOON_COLORS_COLORBLIND;
    case 'highContrast':
      return BALLOON_COLORS_HIGH_CONTRAST;
    default:
      return BALLOON_COLORS_DEFAULT;
  }
};

// Voice feedback messages
export const VOICE_MESSAGES = {
  correct: '정답이에요!',
  wrong: '다시 해봐요!',
  gameStart: '게임 시작!',
  gameEnd: '게임 끝!',
  combo: '콤보!',
  excellent: '아주 잘했어요!',
  good: '잘했어요!',
  tryAgain: '다시 도전해봐요!',
};
