import { CREATIVE_GAME_IDS, CREATIVE_GAMES, type CreativeGameId } from '@/types/creative';
import type { GameHistoryEntry } from '@/types/report';

/**
 * What the report's 창의력 section says (docs/planning/creative-mode.html §6),
 * worked out from a profile's creative history entries only. Nothing here
 * compares the child with anyone else: the numbers are this profile's own.
 */

export interface CreativeMethodSummary {
  gameId: CreativeGameId;
  /** The method labels used in the most rounds, in first-seen order (more than one on a tie) */
  top: string[];
  /** Rounds of this game that recorded methods */
  rounds: number;
}

export interface CreativeWeekSummary {
  /** Ideas this week (`score` of each creative entry) */
  ideas: number;
  /** Ideas this week that the profile had never made before */
  newIdeas: number;
  /** Creative rounds this week */
  rounds: number;
}

/** Games whose ideas are different ways to the same answer (a target number) */
const SAME_ANSWER_GAMES: readonly CreativeGameId[] = ['math-pop', 'mole-math'];

const isCreativeId = (id: string): id is CreativeGameId => CREATIVE_GAME_IDS.includes(id as CreativeGameId);

export function summarizeWeek(week: readonly GameHistoryEntry[]): CreativeWeekSummary {
  return {
    ideas: week.reduce((sum, e) => sum + e.score, 0),
    newIdeas: week.reduce((sum, e) => sum + (e.creative?.newIdeas ?? 0), 0),
    rounds: week.length,
  };
}

/**
 * Per creative game, the method used in the most rounds (from each round's
 * `creative.methodLabels`). Games without method labels — the making games,
 * or rounds saved without them — are left out. In catalog order.
 */
export function summarizeMethods(entries: readonly GameHistoryEntry[]): CreativeMethodSummary[] {
  const byGame = new Map<CreativeGameId, { counts: Map<string, number>; rounds: number }>();

  for (const entry of entries) {
    const labels = entry.creative?.methodLabels;
    if (!labels?.length || !isCreativeId(entry.gameId)) continue;
    const game = byGame.get(entry.gameId) ?? { counts: new Map<string, number>(), rounds: 0 };
    game.rounds += 1;
    for (const label of new Set(labels)) game.counts.set(label, (game.counts.get(label) ?? 0) + 1);
    byGame.set(entry.gameId, game);
  }

  return CREATIVE_GAME_IDS.flatMap((gameId) => {
    const game = byGame.get(gameId);
    if (!game) return [];
    const most = Math.max(...game.counts.values());
    const top = [...game.counts].filter(([, count]) => count === most).map(([label]) => label);
    return [{ gameId, top, rounds: game.rounds }];
  });
}

/**
 * One plain line for parents about this week, picked from a few templates by
 * what the rounds show. Never a grade, never a comparison with other children.
 */
export function parentLine(week: readonly GameHistoryEntry[]): string {
  if (week.length === 0) return '이번 주엔 아직 만들기 놀이 기록이 없어요. 함께 하나 골라 보세요';

  const { ideas, newIdeas } = summarizeWeek(week);
  const judged = week.filter((e) => isCreativeId(e.gameId) && CREATIVE_GAMES[e.gameId].kind === 'judged');
  const making = week.length - judged.length;
  const manyWays = judged.filter(
    (e) => SAME_ANSWER_GAMES.includes(e.gameId as CreativeGameId) && (e.creative?.methods ?? 0) >= 2
  ).length;

  if (manyWays >= 2) return '이번 주엔 같은 답을 여러 방법으로 만드는 연습을 많이 했어요';
  if (newIdeas >= 3 && newIdeas * 2 >= ideas) return '이번 주엔 처음 떠올린 아이디어가 많았어요. 새로운 생각을 즐기고 있어요';
  if (making > 0 && making >= judged.length) return '이번 주엔 직접 그리고 만드는 놀이로 상상한 것을 표현했어요';
  if (ideas >= 10) return '이번 주엔 한 문제에서 여러 답을 떠올리는 연습을 꾸준히 했어요';
  return '이번 주엔 정답이 여러 개인 놀이로 생각을 넓혀 봤어요';
}
