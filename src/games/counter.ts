import type { GameModule, Round } from "./types";
export function totals(rounds: Round[], count: number): number[] {
  return Array.from({ length: count }, (_, i) =>
    rounds.reduce((sum, r) => sum + r.scores[i], 0),
  );
}
export function winnerIndices(scores: number[], target = 1): number[] {
  const best = target < 0 ? Math.min(...scores) : Math.max(...scores);
  return scores.flatMap((score, i) => (score === best ? [i] : []));
}
export function ranking(
  scores: number[],
  target = 1,
): { index: number; place: number }[] {
  const direction = target < 0 ? -1 : 1;
  return scores
    .map((score, index) => ({ score, index }))
    .sort((a, b) => direction * (b.score - a.score))
    .map(({ score, index }, _, sorted) => ({
      index,
      place: sorted.findIndex((entry) => entry.score === score) + 1,
    }));
}
export function targetReached(scores: number[], target: number): boolean {
  return scores.some((score) =>
    target < 0 ? score <= target : score >= target,
  );
}
export function validScores(values: string[]): boolean {
  return (
    values.length > 0 &&
    values.every(
      (v) =>
        v.trim() !== "" &&
        Number.isSafeInteger(Number(v)) &&
        Math.abs(Number(v)) <= 1_000_000,
    )
  );
}

export function validTarget(value: string): boolean {
  return validScores([value]) && Number(value) !== 0;
}

export const counter: GameModule = {
  minPlayers: 1,
  firstStage: "scores",
  roundCount: () => undefined,
  order: (game) => game.players.map((_, i) => i),
  validateDraft: (game) => validScores(game.draft),
  scoreRound: (game) => ({ scores: game.draft.map(Number) }),
  // Reaching the target offers a choice; only the player ends this game.
  isComplete: () => false,
};
