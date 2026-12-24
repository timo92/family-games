// Reine Spielregeln ohne Oberfläche und Datenbank.
import { orderedPlayers } from "../players.js";
import { normalize } from "./justone-rules.js";
import { WORDS } from "./codenames-words.js";
import { HARD_WORDS } from "./codenames-words-hard.js";

export const TEAMS = ["red", "blue"];
export const CARDS = Array.from({ length: 25 }, (_, i) => `c${i}`);
export const NUMBERS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "∞"];

export const other = (team) => (team === "red" ? "blue" : "red");
export const isRunning = (state) => ["clue", "guess"].includes(state?.phase);

function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// ---------- Teams ----------

/** Neue Partie vorbereiten. Teams und Schwierigkeit vom letzten Mal bleiben stehen. */
export const newSetup = (previous) => ({
  phase: "setup",
  teams: previous?.teams ?? null,
  leaders: previous?.leaders ?? null,
  level: previous?.level ?? null, // "hard" oder leer für leicht
  words: previous?.words ?? null, // damit die nächste Partie andere Wörter bekommt
});

export function setTeam(state, pid, team) {
  const leaders = { ...state.leaders };
  for (const t of TEAMS) if (t !== team && leaders[t] === pid) delete leaders[t];
  return { ...state, teams: { ...state.teams, [pid]: team }, leaders };
}

export const setLeader = (state, pid) => ({
  ...state, leaders: { ...state.leaders, [state.teams[pid]]: pid },
});

export function randomTeams(state, players) {
  const pids = shuffle(Object.keys(players));
  const [a, b] = shuffle(TEAMS);
  return {
    ...state,
    teams: Object.fromEntries(pids.map((pid, i) => [pid, i % 2 ? b : a])),
    leaders: { [a]: pids[0], [b]: pids[1] },
  };
}

export const members = (state, players, team) =>
  orderedPlayers(players).filter((p) => state.teams?.[p.pid] === team);

/** Die Teamleitung, sofern sie noch im Raum ist. */
export const leaderOf = (state, players, team) => {
  const pid = state.leaders?.[team];
  return pid && players[pid] ? pid : null;
};

/** Was vor dem Start noch fehlt, oder null. */
export function missing(state, players) {
  if (Object.keys(players).some((pid) => !state.teams?.[pid])) return "Es haben noch nicht alle ein Team.";
  if (TEAMS.some((t) => members(state, players, t).length < 2)) return "Jedes Team braucht mindestens 2 Personen.";
  if (TEAMS.some((t) => !leaderOf(state, players, t))) return "Jedes Team braucht eine Leitung.";
  return null;
}

// ---------- Partie ----------

export function deal(previousWords, level) {
  const old = new Set(previousWords ?? []);
  const starter = shuffle(TEAMS)[0];
  const colors = shuffle([
    ...Array(9).fill(starter), ...Array(8).fill(other(starter)), ...Array(7).fill("neutral"), "black",
  ]);
  return {
    starter,
    words: shuffle((level === "hard" ? HARD_WORDS : WORDS).filter((word) => !old.has(word))).slice(0, CARDS.length),
    key: Object.fromEntries(CARDS.map((card, i) => [card, colors[i]])),
  };
}

export const begin = (state, { starter, words }, kid) => ({
  phase: "clue", kid, starter, turn: starter, words,
  teams: state.teams, leaders: state.leaders, level: state.level ?? null,
});

export const cardsLeft = (state, team) => (team === state.starter ? 9 : 8)
  - Object.values(state.revealed ?? {}).filter((color) => color === team).length;

export const wordOf = (state, card) => state.words[CARDS.indexOf(card)];

/** Fehlermeldung zu einem Hinweis, oder null. */
export function clueProblem(state, text) {
  if (/\s/.test(text)) return "Bitte nur ein einziges Wort.";
  const clue = normalize(text);
  if (!clue) return "Bitte ein Wort mit Buchstaben oder Zahlen.";
  return CARDS.some((card) => !state.revealed?.[card] && normalize(wordOf(state, card)) === clue)
    ? "Das Wort liegt auf dem Tisch." : null;
}

export const giveClue = (state, word, number) => ({
  ...state,
  phase: "guess",
  clue: { word, number },
  tries: 0,
  last: null,
  log: [...(state.log ?? []), { team: state.turn, word, number }],
});

/** Wie viele Karten das Team noch aufdecken darf. */
export const triesLeft = (state) => (["0", "∞"].includes(state.clue.number)
  ? Infinity : Number(state.clue.number) + 1 - state.tries);

export const endTurn = (state) => ({ ...state, phase: "clue", turn: other(state.turn), clue: null, tries: 0 });

/** Deckt die angetippte Karte (state.pick) in ihrer Farbe auf. */
export function reveal(state, color) {
  const { pick, picker, turn } = state;
  const next = {
    ...state,
    pick: null,
    picker: null,
    tries: state.tries + 1,
    revealed: { ...state.revealed, [pick]: color },
    last: { card: pick, color, by: picker },
  };
  if (color === "black") return { ...next, phase: "end", winner: other(turn), reason: "black" };
  const winner = TEAMS.find((team) => cardsLeft(next, team) === 0);
  if (winner) return { ...next, phase: "end", winner, reason: "cards" };
  return color === turn && triesLeft(next) > 0 ? next : endTurn(next);
}
