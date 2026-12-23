import { useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Plus,
  X,
  Users,
  Flag,
  ShieldCheck,
} from "lucide-react";
import { Avatar, Button, Icon, emptyDraft, gameIcon } from "./ui";
import type { Game, GameKind } from "./games/types";
import type { Translation } from "./i18n";
import { validTarget } from "./games/counter";
import { wizardRoundCount } from "./games/wizard";
import { games } from "./games";
const uid = () => crypto.randomUUID();
export default function Setup({
  kind,
  t,
  sets,
  pastGameNames = [],
  onDeleteSet,
  onBack,
  onStart,
}: {
  kind: GameKind;
  t: Translation;
  sets: { id: string; players: string[] }[];
  pastGameNames?: string[];
  onDeleteSet: (id: string) => void;
  onBack: () => void;
  onStart: (game: Game, originalPlayers: string[]) => void;
}) {
  const rules = games[kind];
  const [players, setPlayers] = useState(
    Array<string>(Math.max(2, rules.minPlayers)).fill(""),
  );
  const [original, setOriginal] = useState<string[] | null>(null);
  const [target, setTarget] = useState("100");
  const [gameName, setGameName] = useState("");
  const [tried, setTried] = useState(false);
  const name = gameName.trim();
  const nameQuery = name.toLowerCase();
  const suggestions = pastGameNames.filter((suggestion) => {
    const key = suggestion.toLowerCase();
    return key !== nameQuery && key.includes(nameQuery);
  });
  const names = players.map((p) => p.trim());
  const validNames =
    names.every((p) => p.length > 0 && p.length <= 30) &&
    new Set(names.map((p) => p.toLocaleLowerCase())).size === names.length;
  const validCount =
    players.length >= rules.minPlayers &&
    (!rules.maxPlayers || players.length <= rules.maxPlayers);
  const targetValid = validTarget(target);
  const changePlayer = (index: number, value: string) => {
    setPlayers((p) => p.map((name, i) => (i === index ? value : name)));
    setOriginal(null);
  };
  const move = (i: number, dir: number) =>
    setPlayers((p) => {
      const next = [...p];
      [next[i], next[i + dir]] = [next[i + dir], next[i]];
      if (!original) setOriginal([...p]);
      return next;
    });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!validNames || !validCount || (kind === "counter" && !targetValid))
      return;
    const game: Game = {
      id: uid(),
      kind,
      ...(kind === "counter" && name ? { name } : {}),
      players: names,
      target: Number(target),
      starter: Math.floor(Math.random() * names.length),
      rounds: [],
      stage: rules.firstStage,
      draft: emptyDraft(names.length),
      bids: emptyDraft(names.length),
      keepPlaying: false,
      createdAt: new Date().toISOString(),
    };
    onStart(game, original?.map((p) => p.trim()) ?? names);
  };
  return (
    <section className="page-section">
      <button className="back-link" onClick={onBack}>
        <Icon icon={ArrowLeft} size={16} />
        {t.backHome}
      </button>
      <div className="page-heading">
        <span className={`game-label ${kind}`}>
          <Icon icon={gameIcon(kind)} size={17} />
          {t[kind]}
        </span>
        <h1>{t.setup}</h1>
        <p>{t.setupSub}</p>
      </div>
      <form className="setup-grid" onSubmit={submit}>
        <div className="panel setup-form">
          <div className="panel-heading">
            <h2>{t.players}</h2>
            <span className="pill">
              {players.length} {t.playersUnit}
            </span>
          </div>
          {kind === "wizard" && <p className="small muted">{t.reorderHelp}</p>}
          <div className="player-fields">
            {players.map((name, i) => (
              <div className="player-field" key={i}>
                <Avatar name={name} index={i} />
                <label className="sr-only" htmlFor={`player-${i}`}>
                  {t.player} {i + 1}
                </label>
                <input
                  id={`player-${i}`}
                  value={name}
                  maxLength={30}
                  placeholder={`${t.player} ${i + 1}`}
                  autoComplete="off"
                  onChange={(e) => changePlayer(i, e.target.value)}
                />
                {kind === "wizard" && (
                  <div className="reorder">
                    <button
                      type="button"
                      className="icon-button"
                      disabled={i === 0}
                      aria-label={`${t.moveUp}: ${name || i + 1}`}
                      onClick={() => move(i, -1)}
                    >
                      <Icon icon={ArrowUp} size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      disabled={i === players.length - 1}
                      aria-label={`${t.moveDown}: ${name || i + 1}`}
                      onClick={() => move(i, 1)}
                    >
                      <Icon icon={ArrowDown} size={15} />
                    </button>
                  </div>
                )}
                <button
                  className="icon-button"
                  type="button"
                  disabled={players.length <= (kind === "wizard" ? 3 : 1)}
                  aria-label={`${t.removePlayer}: ${name || i + 1}`}
                  onClick={() => {
                    setPlayers((p) => p.filter((_, j) => j !== i));
                    setOriginal(null);
                  }}
                >
                  <Icon icon={X} size={17} />
                </button>
              </div>
            ))}
          </div>
          <button
            className="add-player"
            type="button"
            disabled={kind === "wizard" && players.length >= 6}
            onClick={() => {
              setPlayers((p) => [...p, ""]);
              setOriginal(null);
            }}
          >
            <Icon icon={Plus} size={17} />
            {t.addPlayer}
          </button>
          {tried && !validNames && (
            <p className="error" role="alert">
              {t.namesInvalid}
            </p>
          )}
          {!validCount && (
            <p className="error" role="alert">
              {t.wizardCount}
            </p>
          )}
          <hr />
          {kind === "counter" ? (
            <>
              <label className="field-label" htmlFor="target">
                {t.targetScore}
              </label>
              <p className="small muted">{t.targetHelp}</p>
              <div className="target-field">
                <Flag size={20} />
                <input
                  id="target"
                  type="number"
                  inputMode="text"
                  min="-1000000"
                  max="1000000"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                />
                <span>{t.pointsUnit}</span>
              </div>
              {tried && !targetValid && (
                <p className="error">{t.targetInvalid}</p>
              )}
              <div className="game-name-field">
                <label className="field-label" htmlFor="game-name">
                  {t.gameNameOptional}
                </label>
                <input
                  id="game-name"
                  value={gameName}
                  autoComplete="off"
                  onChange={(e) => setGameName(e.target.value)}
                />
                {suggestions.length > 0 && (
                  <div className="game-name-suggestions">
                    <p className="small muted">{t.pastGameNames}</p>
                    <ul>
                      {suggestions.map((suggestion) => (
                        <li key={suggestion}>
                          <button
                            type="button"
                            onClick={() => setGameName(suggestion)}
                          >
                            {suggestion}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="small muted">
              {validCount
                ? `${t.roundCount(wizardRoundCount(players.length))} · `
                : ""}
              {t.starterHelp}
            </p>
          )}
          <Button type="submit" className="wide">
            {t.letsPlay}
            <Icon icon={ArrowRight} />
          </Button>
        </div>
        <aside className="setup-sidebar">
          <div className="panel sets-panel">
            <span className="sidebar-icon">
              <Icon icon={Users} size={23} />
            </span>
            <h3>{t.savedSets}</h3>
            <p>{t.savedSetsSub}</p>
            {sets.length ? (
              <div className="saved-sets">
                {sets.map((s) => {
                  const compatible =
                    s.players.length >= rules.minPlayers &&
                    (!rules.maxPlayers || s.players.length <= rules.maxPlayers);
                  return (
                    <div className="saved-set" key={s.id}>
                      <button
                        type="button"
                        disabled={!compatible}
                        aria-describedby={
                          !compatible ? `set-${s.id}-hint` : undefined
                        }
                        onClick={() => {
                          setPlayers([...s.players]);
                          setOriginal([...s.players]);
                        }}
                      >
                        <span className="set-avatars">
                          {s.players.slice(0, 4).map((p, i) => (
                            <Avatar key={i} name={p} index={i} />
                          ))}
                        </span>
                        <strong>
                          {s.players.join(", ")}
                          {!compatible && (
                            <span
                              className="set-unavailable"
                              id={`set-${s.id}-hint`}
                            >
                              {t.wizardCount}
                            </span>
                          )}
                        </strong>
                        {compatible && <Icon icon={Plus} size={16} />}
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={t.deleteSet}
                        onClick={() => onDeleteSet(s.id)}
                      >
                        <Icon icon={X} size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="empty-sets">{t.noSets}</p>
            )}
          </div>
          <p className="autosave-note">
            <Icon icon={ShieldCheck} size={16} />
            {t.savedLocally}
          </p>
        </aside>
      </form>
    </section>
  );
}
