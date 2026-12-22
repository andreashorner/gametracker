import type { Game, PlayerSet } from "./games/types";
export type Store = {
  active: Partial<Record<"counter" | "wizard", Game>>;
  history: Game[];
  sets: PlayerSet[];
  language: "en" | "de";
  theme: "system" | "light" | "dark";
};
export const STORAGE_KEY = "gametracker.v1";
export function emptyStore(): Store {
  return { active: {}, history: [], sets: [], language: "en", theme: "system" };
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
    return {
      ...emptyStore(),
      ...parsed,
      language: parsed.language === "de" ? "de" : "en",
      theme: ["light", "dark"].includes(parsed.theme) ? parsed.theme : "system",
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
  window.addEventListener("focus", refresh);
  return () => {
    window.removeEventListener("storage", changed);
    window.removeEventListener("focus", refresh);
  };
}
