import * as db from "../db.js";
import { esc, render, toast } from "../ui.js";
import { orderedPlayers } from "../players.js";
import * as rules from "./justone-rules.js";

export const id = "justone";
export const name = "Just One";
export const icon = "☝️";
export const description = "Eine Person rät, alle anderen geben je ein Wort als Hinweis. Gleiche Hinweise fallen weg.";
export const minPlayers = 3;

const statePath = (ctx) => `games/${id}/${ctx.code}/state`;

export async function start(ctx) {
  await db.transact(statePath(ctx), (state) => rules.newGame(state, ctx.players()));
}

export function mount(el, ctx) {
  el.innerHTML = `<div data-part="score"></div><div data-part="main"></div><div data-part="status"></div>`;
  const part = (key) => el.querySelector(`[data-part=${key}]`);
  let room = null;
  let state;
  let secret = null;
  let secretKey = null;
  let stopSecret = () => {};
  let editing = false;
  let busy = false;

  const nameOf = (pid) => room.players[pid]?.name ?? "Jemand";
  const isGuesser = () => state.guesser === ctx.pid;
  const secretPath = (rest = "") => `games/${id}/${ctx.code}/secret/${state.rid}${rest}`;

  /** Ändert den Zustand nur, wenn noch dieselbe Runde und Phase läuft. */
  const step = (phases, change) => {
    const { rid } = state;
    return db.transact(statePath(ctx), (current) => {
      if (current === null) return null;
      if (current.rid !== rid || !phases.includes(current.phase)) return undefined;
      return change(current);
    });
  };

  const stopState = db.listen(statePath(ctx), (value) => {
    if (value?.rid !== state?.rid || value?.phase !== state?.phase) editing = false;
    state = value;
    refresh();
  });

  function watchSecret() {
    const allowed = state && (!isGuesser() || state.phase === "result");
    const key = allowed ? String(state.rid) : null;
    if (key === secretKey) return;
    stopSecret();
    stopSecret = () => {};
    secretKey = key;
    secret = null;
    if (key) {
      stopSecret = db.listen(secretPath(), (value) => { secret = value ?? {}; refresh(); }, () => {
        secretKey = null;
        setTimeout(() => { if (state) refresh(); }, 1000);
      });
    }
  }

  /** Automatische Schritte. Jedes Gerät außer dem Ratenden darf sie auslösen. */
  function advance() {
    if (isGuesser() || !secret) return;
    const quiet = (promise) => promise.catch((error) => console.warn(error));
    if (state.phase === "word" && secret.word) {
      quiet(step(["word"], (s) => ({ ...s, phase: "hints" })));
    } else if (state.phase === "hints") {
      const givers = orderedPlayers(room.players).filter((p) => p.pid !== state.guesser);
      if (givers.length && givers.every((p) => secret.hints?.[p.pid])) {
        quiet(step(["hints"], (s) => ({ ...s, phase: "compare" })));
      }
    } else if (state.phase === "judge" && secret.word
        && rules.normalize(state.guess) === rules.normalize(secret.word)) {
      quiet(step(["judge"], (s) => rules.finish(s, "right")));
    }
  }

  const waiting = (text) => `<section class="card center"><div class="dots"><i></i><i></i><i></i></div><p>${text}</p></section>`;
  const wordBox = () => `<p class="label">Der Begriff</p><p class="word">${esc(secret.word)}</p>`;

  function mainView() {
    const guesser = `<strong>${esc(nameOf(state.guesser))}</strong>`;
    const me = isGuesser();
    if (!me && !secret) return waiting("Lade …");

    switch (state.phase) {
      case "word":
        return me
          ? waiting("Du bist mit Raten dran! Die anderen überlegen sich gerade einen Begriff. Nicht hinschauen.")
          : `<form class="card" data-form="word">
              <label for="word">Begriff für ${guesser}</label>
              <input id="word" maxlength="40" autocomplete="off" required placeholder="z. B. Leuchtturm">
              <button class="primary">Begriff festlegen</button>
              <p class="hint">Eine Person tippt den Begriff ein. ${guesser} sieht ihn nicht.</p>
            </form>`;

      case "hints": {
        if (me) return waiting("Die anderen schreiben ihre Hinweise.");
        const mine = secret.hints?.[ctx.pid];
        if (mine && !editing) {
          return `<section class="card center">${wordBox()}
            <p class="label">Dein Hinweis</p><p class="myhint">${esc(mine)}</p>
            <button data-act="edit">Ändern</button></section>`;
        }
        return `<form class="card" data-form="hint"><div class="center">${wordBox()}</div>
            <label for="hint">Dein Hinweis (genau ein Wort)</label>
            <input id="hint" maxlength="30" autocomplete="off" required value="${esc(mine)}">
            <button class="primary">Abschicken</button></form>`;
      }

      case "compare": {
        if (me) return waiting("Die anderen vergleichen ihre Hinweise. Gleich geht es los!");
        const hints = secret.hints ?? {};
        const struck = rules.struckHints(secret.word, hints, secret.struck);
        return `<section class="card"><div class="center">${wordBox()}</div>
            <p>Gleiche Hinweise sind schon gestrichen. Tippe auf ähnliche oder ungültige Hinweise, um sie zu streichen oder zurückzuholen.</p>
            <div class="hints">${Object.entries(hints).map(([pid, text]) => `
              <button class="hintcard ${struck.has(pid) ? "struck" : ""}" data-act="strike" data-pid="${esc(pid)}" aria-pressed="${struck.has(pid)}">
                <b>${esc(text)}</b><small>${esc(nameOf(pid))}${struck.has(pid) ? " · gestrichen" : ""}</small></button>`).join("")}</div>
            <button class="primary" data-act="show">Fertig, ${esc(nameOf(state.guesser))} darf raten</button></section>`;
      }

      case "guess":
      case "judge": {
        const clues = `<div class="hints">${(state.clues ?? []).map((c) => `
            <div class="hintcard"><b>${esc(c.text)}</b><small>${esc(c.name)}</small></div>`).join("")}</div>
            ${state.struckCount ? `<p class="hint">${state.struckCount === 1 ? "1 Hinweis wurde" : `${state.struckCount} Hinweise wurden`} gestrichen.</p>` : ""}`;
        if (state.phase === "guess") {
          return me
            ? `<form class="card" data-form="guess"><p class="label">Deine Hinweise</p>${clues}
                <label for="guess">Was ist der Begriff?</label>
                <input id="guess" maxlength="40" autocomplete="off" required>
                <button class="primary">Raten</button>
                <button type="button" data-act="pass">Passen</button>
                <p class="hint">Du hast nur einen Versuch. Bei einem Fehler geht eine weitere Karte verloren.</p></form>`
            : `<section class="card"><div class="center">${wordBox()}</div>${clues}<p class="center">${guesser} rät gerade …</p></section>`;
        }
        return me
          ? waiting(`Deine Antwort: <strong>${esc(state.guess)}</strong><br>Die anderen prüfen sie.`)
          : `<section class="card center">${wordBox()}<p class="label">${esc(nameOf(state.guesser))} sagt</p>
              <p class="myhint">${esc(state.guess)}</p><p>Lasst ihr das gelten?</p>
              <div class="row"><button class="good" data-act="right">Richtig</button><button class="bad" data-act="wrong">Falsch</button></div></section>`;
      }

      case "result": {
        if (!secret) return waiting("Lade …");
        const hints = secret.hints ?? {};
        const struck = rules.struckHints(secret.word, hints, secret.struck);
        const title = { right: "Richtig! 🎉", wrong: "Leider falsch", pass: "Gepasst", none: "Alle Hinweise gestrichen" }[state.outcome];
        const detail = {
          right: "Ein Punkt für euch.",
          wrong: state.lastCard ? "Letzte Karte: Das kostet einen Punkt." : "Diese und die nächste Karte sind weg.",
          pass: "Nur diese Karte ist weg.",
          none: "Diese Karte ist weg.",
        }[state.outcome];
        return `<section class="card center ${state.outcome}"><h2>${title}</h2><p>${detail}</p>${wordBox()}
            ${state.guess ? `<p class="label">Geraten</p><p class="myhint">${esc(state.guess)}</p>` : ""}
            <div class="hints">${Object.entries(hints).map(([pid, text]) => `
              <div class="hintcard ${struck.has(pid) ? "struck" : ""}"><b>${esc(text)}</b><small>${esc(nameOf(pid))}</small></div>`).join("")}</div>
            <button class="primary" data-act="next">${state.left > 0 ? "Nächste Runde" : "Zum Ergebnis"}</button></section>`;
      }

      case "end":
        return `<section class="card center"><p class="label">Endstand</p><p class="final">${state.score}<small> von ${rules.CARDS}</small></p>
            <p>${rules.verdict(state.score)}</p>
            <button class="primary" data-act="again">Nochmal spielen</button>
            <button data-act="leave">Zur Spielauswahl</button></section>`;
      default:
        return "";
    }
  }

  function statusView() {
    const parts = [];
    if (state.phase === "hints") {
      const givers = orderedPlayers(room.players).filter((p) => p.pid !== state.guesser);
      if (!isGuesser() && secret) {
        const missing = givers.filter((p) => !secret.hints?.[p.pid]);
        parts.push(`<p class="center">${givers.length - missing.length} von ${givers.length} Hinweisen sind da.${missing.length
          ? ` Es fehlt: ${missing.map((p) => esc(p.name)).join(", ")}` : ""}</p>`);
        if (missing.length && missing.length < givers.length) {
          parts.push(`<button data-act="force">Ohne die Fehlenden weiter</button>`);
        }
      }
    }
    if (state.phase === "hints" && !isGuesser()) {
      parts.push(`<button data-act="newword">Anderen Begriff wählen</button>`);
    }
    if (["word", "hints", "compare", "guess", "judge"].includes(state.phase) && (!isGuesser() || state.phase === "word")) {
      parts.push(`<button data-act="skip">Jemand anderes soll raten</button>`);
    }
    return parts.length ? `<section class="status">${parts.join("")}</section>` : "";
  }

  function refresh() {
    if (!room || state === undefined) return;
    if (!state || state.phase === "idle") {
      render(part("score"), "");
      render(part("main"), waiting("Das Spiel wird vorbereitet …"));
      render(part("status"), "");
      return;
    }
    watchSecret();
    render(part("score"), state.phase === "end" ? "" : `<div class="scorebar">
      <span><b>${state.score}</b> ${state.score === 1 ? "Punkt" : "Punkte"}</span>
      <span>${state.guesser === ctx.pid ? "Du rätst" : `${esc(nameOf(state.guesser))} rät`}</span>
      <span><b>${state.left}</b> ${state.left === 1 ? "Karte" : "Karten"} übrig</span></div>`);
    render(part("main"), mainView());
    render(part("status"), statusView());
    advance();
  }

  const forms = {
    async word(value) {
      const path = secretPath("/word");
      const result = await db.transact(path, (current) => (current === null ? value : undefined));
      if (!result.committed) toast("Jemand war schneller, es gibt schon einen Begriff.");
    },
    async hint(value) {
      if (/\s/.test(value)) return toast("Bitte nur ein einziges Wort.");
      if (!rules.normalize(value)) return toast("Bitte ein Wort mit Buchstaben oder Zahlen.");
      if (rules.normalize(value) === rules.normalize(secret.word)) return toast("Das ist der Begriff selbst.");
      await db.write(secretPath(`/hints/${ctx.pid}`), value);
      editing = false;
      refresh();
    },
    guess: (value) => step(["guess"], (s) => ({ ...s, phase: "judge", guess: value })),
  };

  const finish = (phases, outcome) =>
    step(phases, (s) => ({ ...rules.finish(s, outcome), lastCard: s.left === 1 }));

  const actions = {
    edit() { editing = true; refresh(); },
    strike(button) {
      const struck = rules.struckHints(secret.word, secret.hints, secret.struck);
      return db.write(secretPath(`/struck/${button.dataset.pid}`), !struck.has(button.dataset.pid));
    },
    show() {
      const struck = rules.struckHints(secret.word, secret.hints, secret.struck);
      const clues = Object.entries(secret.hints).filter(([pid]) => !struck.has(pid))
        .map(([pid, text]) => ({ name: nameOf(pid), text }));
      return clues.length
        ? step(["compare"], (s) => ({ ...s, phase: "guess", clues, struckCount: struck.size }))
        : finish(["compare"], "none");
    },
    force: () => step(["hints"], (s) => ({ ...s, phase: "compare" })),
    newword: () => step(["hints"], (s) => rules.sameGuesserAgain(s)),
    skip: () => step(["word", "hints", "compare", "guess", "judge"], (s) => rules.otherGuesser(s, room.players)),
    pass: () => finish(["guess"], "pass"),
    right: () => finish(["judge"], "right"),
    wrong: () => finish(["judge"], "wrong"),
    next: () => step(["result"], (s) => rules.continueGame(s, room.players)),
    again: () => start(ctx),
    leave: () => ctx.leaveGame(),
  };

  async function run(task) {
    if (busy) return;
    busy = true;
    try {
      await task();
    } catch (error) {
      console.error(error);
      toast("Das hat nicht geklappt. Bitte nochmal versuchen.");
    } finally {
      busy = false;
    }
  }

  el.onclick = (event) => {
    const button = event.target.closest("[data-act]");
    if (button) run(() => actions[button.dataset.act](button));
  };
  el.onsubmit = (event) => {
    event.preventDefault();
    const value = event.target.querySelector("input").value.trim();
    if (value) run(() => forms[event.target.dataset.form](value));
  };

  return {
    update(next) { room = next; refresh(); },
    unmount() { stopState(); stopSecret(); state = undefined; el.onclick = el.onsubmit = null; el.innerHTML = ""; el.renderedHtml = undefined; },
  };
}
