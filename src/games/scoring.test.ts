import { describe, expect, it } from "vitest";
import {
  ranking,
  targetReached,
  totals,
  validScores,
  validTarget,
  winnerIndices,
} from "./counter";
import {
  roundOrder,
  validActual,
  validBids,
  wizardRoundCount,
  wizardScore,
} from "./wizard";

describe("generic counter", () => {
  it("ranks in score order with shared places for ties without changing seating order", () => {
    const scores = [20, 70, 70, -10];
    expect(ranking(scores)).toEqual([
      { index: 1, place: 1 },
      { index: 2, place: 1 },
      { index: 0, place: 3 },
      { index: 3, place: 4 },
    ]);
    expect(scores).toEqual([20, 70, 70, -10]);
  });
  it("accumulates all rounds, including zero and negative scores", () => {
    expect(
      totals([{ scores: [20, 0, -10] }, { scores: [-5, 40, 30] }], 3),
    ).toEqual([15, 40, 20]);
    expect(totals([], 3)).toEqual([0, 0, 0]);
  });
  it("uses the highest total, not the first player to cross the target", () => {
    const scores = totals(
      [{ scores: [90, 80, 20] }, { scores: [15, 40, 10] }],
      3,
    );
    expect(targetReached(scores, 100)).toBe(true);
    expect(winnerIndices(scores)).toEqual([1]);
  });
  it("recognizes exact targets and shared wins", () => {
    expect(targetReached([99, 0], 100)).toBe(false);
    expect(targetReached([100, 100, 20], 100)).toBe(true);
    expect(winnerIndices([100, 100, 20])).toEqual([0, 1]);
    expect(winnerIndices([-20, -5])).toEqual([1]);
  });
  it.each(["-1000000", "-1", "1", "1000000"])(
    "accepts %s as a Counter target",
    (value) => expect(validTarget(value)).toBe(true),
  );
  it.each(["", " ", "-", "0", "-0", "-1.5", "-1000001", "1000001"])(
    "rejects %j as a Counter target",
    (value) => expect(validTarget(value)).toBe(false),
  );
  it("recognizes negative targets only when a total meets or falls below them", () => {
    expect(targetReached([], -100)).toBe(false);
    expect(targetReached([20, -99], -100)).toBe(false);
    expect(targetReached([20, -100], -100)).toBe(true);
    expect(targetReached([20, -110], -100)).toBe(true);
  });
  it("ranks the lowest totals first for a negative target and shares ties", () => {
    const scores = [-100, -110, 20, -110];
    expect(winnerIndices(scores, -100)).toEqual([1, 3]);
    expect(ranking(scores, -100)).toEqual([
      { index: 1, place: 1 },
      { index: 3, place: 1 },
      { index: 0, place: 3 },
      { index: 2, place: 4 },
    ]);
  });
  it("recomputes totals and winners when an earlier round is edited", () => {
    const rounds = [{ scores: [50, 30] }, { scores: [30, 60] }];
    expect(winnerIndices(totals(rounds, 2))).toEqual([1]);
    rounds[0] = { scores: [90, 20] };
    expect(totals(rounds, 2)).toEqual([120, 80]);
    expect(winnerIndices(totals(rounds, 2))).toEqual([0]);
  });
  it("requires every score and rejects nonfinite, fractional or excessive values", () => {
    expect(validScores(["0", "-10", "30"])).toBe(true);
    for (const values of [
      [],
      ["", "0"],
      [" ", "5"],
      ["NaN", "2"],
      ["Infinity"],
      ["1.5"],
      ["1000001"],
    ])
      expect(validScores(values)).toBe(false);
  });
});
describe("Wizard", () => {
  it.each([
    [3, 20],
    [4, 15],
    [5, 12],
    [6, 10],
  ])("has %i players play %i rounds", (players, rounds) =>
    expect(wizardRoundCount(players)).toBe(rounds),
  );
  it.each([0, 1, 2, 7, 3.5])("rejects unsupported player count %s", (players) =>
    expect(() => wizardRoundCount(players)).toThrow(),
  );
  it.each([
    [0, 0, 20],
    [1, 1, 30],
    [5, 5, 70],
    [0, 2, -20],
    [3, 1, -20],
    [2, 3, -10],
  ])("scores bid %i and actual %i as %i", (bid, actual, score) =>
    expect(wizardScore(bid, actual)).toBe(score),
  );
  it("rotates from the random initial starter and wraps around", () => {
    expect(roundOrder(4, 2, 1)).toEqual([2, 3, 0, 1]);
    expect(roundOrder(4, 2, 2)).toEqual([3, 0, 1, 2]);
    expect(roundOrder(4, 2, 3)).toEqual([0, 1, 2, 3]);
    expect(roundOrder(4, 2, 5)).toEqual([2, 3, 0, 1]);
  });
  it("accepts bid totals equal to, above, or below the card count", () => {
    expect(validBids(["1", "0", "0"], 1)).toBe(true);
    expect(validBids(["1", "1", "0"], 1)).toBe(true);
    expect(validBids(["0", "0", "0"], 1)).toBe(true);
  });
  it("requires all bids within the current card count", () => {
    for (const bids of [
      ["", "0", "0"],
      ["-1", "0", "0"],
      ["2", "0", "0"],
      ["0.5", "0", "0"],
    ])
      expect(validBids(bids, 1)).toBe(false);
  });
  it("requires actual tricks to exactly sum to the number of cards", () => {
    expect(validActual(["0", "1", "0"], 1)).toBe(true);
    expect(validActual(["2", "1", "0", "0"], 3)).toBe(true);
    for (const values of [
      ["0", "0", "0"],
      ["1", "1", "0"],
      ["2", "-1", "0"],
      [".5", ".5", "0"],
      ["", "1", "0"],
    ])
      expect(validActual(values, 1)).toBe(false);
  });
  it("scores a complete 20-round game and supports recalculating corrected rounds", () => {
    const rounds = Array.from({ length: 20 }, (_, i) => ({
      bids: [i + 1, 0, 0],
      actual: [i + 1, 0, 0],
      scores: [wizardScore(i + 1, i + 1), 20, 20],
    }));
    expect(totals(rounds, 3)).toEqual([2500, 400, 400]);
    expect(winnerIndices(totals(rounds, 3))).toEqual([0]);
    rounds[0] = { bids: [1, 0, 0], actual: [0, 1, 0], scores: [-10, -10, 20] };
    expect(totals(rounds, 3)).toEqual([2460, 370, 400]);
  });
});
