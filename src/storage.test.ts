import { afterEach, describe, expect, it, vi } from "vitest";
import type { Game } from "./games/types";
import { wizard } from "./games/wizard";
import {
  emptyStore,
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
    staleTab = { ...staleTab, language: "de" };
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
      language: "de",
      theme: "dark",
      active: { counter: { id: "test", draft: ["0", "-5"] } },
    };
    vi.stubGlobal("localStorage", {
      getItem: (key: string) =>
        key === STORAGE_KEY ? JSON.stringify(data) : null,
    });
    expect(loadStore()).toEqual(data);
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
