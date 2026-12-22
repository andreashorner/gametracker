import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import type { Game } from "./games/types";
import { emptyStore, type Store } from "./storage";

const pastGame: Game = {
  id: "past-game",
  kind: "counter",
  players: ["Maya", "Leo", "Nina", "Owen"],
  target: 100,
  starter: 0,
  rounds: [],
  stage: "tally",
  draft: ["", "", "", ""],
  bids: ["", "", "", ""],
  keepPlaying: false,
  createdAt: "2026-12-22T18:00:00Z",
  finishedAt: "2026-12-22T18:30:00Z",
};

function renderHistory(
  game: Game,
  languagePreference: Store["languagePreference"],
  locale: Partial<Pick<Navigator, "language" | "languages">> = {},
  hash = `#/history/${game.id}`,
) {
  const store = { ...emptyStore(), history: [game], languagePreference };
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("navigator", locale);
  vi.stubGlobal("location", { hash });
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(store) });
  return renderToStaticMarkup(<App />);
}

afterEach(() => vi.unstubAllGlobals());

describe("homepage", () => {
  it.each([
    ["en", "What are we playing?", "Just you and your game."],
    ["de", "Was spielen wir?", "Nur ihr und euer Spiel."],
  ] as const)(
    "renders the homepage without the banner in %s",
    (language, heading, banner) => {
      const store = { ...emptyStore(), languagePreference: language };
      vi.stubGlobal("matchMedia", () => ({ matches: false }));
      vi.stubGlobal("navigator", {});
      vi.stubGlobal("location", { hash: "#/" });
      vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(store) });
      const markup = renderToStaticMarkup(<App />);
      expect(markup).toContain(`<h2>${heading}</h2>`);
      expect(markup).not.toContain(banner);
      expect(markup).not.toContain(">02</span>");
    },
  );
});

describe("browser language defaults", () => {
  it.each([
    [{ languages: ["fr-FR", "DE-CH", "en-US"] }, "Spiel fortsetzen"],
    [{ languages: ["en-GB", "de-DE"] }, "Continue game"],
    [{ languages: [], language: "de-AT" }, "Spiel fortsetzen"],
    [{ languages: ["fr-FR", "es-ES"] }, "Continue game"],
    [{}, "Continue game"],
  ] as const)("uses %j when no language is saved", (locale, label) => {
    expect(renderHistory(pastGame, undefined, locale)).toContain(`>${label}<`);
  });

  it("uses a saved English preference over a German browser", () => {
    expect(renderHistory(pastGame, "en", { language: "de-DE" })).toContain(
      ">Continue game<",
    );
  });
});

describe("past game details", () => {
  it("shows the lowest total in the history list and summary for a negative target", () => {
    const game = {
      ...pastGame,
      target: -100,
      rounds: [{ scores: [20, -110, 0, -100] }],
    };
    const list = renderHistory(game, "en", {}, "#/history");
    expect(list).toMatch(
      /history-result[\s\S]*?<strong>Leo<\/strong><span>-110 /,
    );
    const summary = renderHistory(game, "en");
    expect(summary).toContain("<h2>Leo</h2>");
    expect(summary).toMatch(
      /Place 1[\s\S]*?>Leo<\/span>[\s\S]*?<strong>-110<\/strong>/,
    );
  });

  it.each([
    ["en", "Continue game"],
    ["de", "Spiel fortsetzen"],
  ] as const)("offers to continue a past counter in %s", (language, label) => {
    expect(renderHistory(pastGame, language)).toContain(`>${label}<`);
  });

  it("offers to continue Wizard only before its scheduled final round", () => {
    const rounds = Array.from({ length: 15 }, (_, i) => ({
      scores: [20 + 10 * (i + 1), 20, 20, 20],
      bids: [i + 1, 0, 0, 0],
      actual: [i + 1, 0, 0, 0],
    }));
    const wizard = { ...pastGame, kind: "wizard" as const };
    expect(
      renderHistory({ ...wizard, rounds: rounds.slice(0, -1) }, "en"),
    ).toContain(">Continue game<");
    expect(renderHistory({ ...wizard, rounds }, "en")).not.toContain(
      ">Continue game<",
    );
  });
});
