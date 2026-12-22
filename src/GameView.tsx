import { useEffect, useId, useRef, useState } from "react";

import {
  ArrowRight,
  ArrowLeft,
  Plus,
  Check,
  Sparkles,
  Trophy,
  History,
  ShieldCheck,
  Trash2,
  CheckCircle2,
  Pencil,
} from "lucide-react";

import type { Translation } from "./i18n";

import type { Game, Round } from "./games/types";
import {
  ranking,
  targetReached,
  totals,
  validScores,
  winnerIndices,
} from "./games/counter";
import { validActual, validBids, wizardScore } from "./games/wizard";
import { games } from "./games";

import { Avatar, Button, Icon, Modal, emptyDraft, gameIcon } from "./ui";
export default function GameView({
  game: g,
  t,
  onChange,
  onFinish,
  onBack,
  onNew,
  onHistory,
  onDelete,
}: {
  game: Game;
  t: Translation;
  onChange: (game: Game) => void;
  onFinish: (game: Game) => void;
  onBack: () => void;
  onNew: () => void;
  onHistory: () => void;
  onDelete?: () => void;
}) {
  const [editing, setEditing] = useState<{
    round: number;
    player: number;
  } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const rules = games[g.kind];
  const wizard = g.kind === "wizard",
    finished = !!g.finishedAt;
  useEffect(() => {
    if (wizard) return;
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "start" });
  }, [g.id, g.stage, g.rounds.length, finished, wizard]);
  const roundFormRef = useRef<HTMLFormElement>(null);
  const previousStage = useRef(g.stage);
  useEffect(() => {
    const changed = previousStage.current !== g.stage;
    previousStage.current = g.stage;
    if (wizard && changed) {
      // Keep the round heading visible too, including after a long scoreboard.
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      if (g.stage === "bids" || g.stage === "actual") {
        const form = roundFormRef.current;
        const heading = form?.querySelector("h2");
        // Short landscape screens cannot fit the page and entry headings.
        if (
          heading &&
          heading.getBoundingClientRect().bottom > window.innerHeight
        ) {
          form?.scrollIntoView({ block: "start", behavior: "instant" });
        }
        heading?.focus({ preventScroll: true });
      }
    }
  }, [g.stage, wizard]);
  const round = g.rounds.length + 1,
    maxRounds = rules.roundCount(g.players.length) ?? 0;
  const scores = totals(g.rounds, g.players.length),
    winners = winnerIndices(scores);
  const standings = finished
    ? ranking(scores)
    : scores.map((_, index) => ({ index, place: 0 }));
  const reached =
    !wizard &&
    g.rounds.length > 0 &&
    targetReached(scores, g.target) &&
    !g.keepPlaying;
  const order = rules.order(g);
  // A correction can reach the target while the next round is being entered.
  const tally = finished || g.stage === "tally" || reached;
  const patch = (p: Partial<Game>) => onChange({ ...g, ...p });
  const recordRound = () => {
    const entry = rules.scoreRound(g);
    const next = {
      ...g,
      rounds: [...g.rounds, entry],
      stage: "tally" as const,
      draft: emptyDraft(g.players.length),
    };
    if (rules.isComplete(next)) onFinish(next);
    else onChange(next);
  };
  const draftValid = rules.validateDraft(g);
  const inputField = wizard && g.stage === "bids" ? "bids" : "draft";
  const inputs = g[inputField];
  const invalidPlayers = wizard
    ? []
    : inputs.flatMap((value, i) =>
        value.trim() !== "" && !validScores([value]) ? [g.players[i]] : [],
      );
  const hasAll = inputs.every((v) => v !== "");
  const totalDraft = inputs.reduce((s, v) => s + Number(v), 0);
  const finish = () => {
    if (confirm(t.finishConfirm)) onFinish(g);
  };
  return (
    <section className="page-section game-page">
      <div className="game-breadcrumb">
        <button className="back-link" onClick={onBack}>
          <Icon icon={ArrowLeft} size={16} />
          {finished ? t.history : t.backHome}
        </button>
        <button className="text-link" onClick={onHistory}>
          <Icon icon={History} size={16} />
          {t.history}
        </button>
      </div>
      <div className="play-heading">
        <div>
          <span className={`game-label ${g.kind}`}>
            <Icon icon={gameIcon(g.kind)} size={17} />
            {t[g.kind]}
          </span>
          <h1 ref={headingRef} tabIndex={wizard ? undefined : -1}>
            {finished ? t.summary : tally ? t.tally : `${t.round} ${round}`}
          </h1>
          <p>
            {wizard
              ? finished
                ? t.roundCount(g.rounds.length)
                : `${t.round} ${Math.min(tally ? g.rounds.length : round, maxRounds)} ${t.of} ${maxRounds} · ${tally ? g.rounds.length : round} ${(tally ? g.rounds.length : round) === 1 ? t.oneCard : t.cards}`
              : `${t.targetScore}: ${g.target} ${t.pointsUnit}`}
          </p>
        </div>
        <span className={`status-pill ${finished ? "complete" : ""}`}>
          <span />
          {finished ? t.completed : t.inProgress}
        </span>
      </div>
      {wizard && (
        <div className="progress-track">
          <span style={{ width: `${(g.rounds.length / maxRounds) * 100}%` }} />
        </div>
      )}
      {tally ? (
        <>
          {(finished || reached) && (
            <div className="winner-banner">
              <span className="trophy-icon">
                <Icon icon={Trophy} size={34} />
              </span>
              <div>
                <span className="eyebrow">
                  {finished ? t.final : t.targetHit}
                </span>
                <h2>{winners.map((i) => g.players[i]).join(" & ")}</h2>
                <p>
                  {winners.length > 1 ? t.sharedWin : t.winner} ·{" "}
                  {Math.max(...scores)} {t.pointsUnit}
                </p>
              </div>
              <span className="winner-star" aria-hidden="true">
                ✦
              </span>
            </div>
          )}
          <div className="ranking-grid">
            {standings.map(({ index: i, place }) => (
              <div
                className={`ranking-card ${winners.includes(i) ? "leading" : ""}`}
                key={i}
              >
                {finished && (
                  <span className="eyebrow">
                    {t.place} {place}
                  </span>
                )}
                <div>
                  <Avatar name={g.players[i]} index={i} />
                  <span>{g.players[i]}</span>
                  {winners.includes(i) && <Icon icon={Trophy} size={16} />}
                </div>
                <strong>{scores[i]}</strong>
                <span className="small muted">{t.points}</span>
              </div>
            ))}
          </div>
          <ScoreTable game={g} t={t} onEdit={setEditing} />
          <div className="tally-actions">
            {finished ? (
              <>
                <Button onClick={onNew}>
                  {t.newGame}
                  <Icon icon={Plus} size={18} />
                </Button>
                {onDelete && (
                  <button className="text-link danger" onClick={onDelete}>
                    <Icon icon={Trash2} size={16} />
                    {t.deleteGame}
                  </button>
                )}
              </>
            ) : reached ? (
              <>
                <Button onClick={() => onFinish(g)}>
                  {t.finishSave}
                  <Icon icon={Check} size={18} />
                </Button>
                <Button
                  secondary
                  onClick={() =>
                    patch({
                      keepPlaying: true,
                      stage: "scores",
                    })
                  }
                >
                  {t.keepPlaying}
                  <Icon icon={ArrowRight} />
                </Button>
              </>
            ) : (
              <>
                <Button
                  onClick={() =>
                    patch({
                      stage: wizard ? "bids" : "scores",
                      draft: emptyDraft(g.players.length),
                      bids: emptyDraft(g.players.length),
                    })
                  }
                >
                  {t.nextRound}
                  <Icon icon={ArrowRight} />
                </Button>
                <button className="text-link" onClick={finish}>
                  {t.finish}
                </button>
              </>
            )}
          </div>
          {g.keepPlaying && !finished && (
            <p className="center small muted">{t.continueNote}</p>
          )}
        </>
      ) : (
        <>
          <div className="play-layout">
            <form
              ref={roundFormRef}
              className="panel round-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (!draftValid) return;
                if (wizard && g.stage === "bids")
                  patch({
                    stage: "actual",
                  });
                else recordRound();
              }}
            >
              <div className="round-form-heading">
                <span className={`step-icon ${g.kind}`}>
                  <Icon
                    icon={
                      wizard
                        ? g.stage === "bids"
                          ? Sparkles
                          : CheckCircle2
                        : Pencil
                    }
                    size={22}
                  />
                </span>
                <div>
                  <h2 tabIndex={wizard ? -1 : undefined}>
                    {wizard
                      ? g.stage === "bids"
                        ? t.bidTitle
                        : t.actualTitle
                      : t.yourTurn}
                  </h2>
                  <p>
                    {wizard
                      ? g.stage === "bids"
                        ? t.bidHelp
                        : t.actualHelp
                      : t.scoresHelp}
                  </p>
                </div>
              </div>
              <div className="input-table-label">
                <span>{t.player}</span>
                <span>
                  {wizard ? (g.stage === "bids" ? t.bid : t.tricks) : t.points}
                </span>
              </div>
              <div className="round-inputs">
                {order.map((i, j) => (
                  <div className="score-input-row" key={i}>
                    <Avatar name={g.players[i]} index={i} />
                    <div className="input-player">
                      <label htmlFor={`score-${i}`}>{g.players[i]}</label>
                      {wizard &&
                        g.stage === "bids" &&
                        (j === 0 || j === order.length - 1) && (
                          <span>{j === 0 ? t.starts : t.lastBid}</span>
                        )}
                      {wizard && g.stage === "actual" && (
                        <span>
                          {t.bid}: {g.bids[i]}
                        </span>
                      )}
                    </div>
                    <input
                      id={`score-${i}`}
                      aria-label={`${wizard ? (g.stage === "bids" ? t.bid : t.tricks) : t.points}: ${g.players[i]}`}
                      type="number"
                      inputMode={wizard ? "numeric" : "text"}
                      step="1"
                      min={wizard ? 0 : -1000000}
                      max={wizard ? round : 1000000}
                      value={inputs[i]}
                      placeholder="–"
                      aria-invalid={
                        !wizard && inputs[i] !== "" && !validScores([inputs[i]])
                      }
                      aria-describedby={
                        !wizard && inputs[i] !== "" && !validScores([inputs[i]])
                          ? "counter-score-error"
                          : undefined
                      }
                      onChange={(e) =>
                        patch({
                          [inputField]: inputs.map((v, k) =>
                            k === i ? e.target.value : v,
                          ),
                        })
                      }
                    />
                  </div>
                ))}
              </div>
              {wizard ? (
                <>
                  <div
                    className={`input-total ${hasAll && !draftValid ? "invalid" : ""}`}
                  >
                    <span>
                      {g.stage === "bids" ? t.bidTotal : t.tricksTotal}
                    </span>
                    <strong>
                      {totalDraft}
                      <span>
                        {" "}
                        / {round}
                        {g.stage === "actual" ? ` ${t.required}` : ""}
                      </span>
                    </strong>
                  </div>
                  {g.stage === "bids" && g.restricted && (
                    <p
                      className={`small ${hasAll && !draftValid ? "error" : "muted"}`}
                    >
                      {t.forbiddenBid}
                    </p>
                  )}
                  {g.stage === "actual" && hasAll && !draftValid && (
                    <p className="error small" role="alert">
                      {t.actualInvalid}
                    </p>
                  )}
                </>
              ) : invalidPlayers.length ? (
                <p
                  id="counter-score-error"
                  className="small error"
                  role="alert"
                >
                  {invalidPlayers.join(", ")}: {t.counterScoreInvalid}
                </p>
              ) : (
                <p className="small muted">{t.negativeHelp}</p>
              )}
              <Button className="wide" type="submit" disabled={!draftValid}>
                {wizard && g.stage === "bids" ? t.playRound : t.saveRound}
                <Icon icon={ArrowRight} size={18} />
              </Button>
              {wizard && g.stage === "actual" && (
                <button
                  type="button"
                  className="back-link center-link"
                  onClick={() => patch({ stage: "bids" })}
                >
                  <Icon icon={ArrowLeft} size={15} />
                  {t.changeBids}
                </button>
              )}
            </form>
            <aside className="round-sidebar panel">
              <span className="eyebrow">{t.tally}</span>
              <h3>{t.scoreboard}</h3>
              {g.players.map((name, i) => (
                <div className="mini-score-row" key={i}>
                  <Avatar name={name} index={i} />
                  <span>{name}</span>
                  <strong>{scores[i]}</strong>
                </div>
              ))}
              <hr />
              <p className="small muted">
                {wizard
                  ? g.restricted
                    ? t.ruleOn
                    : t.ruleOff
                  : `${t.targetScore}: ${g.target}`}
              </p>
              <p className="autosave-note">
                <Icon icon={CheckCircle2} size={15} />
                {t.allSaved}
              </p>
            </aside>
          </div>
          {g.rounds.length > 0 && (
            <ScoreTable game={g} t={t} onEdit={setEditing} />
          )}
          <div className="round-bottom">
            <span className="autosave-note">
              <Icon icon={ShieldCheck} size={15} />
              {t.allSaved}
            </span>
            <button className="text-link" onClick={finish}>
              {t.finish}
            </button>
          </div>
        </>
      )}
      {editing !== null && (
        <RoundEditor
          key={`${editing.round}-${editing.player}`}
          game={g}
          index={editing.round}
          player={editing.player}
          t={t}
          onClose={() => setEditing(null)}
          onSave={(entry) => {
            patch({
              rounds: g.rounds.map((r, i) => (i === editing.round ? entry : r)),
            });
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

function ScoreTable({
  game,
  t,
  onEdit,
}: {
  game: Game;
  t: Translation;
  onEdit: (selection: { round: number; player: number }) => void;
}) {
  const allTotals = totals(game.rounds, game.players.length);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollId = useId();
  const [scrollState, setScrollState] = useState({
    overflow: false,
    back: false,
    next: false,
  });
  const measureScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    setScrollState({
      overflow: el.scrollWidth > el.clientWidth + 1,
      back: el.scrollLeft > 1,
      next: el.scrollLeft + el.clientWidth < el.scrollWidth - 1,
    });
  };
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const observer = new ResizeObserver(measureScroll);
    observer.observe(el);
    observer.observe(el.querySelector("table")!);
    measureScroll();
    return () => observer.disconnect();
  }, []);
  const scrollColumns = (direction: number) => {
    const el = scrollRef.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.75 });
  };
  return (
    <section className="panel score-panel">
      <div className="score-table-heading">
        <h2>{t.scoreboard}</h2>
        <span className="small muted">{t.roundCount(game.rounds.length)}</span>
      </div>
      <p className="small muted">{t.scoreHint}</p>
      {scrollState.overflow && (
        <div className="table-scroll-controls">
          <span>{t.scrollScores}</span>
          <div>
            <button
              type="button"
              aria-label={t.previousPlayers}
              aria-controls={scrollId}
              aria-disabled={!scrollState.back}
              onClick={() => scrollState.back && scrollColumns(-1)}
            >
              <Icon icon={ArrowLeft} size={18} />
            </button>
            <button
              type="button"
              aria-label={t.nextPlayers}
              aria-controls={scrollId}
              aria-disabled={!scrollState.next}
              onClick={() => scrollState.next && scrollColumns(1)}
            >
              <Icon icon={ArrowRight} size={18} />
            </button>
          </div>
        </div>
      )}
      <div
        className="table-scroll"
        id={scrollId}
        ref={scrollRef}
        onScroll={measureScroll}
        role="region"
        aria-label={t.scoreboard}
        tabIndex={scrollState.overflow ? 0 : undefined}
      >
        <table
          className={game.kind === "wizard" ? "wizard-score-table" : undefined}
        >
          <caption className="sr-only">{t.scoreboard}</caption>
          <thead>
            <tr>
              <th scope="col">{t.round}</th>
              {game.players.map((p, i) => (
                <th key={i} scope="col">
                  <span className="score-player-name">{p}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {game.rounds.map((r, index) => (
              <tr key={index}>
                <th scope="row">{String(index + 1).padStart(2, "0")}</th>
                {r.scores.map((score, i) => (
                  <td key={i}>
                    <button
                      className={`score-cell ${score < 0 ? "negative" : score > 0 ? "positive" : ""}`}
                      onClick={() => onEdit({ round: index, player: i })}
                      aria-label={`${t.editRound(index + 1)}: ${game.players[i]}, ${score}`}
                    >
                      {score > 0 ? "+" : ""}
                      {score}
                      {game.kind === "wizard" && (
                        <span>
                          {r.bids![i]} / {r.actual![i]}
                        </span>
                      )}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{t.total}</th>
              {allTotals.map((s, i) => (
                <td key={i}>{s}</td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
      {game.kind === "wizard" && (
        <p className="table-legend small muted">
          {t.bid} / {t.actual}
        </p>
      )}
    </section>
  );
}

function RoundEditor({
  game,
  index,
  player,
  t,
  onClose,
  onSave,
}: {
  game: Game;
  index: number;
  player: number;
  t: Translation;
  onClose: () => void;
  onSave: (round: Round) => void;
}) {
  const r = game.rounds[index],
    wizard = game.kind === "wizard";
  const [values, setValues] = useState(
    (wizard ? r.actual! : r.scores).map(String),
  );
  const [bids, setBids] = useState(r.bids?.map(String) ?? []);
  useEffect(() => {
    if (wizard) return;
    const input = document.getElementById(
      `edit-value-${player}`,
    ) as HTMLInputElement | null;
    input?.focus({ preventScroll: true });
    input?.select();
    input?.scrollIntoView({ block: "nearest" });
  }, [player, wizard]);
  const invalidPlayers = wizard
    ? []
    : values.flatMap((value, i) =>
        value.trim() !== "" && !validScores([value]) ? [game.players[i]] : [],
      );
  const valid = wizard
    ? validActual(values, index + 1) &&
      validBids(bids, index + 1, game.restricted)
    : validScores(values);
  return (
    <Modal title={t.editRound(index + 1)} onClose={onClose} t={t}>
      <form
        className={wizard ? undefined : "counter-round-editor"}
        onSubmit={(e) => {
          e.preventDefault();
          if (valid)
            onSave(
              wizard
                ? {
                    bids: bids.map(Number),
                    actual: values.map(Number),
                    scores: values.map((v, i) =>
                      wizardScore(Number(bids[i]), Number(v)),
                    ),
                  }
                : { scores: values.map(Number) },
            );
        }}
      >
        <p className="small muted">{wizard ? t.editActual : t.negativeHelp}</p>
        {game.players.map((p, i) => (
          <div className="edit-player" key={i}>
            <label htmlFor={`edit-value-${i}`}>
              <Avatar name={p} index={i} />
              {p}
            </label>
            <div>
              {wizard && (
                <label>
                  {t.bid}
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max={index + 1}
                    aria-label={`${t.bid}: ${p}`}
                    value={bids[i]}
                    onChange={(e) =>
                      setBids((b) =>
                        b.map((v, j) => (i === j ? e.target.value : v)),
                      )
                    }
                  />
                </label>
              )}
              <label>
                {wizard ? t.tricks : t.points}
                <input
                  id={`edit-value-${i}`}
                  type="number"
                  inputMode={wizard ? "numeric" : "text"}
                  min={wizard ? 0 : -1000000}
                  max={wizard ? index + 1 : 1000000}
                  aria-invalid={
                    !wizard && values[i] !== "" && !validScores([values[i]])
                  }
                  aria-describedby={
                    !wizard && values[i] !== "" && !validScores([values[i]])
                      ? "counter-edit-error"
                      : undefined
                  }
                  value={values[i]}
                  onChange={(e) =>
                    setValues((v) =>
                      v.map((x, j) => (i === j ? e.target.value : x)),
                    )
                  }
                />
              </label>
            </div>
          </div>
        ))}
        {invalidPlayers.length > 0 && (
          <p id="counter-edit-error" className="small error" role="alert">
            {invalidPlayers.join(", ")}: {t.counterScoreInvalid}
          </p>
        )}
        {wizard && !validActual(values, index + 1) && (
          <p className="small error">{t.actualInvalid}</p>
        )}
        {wizard && !validBids(bids, index + 1, game.restricted) && (
          <p className="small error">{t.forbiddenBid}</p>
        )}
        <div className="modal-actions">
          <Button secondary onClick={onClose}>
            {t.cancel}
          </Button>
          <Button type="submit" disabled={!valid}>
            {t.saveChanges}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
