import { createIcon } from './Icon';

// Line icon set (spec §5). Shapes for home/trophy/chart/user/back/
// arrow-right/check/heart/pause/snowflake come from the approved mockups
// (tasks/004-color-block/C-*.dc.html); the rest are drawn on the same grid.

// --- Navigation ---------------------------------------------------------

export const HomeIcon = createIcon(
  'HomeIcon',
  <>
    <path d="M3 11l9-7 9 7" />
    <path d="M5 10v10h14V10" />
  </>,
);

export const TrophyIcon = createIcon(
  'TrophyIcon',
  <>
    <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
    <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
    <path d="M12 13v4M9 20h6" />
  </>,
);

export const ChartIcon = createIcon('ChartIcon', <path d="M5 20V10M12 20V4M19 20v-7" />);

export const UserIcon = createIcon(
  'UserIcon',
  <>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </>,
);

export const SettingsIcon = createIcon(
  'SettingsIcon',
  <>
    <path d="M10 4.7L10.4 1.9L13.6 1.9L14 4.7L15.8 5.4L18 3.7L20.3 6L18.6 8.2L19.3 10L22.1 10.4L22.1 13.6L19.3 14L18.6 15.8L20.3 18L18 20.3L15.8 18.6L14 19.3L13.6 22.1L10.4 22.1L10 19.3L8.2 18.6L6 20.3L3.7 18L5.4 15.8L4.7 14L1.9 13.6L1.9 10.4L4.7 10L5.4 8.2L3.7 6L6 3.7L8.2 5.4z" />
    <circle cx="12" cy="12" r="3" />
  </>,
);

/** Chevron-left — back buttons */
export const BackIcon = createIcon('BackIcon', <path d="M15 5l-7 7 7 7" />);

export const ArrowRightIcon = createIcon('ArrowRightIcon', <path d="M4 12h15M13 6l6 6-6 6" />);

// --- Actions ------------------------------------------------------------

/** Two solid bars, as in the play-screen mockup */
export const PauseIcon = createIcon(
  'PauseIcon',
  <>
    <rect x="6" y="5" width="4" height="14" fill="currentColor" stroke="none" />
    <rect x="14" y="5" width="4" height="14" fill="currentColor" stroke="none" />
  </>,
);

export const PlayIcon = createIcon('PlayIcon', <path d="M7 4.5v15L19.5 12z" />);

export const HelpIcon = createIcon(
  'HelpIcon',
  <>
    <circle cx="12" cy="12" r="9.5" />
    <path d="M9.3 9.3a2.8 2.8 0 1 1 3.9 2.6c-.8.3-1.2 1-1.2 1.8v.6" />
    <path d="M12 17.3h.01" />
  </>,
);

export const CheckIcon = createIcon('CheckIcon', <path d="M4.5 12.5l5 5L19.5 7" />);

export const CloseIcon = createIcon('CloseIcon', <path d="M6 6l12 12M18 6L6 18" />);

export const ShareIcon = createIcon(
  'ShareIcon',
  <>
    <circle cx="18" cy="5.5" r="2.5" />
    <circle cx="6" cy="12" r="2.5" />
    <circle cx="18" cy="18.5" r="2.5" />
    <path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1" />
  </>,
);

export const LinkIcon = createIcon(
  'LinkIcon',
  <>
    <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2" />
    <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2" />
  </>,
);

export const LockIcon = createIcon(
  'LockIcon',
  <>
    <path d="M5 11h14v10H5z" />
    <path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
  </>,
);

// --- Game: lives, modes, rewards -----------------------------------------

/** Outline by default; pass fill="currentColor" for a full heart */
export const HeartIcon = createIcon(
  'HeartIcon',
  <path d="M12 20.5S3 15 3 8.5a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.5-9 12-9 12z" />,
);

export const StarIcon = createIcon(
  'StarIcon',
  <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />,
);

/** Stopwatch */
export const ClockIcon = createIcon(
  'ClockIcon',
  <>
    <circle cx="12" cy="13.5" r="7.5" />
    <path d="M12 13.5V10M10 2.5h4M12 2.5V6M18.5 6.5L20 5" />
  </>,
);

export const InfinityIcon = createIcon(
  'InfinityIcon',
  <path d="M12 12c-2-2.7-3.7-4-5.5-4a4 4 0 0 0 0 8c1.8 0 3.5-1.3 5.5-4s3.7-4 5.5-4a4 4 0 0 1 0 8c-1.8 0-3.5-1.3-5.5-4z" />,
);

export const FlagIcon = createIcon(
  'FlagIcon',
  <>
    <path d="M5 21V4" />
    <path d="M5 4h12l-2.5 4L17 12H5" />
  </>,
);

// --- Power-ups ------------------------------------------------------------

export const SnowflakeIcon = createIcon(
  'SnowflakeIcon',
  <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" />,
);

export const BombIcon = createIcon(
  'BombIcon',
  <>
    <circle cx="10" cy="14.5" r="6.5" />
    <path d="M7 13.5a3 3 0 0 1 2.5-2.5" />
    <path d="M14.6 9.9l1.8-1.8" />
    <path d="M16.4 8.1c0-2 1.2-3.4 3-3.6" />
    <path d="M21.5 2.5l-1 1M22 6h-1" />
  </>,
);

export const EyeIcon = createIcon(
  'EyeIcon',
  <>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </>,
);

export const BulbIcon = createIcon(
  'BulbIcon',
  <>
    <path d="M12 2.5a6.5 6.5 0 0 0-4 11.6c.6.5 1 1.2 1 2v.4h6v-.4c0-.8.4-1.5 1-2a6.5 6.5 0 0 0-4-11.6z" />
    <path d="M9.5 19h5M10.5 21.5h3" />
  </>,
);

/** Skip-forward */
export const SkipIcon = createIcon(
  'SkipIcon',
  <>
    <path d="M5 5l9 7-9 7z" />
    <path d="M18 5v14" />
  </>,
);

/** "×2" set in the display face, as in the play-screen mockup's 2배 점수 item */
export const DoubleIcon = createIcon(
  'DoubleIcon',
  <text
    x="12"
    y="18.5"
    textAnchor="middle"
    fontSize="17"
    className="font-display"
    fill="currentColor"
    stroke="none"
  >
    ×2
  </text>,
);
