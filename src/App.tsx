import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Dice5,
  Sparkles,
  Trophy,
  History,
  Settings,
  Sun,
  Moon,
  Monitor,
  ShieldCheck,
  WifiOff,
  Users,
  Flag,
  Trash2,
  Download,
  CheckCircle2,
  ChevronRight,
  House,
} from "lucide-react";
import { en, de, resolveLanguage } from "./i18n";
import {
  canContinueGame,
  continueGame,
  counterGameName,
  counterGameNames,
  groupHistoryByGameName,
  loadStore,
  rememberSet,
  STORAGE_KEY,
  watchStore,
} from "./storage";
import type { Game, GameKind } from "./games/types";
import { totals, winnerIndices } from "./games/counter";
import { gameKinds } from "./games";

import { Button, Icon, Modal, gameIcon } from "./ui";
import Setup from "./Setup";
import GameView from "./GameView";
type InstallPrompt = Event & { prompt: () => Promise<void> };
const standaloneMode = "(display-mode: standalone)";
const isStandalone = () =>
  matchMedia(standaloneMode).matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;
export default function App() {
  const [store, setStore] = useState(loadStore);
  const [route, setRoute] = useState(location.hash.slice(1) || "/");
  const [groupPastGames, setGroupPastGames] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPrompt | null>(
    null,
  );
  const [installHelp, setInstallHelp] = useState(false);
  const [installed, setInstalled] = useState(isStandalone);
  const language = resolveLanguage(store.languagePreference);
  const t = language === "de" ? de : en;
  // Do not replace unsaved local scores with a persisted snapshot after a
  // quota/permission error. A successful subsequent write resumes syncing.
  useEffect(() => {
    if (!storageError) return watchStore(setStore);
  }, [storageError]);
  useEffect(() => {
    const displayMode = matchMedia(standaloneMode);
    const onDisplayMode = () => setInstalled(isStandalone());
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setInstallHelp(false);
    };
    const navigate = () => {
      setRoute(location.hash.slice(1) || "/");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", navigate);
    const onInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onInstall);
    window.addEventListener("appinstalled", onInstalled);
    displayMode.addEventListener("change", onDisplayMode);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("beforeinstallprompt", onInstall);
      window.removeEventListener("appinstalled", onInstalled);
      displayMode.removeEventListener("change", onDisplayMode);
    };
  }, []);
  useEffect(() => {
    try {
      const serialized = JSON.stringify(store);
      if (localStorage.getItem(STORAGE_KEY) !== serialized) {
        localStorage.setItem(STORAGE_KEY, serialized);
      }
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [store]);
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t.documentTitle;
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme =
        store.theme === "system"
          ? media.matches
            ? "dark"
            : "light"
          : store.theme;
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [language, store.theme, t.documentTitle]);
  const go = (path: string) => {
    location.hash = path;
  };
  const updateGame = (game: Game) =>
    setStore((s) => ({ ...s, active: { ...s.active, [game.kind]: game } }));
  const finishGame = (game: Game) => {
    const finished = { ...game, finishedAt: new Date().toISOString() };
    setStore((s) => {
      const active = { ...s.active };
      delete active[game.kind];
      return { ...s, active, history: [finished, ...s.history] };
    });
    go(`/history/${game.id}`);
  };
  const resumePastGame = (game: Game) => {
    if (store.active[game.kind] && !confirm(t.replaceConfirm)) return;
    setStore((s) => continueGame(s, game.id));
    location.replace(`#/game/${game.kind}`);
  };
  const newGame = (kind: GameKind) => go(`/setup/${kind}`);
  const install = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      setInstallPrompt(null);
    } else setInstallHelp(true);
  };
  const parts = route.split("/").filter(Boolean);
  const kind: GameKind = parts[1] === "wizard" ? "wizard" : "counter";
  const title = (k: GameKind) => t[k];
  const historyFor = (k?: GameKind) =>
    store.history.filter((g) => !k || g.kind === k);
  const deleteHistory = (id: string) => {
    if (confirm(t.deleteConfirm)) {
      setStore((s) => ({
        ...s,
        history: s.history.filter((g) => g.id !== id),
      }));
      if (parts[0] === "history") go("/history");
    }
  };
  const historyList = (games: Game[]) =>
    games.length ? (
      <div className="history-list">
        {games.map((game) => {
          const scores = totals(game.rounds, game.players.length),
            winners = winnerIndices(
              scores,
              game.kind === "counter" ? game.target : undefined,
            );
          return (
            <article className="history-row" key={game.id}>
              <button
                className="history-open"
                onClick={() => go(`/history/${game.id}`)}
              >
                <span className={`mini-game ${game.kind}`}>
                  <Icon icon={gameIcon(game.kind)} />
                </span>
                <span className="history-info">
                  <strong>{counterGameName(game) ?? title(game.kind)}</strong>
                  <span>
                    {new Date(game.finishedAt!).toLocaleDateString(language, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}{" "}
                    · {t.roundCount(game.rounds.length)}
                  </span>
                  <span className="history-names">
                    {game.players.join(", ")}
                  </span>
                </span>
                <span className="history-result">
                  <Icon icon={Trophy} size={17} />
                  <strong>
                    {winners.map((i) => game.players[i]).join(" & ")}
                  </strong>
                  <span>
                    {scores[winners[0]]} {t.pointsUnit}
                  </span>
                </span>
                <Icon icon={ChevronRight} />
              </button>
              <button
                className="icon-button delete"
                aria-label={t.deleteGame}
                onClick={() => deleteHistory(game.id)}
              >
                <Icon icon={Trash2} size={18} />
              </button>
            </article>
          );
        })}
      </div>
    ) : (
      <div className="empty-state">
        <span className="empty-icon">
          <Icon icon={History} size={32} />
        </span>
        <h3>{t.noHistory}</h3>
        <p>{t.noHistorySub}</p>
        <Button secondary onClick={() => go("/")}>
          {t.backHome}
          <Icon icon={ArrowRight} />
        </Button>
      </div>
    );

  let content: ReactNode;
  if (parts[0] === "setup") {
    content = (
      <Setup
        key={kind}
        kind={kind}
        t={t}
        sets={store.sets}
        pastGameNames={kind === "counter" ? counterGameNames(store.history) : []}
        onDeleteSet={(id) =>
          setStore((s) => ({ ...s, sets: s.sets.filter((x) => x.id !== id) }))
        }
        onBack={() => go("/")}
        onStart={(game, players) => {
          if (store.active[kind] && !confirm(t.replaceConfirm)) return;
          setStore((s) => ({
            ...s,
            sets: rememberSet(s.sets, players),
            active: { ...s.active, [kind]: game },
          }));
          go(`/game/${kind}`);
        }}
      />
    );
  } else if (parts[0] === "game" && store.active[kind]) {
    content = (
      <GameView
        key={store.active[kind]!.id}
        game={store.active[kind]!}
        t={t}
        onChange={updateGame}
        onFinish={finishGame}
        onNew={() => newGame(kind)}
        onBack={() => go("/")}
        onHistory={() => go(`/past/${kind}`)}
      />
    );
  } else if (parts[0] === "history" && parts[1]) {
    const game = store.history.find((g) => g.id === parts[1]);
    content = game ? (
      <GameView
        key={game.id}
        game={game}
        t={t}
        onChange={(updated) =>
          setStore((s) => ({
            ...s,
            history: s.history.map((g) => (g.id === updated.id ? updated : g)),
          }))
        }
        onFinish={() => {}}
        onNew={() => newGame(game.kind)}
        onBack={() => go("/history")}
        onHistory={() => go("/history")}
        onContinue={
          canContinueGame(game) ? () => resumePastGame(game) : undefined
        }
        onDelete={() => deleteHistory(game.id)}
      />
    ) : (
      <div className="empty-state">
        <h1>{t.noMatch}</h1>
        <Button onClick={() => go("/")}>{t.backHome}</Button>
      </div>
    );
  } else if (parts[0] === "history" || parts[0] === "past") {
    const historyKind = parts[0] === "past" ? kind : undefined;
    const pastGames = historyFor(historyKind);
    const canGroup = historyKind !== "wizard" && pastGames.length > 0;
    content = (
      <section className="page-section">
        <button className="back-link" onClick={() => go("/")}>
          <Icon icon={ArrowLeft} size={16} />
          {t.backHome}
        </button>
        <div className="page-heading">
          <span className="eyebrow">{t.yourGames}</span>
          <h1>{t.history}</h1>
          <p>{t.savedLocally}</p>
        </div>
        <div className="tabs">
          {[undefined, "counter", "wizard"].map((k) => (
            <button
              key={k ?? "all"}
              className={
                (parts[0] === "history" && !k) ||
                (parts[0] === "past" && kind === k)
                  ? "active"
                  : ""
              }
              onClick={() => go(k ? `/past/${k}` : "/history")}
            >
              {k ? title(k as GameKind) : t.allGames}{" "}
              <span>{historyFor(k as GameKind | undefined).length}</span>
            </button>
          ))}
        </div>
        {canGroup && (
          <label className="history-group-toggle">
            <input
              type="checkbox"
              checked={groupPastGames}
              onChange={(e) => setGroupPastGames(e.target.checked)}
            />
            {t.groupByGameName}
          </label>
        )}
        {canGroup && groupPastGames ? (
          <div className="history-groups">
            {groupHistoryByGameName(pastGames).map((group) => (
              <section className="history-group" key={group.key}>
                <h2>
                  <span>{group.name ?? title(group.kind)}</span>
                  <span className="pill">{t.gameCount(group.games.length)}</span>
                </h2>
                {historyList(group.games)}
              </section>
            ))}
          </div>
        ) : (
          historyList(pastGames)
        )}
      </section>
    );
  } else if (parts[0] === "settings") {
    content = (
      <section className="page-section settings-page">
        <button className="back-link" onClick={() => go("/")}>
          <Icon icon={ArrowLeft} size={16} />
          {t.backHome}
        </button>
        <div className="page-heading">
          <span className="eyebrow">{t.settings}</span>
          <h1>{t.preferences}</h1>
          <p>{t.preferencesSub}</p>
        </div>
        <div className="panel settings-panel">
          <h3>{t.language}</h3>
          <div className="segmented">
            {(["en", "de"] as const).map((l) => (
              <button
                key={l}
                lang={l}
                className={language === l ? "active" : ""}
                onClick={() =>
                  setStore((s) => ({ ...s, languagePreference: l }))
                }
              >
                {l === "en" ? "English" : "Deutsch"}
                {language === l && <Icon icon={Check} size={16} />}
              </button>
            ))}
          </div>
          <h3>{t.appearance}</h3>
          <div className="segmented">
            {(["system", "light", "dark"] as const).map((theme, i) => (
              <button
                key={theme}
                className={store.theme === theme ? "active" : ""}
                onClick={() => setStore((s) => ({ ...s, theme }))}
              >
                <Icon icon={[Monitor, Sun, Moon][i]} size={18} />
                {t[theme]}
              </button>
            ))}
          </div>
          <hr />
          <h3>{t.installTitle}</h3>
          <p>{t.installDesc}</p>
          {installed ? (
            <p role="status">
              <Icon icon={CheckCircle2} size={16} /> {t.installed}
            </p>
          ) : (
            <Button secondary onClick={install}>
              <Icon icon={Download} />
              {t.install}
            </Button>
          )}
        </div>
        <p className="privacy-note">
          <Icon icon={ShieldCheck} size={18} />
          {t.privacy}
        </p>
      </section>
    );
  } else {
    content = (
      <>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="small-line" />
              {t.tagline}
            </span>
            <h1>
              {t.hero}
              <br />
              <em>{t.heroAccent}</em>
            </h1>
            <p>{t.intro}</p>
            <div className="hero-badges">
              <span>
                <Icon icon={CheckCircle2} size={15} />
                {t.savedLocally}
              </span>
              <span>
                <Icon icon={WifiOff} size={15} />
                {t.offlineReady}
              </span>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <span className="art-spark one">✦</span>
            <span className="art-spark two">✦</span>
            <div className="art-card card-back">
              <Sparkles size={48} />
              <span>W</span>
            </div>
            <div className="art-card card-front">
              <span>A</span>
              <span className="suit">♠</span>
              <span>A</span>
            </div>
            <div className="art-die">
              <Dice5 size={75} strokeWidth={1.2} />
            </div>
            <span className="art-dot" />
          </div>
        </section>
        <section className="game-section">
          <div className="section-heading">
            <div>
              <h2>{t.choose}</h2>
              <p>{t.chooseSub}</p>
            </div>
          </div>
          <div className="game-grid">
            {gameKinds.map((k) => (
              <article className={`game-card ${k}`} key={k}>
                <div className="game-top">
                  <span className="game-symbol">
                    <Icon icon={gameIcon(k)} size={30} />
                  </span>
                  <span className="eyebrow">
                    {k === "counter" ? t.anyGame : t.cardGame}
                  </span>
                </div>
                <h3>{title(k)}</h3>
                <p>{k === "counter" ? t.counterDesc : t.wizardDesc}</p>
                <div className="game-features">
                  <span>
                    <Icon icon={Users} size={15} />
                    {k === "counter" ? t.flexible : t.wizardPlayers}
                  </span>
                  <span>
                    <Icon icon={k === "counter" ? Flag : Sparkles} size={15} />
                    {k === "counter" ? t.targetScore : t.autoScoring}
                  </span>
                </div>
                <Button
                  onClick={() =>
                    store.active[k] ? go(`/game/${k}`) : newGame(k)
                  }
                >
                  {store.active[k] ? t.resume : t.start}
                  <Icon icon={ArrowRight} size={18} />
                </Button>
                <button
                  className="card-history"
                  onClick={() => go(`/past/${k}`)}
                >
                  <Icon icon={History} size={15} />
                  {t.history}
                  {store.active[k] && <span className="live-dot" />}
                </button>
              </article>
            ))}
          </div>
        </section>
        {store.history.length > 0 && (
          <section className="recent-section">
            <div className="section-heading">
              <h2>{t.recent}</h2>
              <button className="text-link" onClick={() => go("/history")}>
                {t.history}
                <Icon icon={ArrowRight} size={16} />
              </button>
            </div>
            {historyList(store.history.slice(0, 3))}
          </section>
        )}
      </>
    );
  }
  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#/" aria-label="GameTracker">
            <span className="brand-mark">
              <Dice5 size={23} strokeWidth={2} />
            </span>
            game<span>tracker</span>
            <span className="brand-dot">.</span>
          </a>
          <nav aria-label={t.yourGames}>
            <a
              className={!parts.length ? "active" : ""}
              href="#/"
              aria-label={t.home}
            >
              <Icon icon={House} size={18} />
              <span>{t.home}</span>
            </a>
            <a
              className={["history", "past"].includes(parts[0]) ? "active" : ""}
              href="#/history"
              aria-label={t.history}
            >
              <Icon icon={History} size={18} />
              <span>{t.history}</span>
            </a>
          </nav>
          <div className="header-actions">
            <button
              className="language-button"
              aria-label={t.language}
              onClick={() =>
                setStore((s) => ({
                  ...s,
                  languagePreference:
                    resolveLanguage(s.languagePreference) === "en"
                      ? "de"
                      : "en",
                }))
              }
            >
              {language.toUpperCase()}
            </button>
            <button
              className="icon-button"
              aria-label={t.appearance}
              onClick={() =>
                setStore((s) => ({
                  ...s,
                  theme:
                    document.documentElement.dataset.theme === "dark"
                      ? "light"
                      : "dark",
                }))
              }
            >
              <Icon
                icon={
                  store.theme === "dark" ||
                  (store.theme === "system" &&
                    matchMedia("(prefers-color-scheme: dark)").matches)
                    ? Sun
                    : Moon
                }
                size={19}
              />
            </button>
            <a
              className="icon-button settings-link"
              aria-label={t.settings}
              href="#/settings"
            >
              <Icon icon={Settings} size={19} />
            </a>
          </div>
        </div>
      </header>
      <main id="main">
        {storageError && (
          <p role="alert" className="error storage-error">
            {t.storageError}
          </p>
        )}
        {content}
      </main>
      <footer>
        <a className="footer-brand" href="#/">
          gametracker.
        </a>
        <span>{t.madeFor}</span>
        {!installed && (
          <button onClick={install}>
            <Icon icon={Download} size={15} />
            {t.install}
          </button>
        )}
      </footer>
      {installHelp && !installed && (
        <Modal title={t.install} onClose={() => setInstallHelp(false)} t={t}>
          <p>{t.installHelp}</p>
          <p className="muted">{t.installDesc}</p>
          <Button onClick={() => setInstallHelp(false)}>{t.close}</Button>
        </Modal>
      )}
    </>
  );
}
