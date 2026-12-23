import { afterEach, describe, expect, it, vi } from "vitest";
import type { Game } from "./games/types";
import { wizard } from "./games/wizard";
import {
  continueGame,
  counterGameNames,
  emptyStore,
  groupHistoryByGameName,
  loadStore,
  rememberSet,
  STORAGE_KEY,
  watchStore,
} from "./storage";
afterEach(() => vi.unstubAllGlobals());
describe("local data", () => {
  it("does not reload an older persisted snapshot just because the tab gains focus", () => {
    const events = new EventTarget();
    vi.stubGlobal("window", events);
    const update = vi.fn();
    const stop = watchStore(update);
    events.dispatchEvent(new Event("focus"));
    expect(update).not.toHaveBeenCalled();
    stop();
  });
  it("adopts another tab’s game before a preference update and stops watching on cleanup", () => {
    const events = new EventTarget();
    vi.stubGlobal("window", events);
    let data = emptyStore();
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(data) });
    let staleTab = emptyStore();
    const stop = watchStore((next) => {
      staleTab = next;
    });
    data = { ...data, sets: [{ id: "new", players: ["Alex", "Sam"] }] };
    const event = new Event("storage");
    Object.defineProperty(event, "key", { value: STORAGE_KEY });
    events.dispatchEvent(event);
    staleTab = { ...staleTab, languagePreference: "de" };
    expect(staleTab.sets).toEqual(data.sets);
    stop();
    data = emptyStore();
    events.dispatchEvent(event);
    expect(staleTab.sets).toHaveLength(1);
  });
  it("remembers only the last ten unique player sets, regardless of seating order", () => {
    let sets = Array.from({ length: 12 }, (_, i) => ({
      id: String(i),
      players: [`Player ${i}`, "Alex"],
    }));
    sets = rememberSet(sets, ["Alex", "Player 5"]);
    expect(sets).toHaveLength(10);
    expect(sets[0].players).toEqual(["Alex", "Player 5"]);
    expect(sets.filter((s) => s.players.includes("Player 5"))).toHaveLength(1);
  });
  it("does not mutate the existing player sets", () => {
    const original = [{ id: "1", players: ["Alex", "Sam"] }];
    const names = ["Pat", "Alex"];
    const result = rememberSet(original, names);
    names.reverse();
    expect(original).toEqual([{ id: "1", players: ["Alex", "Sam"] }]);
    expect(result[0].players).toEqual(["Pat", "Alex"]);
  });
  it("survives missing, corrupt and blocked storage", () => {
    for (const value of [null, "bad json", "null", "{}"]) {
      vi.stubGlobal("localStorage", { getItem: () => value });
      expect(loadStore()).toEqual(emptyStore());
    }
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    expect(loadStore()).toEqual(emptyStore());
  });
  it("loads settings and complete progress without losing draft entries", () => {
    const data = {
      ...emptyStore(),
      languagePreference: "de",
      theme: "dark",
      active: { counter: { id: "test", draft: ["0", "-5"] } },
    };
    vi.stubGlobal("localStorage", {
      getItem: (key: string) =>
        key === STORAGE_KEY ? JSON.stringify(data) : null,
    });
    expect(loadStore()).toEqual(data);
  });
  it("does not carry the old automatically saved English value forward", () => {
    const data = { ...emptyStore(), language: "en", theme: "dark" };
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(data) });
    expect(loadStore()).toStrictEqual({ ...emptyStore(), theme: "dark" });
  });
  it("retains an old German selection as an explicit preference", () => {
    const data = { ...emptyStore(), language: "de" };
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(data) });
    expect(loadStore()).toStrictEqual({
      ...emptyStore(),
      languagePreference: "de",
    });
  });
  it("resumes older Wizard games without enforcing the saved bid restriction", () => {
    const game: Game & { restricted: boolean } = {
      id: "legacy-wizard",
      kind: "wizard",
      players: ["Cora", "Ada", "Ben"],
      target: 100,
      restricted: true,
      starter: 0,
      rounds: [],
      stage: "bids",
      draft: ["", "", ""],
      bids: ["1", "0", "0"],
      keepPlaying: false,
      createdAt: "2026-12-22T18:00:00Z",
    };
    const data = { ...emptyStore(), active: { wizard: game } };
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(data) });
    const resumed = loadStore().active.wizard!;
    expect(resumed.bids).toEqual(game.bids);
    expect(wizard.validateDraft(resumed)).toBe(true);
  });
});

describe("continuing past games", () => {
  const counter: Game = {
    id: "past-counter",
    kind: "counter",
    players: ["Cora", "Ada", "Ben"],
    target: 100,
    starter: 0,
    rounds: [{ scores: [100, 90, 50] }],
    stage: "scores",
    draft: ["3", "", "-2"],
    bids: ["", "", ""],
    keepPlaying: false,
    createdAt: "2026-12-22T18:00:00Z",
    finishedAt: "2026-12-22T18:30:00Z",
  };
  const earlyWizard: Game = {
    ...counter,
    id: "past-wizard",
    kind: "wizard",
    rounds: [{ scores: [20, 30, 20], bids: [0, 1, 0], actual: [0, 1, 0] }],
    stage: "actual",
    starter: 2,
    bids: ["1", "1", "0"],
    draft: ["1", "", ""],
  };

  it("keeps a named Counter's name when loading and continuing it", () => {
    const data = { ...emptyStore(), history: [{ ...counter, name: "Rummy" }] };
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(data) });
    expect(continueGame(loadStore(), counter.id).active.counter?.name).toBe("Rummy");
  });

  it("suggests unique past Counter names using the newest spelling", () => {
    const history = [
      { ...counter, name: " Rummy " },
      { ...earlyWizard, name: "Wizard alias" },
      { ...counter, name: "   " },
      counter,
      { ...counter, name: "rummy" },
      { ...counter, name: "Hearts" },
    ];
    expect(counterGameNames(history)).toEqual(["Rummy", "Hearts"]);
    expect(counterGameNames([counter, earlyWizard])).toEqual([]);
  });

  it("groups history in encounter order without mixing game types and custom labels", () => {
    const named = { ...counter, id: "named", name: "Wizard" };
    const older = { ...counter, id: "older", name: "wizard" };
    const unnamed = { ...counter, id: "blank", name: " " };
    expect(groupHistoryByGameName([named, earlyWizard, unnamed, older, counter])).toEqual([
      { key: "counter:wizard", kind: "counter", name: "Wizard", games: [named, older] },
      { key: "wizard", kind: "wizard", name: undefined, games: [earlyWizard] },
      { key: "counter", kind: "counter", name: undefined, games: [unnamed, counter] },
    ]);
    expect(groupHistoryByGameName([])).toEqual([]);
  });

  it("moves a past counter into the active slot without discarding draft scores", () => {
    const otherWizard = {
      ...earlyWizard,
      id: "active-wizard",
      finishedAt: undefined,
    };
    const store = {
      ...emptyStore(),
      active: {
        counter: { ...counter, id: "active-counter", finishedAt: undefined },
        wizard: otherWizard,
      },
      history: [earlyWizard, counter],
    };
    const resumed = continueGame(store, counter.id);
    expect(resumed.history).toEqual([earlyWizard]);
    expect(resumed.active.counter).toEqual({
      ...counter,
      finishedAt: undefined,
      keepPlaying: true,
    });
    expect(resumed.active.counter).not.toHaveProperty("finishedAt");
    expect(resumed.active.wizard).toBe(otherWizard);
    expect(continueGame(resumed, counter.id)).toBe(resumed);
  });

  it("does not switch a counter to keep-playing mode below the target", () => {
    const belowTarget = { ...counter, target: 101 };
    const store = { ...emptyStore(), history: [belowTarget] };
    expect(continueGame(store, counter.id).active.counter?.keepPlaying).toBe(
      false,
    );
  });

  it.each([
    [-99, false],
    [-100, true],
    [-101, true],
  ])(
    "resumes a Counter at %i against a target of -100",
    (score, keepPlaying) => {
      const negativeTarget = {
        ...counter,
        target: -100,
        rounds: [{ scores: [score, 20, 50] }],
      };
      const store = { ...emptyStore(), history: [negativeTarget] };
      expect(continueGame(store, counter.id).active.counter?.keepPlaying).toBe(
        keepPlaying,
      );
    },
  );

  it("resumes an early-finished Wizard game at its saved stage", () => {
    const store = { ...emptyStore(), history: [earlyWizard] };
    const resumed = continueGame(store, earlyWizard.id);
    expect(resumed.history).toEqual([]);
    expect(resumed.active.wizard).toEqual({
      ...earlyWizard,
      finishedAt: undefined,
    });
    expect(resumed.active.wizard).not.toHaveProperty("finishedAt");
  });

  it("leaves a Wizard game with all rounds complete in history", () => {
    const complete = {
      ...earlyWizard,
      rounds: Array.from({ length: 20 }, () => earlyWizard.rounds[0]),
      stage: "tally" as const,
    };
    const store = { ...emptyStore(), history: [complete] };
    expect(continueGame(store, complete.id)).toBe(store);
  });
});
