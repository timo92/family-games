import * as db from "../db.js";
import { esc, render, toast } from "../ui.js";
import { orderedPlayers } from "../players.js";
import * as rules from "./codenames-rules.js";

export const id = "codenames";
export const name = "Codenames";
export const icon = "🕵️";
export const description = "Zwei Teams suchen ihre Wörter. Die Teamleitungen kennen sie und geben Hinweise aus einem Wort und einer Zahl.";
export const minPlayers = 4;

const TEAM = { red: "Rot", blue: "Blau" };
const MARK = { red: "🔴", blue: "🔵", neutral: "⚪", black: "💀" };
const KIND = { red: "Rot", blue: "Blau", neutral: "neutral", black: "das Attentäter-Wort" };

const LEVEL = { easy: "Leicht", hard: "Schwer" };

const statePath = (ctx) => `games/${id}/${ctx.code}/state`;

export async function start(ctx) {
  // Eine laufende Partie geht nach einem Spielwechsel weiter.
  await db.transact(statePath(ctx), (state) => (rules.isRunning(state) ? undefined : rules.newSetup(state)));
}

export function mount(el, ctx) {
  el.innerHTML = `<div data-part="top"></div><div data-part="main"></div><div data-part="board"></div><div data-part="status"></div>`;
  const part = (key) => el.querySelector(`[data-part=${key}]`);
  let room = null;
  let state;
  let key = null; // Farben aller Karten, nur für Teamleitungen und am Ende
  let keyId = null;
  let stopKey = () => {};
  let selected = null;
  let aborting = false;
  let revealing = null;
  let busy = false;

  const nameOf = (pid) => room.players[pid]?.name ?? "Jemand";
  const myTeam = () => state.teams?.[ctx.pid];
  const isLeader = () => rules.TEAMS.some((team) => state.leaders?.[team] === ctx.pid);
  const canGuess = () => state.phase === "guess" && myTeam() === state.turn && !isLeader();
  const currentLevel = () => state.level ?? "easy";
  const keyPath = (kid, card = "") => `games/${id}/${ctx.code}/key/${kid}${card && `/${card}`}`;

  /** Ändert den Zustand nur, wenn noch dieselbe Partie, Phase und derselbe Zug läuft. */
  const step = (phases, change) => {
    const { kid, turn } = state;
    return db.transact(statePath(ctx), (current) => {
      if (current === null) return null;
      if (current.kid !== kid || current.turn !== turn || !phases.includes(current.phase)) return undefined;
      return change(current);
    });
  };

  const stopState = db.listen(statePath(ctx), (value) => {
    if (value?.phase !== state?.phase || value?.turn !== state?.turn) { selected = null; aborting = false; }
    state = value;
    refresh();
  });

  function watchKey() {
    const wanted = state.kid && (isLeader() || state.phase === "end") ? state.kid : null;
    if (wanted === keyId) return;
    stopKey();
    stopKey = () => {};
    keyId = wanted;
    key = null;
    if (wanted) {
      stopKey = db.listen(keyPath(wanted), (value) => { key = value; refresh(); }, () => {
        keyId = null;
        setTimeout(() => { if (state) refresh(); }, 1000);
      });
    }
  }

  /** Erst nach dem Antippen gibt die Datenbank die Farbe der Karte frei. Jedes Gerät darf dann aufdecken. */
  async function revealPick() {
    const { kid, pick } = state;
    if (state.phase !== "guess" || !pick || revealing === kid + pick) return;
    revealing = kid + pick;
    try {
      const color = await db.read(keyPath(kid, pick));
      await db.transact(statePath(ctx), (current) => {
        if (current === null) return null;
        return current.kid === kid && current.pick === pick ? rules.reveal(current, color) : undefined;
      });
    } catch (error) {
      console.warn(error);
      setTimeout(() => { revealing = null; if (state) refresh(); }, 1000);
    }
  }

  // ---------- Ansichten ----------

  const waiting = (text) => `<section class="card center"><div class="dots"><i></i><i></i><i></i></div><p>${text}</p></section>`;
  const badge = (team) => `<strong class="team-${team}">Team ${TEAM[team]}</strong>`;

  function setupView() {
    const problem = rules.missing(state, room.players);
    return `<section class="card"><h2>Teams einteilen</h2>
      <p>Tippe für jede Person ein Team an. Mit dem Stern bestimmst du, wer das Team leitet und die Hinweise gibt.</p>
      <ul class="teamlist">${orderedPlayers(room.players).map((p) => {
        const team = state.teams?.[p.pid];
        const leads = Boolean(team) && state.leaders?.[team] === p.pid;
        return `<li><span>${esc(p.name)}</span>
          ${rules.TEAMS.map((t) => `<button class="${team === t ? `on-${t}` : ""}" data-act="team" data-team="${t}" data-pid="${esc(p.pid)}"
            aria-pressed="${team === t}" aria-label="${esc(p.name)}: Team ${TEAM[t]}">${TEAM[t]}</button>`).join("")}
          <button class="${leads ? "leads" : ""}" data-act="leader" data-pid="${esc(p.pid)}" ${team ? "" : "disabled"}
            aria-pressed="${leads}" aria-label="${esc(p.name)} leitet das Team">${leads ? "★" : "☆"}</button></li>`;
      }).join("")}</ul>
      <button data-act="random">Zufällig einteilen</button>
      <h3 class="levelhead">Wörter</h3>
      <div class="row levels">${Object.entries(LEVEL).map(([level, label]) => `<button class="${currentLevel() === level ? "leads" : ""}"
        data-act="level" data-level="${level}" aria-pressed="${currentLevel() === level}">${label}</button>`).join("")}</div>
      <p class="hint">${currentLevel() === "hard" ? "Viele Wörter mit mehreren Bedeutungen, Orte und abstrakte Begriffe." : "Alltägliche Dinge, Tiere und Essen."}</p>
      <button class="primary" data-act="begin" ${problem ? "disabled" : ""}>Los geht's</button>
      ${problem ? `<p class="hint center">${problem}</p>` : ""}</section>`;
  }

  function topView() {
    return `<div class="scorebar">${rules.TEAMS.map((team) => {
      const people = rules.members(state, room.players, team)
        .map((p) => `${state.leaders?.[team] === p.pid ? "★ " : ""}${esc(p.name)}`).join(", ");
      return `<span class="teambox"><b class="team-${team}">${TEAM[team]}: noch ${rules.cardsLeft(state, team)}</b><small>${people}</small></span>`;
    }).join("")}</div>`;
  }

  function lastView() {
    if (!state.last) return "";
    const { card, color, by } = state.last;
    return `<p class="center">${esc(nameOf(by))} hat <strong>${esc(rules.wordOf(state, card))}</strong> aufgedeckt: ${MARK[color]} ${KIND[color]}</p>`;
  }

  function mainView() {
    const { turn } = state;
    if (state.phase === "end") {
      return `<section class="card center"><h2 class="team-${state.winner}">Team ${TEAM[state.winner]} gewinnt! 🎉</h2>
        <p>${state.reason === "black"
          ? `Team ${TEAM[rules.other(state.winner)]} hat das Attentäter-Wort <strong>${esc(rules.wordOf(state, state.last.card))}</strong> erwischt.`
          : "Alle eigenen Wörter sind gefunden."}</p>
        <button class="primary" data-act="again">Neue Partie</button>
        <button data-act="leave">Zur Spielauswahl</button></section>`;
    }
    const leader = rules.leaderOf(state, room.players, turn);
    if (state.phase === "clue") {
      if (leader === ctx.pid) {
        return `${lastView()}<form class="card" data-form="clue">
          <label for="clue">Dein Hinweis für ${badge(turn)}</label>
          <div class="cluerow"><input id="clue" maxlength="30" autocomplete="off" required placeholder="Ein Wort">
          <select id="number" aria-label="Anzahl der Wörter">${rules.NUMBERS.map((n) => `<option>${n}</option>`).join("")}</select></div>
          <button class="primary">Hinweis geben</button>
          <p class="hint">Die Zahl sagt, wie viele Wörter gemeint sind. Dein Team darf eins mehr raten.</p></form>`;
      }
      return `${lastView()}<section class="card center"><p>${badge(turn)} ist dran.</p>
        <p>${leader ? `${esc(nameOf(leader))} überlegt sich einen Hinweis.` : "Dem Team fehlt gerade die Leitung."}</p></section>`;
    }
    const left = rules.triesLeft(state);
    return `<section class="card center"><p class="label">Hinweis für ${badge(turn)}</p>
      <p class="word">${esc(state.clue.word)} · ${esc(state.clue.number)}</p>
      ${lastView()}
      <p>${canGuess()
        ? `Tippe ein Wort an.${left === Infinity ? "" : ` Ihr dürft noch ${left} aufdecken.`}`
        : `${badge(turn)} rät gerade.`}</p>
      ${canGuess() ? `<div class="row"><button class="primary" data-act="pick" ${selected && !state.pick ? "" : "disabled"}>${selected
        ? `„${esc(rules.wordOf(state, selected))}“ aufdecken` : "Aufdecken"}</button>
        <button data-act="endturn" ${state.tries > 0 && !state.pick ? "" : "disabled"}>Zug beenden</button></div>` : ""}</section>`;
  }

  function boardView() {
    const guessing = canGuess() && !state.pick;
    return `<div class="board">${rules.CARDS.map((card) => {
      const open = state.revealed?.[card];
      const color = open ?? key?.[card];
      const classes = ["tile", color ? `is-${color}` : "", open ? "open" : "", selected === card || state.pick === card ? "selected" : ""];
      return `<button class="${classes.join(" ").trim()}" data-act="select" data-card="${card}" ${guessing && !open ? "" : "disabled"}>
        ${esc(rules.wordOf(state, card))}${color ? `<small aria-label="${KIND[color]}">${MARK[color]}${open ? "✓" : ""}</small>` : ""}</button>`;
    }).join("")}</div>${key && state.phase !== "end" ? `<p class="hint center">Nur die Teamleitungen sehen die Farben. Haken heißt aufgedeckt.</p>` : ""}`;
  }

  function statusView() {
    const parts = [];
    if (state.phase !== "end") {
      const team = myTeam();
      if (!team) {
        parts.push(`<p class="center">Du bist noch in keinem Team.</p>`, ...rules.TEAMS.map((t) =>
          `<button data-act="team" data-team="${t}" data-pid="${esc(ctx.pid)}">Bei Team ${TEAM[t]} mitraten</button>`));
      } else if (!rules.leaderOf(state, room.players, team)) {
        parts.push(`<button data-act="leader" data-pid="${esc(ctx.pid)}">Ich leite jetzt Team ${TEAM[team]}</button>`);
      }
    }
    if (state.log?.length) {
      parts.push(`<details><summary>Bisherige Hinweise</summary><ul>${state.log.map((c) =>
        `<li>${MARK[c.team]} ${esc(c.word)} · ${esc(c.number)}</li>`).join("")}</ul></details>`);
    }
    if (state.phase !== "end") {
      parts.push(aborting
        ? `<p class="center">Partie für alle abbrechen?</p><div class="row"><button data-act="keep">Weiterspielen</button><button class="bad" data-act="again">Abbrechen</button></div>`
        : `<button data-act="abort">Partie abbrechen</button>`);
    }
    return `<section class="status">${parts.join("")}</section>`;
  }

  function refresh() {
    if (!room || state === undefined) return;
    if (!state || state.phase === "setup") {
      render(part("top"), "");
      render(part("main"), state ? setupView() : waiting("Das Spiel wird vorbereitet …"));
      render(part("board"), "");
      render(part("status"), "");
      return;
    }
    watchKey();
    render(part("top"), topView());
    render(part("main"), mainView());
    render(part("board"), boardView());
    // Aufgeklappte Hinweise bleiben offen, wenn sich etwas ändert.
    const open = part("status").querySelector("details")?.open;
    render(part("status"), statusView());
    if (open) part("status").querySelector("details")?.setAttribute("open", "");
    revealPick();
  }

  // ---------- Aktionen ----------

  const ANY = ["setup", "clue", "guess"];
  const actions = {
    team: ({ dataset }) => step(ANY, (s) => rules.setTeam(s, dataset.pid, dataset.team)),
    leader: ({ dataset }) => step(ANY, (s) => {
      const team = s.teams?.[dataset.pid];
      // Während der Partie nur, wenn die Leitung den Raum verlassen hat.
      if (!team || (s.phase !== "setup" && rules.leaderOf(s, room.players, team))) return undefined;
      return rules.setLeader(s, dataset.pid);
    }),
    random: () => step(["setup"], (s) => rules.randomTeams(s, room.players)),
    level: ({ dataset }) => step(["setup"], (s) => ({ ...s, level: dataset.level })),
    async begin() {
      const cards = rules.deal(state.words, state.level);
      const kid = db.newKey();
      await db.write(keyPath(kid), cards.key);
      await step(["setup"], (s) => (rules.missing(s, room.players) ? undefined : rules.begin(s, cards, kid)));
    },
    select({ dataset }) { selected = selected === dataset.card ? null : dataset.card; refresh(); },
    async pick() {
      const card = selected;
      selected = null;
      await step(["guess"], (s) => (s.pick || s.revealed?.[card] ? undefined : { ...s, pick: card, picker: ctx.pid }));
    },
    endturn: () => step(["guess"], (s) => (s.pick || !s.tries ? undefined : { ...rules.endTurn(s), last: null })),
    abort() { aborting = true; refresh(); },
    keep() { aborting = false; refresh(); },
    again: () => step(["clue", "guess", "end"], rules.newSetup),
    leave: () => ctx.leaveGame(),
  };

  // Beim Einteilen tippt man schnell hintereinander. Kein Tippen soll verloren gehen, nur weil das vorige noch unterwegs ist.
  const QUICK = ["team", "leader", "level", "random"];

  async function run(task, quick = false) {
    if (!quick && busy) return;
    if (!quick) busy = true;
    try {
      await task();
    } catch (error) {
      console.error(error);
      toast("Das hat nicht geklappt. Bitte nochmal versuchen.");
    } finally {
      if (!quick) busy = false;
    }
  }

  el.onclick = (event) => {
    const button = event.target.closest("[data-act]");
    if (button) run(() => actions[button.dataset.act](button), QUICK.includes(button.dataset.act));
  };
  el.onsubmit = (event) => {
    event.preventDefault();
    const word = event.target.querySelector("#clue").value.trim();
    const number = event.target.querySelector("#number").value;
    const problem = rules.clueProblem(state, word);
    if (problem) { toast(problem); return; }
    run(() => step(["clue"], (s) => rules.giveClue(s, word, number)));
  };

  return {
    update(next) { room = next; refresh(); },
    unmount() { stopState(); stopKey(); state = undefined; el.onclick = el.onsubmit = null; el.innerHTML = ""; el.renderedHtml = undefined; },
  };
}
