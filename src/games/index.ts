import { counter } from "./counter";
import { wizard } from "./wizard";
import type { GameKind, GameModule } from "./types";

export const games: Record<GameKind, GameModule> = { counter, wizard };
export const gameKinds = Object.keys(games) as GameKind[];
