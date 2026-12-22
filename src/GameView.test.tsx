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
  restricted: false,
  starter: 0,
  rounds: [],
  stage: "scores",
  draft: ["24", "28", "-4", "15.5"],
  bids: [],
  keepPlaying: false,
  createdAt: "2026-12-22T18:00:00Z",
};

function render(draft: string[], t: Translation) {
  const noop = () => {};
  return renderToStaticMarkup(
    <GameView
      game={{ ...game, draft }}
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
    expect(html).toContain(t.negativeHelp);
    expect(html).not.toMatch(/<button[^>]*type="submit"[^>]*disabled/);
  });

  it("does not show invalid-score feedback for an untouched empty field", () => {
    const html = render(["24", "28", "-4", ""], t);
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('aria-invalid="true"');
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
  });
});
