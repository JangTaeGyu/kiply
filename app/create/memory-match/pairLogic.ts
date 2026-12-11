import {
  PAIR_CARDS,
  PAIR_COLOR_NAMES,
  PAIR_KIND_NAMES,
  PAIR_LINK_NAMES,
  PAIR_LINKS,
  PAIR_PLACE_NAMES,
  PAIR_SIZE_NAMES,
  type PairCard,
  type PairReasonFamily,
} from '@/types/creative-content/pairs';

/**
 * The reasons of 나만의 짝꿍 (pure functions, shared by the game and the deal
 * check script). A reason is valid for two cards when both carry it, or when
 * the two are linked. The same two cards with a different reason are a
 * different idea; the key is the sorted card ids plus the reason id.
 */

export interface PairReason {
  /** "kind-fruit", "color-red", "place-water", "size-small", "link-eat" */
  id: string;
  family: PairReasonFamily;
  /** Button text, display font: "같은 종류" */
  title: string;
  /** Second line: "과일" */
  detail?: string;
  /** In an idea chip after the cards: "🍎 🍌 · 같은 종류" */
  short: string;
}

/** "같은 종류 (과일)" — the button's accessible name and the brief's wording */
export const reasonText = (reason: PairReason) =>
  reason.detail ? `${reason.title} (${reason.detail})` : reason.title;

const CARD_BY_ID = new Map(PAIR_CARDS.map((card) => [card.id, card]));
export const cardById = (id: string) => CARD_BY_ID.get(id);

/** The reasons one card carries by itself (links need a partner) */
function ownReasons(card: PairCard): PairReason[] {
  const reasons: PairReason[] = [
    { id: `kind-${card.kind}`, family: 'kind', title: '같은 종류', detail: PAIR_KIND_NAMES[card.kind], short: '같은 종류' },
    ...card.colors.map((color): PairReason => ({
      id: `color-${color}`,
      family: 'color',
      title: '같은 색',
      detail: PAIR_COLOR_NAMES[color],
      short: '같은 색',
    })),
    ...card.places.map((place): PairReason => ({
      id: `place-${place}`,
      family: 'place',
      title: '같은 곳에 있어요',
      detail: PAIR_PLACE_NAMES[place],
      short: '같은 곳',
    })),
  ];
  if (card.size) {
    reasons.push({
      id: `size-${card.size}`,
      family: 'size',
      title: '크기가 같아요',
      detail: PAIR_SIZE_NAMES[card.size],
      short: '같은 크기',
    });
  }
  return reasons;
}

const linkReason = (link: keyof typeof PAIR_LINK_NAMES): PairReason => ({
  id: `link-${link}`,
  family: 'link',
  title: PAIR_LINK_NAMES[link],
  short: PAIR_LINK_NAMES[link],
});

/** Links a card has with any other card (for decoys) */
const linksOf = (card: PairCard) =>
  PAIR_LINKS.filter((l) => l.a === card.id || l.b === card.id).map((l) => linkReason(l.link));

const EDIBLE = new Set(['fruit', 'vegetable', 'food']);

/**
 * Could a child fairly argue this link for two cards the table does not
 * link? Two foods can always be eaten together, an animal can like any food,
 * two school things are used together: such a link is never offered as a
 * wrong reason.
 */
function arguable(reason: PairReason, a: PairCard, b: PairCard): boolean {
  if (reason.id === 'link-eat') return EDIBLE.has(a.kind) && EDIBLE.has(b.kind);
  if (reason.id === 'link-likes') {
    return (a.kind === 'animal' && (EDIBLE.has(b.kind) || b.kind === 'plant')) ||
      (b.kind === 'animal' && (EDIBLE.has(a.kind) || a.kind === 'plant'));
  }
  if (reason.id === 'link-use') return a.kind === 'stationery' && b.kind === 'stationery';
  return false;
}

/** Every reason that exists in the table, once */
export const ALL_REASONS: PairReason[] = (() => {
  const seen = new Map<string, PairReason>();
  PAIR_CARDS.forEach((card) => [...ownReasons(card), ...linksOf(card)].forEach((r) => seen.set(r.id, r)));
  return [...seen.values()];
})();

/** Reasons valid for the two cards: tags both carry, and their link */
export function validReasons(a: PairCard, b: PairCard): PairReason[] {
  const theirs = new Set(ownReasons(b).map((r) => r.id));
  const shared = ownReasons(a).filter((r) => theirs.has(r.id));
  const links = PAIR_LINKS.filter(
    (l) => (l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id)
  ).map((l) => linkReason(l.link));
  return [...shared, ...links];
}

const shuffle = <T,>(items: T[], random: () => number): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/**
 * Four reason buttons for two cards: 1–3 valid ones (unfound ones and
 * different families first, so the child sees several ways) and decoys for the rest — first
 * reasons that fit only one of the two cards ("같은 색 (빨강)" when only the
 * apple is red), which are the ones worth thinking about. A link a child
 * could fairly argue for is never a decoy. Empty when the cards share nothing.
 */
export function reasonChoices(
  a: PairCard,
  b: PairCard,
  random: () => number = Math.random,
  /** Reason ids already found for these two cards: listed after the others */
  found: Set<string> = new Set()
): PairReason[] {
  const valid = validReasons(a, b);
  if (valid.length === 0) return [];

  // Different families first: walk once, keeping the first of each family
  const firsts: PairReason[] = [];
  const rest: PairReason[] = [];
  const seenFamilies = new Set<string>();
  for (const r of shuffle(valid, random)) {
    if (seenFamilies.has(r.family)) rest.push(r);
    else {
      seenFamilies.add(r.family);
      firsts.push(r);
    }
  }
  const ordered = [...firsts, ...rest];
  const shown = [
    ...ordered.filter((r) => !found.has(r.id)),
    ...ordered.filter((r) => found.has(r.id)),
  ].slice(0, 3);

  const validIds = new Set(valid.map((r) => r.id));
  const wrong = (r: PairReason) => !validIds.has(r.id) && !arguable(r, a, b);
  const oneSided = shuffle(
    [...ownReasons(a), ...ownReasons(b), ...linksOf(a), ...linksOf(b)].filter(wrong),
    random
  );
  const others = shuffle(ALL_REASONS.filter(wrong), random);
  const decoys: PairReason[] = [];
  for (const r of [...oneSided, ...others]) {
    if (decoys.length >= 4 - shown.length) break;
    if (!decoys.some((d) => d.id === r.id)) decoys.push(r);
  }
  return shuffle([...shown, ...decoys], random);
}

/** Pairs on a board with a reason other than size (size alone is the weakest link) */
export function richPairs(cards: PairCard[]): number {
  let count = 0;
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      if (validReasons(cards[i], cards[j]).some((r) => r.family !== 'size')) count++;
    }
  }
  return count;
}

/** Pairs on a board with any valid reason */
export function validPairs(cards: PairCard[]): number {
  let count = 0;
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) if (validReasons(cards[i], cards[j]).length > 0) count++;
  }
  return count;
}

/** At least this many pairs with a reason other than size on every board */
export const MIN_RICH_PAIRS = 4;

/**
 * Nine cards for a 3×3 board. Any nine cards already hold several valid
 * pairs (most cards have a size, so at least four share one); a board is
 * dealt again until at least four pairs also have a reason other than size,
 * so every board has more to think about than size.
 */
export function dealBoard(random: () => number = Math.random, count = 9): PairCard[] {
  let best: PairCard[] = [];
  let bestRich = -1;
  for (let attempt = 0; attempt < 40; attempt++) {
    const cards = shuffle(PAIR_CARDS, random).slice(0, count);
    const rich = richPairs(cards);
    if (rich >= MIN_RICH_PAIRS) return cards;
    if (rich > bestRich) {
      best = cards;
      bestRich = rich;
    }
  }
  return best;
}

export const pairKey = (a: PairCard, b: PairCard, reason: PairReason) =>
  `${[a.id, b.id].sort().join('+')}:${reason.id}`;

export const pairLabel = (a: PairCard, b: PairCard, reason: PairReason) =>
  `${a.emoji} ${b.emoji} · ${reason.short}`;

/** Spoken form of an idea from its key: "사과와 바나나, 같은 종류 (과일)" */
export function pairSpoken(key: string): string {
  const [ids, reasonId] = key.split(':');
  const [a, b] = ids.split('+').map((id) => cardById(id));
  const reason = ALL_REASONS.find((r) => r.id === reasonId);
  if (!a || !b || !reason) return key;
  return `${a.name}, ${b.name}: ${reasonText(reason)}`;
}
