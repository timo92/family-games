// Weitere Spiele hier eintragen. Jedes Spiel exportiert:
//   id, name, icon, description, minPlayers
//   start(ctx)                      legt eine neue Partie an
//   mount(el, ctx) -> { update(room), unmount() }
// Eigene Daten liegen unter games/<id>/<raumcode> (Regeln in database.rules.json).
import * as justone from "./justone.js";
import * as codenames from "./codenames.js";

export const games = [justone, codenames];
export const gameById = (id) => games.find((game) => game.id === id);
