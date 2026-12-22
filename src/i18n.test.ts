import { describe, expect, it } from "vitest";
import { de, en } from "./i18n";

describe("counted round labels", () => {
  it.each([
    [0, "0 Runden", "0 rounds"],
    [1, "1 Runde", "1 round"],
    [2, "2 Runden", "2 rounds"],
  ])("inflects %i rounds in both languages", (count, german, english) => {
    expect(de.roundCount(count)).toBe(german);
    expect(en.roundCount(count)).toBe(english);
  });
});

describe("German sentence labels", () => {
  it("keeps German nouns capitalized without changing English units", () => {
    expect(de.pointsUnit).toBe("Punkte");
    expect(de.playersUnit).toBe("Mitspielende");
    expect(en.pointsUnit).toBe("points");
    expect(en.playersUnit).toBe("players");
  });

  it("puts the round number before the German verb", () => {
    expect(de.editRound(1)).toBe("Runde 1 bearbeiten");
    expect(en.editRound(1)).toBe("Edit round 1");
  });
});
