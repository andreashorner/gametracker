import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Setup from "./Setup";
import { de, en } from "./i18n";
import type { GameKind } from "./games/types";

function savedSetButtons(kind: GameKind, count: number, t = en) {
  const players = Array.from({ length: count }, (_, i) => `Guest ${i + 1}`);
  const html = renderToStaticMarkup(
    <Setup
      kind={kind}
      t={t}
      sets={[{ id: "crowd", players }]}
      onDeleteSet={() => {}}
      onBack={() => {}}
      onStart={() => {}}
    />,
  );
  const buttons = [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].map(
    ([button]) => button,
  );
  return {
    html,
    apply: buttons.find((button) => button.includes(players.join(", "))),
    remove: buttons.find((button) =>
      button.includes(`aria-label="${t.deleteSet}"`),
    ),
  };
}

describe("saved player set suggestions", () => {
  it.each([1, 2, 7])("does not offer a %i-player set for Wizard", (count) => {
    const { apply, remove } = savedSetButtons("wizard", count);
    expect(apply).toContain('disabled=""');
    expect(apply).toContain('aria-describedby="set-crowd-hint"');
    expect(apply).toContain(en.wizardCount);
    expect(remove).toBeDefined();
    expect(remove).not.toContain("disabled");
  });

  it.each([3, 4, 5, 6])("keeps %i-player Wizard sets available", (count) => {
    const { apply } = savedSetButtons("wizard", count);
    expect(apply).toBeDefined();
    expect(apply).not.toContain("disabled");
    expect(apply).not.toContain(en.wizardCount);
  });

  it.each([1, 2, 3, 6, 7])(
    "keeps %i-player Counter sets available",
    (count) => {
      const { apply } = savedSetButtons("counter", count);
      expect(apply).toBeDefined();
      expect(apply).not.toContain("disabled");
    },
  );

  it("explains unavailable sets in the selected language", () => {
    expect(savedSetButtons("wizard", 2, de).apply).toContain(de.wizardCount);
  });
});

it.each([en, de])("shows Wizard setup without a house-rule toggle", (t) => {
  const { html } = savedSetButtons("wizard", 3, t);
  expect(html).not.toContain('type="checkbox"');
  expect(html).toContain(t.starterHelp);
});

it("allows signed Counter targets with a keyboard that can enter a minus sign", () => {
  const { html } = savedSetButtons("counter", 2);
  expect(html).toMatch(
    /id="target"[^>]*inputMode="text"[^>]*min="-1000000"[^>]*max="1000000"/i,
  );
});
