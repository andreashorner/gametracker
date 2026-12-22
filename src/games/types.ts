export type GameKind = "counter" | "wizard";
export type Stage = "scores" | "bids" | "actual" | "tally";
export type Round = { scores: number[]; bids?: number[]; actual?: number[] };
export type Game = {
  id: string;
  kind: GameKind;
  players: string[];
  target: number;
  restricted: boolean;
  starter: number;
  rounds: Round[];
  stage: Stage;
  draft: string[];
  bids: string[];
  keepPlaying: boolean;
  createdAt: string;
  finishedAt?: string;
};
export type PlayerSet = { id: string; players: string[] };

// A new game supplies its rules here; persistence and score sheets are shared.
export type GameModule = {
  minPlayers: number;
  maxPlayers?: number;
  firstStage: Stage;
  roundCount: (players: number) => number | undefined;
  order: (game: Game) => number[];
  validateDraft: (game: Game) => boolean;
  scoreRound: (game: Game) => Round;
  isComplete: (game: Game) => boolean;
};
