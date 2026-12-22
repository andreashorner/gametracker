import type { GameModule } from "./types";

export function wizardRoundCount(players: number): number {
  if (![3, 4, 5, 6].includes(players))
    throw new Error("Wizard requires 3–6 players");
  return 60 / players;
}
export function wizardScore(bid: number, actual: number): number {
  return bid === actual ? 20 + 10 * actual : -10 * Math.abs(bid - actual);
}
export function roundOrder(
  players: number,
  starter: number,
  round: number,
): number[] {
  return Array.from(
    { length: players },
    (_, i) => (starter + round - 1 + i) % players,
  );
}
export function validTricks(values: string[], cards: number): boolean {
  return values.every(
    (v) =>
      v.trim() !== "" &&
      Number.isInteger(Number(v)) &&
      Number(v) >= 0 &&
      Number(v) <= cards,
  );
}
export function validBids(
  values: string[],
  cards: number,
  restricted: boolean,
): boolean {
  return (
    validTricks(values, cards) &&
    (!restricted || values.reduce((s, v) => s + Number(v), 0) !== cards)
  );
}
export function validActual(values: string[], cards: number): boolean {
  return (
    validTricks(values, cards) &&
    values.reduce((s, v) => s + Number(v), 0) === cards
  );
}

export const wizard: GameModule = {
  minPlayers: 3,
  maxPlayers: 6,
  firstStage: "bids",
  roundCount: wizardRoundCount,
  order: (game) =>
    roundOrder(game.players.length, game.starter, game.rounds.length + 1),
  validateDraft: (game) =>
    game.stage === "bids"
      ? validBids(game.bids, game.rounds.length + 1, game.restricted)
      : validActual(game.draft, game.rounds.length + 1),
  scoreRound: (game) => ({
    bids: game.bids.map(Number),
    actual: game.draft.map(Number),
    scores: game.bids.map((bid, i) =>
      wizardScore(Number(bid), Number(game.draft[i])),
    ),
  }),
  isComplete: (game) =>
    game.rounds.length === wizardRoundCount(game.players.length),
};
