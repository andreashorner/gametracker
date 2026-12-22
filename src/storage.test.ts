import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyStore, loadStore, rememberSet, STORAGE_KEY } from "./storage";
afterEach(() => vi.unstubAllGlobals());
describe("local data", () => {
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
});
