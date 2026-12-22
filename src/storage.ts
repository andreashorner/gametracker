import type { Game, PlayerSet } from "./games/types";
import { targetReached, totals } from "./games/counter";
import { wizardRoundCount } from "./games/wizard";
import type { Language } from "./i18n";
export type Store = {
  active: Partial<Record<"counter" | "wizard", Game>>;
  history: Game[];
  sets: PlayerSet[];
  languagePreference?: Language;
  theme: "system" | "light" | "dark";
};
export const STORAGE_KEY = "gametracker.v1";
export function emptyStore(): Store {
  return { active: {}, history: [], sets: [], theme: "system" };
}
export function canContinueGame(game: Game): boolean {
  return (
    !!game.finishedAt &&
    (game.kind === "counter" ||
      game.rounds.length < wizardRoundCount(game.players.length))
  );
}
export function continueGame(store: Store, id: string): Store {
  const game = store.history.find((g) => g.id === id);
  if (!game || !canContinueGame(game)) return store;
  const { finishedAt, ...activeGame } = game;
  if (
    game.kind === "counter" &&
    game.rounds.length > 0 &&
    targetReached(totals(game.rounds, game.players.length), game.target)
  ) {
    activeGame.keepPlaying = true;
  }
  return {
    ...store,
    active: { ...store.active, [game.kind]: activeGame },
    history: store.history.filter((g) => g.id !== id),
  };
}
export function loadStore(): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !Array.isArray(parsed.history) ||
      !Array.isArray(parsed.sets) ||
      !parsed.active ||
      typeof parsed.active !== "object"
    )
      return emptyStore();
    const { language, languagePreference, ...saved } = parsed;
    const preference =
      languagePreference === "en" || languagePreference === "de"
        ? languagePreference
        : language === "de"
          ? language
          : undefined;
    return {
      ...emptyStore(),
      ...saved,
      ...(preference && { languagePreference: preference }),
      theme: ["light", "dark"].includes(saved.theme) ? saved.theme : "system",
    };
  } catch {
    return emptyStore();
  }
}
export function rememberSet(sets: PlayerSet[], players: string[]): PlayerSet[] {
  const signature = (names: string[]) => JSON.stringify([...names].sort());
  return [
    { id: crypto.randomUUID(), players: [...players] },
    ...sets.filter((s) => signature(s.players) !== signature(players)),
  ].slice(0, 10);
}

// An inactive tab must adopt newer games before writing its next change.
export function watchStore(onChange: (store: Store) => void): () => void {
  const refresh = () => onChange(loadStore());
  const changed = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) refresh();
  };
  window.addEventListener("storage", changed);
  return () => {
    window.removeEventListener("storage", changed);
  };
}
