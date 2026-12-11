// Creativity mode ("창의력 모드"): open-ended versions of the seven games.
// Plan: docs/planning/creative-mode.html. Mockups: docs/planning/creative-mode-mockups.html.
//
// Each creative game is keyed by the id of the game it replaces on the home
// screen, so the home band, colors and art stay paired with the original game.

export type CreativeGameId =
  | 'math-pop'
  | 'memory-match'
  | 'word-hunt'
  | 'color-touch'
  | 'mole-math'
  | 'sequence'
  | 'shape-match';

/**
 * judged: the game checks each idea automatically and counts ideas.
 * making: no judging; the child makes something and saves it.
 */
export type CreativeKind = 'judged' | 'making';

export interface CreativeGameConfig {
  /** Same id as the original game in GAMES (types/game.ts). */
  gameId: CreativeGameId;
  /** Korean name shown on the home band and in the game. */
  nameKo: string;
  /** Short skill label shown as "0N · {category}" on the home band. */
  category: string;
  /** One-line description for the ready screen and metadata. */
  description: string;
  kind: CreativeKind;
  /** Route of the creative game. */
  path: string;
  /** Name of the original game, for "숫자 팡팡의 창의 버전" style copy. */
  basedOn: string;
}

export const CREATIVE_GAMES: Record<CreativeGameId, CreativeGameConfig> = {
  'math-pop': {
    gameId: 'math-pop',
    nameKo: '식 만들기',
    category: '여러 가지 답',
    description: '같은 답이 나오는 식을 여러 가지로 만들어요',
    kind: 'judged',
    path: '/create/math-pop',
    basedOn: '숫자 팡팡',
  },
  'memory-match': {
    gameId: 'memory-match',
    nameKo: '나만의 짝꿍',
    category: '연결하는 생각',
    description: '두 카드를 골라 왜 짝인지 이유를 찾아요',
    kind: 'judged',
    path: '/create/memory-match',
    basedOn: '짝꿍 찾기',
  },
  'word-hunt': {
    gameId: 'word-hunt',
    nameKo: '단어 만들기',
    category: '낱말 만들기',
    description: '주어진 글자로 만들 수 있는 단어를 모두 찾아요',
    kind: 'judged',
    path: '/create/word-hunt',
    basedOn: '단어 퍼즐',
  },
  'color-touch': {
    gameId: 'color-touch',
    nameKo: '색칠 놀이',
    category: '색 상상',
    description: '도형 그림을 마음대로 색칠해요',
    kind: 'making',
    path: '/create/color-touch',
    basedOn: '색깔 터치',
  },
  'mole-math': {
    gameId: 'mole-math',
    nameKo: '10 만들기 두더지',
    category: '여러 가지 조합',
    description: '더해서 목표 숫자가 되는 두더지 조합을 찾아요',
    kind: 'judged',
    path: '/create/mole-math',
    basedOn: '두더지 암산',
  },
  sequence: {
    gameId: 'sequence',
    nameKo: '나만의 리듬',
    category: '리듬 창작',
    description: '소리 버튼으로 나만의 리듬을 만들고 들려줘요',
    kind: 'making',
    path: '/create/sequence',
    basedOn: '순서 맞추기',
  },
  'shape-match': {
    gameId: 'shape-match',
    nameKo: '도형 그림 만들기',
    category: '도형 상상',
    description: '원, 삼각형, 사각형으로 그림을 만들어요',
    kind: 'making',
    path: '/create/shape-match',
    basedOn: '도형 맞추기',
  },
};

export const CREATIVE_GAME_IDS = Object.keys(CREATIVE_GAMES) as CreativeGameId[];

export const isCreativeGameId = (id: string): id is CreativeGameId =>
  Object.prototype.hasOwnProperty.call(CREATIVE_GAMES, id);

/** Default round length of the judged games; the ready screen also offers "시간 없이". */
export const CREATIVE_ROUND_SECONDS = 90;

/** Storage caps per profile (oldest entries are dropped first). */
export const CREATIVE_LIMITS = {
  ideasPerGame: 300,
  artworks: 30,
  rhythms: 20,
} as const;

/** What a creative round hands to the result screen (GameResult.creative). */
export interface CreativeResultDetail {
  /** Display labels of the ideas accepted this round, in the order they were made ("7 + 5"). */
  ideas: string[];
  /** How many of them this profile had never made before. */
  newIdeas: number;
  /** Parallel to `ideas`: true where that idea was new for this profile (the "새" tag). */
  newFlags?: boolean[];
  /** Number of different methods / reasons / kinds used (flexibility). */
  methods: number;
  /** Labels for the methods used, for the praise line ("덧셈", "뺄셈"). */
  methodLabels?: string[];
  /** Game-specific counts for the record blocks (e.g. colorsUsed, shapes, steps). */
  detail?: Record<string, number>;
  /** Saved artwork or rhythm id, for the making games. */
  savedId?: string;
}

/** A saved coloring or shape picture. `data` is owned by the game that made it. */
export interface Artwork {
  id: string;
  gameId: Extract<CreativeGameId, 'color-touch' | 'shape-match'>;
  createdAt: number;
  data: unknown;
}

/** A saved rhythm: pad indices (0-3) in play order. */
export interface Rhythm {
  id: string;
  createdAt: number;
  steps: number[];
}
