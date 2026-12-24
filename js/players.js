/** Spieler in Beitrittsreihenfolge. */
export const orderedPlayers = (players) => Object.entries(players ?? {})
  .map(([pid, player]) => ({ pid, ...player }))
  .sort((a, b) => a.joinedAt - b.joinedAt || (a.pid < b.pid ? -1 : 1));
