// Content of 나만의 짝꿍, the creative memory-match (docs/planning/creative-mode.html
// §4 "02", §8). Every card carries attribute tags; a reason is valid for two
// cards when both carry it ("같은 종류 (과일)"), or when the two are linked
// ("같이 먹어요"). The round logic lives in app/create/memory-match/pairLogic.ts.
//
// Tags are only set where a child would agree at a glance: a color only when
// the picture is clearly that color on the common emoji sets (🐶 is mostly
// white with brown patches and ⛵ has striped sails, so neither has one), a
// size only when the thing is clearly smaller (작아요) or bigger (커요) than
// a child. Names must not clash with the controls: no card is called "새",
// whose "새 카드" would read like the new-cards button.

export type PairKind = 'animal' | 'fruit' | 'vegetable' | 'food' | 'vehicle' | 'nature' | 'plant' | 'stationery';
export type PairColor = 'red' | 'yellow' | 'green' | 'blue' | 'brown' | 'white' | 'orange' | 'purple' | 'gray';
export type PairPlace = 'sky' | 'water' | 'forest' | 'field' | 'tree' | 'home' | 'kitchen' | 'road' | 'school';
export type PairSize = 'small' | 'big';
export type PairLinkType = 'eat' | 'use' | 'likes';

export const PAIR_KIND_NAMES: Record<PairKind, string> = {
  animal: '동물',
  fruit: '과일',
  vegetable: '채소',
  food: '음식',
  vehicle: '탈것',
  nature: '자연',
  plant: '식물',
  stationery: '학용품',
};

export const PAIR_COLOR_NAMES: Record<PairColor, string> = {
  red: '빨강',
  yellow: '노랑',
  green: '초록',
  blue: '파랑',
  brown: '갈색',
  white: '흰색',
  orange: '주황',
  purple: '보라',
  gray: '회색',
};

export const PAIR_PLACE_NAMES: Record<PairPlace, string> = {
  sky: '하늘',
  water: '물',
  forest: '숲',
  field: '밭',
  tree: '나무 위',
  home: '집',
  kitchen: '부엌',
  road: '길',
  school: '학교',
};

export const PAIR_SIZE_NAMES: Record<PairSize, string> = { small: '둘 다 작아요', big: '둘 다 커요' };

export const PAIR_LINK_NAMES: Record<PairLinkType, string> = {
  eat: '같이 먹어요',
  use: '같이 써요',
  likes: '좋아해요',
};

export interface PairCard {
  /** Stable ascii id, part of the idea key */
  id: string;
  emoji: string;
  /** Korean name, for screen readers ("사과 카드") */
  name: string;
  kind: PairKind;
  colors: PairColor[];
  /** Where it lives or is used */
  places: PairPlace[];
  size?: PairSize;
}

export const PAIR_CARDS: PairCard[] = [
  // 동물
  { id: 'dog', emoji: '🐶', name: '강아지', kind: 'animal', colors: [], places: ['home'], size: 'small' },
  { id: 'cat', emoji: '🐱', name: '고양이', kind: 'animal', colors: [], places: ['home'], size: 'small' },
  { id: 'rabbit', emoji: '🐰', name: '토끼', kind: 'animal', colors: ['white'], places: ['forest'], size: 'small' },
  { id: 'fish', emoji: '🐟', name: '물고기', kind: 'animal', colors: ['blue'], places: ['water'], size: 'small' },
  { id: 'whale', emoji: '🐳', name: '고래', kind: 'animal', colors: ['blue'], places: ['water'], size: 'big' },
  { id: 'elephant', emoji: '🐘', name: '코끼리', kind: 'animal', colors: ['gray'], places: ['forest'], size: 'big' },
  { id: 'chick', emoji: '🐤', name: '병아리', kind: 'animal', colors: ['yellow'], places: ['home'], size: 'small' },
  { id: 'bee', emoji: '🐝', name: '꿀벌', kind: 'animal', colors: ['yellow'], places: ['sky', 'field'], size: 'small' },
  { id: 'monkey', emoji: '🐵', name: '원숭이', kind: 'animal', colors: ['brown'], places: ['tree'] },
  { id: 'frog', emoji: '🐸', name: '개구리', kind: 'animal', colors: ['green'], places: ['water'], size: 'small' },
  // 과일
  { id: 'apple', emoji: '🍎', name: '사과', kind: 'fruit', colors: ['red'], places: ['tree'], size: 'small' },
  { id: 'banana', emoji: '🍌', name: '바나나', kind: 'fruit', colors: ['yellow'], places: ['tree'], size: 'small' },
  { id: 'strawberry', emoji: '🍓', name: '딸기', kind: 'fruit', colors: ['red'], places: ['field'], size: 'small' },
  { id: 'grapes', emoji: '🍇', name: '포도', kind: 'fruit', colors: ['purple'], places: ['field'], size: 'small' },
  { id: 'tangerine', emoji: '🍊', name: '귤', kind: 'fruit', colors: ['orange'], places: ['tree'], size: 'small' },
  // 채소
  { id: 'carrot', emoji: '🥕', name: '당근', kind: 'vegetable', colors: ['orange'], places: ['field'], size: 'small' },
  { id: 'corn', emoji: '🌽', name: '옥수수', kind: 'vegetable', colors: ['yellow'], places: ['field'], size: 'small' },
  { id: 'broccoli', emoji: '🥦', name: '브로콜리', kind: 'vegetable', colors: ['green'], places: ['field'], size: 'small' },
  { id: 'tomato', emoji: '🍅', name: '토마토', kind: 'vegetable', colors: ['red'], places: ['field'], size: 'small' },
  // 음식
  { id: 'bread', emoji: '🍞', name: '빵', kind: 'food', colors: ['brown'], places: ['kitchen'], size: 'small' },
  { id: 'milk', emoji: '🥛', name: '우유', kind: 'food', colors: ['white'], places: ['kitchen'], size: 'small' },
  { id: 'rice', emoji: '🍚', name: '밥', kind: 'food', colors: ['white'], places: ['kitchen'], size: 'small' },
  { id: 'cookie', emoji: '🍪', name: '쿠키', kind: 'food', colors: ['brown'], places: ['kitchen'], size: 'small' },
  { id: 'icecream', emoji: '🍦', name: '아이스크림', kind: 'food', colors: ['white'], places: ['kitchen'], size: 'small' },
  // 탈것
  { id: 'car', emoji: '🚗', name: '자동차', kind: 'vehicle', colors: ['red'], places: ['road'], size: 'big' },
  { id: 'bus', emoji: '🚌', name: '버스', kind: 'vehicle', colors: [], places: ['road'], size: 'big' },
  { id: 'airplane', emoji: '✈️', name: '비행기', kind: 'vehicle', colors: [], places: ['sky'], size: 'big' },
  { id: 'sailboat', emoji: '⛵', name: '배', kind: 'vehicle', colors: [], places: ['water'], size: 'big' },
  { id: 'rocket', emoji: '🚀', name: '로켓', kind: 'vehicle', colors: [], places: ['sky'], size: 'big' },
  // 자연
  { id: 'sun', emoji: '☀️', name: '해', kind: 'nature', colors: ['yellow'], places: ['sky'], size: 'big' },
  { id: 'cloud', emoji: '☁️', name: '구름', kind: 'nature', colors: ['white'], places: ['sky'], size: 'big' },
  // 식물
  { id: 'tree', emoji: '🌳', name: '나무', kind: 'plant', colors: ['green'], places: ['forest'], size: 'big' },
  { id: 'sunflower', emoji: '🌻', name: '해바라기', kind: 'plant', colors: ['yellow'], places: ['field'] },
  // 학용품
  { id: 'pencil', emoji: '✏️', name: '연필', kind: 'stationery', colors: ['yellow'], places: ['school'], size: 'small' },
  { id: 'notebook', emoji: '📒', name: '공책', kind: 'stationery', colors: ['yellow'], places: ['school'], size: 'small' },
  { id: 'crayon', emoji: '🖍️', name: '크레파스', kind: 'stationery', colors: [], places: ['school'], size: 'small' },
];

/** Things that go together, either way round: "같이 먹어요", "같이 써요", "좋아해요" */
export const PAIR_LINKS: { a: string; b: string; link: PairLinkType }[] = [
  { a: 'bread', b: 'milk', link: 'eat' },
  { a: 'cookie', b: 'milk', link: 'eat' },
  { a: 'strawberry', b: 'milk', link: 'eat' },
  { a: 'apple', b: 'banana', link: 'eat' },
  { a: 'rice', b: 'broccoli', link: 'eat' },
  { a: 'pencil', b: 'notebook', link: 'use' },
  { a: 'crayon', b: 'notebook', link: 'use' },
  { a: 'pencil', b: 'crayon', link: 'use' },
  { a: 'rabbit', b: 'carrot', link: 'likes' },
  { a: 'cat', b: 'fish', link: 'likes' },
  { a: 'monkey', b: 'banana', link: 'likes' },
  { a: 'bee', b: 'sunflower', link: 'likes' },
];

/** Reason families, counted as methods; the names go into the result's praise line */
export const PAIR_REASON_FAMILIES = {
  kind: '종류',
  color: '색',
  place: '장소',
  size: '크기',
  link: '어울림',
} as const;
export type PairReasonFamily = keyof typeof PAIR_REASON_FAMILIES;
