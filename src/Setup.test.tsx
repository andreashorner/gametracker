import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import Setup from "./Setup";
import { de, en } from "./i18n";
import type { GameKind } from "./games/types";
import { findElement } from "./testElements";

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
  expect(html).toContain(t.roundCount(20));
});

it("allows signed Counter targets with a keyboard that can enter a minus sign", () => {
  const { html } = savedSetButtons("counter", 2);
  expect(html).toMatch(
    /id="target"[^>]*inputMode="text"[^>]*min="-1000000"[^>]*max="1000000"/i,
  );
});

describe("Counter game names", () => {
  const pastGameNames = ["Cribbage", "Hearts"];
  const targetPlayers = ["Alex", "Sam"];
  const setupProps = {
    t: en,
    sets: [{ id: "test-set", players: targetPlayers }],
    onDeleteSet: () => {},
    onBack: () => {},
  };

  it("shows suggestions only for Counter when names have been used before", () => {
    const onStart = vi.fn();
    for (const kind of ["counter", "wizard"] as const) {
      const html = renderToStaticMarkup(
        <Setup {...setupProps} kind={kind} pastGameNames={pastGameNames} onStart={onStart} />,
      );
      if (kind === "counter") {
        expect(html).toContain(en.gameNameOptional);
        expect(html).toContain(en.pastGameNames);
        expect(html).toContain('type="button">Cribbage</button>');
      } else {
        expect(html).not.toContain(en.gameNameOptional);
        expect(html).not.toContain("Cribbage");
      }
    }
    const { html } = savedSetButtons("counter", 2);
    expect(html).toContain(en.gameNameOptional);
    expect(html).not.toContain(en.pastGameNames);
  });

  it.each([
    ["  Rummy  ", false, "Rummy"],
    ["   ", false, undefined],
    ["   ", true, undefined],
    ["cr", false, "Cribbage"],
  ] as const)("submits %j (invalid players: %s) as %j", (value, invalid, expected) => {
    const onStart = vi.fn();
    type Tree = ReturnType<typeof Setup>;
    const actions: ((tree: Tree) => void)[] = [
      (tree) =>
        findElement<{ id: string; onChange: (e: { target: { value: string } }) => void }>(
          tree, (el) => el.props.id === "game-name",
        )!.props.onChange({ target: { value } }),
    ];
    if (value === "cr") {
      actions.push((tree) => {
        const suggestion = findElement<{ children: string; onClick: () => void }>(
          tree, (el) => el.type === "button" && el.props.children === "Cribbage",
        );
        expect(suggestion).toBeDefined();
        expect(findElement<{ children: string }>(
          tree, (el) => el.type === "button" && el.props.children === "Hearts",
        )).toBeUndefined();
        suggestion!.props.onClick();
      });
    }
    if (!invalid) {
      actions.push((tree) =>
        findElement<{ className: string; children: { props: { onClick: () => void } }[] }>(
          tree, (el) => el.props.className === "saved-set",
        )!.props.children[0].props.onClick(),
      );
    }
    actions.push((tree) =>
      findElement<{ onSubmit: (e: { preventDefault: () => void }) => void }>(
        tree, (el) => el.type === "form",
      )!.props.onSubmit({ preventDefault: () => {} }),
    );
    function SetupInteraction() {
      const tree = Setup({ ...setupProps, kind: "counter", pastGameNames, onStart });
      actions.shift()?.(tree);
      return tree;
    }
    const html = renderToStaticMarkup(<SetupInteraction />);
    if (invalid) {
      expect(onStart).not.toHaveBeenCalled();
      expect(html).toContain(en.namesInvalid);
    } else {
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(onStart.mock.calls[0][1]).toEqual(targetPlayers);
      if (expected) expect(onStart.mock.calls[0][0]).toHaveProperty("name", expected);
      else expect(onStart.mock.calls[0][0]).not.toHaveProperty("name");
    }
  });
});
