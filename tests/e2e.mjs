// Spielt mit mehreren getrennten Browsern gegen die Firebase-Emulatoren. Start: npm test
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import * as rules from "../js/games/justone-rules.js";
import * as cn from "../js/games/codenames-rules.js";
import { WORDS } from "../js/games/codenames-words.js";
import { HARD_WORDS } from "../js/games/codenames-words-hard.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const root = new URL("../", import.meta.url);

// --- Regeln ohne Browser ---
assert.deepEqual([...rules.autoStruck("Haus", { a: "Straße", b: "strasse", c: "Tür", d: "HAUS" })], ["a", "b", "d"]);
const s = { left: 5, score: 2 };
const after = (state, outcome) => { const r = rules.finish(state, outcome); return [r.left, r.score]; };
assert.deepEqual(after(s, "right"), [4, 3]);
assert.deepEqual(after(s, "wrong"), [3, 2]);
assert.deepEqual(after(s, "pass"), [4, 2]);
assert.deepEqual(after({ left: 1, score: 2 }, "wrong"), [0, 1]);
assert.deepEqual(after({ left: 1, score: 0 }, "wrong"), [0, 0]);

// Codenames
for (const list of [WORDS, HARD_WORDS]) assert.equal(new Set(list).size, list.length);
assert.ok(cn.deal(null, "hard").words.every((w) => HARD_WORDS.includes(w)));
{
  const cards = cn.deal();
  const count = (color) => Object.values(cards.key).filter((c) => c === color).length;
  assert.deepEqual([count(cards.starter), count(cn.other(cards.starter)), count("neutral"), count("black")], [9, 8, 7, 1]);
  assert.ok(!cn.deal(cards.words).words.some((w) => cards.words.includes(w)));
  const game = cn.giveClue({ ...cn.begin({}, { starter: "red", words: cards.words }, "k") }, "Wort", "1");
  const pick = (state, card, color) => cn.reveal({ ...state, pick: card, picker: "p" }, color);
  assert.equal(pick(game, "c0", "red").phase, "guess");
  assert.equal(pick(pick(game, "c0", "red"), "c1", "red").turn, "blue"); // Zahl + 1 ist das Maximum
  assert.equal(pick(game, "c0", "neutral").turn, "blue");
  assert.equal(pick(game, "c0", "blue").turn, "blue");
  assert.deepEqual([pick(game, "c0", "black").phase, pick(game, "c0", "black").winner], ["end", "blue"]);
  let free = cn.giveClue({ ...game, phase: "clue" }, "Wort", "∞");
  for (let i = 0; i < 9; i += 1) free = pick(free, `c${i}`, "red");
  assert.deepEqual([free.phase, free.winner], ["end", "red"]);
  assert.ok(cn.clueProblem(game, cards.words[3].toUpperCase()));
  assert.ok(cn.clueProblem(game, "zwei Worte"));
}

// --- Server und Browser ---
const types = { html: "text/html", js: "text/javascript", css: "text/css" };
const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname.slice(1) || "index.html";
  try {
    const body = await readFile(new URL(path, root));
    res.writeHead(200, { "content-type": types[path.split(".").pop()] ?? "text/plain" }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(5055);
const base = "http://localhost:5055/?emulator";
const browser = await chromium.launch();
const problems = [];

async function open(url = base) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) problems.push(m.text()); });
  await page.goto(url);
  return page;
}
const shot = (page, name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
const click = (page, text) => page.getByRole("button", { name: text }).click();
const see = (page, text) => page.getByText(text).first().waitFor();

try {
  const names = ["Timo", "Anna", "Oma", "Ben", "<b>Eva</b>"];
  const people = [];
  const first = await open();
  await shot(first, "1-start");
  await first.fill("#name", names[0]);
  await click(first, "Neuen Raum erstellen");
  await first.locator("#room-code").waitFor();
  const code = await first.locator("#room-code").textContent();
  people.push({ name: names[0], page: first });

  // Falscher Raumcode
  const lost = await open();
  await lost.fill("#name", "X"); await lost.fill("#code", "IIII"); await click(lost, "Beitreten");
  await see(lost, "Den Raum IIII gibt es nicht");
  await lost.context().close();

  // Alle anderen treten gleichzeitig bei
  people.push(...await Promise.all(names.slice(1).map(async (name) => {
    const page = await open(`${base}&raum=${code.toLowerCase()}`);
    await page.fill("#name", name);
    await click(page, "Beitreten");
    await page.locator("#room-code").waitFor();
    return { name, page };
  })));
  await first.locator("#players li").nth(4).waitFor();
  await shot(first, "2-lobby");
  await first.locator("[data-start=justone]").click();

  const roles = async () => {
    await Promise.all(people.map((p) => p.page.locator(".scorebar").waitFor()));
    const flags = await Promise.all(people.map(async (p) => (await p.page.locator(".scorebar").textContent()).includes("Du rätst")));
    assert.equal(flags.filter(Boolean).length, 1);
    return { guesser: people[flags.indexOf(true)], givers: people.filter((_, i) => !flags[i]) };
  };
  const giveHints = async (givers, word, hints) => {
    await givers[0].page.fill("#word", word);
    await click(givers[0].page, "Begriff festlegen");
    await Promise.all(givers.map(async ({ page }, i) => {
      if (hints[i] === null) return;
      await page.fill("#hint", hints[i]);
      await click(page, "Abschicken");
    }));
  };
  const nextRound = async (previous) => {
    await click(first, "Nächste Runde");
    await Promise.all(people.map((p) => p.page.locator("#word, .dots").first().waitFor()));
    await previous.page.locator("#word").waitFor();
  };

  // Runde 1: doppelter Hinweis fällt weg, richtig geraten
  let { guesser, givers } = await roles();
  const seen = [guesser];
  await givers[0].page.locator("#word").waitFor();
  // Der Ratende darf den geheimen Bereich auch über die Datenbank nicht lesen.
  await giveHints(givers, "Leuchtturm", ["Meer", null, null, null]);
  await see(givers[1].page, "1 von 4 Hinweisen");
  await shot(givers[1].page, "3-hinweis");
  const denied = await guesser.page.evaluate(async (c) => {
    const db = await import("/js/db.js");
    const state = await db.read(`games/justone/${c}/state`);
    return Promise.all([
      db.read(`games/justone/${c}/secret/${state.rid}`), db.read("rooms"), db.write(`games/justone/${c}/secret/${state.rid}/word`, "x"),
    ].map((p) => p.then(() => "erlaubt", () => "verboten")));
  }, code);
  assert.deepEqual(denied, ["verboten", "verboten", "verboten"]);
  // Eine Eingabe bleibt erhalten, während andere abschicken.
  await givers[1].page.fill("#hint", "Li");
  await givers[2].page.fill("#hint", "zwei Worte"); await click(givers[2].page, "Abschicken");
  await see(givers[2].page, "nur ein einziges Wort");
  await givers[2].page.fill("#hint", "licht"); await click(givers[2].page, "Abschicken");
  await see(givers[1].page, "2 von 4 Hinweisen");
  assert.equal(await givers[1].page.inputValue("#hint"), "Li");
  await givers[1].page.fill("#hint", "Licht"); await click(givers[1].page, "Abschicken");
  await givers[3].page.fill("#hint", "Küste"); await click(givers[3].page, "Abschicken");
  await see(givers[3].page, "Gleiche Hinweise sind schon gestrichen");
  assert.equal(await givers[3].page.locator(".hintcard.struck").count(), 2);
  await shot(givers[3].page, "4-vergleich");
  await givers[3].page.locator(".hintcard", { hasText: "Küste" }).click();
  await givers[0].page.locator(".hintcard.struck", { hasText: "Küste" }).waitFor();
  await givers[0].page.locator(".hintcard", { hasText: "Küste" }).click();
  await givers[3].page.locator(".hintcard:not(.struck)", { hasText: "Küste" }).waitFor();
  await click(givers[1].page, "darf raten");
  await guesser.page.locator("#guess").waitFor();
  const visible = await guesser.page.locator("#stage").textContent();
  assert.ok(visible.includes("Meer") && visible.includes("Küste") && !/licht|leuchtturm/i.test(visible));
  await shot(guesser.page, "5-raten");
  await guesser.page.fill("#guess", "leuchtturm"); await click(guesser.page, "Raten");
  await Promise.all(people.map((p) => see(p.page, "Richtig! 🎉")));
  await see(guesser.page, "Leuchtturm");
  await shot(guesser.page, "6-ergebnis");
  await nextRound(guesser);

  // Runde 2: Neuladen mitten im Spiel, falsche Antwort
  ({ guesser, givers } = await roles());
  assert.ok(!seen.includes(guesser)); seen.push(guesser);
  await givers[1].page.reload();
  await givers[1].page.locator("#word").waitFor();
  assert.equal(await first.locator("#players li").count(), 5);
  await giveHints(givers, "Pizza", ["Käse", "rund", "Italien", "Ofen"]);
  await click(givers[0].page, "darf raten");
  await guesser.page.fill("#guess", "Calzone"); await click(guesser.page, "Raten");
  await click(givers[2].page, "Falsch");
  await Promise.all(people.map((p) => see(p.page, "Leider falsch")));
  assert.match(await first.locator(".scorebar").textContent(), /1\s+Punkt[\s\S]*10\s+Karten/);
  await nextRound(guesser);

  // Runde 3: jemand fehlt, danach gepasst
  ({ guesser, givers } = await roles());
  assert.ok(!seen.includes(guesser)); seen.push(guesser);
  await giveHints(givers, "Schnee", ["kalt", "weiß", "Winter", null]);
  await see(givers[0].page, "3 von 4 Hinweisen");
  await click(givers[0].page, "Ohne die Fehlenden weiter");
  await click(givers[0].page, "darf raten");
  await click(guesser.page, "Passen");
  await Promise.all(people.map((p) => see(p.page, "Gepasst")));
  await nextRound(guesser);

  // Runde 4: alle Hinweise gleich
  ({ guesser, givers } = await roles());
  await giveHints(givers, "Katze", ["Tier", "tier", "TIER", "Tier"]);
  await click(givers[0].page, "darf raten");
  await Promise.all(people.map((p) => see(p.page, "Alle Hinweise gestrichen")));
  await nextRound(guesser);

  // Runde 5: Ratenden wechseln, Ratenden entfernen
  ({ guesser, givers } = await roles());
  await click(givers[0].page, "Jemand anderes soll raten");
  await guesser.page.locator("#word").waitFor();
  const second = (await roles()).guesser;
  assert.notEqual(second, guesser);
  const kicker = people.find((p) => p !== second);
  await kicker.page.getByRole("button", { name: `${second.name} entfernen` }).click();
  await kicker.page.locator("#kick button[value=yes]").click();
  await see(second.page, "Du bist nicht mehr in diesem Raum");
  people.splice(people.indexOf(second), 1);
  await click(kicker.page, "Jemand anderes soll raten");
  await kicker.page.waitForTimeout(500);
  await roles();

  // Bis zum Ende passen
  for (;;) {
    ({ guesser, givers } = await roles());
    await giveHints(givers, "Apfel", ["Obst", "rot", "Baum"]);
    await click(givers[0].page, "darf raten");
    await click(guesser.page, "Passen");
    const button = people[0].page.locator("[data-act=next]");
    await button.waitFor();
    const last = (await button.textContent()) === "Zum Ergebnis";
    await button.click();
    if (last) break;
    await guesser.page.locator("#word").waitFor();
  }
  await Promise.all(people.map((p) => see(p.page, "von 13")));
  await shot(people[0].page, "7-ende");
  await click(people[0].page, "Nochmal spielen");
  await people[1].page.locator(".scorebar", { hasText: "13" }).waitFor();

  // Gleicher Name: Rückfrage
  const twin = await open(`${base}&raum=${code}`);
  await twin.fill("#name", people[0].name.toUpperCase()); await click(twin, "Beitreten");
  await see(twin, "ist schon im Raum");
  await twin.locator("#same button[value=no]").click();

  // ---------- Codenames, gestartet aus der laufenden Just-One-Partie ----------
  const host = people[0].page;
  await click(host, "Anderes Spiel wählen");
  await host.locator("#switch button[value=yes]").click();
  await people[1].page.locator("[data-start=codenames]").click();
  await Promise.all(people.map((p) => see(p.page, "Teams einteilen")));
  assert.ok(await host.locator("[data-act=begin]").isDisabled());
  // Alle wählen gleichzeitig ihr Team
  await Promise.all(people.map((p, i) =>
    p.page.getByRole("button", { name: `${p.name}: Team ${i % 2 ? "Blau" : "Rot"}` }).click()));
  await host.locator(".teamlist [aria-pressed=true]").nth(3).waitFor();
  for (const p of people.slice(0, 2)) await host.getByRole("button", { name: `${p.name} leitet das Team` }).click();
  await host.locator(".leads").nth(1).waitFor();
  await shot(host, "8-teams");
  await host.locator("[data-act=begin]:enabled").click();
  await Promise.all(people.map((p) => p.page.locator(".tile").nth(24).waitFor()));

  const team = (color) => (color === "red" ? { leader: people[0].page, guesser: people[2].page } : { leader: people[1].page, guesser: people[3].page });
  const readState = () => host.evaluate(async (c) => (await import("/js/db.js")).read(`games/codenames/${c}/state`), code);
  const { kid, starter } = await readState();
  const key = await host.evaluate(async ([c, k]) => (await import("/js/db.js")).read(`games/codenames/${c}/key/${k}`), [code, kid]);
  const find = (color, n = 0) => cn.CARDS.filter((c) => key[c] === color)[n];
  const probe = (page, card) => page.evaluate(async ([c, k, one]) => {
    const db = await import("/js/db.js");
    return Promise.all([`key/${k}`, `key/${k}/${one}`].map((p) => db.read(`games/codenames/${c}/${p}`).then(() => "erlaubt", () => "verboten")));
  }, [code, kid, card]);
  const on = team(starter);
  const off = team(cn.other(starter));
  assert.deepEqual(await probe(on.guesser, find("black")), ["verboten", "verboten"]);
  assert.equal(await on.guesser.locator("[class*=is-]").count(), 0);
  await on.leader.locator(".is-black").waitFor();

  const clue = async (page, word, number) => {
    await page.fill("#clue", word); await page.selectOption("#number", number); await click(page, "Hinweis geben");
  };
  const pick = async (page, card) => {
    await page.locator(`[data-card=${card}]:enabled`).click();
    await page.locator("[data-act=pick]:enabled").click();
  };
  await clue(on.leader, "zwei Worte", "2");
  await see(on.leader, "nur ein einziges Wort");
  await clue(on.leader, "Testwort", "2");
  await see(off.guesser, "Testwort · 2");
  assert.equal(await off.guesser.locator(".tile:enabled").count(), 0);
  assert.equal(await on.leader.locator(".tile:enabled").count(), 0);
  await on.guesser.locator(".tile:enabled").first().waitFor();
  await pick(on.guesser, find(starter));
  await off.guesser.locator(`.open.is-${starter}`).waitFor();
  assert.deepEqual(await probe(on.guesser, find(starter)), ["verboten", "erlaubt"]);
  assert.deepEqual(await probe(on.guesser, find("black")), ["verboten", "verboten"]);
  await shot(on.guesser, "9-raten"); await shot(on.leader, "10-leitung");
  await on.guesser.locator("[data-act=endturn]:enabled").click();
  await clue(off.leader, "Fehler", "1");
  await pick(off.guesser, find("neutral"));
  await on.leader.locator("#clue").waitFor();

  // Neuladen mitten in der Partie, später dazukommen, Leitung ersetzen
  await on.guesser.reload();
  await on.guesser.locator(".open").nth(1).waitFor();
  const late = await open(`${base}&raum=${code}`);
  await late.fill("#name", "Opa"); await click(late, "Beitreten");
  await click(late, `Bei Team ${starter === "red" ? "Rot" : "Blau"} mitraten`);
  await late.locator(".teambox", { hasText: "Opa" }).waitFor();
  const leaderName = people[starter === "red" ? 0 : 1].name;
  await late.getByRole("button", { name: `${leaderName} entfernen` }).click();
  await late.locator("#kick button[value=yes]").click();
  await see(on.leader, "Du bist nicht mehr in diesem Raum");
  await click(late, "Ich leite jetzt Team");
  await clue(late, "Ende", "1");
  await pick(on.guesser, find("black"));
  await see(off.guesser, "gewinnt!");
  await see(on.guesser, "Attentäter-Wort");
  await off.guesser.locator(".is-black.open").waitFor();
  assert.equal(await off.guesser.locator("[class*=is-]").count(), 25);
  await shot(off.guesser, "11-ende");
  await click(late, "Neue Partie");
  await see(late, "Teams einteilen");
  await click(late, "Zufällig einteilen");
  // Schnell hintereinander getippt darf nichts verloren gehen.
  await late.evaluate(() => {
    for (const s of ["[data-level=hard]", "[data-level=easy]", "[data-act=random]", "[data-level=hard]"]) document.querySelector(s).click();
  });
  await off.guesser.locator("[data-level=hard][aria-pressed=true]").waitFor();
  await shot(off.guesser, "12-schwer");
  await late.locator(".leads").nth(1).waitFor();
  await late.locator("[data-act=begin]:enabled").click();
  await late.locator(".tile").nth(24).waitFor();
  // Spielwechsel unterbricht nur
  assert.ok((await readState()).words.every((w) => HARD_WORDS.includes(w)));
  const running = (await readState()).kid;
  await click(late, "Anderes Spiel wählen");
  await late.locator("#switch button[value=yes]").click();
  await late.locator("[data-start=codenames]").click();
  await late.locator(".tile").nth(24).waitFor();
  assert.equal((await readState()).kid, running);

  // ---------- Alte Räume ----------
  const admin = async (path, body) => {
    const res = await fetch(`http://127.0.0.1:9000/${path}.json?ns=demo-family-games-default-rtdb`, {
      headers: { Authorization: "Bearer owner" }, ...(body === undefined ? {} : { method: "PUT", body: JSON.stringify(body) }),
    });
    return res.json();
  };
  const day = 24 * 60 * 60 * 1000;
  for (const [c, days] of [["OLDA", 8.01], ["NEWA", 6.9]]) {
    await admin(`rooms/${c}`, { info: { createdAt: 1 }, players: { p: { name: "X", joinedAt: 1 } } });
    await admin(`games/justone/${c}/state`, { phase: "word", rid: 1, guesser: "p" });
    await admin(`games/codenames/${c}/state`, { phase: "setup" });
    await admin(`activity/${c}`, Date.now() - days * day);
  }
  // Von einer Seite außerhalb des Raums, weil die App lokale Löschversuche sofort anzeigt.
  assert.deepEqual(await on.leader.evaluate(async (c) => {
    const db = await import("/js/db.js");
    return Promise.all([db.read("activity"), db.erase("rooms/NEWA"), db.erase("games/justone/NEWA"), db.erase("activity/NEWA"),
      db.write("activity/OLDA", db.now()), db.erase(`rooms/${c}`)].map((p) => p.then(() => "erlaubt", () => "verboten")));
  }, code), Array(6).fill("verboten"));
  await late.reload();
  await late.locator(".tile").nth(24).waitFor();
  for (let i = 0; i < 50 && await admin("activity/OLDA"); i += 1) await late.waitForTimeout(100);
  for (const path of ["rooms", "activity", "games/justone", "games/codenames"]) {
    assert.equal(await admin(`${path}/OLDA`), null, path);
    assert.ok(await admin(`${path}/NEWA`), path);
    assert.ok(await admin(`${path}/${code}`), path);
  }

  const unexpected = problems.filter((p) => !/permission_denied|permission denied/i.test(p));
  assert.deepEqual(unexpected, []);
  console.log("Alle Tests bestanden. Erwartete Ablehnungen:", problems.length);
} catch (error) {
  console.error("Meldungen im Browser:", problems);
  if (process.env.SHOTS) for (const c of browser.contexts()) for (const p of c.pages()) await p.screenshot({ path: `${process.env.SHOTS}/fehler-${browser.contexts().indexOf(c)}.png` });
  throw error;
} finally {
  await browser.close();
  server.close();
}
