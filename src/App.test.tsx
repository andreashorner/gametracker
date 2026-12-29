import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import type { Game } from "./games/types";
import { emptyStore, type Store } from "./storage";
import { findElement } from "./testElements";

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
    ["en", "Play", "Just you and your game.", "Scorepad"],
    ["de", "Spielen", "Nur ihr und euer Spiel.", "Punkteblock"],
  ] as const)(
    "renders the homepage without the banner in %s",
    (language, heading, banner, gameTitle) => {
      const store = { ...emptyStore(), languagePreference: language };
      vi.stubGlobal("matchMedia", () => ({ matches: false }));
      vi.stubGlobal("navigator", {});
      vi.stubGlobal("location", { hash: "#/" });
      vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(store) });
      const markup = renderToStaticMarkup(<App />);
      expect(markup).toContain(`<h1>${heading}</h1>`);
      expect(markup).toContain(`<h2>${gameTitle}</h2>`);
      expect(markup).not.toContain('class="hero"');
      expect(markup).not.toContain(language === "en" ? "New Scorepad" : "Neuer Punkteblock");
      for (const kind of ["counter", "wizard"]) {
        const card = markup
          .split(`<article class="game-card ${kind}">`)[1]
          ?.split("</article>")[0];
        expect(card).toContain(language === "en" ? ">Start<" : ">Starten<");
      }
      expect(markup).not.toContain(banner);
      expect(markup).not.toContain(">02</span>");
    },
  );

  it("shows an active Scorepad's game and round with resume and new game actions", () => {
    const store: Store = {
      ...emptyStore(),
      active: {
        counter: {
          ...pastGame,
          name: "Skyjo",
          finishedAt: undefined,
          stage: "scores",
          rounds: [{ scores: [12, 9, 4, 12] }],
        },
      },
      languagePreference: "en",
    };
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("location", { hash: "#/" });
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(store) });

    const markup = renderToStaticMarkup(<App />);

    expect(markup).toMatch(/Skyjo · .*Round.* 2/);
    expect(markup).toContain("Resume");
    expect(markup).not.toContain("New Scorepad");
    const card = markup
      .split('<article class="game-card counter">')[1]
      ?.split("</article>")[0];
    expect(card).toContain('aria-label="New game: Scorepad"');
  });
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
    const markup = renderHistory(pastGame, language);
    expect(markup).toContain(`>${label}<`);
    expect(markup).not.toContain(language === "en" ? ">New game" : ">Neues Spiel");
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

describe("past game name grouping", () => {
  const history: Game[] = [
    { ...pastGame, id: "rummy-new", name: "Rummy" },
    { ...pastGame, id: "wizard", kind: "wizard" },
    pastGame,
    { ...pastGame, id: "rummy-old", name: "rummy" },
  ];

  function renderList(hash: string, games = history, grouped = false) {
    const store = { ...emptyStore(), history: games, languagePreference: "en" };
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("location", { hash });
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(store) });
    let toggled = false;
    function HistoryInteraction() {
      const tree = App();
      if (grouped && !toggled) {
        toggled = true;
        findElement<{ type: string; onChange: (e: { target: { checked: boolean } }) => void }>(
          tree, (el) => el.type === "input" && el.props.type === "checkbox",
        )!.props.onChange({ target: { checked: true } });
      }
      return tree;
    }
    return renderToStaticMarkup(<HistoryInteraction />);
  }

  it("shows game names in history and Recently played without grouping by default", () => {
    for (const hash of ["#/history", "#/"]) {
      const html = renderList(hash);
      expect(html).toContain("<strong>Rummy</strong>");
      expect(html).toContain("<strong>Scorepad</strong>");
      expect(html).not.toContain('class="history-group"');
    }
    expect(renderList("#/history")).toContain("Group by game name");
    expect(renderList("#/")).not.toContain("Group by game name");
  });

  it("groups the selected history tab when the checkbox is enabled", () => {
    const all = renderList("#/history", history, true);
    expect(all).toContain('<span>Rummy</span><span class="pill">2 games</span>');
    expect(all).toContain('<span>Scorepad</span><span class="pill">1 game</span>');
    expect(all).toContain('<span>Wizard</span><span class="pill">1 game</span>');
    const counter = renderList("#/past/counter", history, true);
    expect(counter).toContain('<span>Rummy</span><span class="pill">2 games</span>');
    expect(counter).not.toContain("<strong>Wizard</strong>");
  });

  it("does not offer grouping for Wizard-only or empty tabs", () => {
    expect(renderList("#/past/wizard")).not.toContain("Group by game name");
    const empty = renderList("#/history", []);
    expect(empty).not.toContain("Group by game name");
    expect(empty).toContain("No finished games yet.");
  });

  it("suggests names from past games in Counter setup, not Wizard setup", () => {
    expect(renderList("#/setup/counter")).toContain('type="button">Rummy</button>');
    expect(renderList("#/setup/wizard")).not.toContain("Rummy");
  });
});
