import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GameView from "./GameView";
import type { Game } from "./games/types";
import { de, en, type Translation } from "./i18n";

const game: Game = {
  id: "counter-test",
  kind: "counter",
  players: ["Maya", "Leo", "Nina", "Owen"],
  target: 100,
  starter: 0,
  rounds: [],
  stage: "scores",
  draft: ["24", "28", "-4", "15.5"],
  bids: [],
  keepPlaying: false,
  createdAt: "2026-12-22T18:00:00Z",
};

function render(
  draft: string[],
  t: Translation,
  overrides: Partial<Game> = {},
) {
  const noop = () => {};
  return renderToStaticMarkup(
    <GameView
      game={{ ...game, draft, ...overrides }}
      t={t}
      onChange={noop}
      onFinish={noop}
      onBack={noop}
      onNew={noop}
      onHistory={noop}
    />,
  );
}

describe.each([en, de])("counter score-entry feedback", (t) => {
  it.each(["15.5", "1000001", "-1000001"])(
    "identifies the invalid player for %s and explains how to fix it",
    (value) => {
      const html = render(["24", "28", "-4", value], t);
      expect(html).toContain(`Owen: ${t.counterScoreInvalid}`);
      expect(html).toMatch(/id="score-3"[^>]*aria-invalid="true"/);
      expect(html).toContain('aria-describedby="counter-score-error"');
      expect(html).toContain('role="alert"');
      expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
    },
  );

  it("accepts zero, signed whole numbers and both boundaries without an error", () => {
    const html = render(["0", "-4", "1000000", "-1000000"], t);
    expect(html).not.toContain('aria-invalid="true"');
    expect(html).not.toContain('role="alert"');
    expect(html).toContain(t.enterScores);
    expect(html).not.toMatch(/<button[^>]*type="submit"[^>]*disabled/);
  });

  it("does not show invalid-score feedback for an untouched empty field", () => {
    const html = render(["24", "28", "-4", ""], t);
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('aria-invalid="true"');
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
  });
});

describe("Counter games with a negative target", () => {
  it.each([
    [["20", "-15", "0", "-5"], true],
    [["20", "-15", "", "-5"], false],
    [["20", "-15", "0", "-1.5"], false],
  ] as const)(
    "validates round scores %j independently of the target",
    (draft, valid) => {
      const html = render([...draft], en, { target: -100 });
      expect(html).toContain(`${en.targetScore}: -100`);
      expect(/<button[^>]*type="submit"[^>]*disabled/.test(html)).toBe(!valid);
    },
  );

  it("offers the next round before the negative target is reached", () => {
    const html = render([], en, {
      target: -100,
      rounds: [{ scores: [20, -99, 0, 5] }],
      stage: "tally",
    });
    expect(html).toContain(en.nextRound);
    expect(html).not.toContain(en.targetHit);
  });

  it("names the player with the lowest total when the negative target is reached", () => {
    const html = render([], en, {
      target: -100,
      rounds: [{ scores: [20, -110, 0, -100] }],
      stage: "tally",
    });
    expect(html).toContain(en.targetHit);
    expect(html).toContain("<h2>Leo</h2>");
    expect(html).toContain(`${en.winner} · -110 ${en.pointsUnit}`);
    expect(html).toContain(en.keepPlaying);
  });
});

describe("game name labels", () => {
  it.each([undefined, "2026-12-22T18:30:00Z"])(
    "shows the Counter name with finish date %s",
    (finishedAt) => {
      const html = render(game.draft, en, { name: "Rummy", finishedAt });
      expect(html).toMatch(/<h1[^>]*>.*Rummy.*<\/h1>/);
    },
  );

  it("falls back to the game type for unnamed Counters and ignores Wizard names", () => {
    expect(render(game.draft, en)).toMatch(/<h1[^>]*>Scorepad<\/h1>/);
    const wizard = render([], en, { kind: "wizard", name: "Rummy", stage: "bids" });
    expect(wizard).toContain(`<h1>${en.wizard}</h1>`);
    expect(wizard).not.toContain("Rummy");
  });
});

it.each([en, de])("shows only the target as finished Scorepad metadata", (t) => {
  const html = render([], t, {
    target: -150,
    rounds: [{ scores: [20, -170, 0, -100] }],
    stage: "tally",
    finishedAt: "2026-12-22T18:30:00Z",
  });

  expect(html).toContain(`<p>${t.targetScore}: -150</p>`);
});
