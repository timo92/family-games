import * as db from "./db.js";
import { esc, render, toast } from "./ui.js";
import { games, gameById } from "./games/index.js";
import { orderedPlayers } from "./players.js";

const $ = (id) => document.getElementById(id);
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // ohne I und O
const randomCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => LETTERS[n % LETTERS.length]).join("");
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

let uid;
let session = null; // { code, pid, stop: [], game, gameId }

// ---------- Startseite ----------

const params = new URLSearchParams(location.search);
$("name").value = localStorage.getItem("name") ?? "";
$("code").value = (params.get("raum") ?? "").toUpperCase();

async function busy(task) {
  const buttons = document.querySelectorAll("#home button");
  buttons.forEach((b) => { b.disabled = true; });
  try {
    await task();
  } catch (error) {
    console.error(error);
    toast(/permission/i.test(error.message)
      ? "Kein Zugriff: Die Firebase-Regeln sind noch nicht eingerichtet."
      : "Keine Verbindung. Bitte nochmal versuchen.");
  } finally {
    buttons.forEach((b) => { b.disabled = false; });
  }
}

function enteredName() {
  const name = $("name").value.trim().replace(/\s+/g, " ").slice(0, 20);
  if (!name) { toast("Bitte gib deinen Namen ein."); $("name").focus(); }
  return name;
}

$("join").onsubmit = (event) => {
  event.preventDefault();
  const name = enteredName();
  if (!name) return;
  const code = $("code").value.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(code)) { toast("Der Raumcode hat 4 Buchstaben."); $("code").focus(); return; }
  busy(() => join(code, name));
};

$("create").onclick = () => {
  const name = enteredName();
  if (!name) return;
  busy(async () => {
    uid = await db.signIn();
    let code;
    do { code = randomCode(); } while (await db.read(`rooms/${code}/info/createdAt`));
    await db.write(`rooms/${code}/info/createdAt`, db.now());
    await join(code, name);
  });
};

async function join(code, name, rejoining = false) {
  uid = await db.signIn();
  const room = await db.read(`rooms/${code}`);
  if (!room?.info) { if (!rejoining) toast(`Den Raum ${code} gibt es nicht.`); return; }

  const known = Object.entries(room.players ?? {}).find(([, p]) => sameName(p.name, name));
  if (known && room.presence?.[known[0]] && !rejoining && !(await askIfSame(known[1].name))) return;

  // Gleicher Name = gleicher Spieler. So kommt man nach einem Abbruch wieder hinein.
  const freshPid = db.newKey();
  const { value: players } = await db.transact(`rooms/${code}/players`, (current) =>
    (Object.values(current ?? {}).some((p) => sameName(p.name, name))
      ? current
      : { ...current, [freshPid]: { name, joinedAt: db.now() } }));
  const pid = Object.keys(players).find((key) => sameName(players[key].name, name));
  await db.write(`rooms/${code}/members/${uid}`, pid);

  localStorage.setItem("name", name);
  sessionStorage.setItem("session", JSON.stringify({ code, name }));
  enter(code, pid);
}

function askIfSame(name) {
  $("same-name").textContent = name;
  $("same").showModal();
  return new Promise((resolve) => {
    $("same").onclose = () => resolve($("same").returnValue === "yes");
  });
}
$("same").addEventListener("cancel", () => { $("same").returnValue = "no"; });

// ---------- Raum ----------

function enter(code, pid) {
  $("home").hidden = true;
  $("room").hidden = false;
  $("room-code").textContent = code;
  history.replaceState(null, "", inviteUrl(code));
  session = { code, pid, stop: [], room: null, game: null, gameId: null };
  const current = session;

  current.stop.push(db.listen(".info/connected", async (connected) => {
    $("offline").hidden = Boolean(connected);
    if (!connected) return;
    const path = `rooms/${code}/presence/${pid}/${db.newKey()}`;
    try {
      await db.eraseOnDisconnect(path);
      if (session === current) { current.presence = path; await db.write(path, true); }
      await db.touchRoom(code);
      await db.removeOldRooms(games.map((g) => g.id));
    } catch (error) { console.warn(error); }
  }));
  current.stop.push(db.listen(`rooms/${code}`, (room) => {
    if (session !== current) return;
    if (!room?.players?.[pid]) { exit(); toast("Du bist nicht mehr in diesem Raum."); return; }
    current.room = room;
    showRoom();
  }));
}

function exit() {
  const old = session;
  session = null;
  old.stop.forEach((stop) => stop());
  old.game?.unmount();
  if (old.presence) db.erase(old.presence).catch(() => {});
  sessionStorage.removeItem("session");
  $("code").value = old.code;
  $("room").hidden = true;
  $("home").hidden = false;
}

const context = () => {
  const own = session;
  return {
    code: own.code,
    pid: own.pid,
    players: () => own.room.players,
    async leaveGame() { await db.erase(`rooms/${own.code}/info/game`); },
  };
};

function showRoom() {
  const { room, pid } = session;
  const players = orderedPlayers(room.players);
  render($("players"), players.map((p) => `
    <li class="${room.presence?.[p.pid] ? "" : "away"}">${esc(p.name)}${p.pid === pid ? " (du)" : ""}${p.pid === pid ? ""
      : `<button data-remove="${esc(p.pid)}" aria-label="${esc(p.name)} entfernen">×</button>`}</li>`).join(""));

  const game = gameById(room.info.game);
  if (session.gameId !== (game?.id ?? null)) {
    session.game?.unmount();
    $("stage").renderedHtml = undefined;
    $("stage").innerHTML = "";
    session.game = game ? game.mount($("stage"), context()) : null;
    session.gameId = game?.id ?? null;
  }
  // Fehlt kurz nach einem Update, solange der Browser noch die alte index.html im Cache hat.
  if ($("switch-game")) $("switch-game").hidden = !game;
  if (session.game) { session.game.update(room); return; }

  render($("stage"), `<h2>Spiel wählen</h2>${games.map((g) => {
    const missing = g.minPlayers - players.length;
    return `<section class="card"><h3>${g.icon} ${esc(g.name)}</h3><p>${esc(g.description)}</p>
      <button class="primary" data-start="${g.id}" ${missing > 0 ? "disabled" : ""}>${missing > 0
        ? `Noch ${missing} ${missing === 1 ? "Person" : "Personen"} nötig` : "Spiel starten"}</button></section>`;
  }).join("")}<p class="hint center">Startet, sobald alle in der Liste stehen. Später dazukommen geht auch.</p>`);
}

// Eigener Listener, weil die Spiele #stage.onclick selbst benutzen.
$("stage").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-start]");
  if (!button) return;
  button.disabled = true;
  try {
    const { code } = session;
    await gameById(button.dataset.start).start(context());
    await db.write(`rooms/${code}/info/game`, button.dataset.start);
    db.touchRoom(code).catch((error) => console.warn(error));
  } catch (error) {
    console.error(error);
    button.disabled = false;
    toast("Das Spiel konnte nicht starten. Bitte nochmal versuchen.");
  }
});

$("switch-game")?.addEventListener("click", () => {
  $("switch").onclose = () => {
    if ($("switch").returnValue === "yes" && session) {
      context().leaveGame().catch(() => toast("Das hat nicht geklappt."));
    }
  };
  $("switch").returnValue = "no";
  $("switch").showModal();
});

$("players").onclick = (event) => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  const target = button.dataset.remove;
  $("kick-name").textContent = session.room.players[target]?.name ?? "";
  $("kick").onclose = () => {
    if ($("kick").returnValue === "yes" && session) {
      db.erase(`rooms/${session.code}/players/${target}`).catch(() => toast("Das hat nicht geklappt."));
    }
  };
  $("kick").returnValue = "no";
  $("kick").showModal();
};

const inviteUrl = (code) => {
  const url = new URL(location.href);
  url.searchParams.set("raum", code);
  return url.href;
};

$("invite").onclick = async () => {
  const url = inviteUrl(session.code);
  try {
    if (navigator.share) await navigator.share({ title: "Family Games", text: `Spiel mit! Raumcode: ${session.code}`, url });
    else { await navigator.clipboard.writeText(url); toast("Link kopiert."); }
  } catch (error) {
    if (error.name !== "AbortError") toast(`Raumcode: ${session.code}`);
  }
};
$("leave").onclick = () => exit();

// Nach dem Neuladen automatisch zurück in den Raum.
const saved = JSON.parse(sessionStorage.getItem("session") ?? "null");
if (saved && (!params.get("raum") || params.get("raum").toUpperCase() === saved.code)) {
  busy(() => join(saved.code, saved.name, true));
}
