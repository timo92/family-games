// Reine Spielregeln ohne Oberfläche und Datenbank.
import { orderedPlayers } from "../players.js";

export const CARDS = 13;

export const normalize = (text) => String(text).toLowerCase()
  .replace(/ß/g, "ss").replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue")
  .normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "");

/** Spieler-IDs, deren Hinweis gleich einem anderen oder gleich dem Begriff ist. */
export function autoStruck(word, hints) {
  const entries = Object.entries(hints).map(([pid, text]) => [pid, normalize(text)]);
  return new Set(entries
    .filter(([pid, text]) => text === normalize(word) || entries.some(([p, t]) => p !== pid && t === text))
    .map(([pid]) => pid));
}

export function struckHints(word, hints, manual = {}) {
  const auto = autoStruck(word, hints);
  return new Set(Object.keys(hints).filter((pid) => manual?.[pid] ?? auto.has(pid)));
}

/** Nächster in Beitrittsreihenfolge; klappt auch, wenn der Vorgänger entfernt wurde. */
export function nextGuesser(players, afterJoinedAt) {
  const list = orderedPlayers(players);
  return list.find((p) => p.joinedAt > afterJoinedAt) ?? list[0];
}

const newRound = (state, guesser) => ({
  phase: "word", rid: state.rid + 1, left: state.left, score: state.score,
  guesser: guesser.pid, guesserAt: guesser.joinedAt,
});

export function newGame(previous, players) {
  if (previous && !["end", "idle"].includes(previous.phase)) return undefined;
  const list = orderedPlayers(players);
  const guesser = previous
    ? nextGuesser(players, previous.guesserAt)
    : list[Math.floor(Math.random() * list.length)];
  return newRound({ rid: previous?.rid ?? 0, left: CARDS, score: 0 }, guesser);
}

export const sameGuesserAgain = (state) =>
  newRound(state, { pid: state.guesser, joinedAt: state.guesserAt });

export const otherGuesser = (state, players) =>
  newRound(state, nextGuesser(players, state.guesserAt));

/** outcome: right | wrong | pass | none */
export function finish(state, outcome) {
  const next = { ...state, phase: "result", outcome };
  if (outcome === "right") {
    next.score += 1;
    next.left -= 1;
  } else if (outcome === "wrong" && state.left > 1) {
    next.left -= 2;
  } else {
    next.left -= 1;
    if (outcome === "wrong") next.score = Math.max(0, state.score - 1);
  }
  return next;
}

export const continueGame = (state, players) =>
  state.left > 0 ? otherGuesser(state, players) : { ...state, phase: "end" };

export function verdict(score) {
  if (score === CARDS) return "Perfekt! Besser geht es nicht.";
  if (score >= 11) return "Großartig, ihr versteht euch fast blind!";
  if (score >= 8) return "Richtig stark gespielt!";
  if (score >= 5) return "Solide Runde. Da geht noch was!";
  return "Übung macht den Meister. Gleich nochmal?";
}
