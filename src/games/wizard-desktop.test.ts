import { expect, it } from "vitest";
import { ranking, totals } from "./counter";
import type { Game } from "./types";
import { wizard } from "./wizard";

it("matches every score from the restricted, reordered 20-round desktop playtest", () => {
  const game: Game = {
    id: "desktop-playtest",
    kind: "wizard",
    players: ["Cora", "Ada", "Ben"],
    target: 100,
    restricted: true,
    starter: 2,
    rounds: [],
    stage: "bids",
    bids: [],
    draft: [],
    keepPlaying: false,
    createdAt: "2026-12-22T18:00:00Z",
  };
  // Seat order: Cora / Ada / Ben. Expected deltas were calculated separately
  // during the live UI playtest; round 1 includes the completed-round correction.
  const ledger = [
    [
      [0, 1, 1],
      [0, 1, 0],
      [20, 30, -10],
    ],
    [
      [0, 1, 0],
      [0, 2, 0],
      [20, -10, 20],
    ],
    [
      [1, 0, 3],
      [1, 2, 0],
      [30, -20, -30],
    ],
    [
      [1, 1, 0],
      [1, 1, 2],
      [30, 30, -20],
    ],
    [
      [0, 3, 1],
      [2, 1, 2],
      [-20, -20, -10],
    ],
    [
      [2, 3, 2],
      [2, 1, 3],
      [40, -20, -10],
    ],
    [
      [4, 0, 2],
      [4, 0, 3],
      [60, 20, -10],
    ],
    [
      [5, 1, 1],
      [2, 3, 3],
      [-30, -20, -20],
    ],
    [
      [4, 0, 4],
      [4, 1, 4],
      [60, -10, 60],
    ],
    [
      [6, 3, 3],
      [6, 2, 2],
      [80, -10, -10],
    ],
    [
      [2, 5, 0],
      [2, 5, 4],
      [40, 70, -40],
    ],
    [
      [7, 2, 4],
      [4, 2, 6],
      [-30, 40, -20],
    ],
    [
      [5, 5, 1],
      [5, 5, 3],
      [70, 70, -20],
    ],
    [
      [4, 4, 7],
      [4, 6, 4],
      [60, -20, -30],
    ],
    [
      [6, 4, 3],
      [6, 4, 5],
      [80, 60, -20],
    ],
    [
      [4, 9, 5],
      [4, 7, 5],
      [60, -20, 70],
    ],
    [
      [6, 4, 6],
      [8, 3, 6],
      [-20, -10, 80],
    ],
    [
      [9, 6, 4],
      [9, 6, 3],
      [110, 80, -10],
    ],
    [
      [5, 2, 10],
      [5, 4, 10],
      [70, -20, 120],
    ],
    [
      [8, 9, 2],
      [8, 9, 3],
      [100, 110, -10],
    ],
  ];
  const expectedTotals = [0, 0, 0];
  for (const [index, [bids, actual, expected]] of ledger.entries()) {
    expect(wizard.isComplete(game)).toBe(false);
    expect(wizard.order(game)).toEqual(
      [
        [2, 0, 1],
        [0, 1, 2],
        [1, 2, 0],
      ][index % 3],
    );
    game.stage = "bids";
    game.bids = bids.map(String);
    expect(wizard.validateDraft(game)).toBe(true);
    game.stage = "actual";
    game.draft = actual.map(String);
    expect(wizard.validateDraft(game)).toBe(true);
    const entry = wizard.scoreRound(game);
    expect(entry.scores).toEqual(expected);
    game.rounds.push(entry);
    expected.forEach((score, i) => (expectedTotals[i] += score));
    expect(totals(game.rounds, 3)).toEqual(expectedTotals);
  }
  expect(wizard.isComplete(game)).toBe(true);
  expect(totals(game.rounds, 3)).toEqual([830, 330, 80]);
  expect(ranking(totals(game.rounds, 3))).toEqual([
    { index: 0, place: 1 },
    { index: 1, place: 2 },
    { index: 2, place: 3 },
  ]);
});
