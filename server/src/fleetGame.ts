import { randomUUID } from 'node:crypto';
import {
  Coordinate,
  FleetMatch,
  FleetShipSummary,
  OpponentCellState,
  OwnCellState,
  Player,
  PlacementAction,
  PlayerGameView,
  Ship,
  ShotActionResult,
  ShotOutcome,
  ShotSummary,
  TeamFleetState,
  TeamId
} from './types.js';

export const BOARD_SIZE = 10;

export const SHIP_TEMPLATES: ReadonlyArray<{ id: string; name: string; size: number }> = [
  { id: 'carrier', name: 'Portaaviones', size: 5 },
  { id: 'battleship', name: 'Acorazado', size: 4 },
  { id: 'cruiser', name: 'Crucero', size: 3 },
  { id: 'submarine', name: 'Submarino', size: 3 },
  { id: 'destroyer', name: 'Destructor', size: 2 }
];

const DEFAULT_PLAYERS: Player[] = [
  { id: 'pA1', name: 'Jugador A1', team: 'A', isHost: true, isReady: true },
  { id: 'pB1', name: 'Jugador B1', team: 'B', isHost: false, isReady: true }
];

function createBooleanGrid(size: number): boolean[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => false));
}

function isShipSunk(ship: Ship): boolean {
  return ship.hits.every(Boolean);
}

function canPlaceShip(occupied: boolean[][], cells: Coordinate[]): boolean {
  return cells.every(
    ({ row, col }) =>
      row >= 0 &&
      row < BOARD_SIZE &&
      col >= 0 &&
      col < BOARD_SIZE &&
      !occupied[row][col]
  );
}

/**
 * Genera una flota válida de 5 barcos sin solapamientos dentro del tablero 10x10.
 */
export function generateFleet(rng: () => number = Math.random): Ship[] {
  const occupied = createBooleanGrid(BOARD_SIZE);
  const ships: Ship[] = [];

  for (const template of SHIP_TEMPLATES) {
    let placed = false;

    for (let attempt = 0; attempt < 200; attempt++) {
      const horizontal = rng() < 0.5;
      const maxRow = horizontal ? BOARD_SIZE : BOARD_SIZE - template.size + 1;
      const maxCol = horizontal ? BOARD_SIZE - template.size + 1 : BOARD_SIZE;

      const startRow = Math.floor(rng() * maxRow);
      const startCol = Math.floor(rng() * maxCol);

      const cells: Coordinate[] = Array.from({ length: template.size }, (_, idx) => ({
        row: horizontal ? startRow : startRow + idx,
        col: horizontal ? startCol + idx : startCol
      }));

      if (canPlaceShip(occupied, cells)) {
        for (const cell of cells) {
          occupied[cell.row][cell.col] = true;
        }
        ships.push({
          id: template.id,
          name: template.name,
          size: template.size,
          cells,
          hits: Array.from({ length: template.size }, () => false)
        });
        placed = true;
        break;
      }
    }

    if (!placed) {
      throw new Error(`No se pudo colocar el barco ${template.name} en el tablero.`);
    }
  }

  return ships;
}

export function createTeamFleetState(rng: () => number = Math.random): TeamFleetState {
  return {
    ships: generateFleet(rng),
    shotsReceived: createBooleanGrid(BOARD_SIZE)
  };
}

/**
 * Construye el orden de turnos alternando equipos:
 * - 1v1: A1 -> B1 (o B1 -> A1)
 * - 2v2: A1 -> B1 -> A2 -> B2 (o B1 -> A1 -> B2 -> A2)
 */
export function buildTurnOrder(players: Player[], startingTeam: TeamId): string[] {
  const teamA = players.filter((p) => p.team === 'A');
  const teamB = players.filter((p) => p.team === 'B');
  const first = startingTeam === 'A' ? teamA : teamB;
  const second = startingTeam === 'A' ? teamB : teamA;

  const order: string[] = [];
  const maxLen = Math.max(first.length, second.length);
  for (let i = 0; i < maxLen; i++) {
    if (first[i]) order.push(first[i].id);
    if (second[i]) order.push(second[i].id);
  }
  return order;
}

export function createFleetMatch(
  roomCode: string,
  players: Player[] = DEFAULT_PLAYERS,
  rng: () => number = Math.random
): FleetMatch {
  const startingTeam: TeamId = rng() < 0.5 ? 'A' : 'B';
  const turnOrder = buildTurnOrder(players, startingTeam);

  const playerTeams: Record<string, TeamId> = {};
  const playerNames: Record<string, string> = {};
  for (const player of players) {
    playerTeams[player.id] = player.team;
    playerNames[player.id] = player.name;
  }

  return {
    gameId: randomUUID(),
    roomCode,
    boardSize: BOARD_SIZE,
    status: 'playing',
    fleets: {
      A: createTeamFleetState(rng),
      B: createTeamFleetState(rng)
    },
    turnOrder,
    currentTurnIndex: 0,
    playerTeams,
    playerNames,
    winnerTeam: null,
    finished: false,
    lastShot: null
  };
}

export function createPlacementMatch(roomCode: string, players: Player[]): FleetMatch {
  const match = createFleetMatch(roomCode, players);
  match.status = 'placing';
  match.readyFleets = { A: false, B: false };
  match.fleets.A.ships = [];
  match.fleets.B.ships = [];
  return match;
}

export function prepareFleet(match: FleetMatch, playerId: string, action: PlacementAction) {
  const team = match.playerTeams[playerId];
  const ready = match.readyFleets;
  if (match.status !== 'placing' || !ready || !team ||
      match.turnOrder.find((id) => match.playerTeams[id] === team) !== playerId || ready[team]) {
    return { ok: false, error: 'No puedes modificar la flota en este momento.' };
  }

  const fleet = match.fleets[team];
  if (action?.kind === 'random') {
    fleet.ships = generateFleet();
  } else if (action?.kind === 'confirm') {
    if (fleet.ships.length !== SHIP_TEMPLATES.length) {
      return { ok: false, error: 'Coloca los cinco barcos antes de confirmar.' };
    }
    ready[team] = true;
    if (ready.A && ready.B) match.status = 'playing';
  } else if (action?.kind === 'place') {
    const template = SHIP_TEMPLATES.find((ship) => ship.id === action.shipId);
    if (!template || !Number.isInteger(action.row) || !Number.isInteger(action.col) ||
        typeof action.vertical !== 'boolean') {
      return { ok: false, error: 'Colocación no válida.' };
    }
    const others = fleet.ships.filter((ship) => ship.id !== template.id);
    const occupied = createBooleanGrid(BOARD_SIZE);
    for (const ship of others) {
      for (const cell of ship.cells) occupied[cell.row][cell.col] = true;
    }
    const cells = Array.from({ length: template.size }, (_, offset) => ({
      row: action.row + (action.vertical ? offset : 0),
      col: action.col + (action.vertical ? 0 : offset)
    }));
    if (!canPlaceShip(occupied, cells)) {
      return { ok: false, error: 'El barco sale del tablero o se solapa con otro.' };
    }
    fleet.ships = [...others, { ...template, cells, hits: cells.map(() => false) }];
  } else {
    return { ok: false, error: 'Acción de preparación no válida.' };
  }
  return { ok: true };
}

export function cancelFleetMatch(match: FleetMatch, reason: string): void {
  if (match.status === 'playing' || match.status === 'placing') {
    match.status = 'cancelled';
    match.finished = true;
    match.cancelReason = reason;
  }
}

/**
 * Procesa un disparo autorizado por el servidor usando el id del socket conectado.
 * Si el disparo acierta, el mismo jugador conserva el turno. Si es agua,
 * pasa al siguiente jugador del orden establecido.
 */
export function processShot(
  match: FleetMatch,
  playerId: string,
  row: number,
  col: number
): ShotActionResult {
  if (match.finished) {
    return { ok: false, error: 'La partida ya ha terminado.' };
  }

  if (match.status !== 'playing') {
    return { ok: false, error: 'La partida aún está en preparación.' };
  }

  const activePlayerId = match.turnOrder[match.currentTurnIndex];
  if (playerId !== activePlayerId) {
    return { ok: false, error: 'No es tu turno para disparar.' };
  }

  if (
    !Number.isInteger(row) ||
    !Number.isInteger(col) ||
    row < 0 ||
    row >= match.boardSize ||
    col < 0 ||
    col >= match.boardSize
  ) {
    return { ok: false, error: 'Coordenada fuera del tablero.' };
  }

  const shooterTeam = match.playerTeams[playerId];
  if (!shooterTeam) {
    return { ok: false, error: 'Jugador no pertenece a la partida.' };
  }

  const targetTeam: TeamId = shooterTeam === 'A' ? 'B' : 'A';
  const targetFleet = match.fleets[targetTeam];

  if (targetFleet.shotsReceived[row][col]) {
    return { ok: false, error: 'Ya se ha disparado a esa casilla.' };
  }

  targetFleet.shotsReceived[row][col] = true;

  let outcome: ShotOutcome = 'agua';
  let sunkShipName: string | undefined;

  for (const ship of targetFleet.ships) {
    const cellIdx = ship.cells.findIndex((c) => c.row === row && c.col === col);
    if (cellIdx !== -1) {
      ship.hits[cellIdx] = true;
      if (isShipSunk(ship)) {
        outcome = 'hundido';
        sunkShipName = ship.name;
      } else {
        outcome = 'tocado';
      }
      break;
    }
  }

  const shot: ShotSummary = {
    shooterId: playerId,
    shooterName: match.playerNames[playerId] ?? 'Jugador',
    shooterTeam,
    row,
    col,
    outcome,
    sunkShipName
  };
  match.lastShot = shot;

  const allOpponentSunk = targetFleet.ships.every((ship) => isShipSunk(ship));
  if (allOpponentSunk) {
    match.finished = true;
    match.status = 'finished';
    match.winnerTeam = shooterTeam;
  } else if (outcome === 'agua') {
    match.currentTurnIndex = (match.currentTurnIndex + 1) % match.turnOrder.length;
  }

  return { ok: true, shot };
}

/**
 * Construye la vista de partida para un jugador concreto (compañeros comparten tablero).
 * NUNCA incluye las posiciones ocultas de los barcos rivales.
 */
export function getPlayerGameView(
  match: FleetMatch,
  myTeam: TeamId,
  viewerPlayerId?: string
): PlayerGameView {
  const opponentTeam: TeamId = myTeam === 'A' ? 'B' : 'A';
  const myFleet = match.fleets[myTeam];
  const opponentFleet = match.fleets[opponentTeam];

  const ownBoard: OwnCellState[][] = Array.from({ length: match.boardSize }, (_, row) =>
    Array.from({ length: match.boardSize }, (_, col) =>
      myFleet.shotsReceived[row][col] ? 'miss' : 'empty'
    )
  );

  for (const ship of myFleet.ships) {
    const sunk = isShipSunk(ship);
    ship.cells.forEach((cell, idx) => {
      if (ship.hits[idx]) {
        ownBoard[cell.row][cell.col] = sunk ? 'sunk' : 'hit';
      } else {
        ownBoard[cell.row][cell.col] = 'ship';
      }
    });
  }

  const opponentBoard: OpponentCellState[][] = Array.from({ length: match.boardSize }, (_, row) =>
    Array.from({ length: match.boardSize }, (_, col) =>
      opponentFleet.shotsReceived[row][col] ? 'miss' : 'unknown'
    )
  );

  for (const ship of opponentFleet.ships) {
    const sunk = isShipSunk(ship);
    ship.cells.forEach((cell, idx) => {
      if (ship.hits[idx]) {
        opponentBoard[cell.row][cell.col] = sunk ? 'sunk' : 'hit';
      } else if (match.status === 'finished') {
        // Solo al finalizar la partida se revelan los barcos rivales intactos
        opponentBoard[cell.row][cell.col] = 'ship';
      }
    });
  }

  const ownShips: FleetShipSummary[] = myFleet.ships.map((ship) => ({
    id: ship.id,
    name: ship.name,
    size: ship.size,
    sunk: isShipSunk(ship)
  }));

  const opponentShipsRemaining = opponentFleet.ships.filter((ship) => !isShipSunk(ship)).length;
  const activePlayerId = match.turnOrder[match.currentTurnIndex] ?? '';
  const activePlayerName = match.playerNames[activePlayerId] ?? 'Jugador';
  const activeTeam = match.playerTeams[activePlayerId] ?? 'A';

  return {
    gameId: match.gameId,
    roomCode: match.roomCode,
    boardSize: match.boardSize,
    status: match.status,
    placement: match.status === 'placing' && match.readyFleets ? {
      canEdit: match.turnOrder.find((id) => match.playerTeams[id] === myTeam) === viewerPlayerId,
      ownReady: match.readyFleets[myTeam],
      opponentReady: match.readyFleets[opponentTeam]
    } : null,
    ownVisibleShips: myFleet.ships.map(({ id, name, cells }) => ({ id, name, cells })),
    opponentVisibleShips: opponentFleet.ships
      .filter((ship) => match.status === 'finished' || isShipSunk(ship))
      .map(({ id, name, cells }) => ({ id, name, cells })),
    cancelReason: match.cancelReason,
    myTeam,
    opponentTeam,
    ownBoard,
    opponentBoard,
    ownShips,
    opponentShipsRemaining,
    activePlayerId,
    activePlayerName,
    activeTeam,
    isMyTurn: Boolean(
      match.status === 'playing' &&
        !match.finished &&
        viewerPlayerId &&
        viewerPlayerId === activePlayerId
    ),
    winnerTeam: match.winnerTeam,
    finished: match.finished,
    lastShot: match.lastShot
  };
}

export function getPublicGameInfo(match: FleetMatch) {
  const participants = Object.keys(match.playerTeams).map((id) => ({
    id,
    name: match.playerNames[id] ?? 'Jugador',
    team: match.playerTeams[id]
  }));

  const activePlayerId = match.turnOrder[match.currentTurnIndex] ?? '';

  return {
    gameId: match.gameId,
    roomCode: match.roomCode,
    status: match.status,
    participants,
    teams: {
      A: participants.filter((p) => p.team === 'A'),
      B: participants.filter((p) => p.team === 'B')
    },
    turn:
      match.status === 'playing'
        ? {
            activePlayerId,
            activePlayerName: match.playerNames[activePlayerId] ?? 'Jugador',
            activeTeam: match.playerTeams[activePlayerId] ?? 'A'
          }
        : null,
    shipsRemaining: {
      A: match.fleets.A.ships.filter((s) => !isShipSunk(s)).length,
      B: match.fleets.B.ships.filter((s) => !isShipSunk(s)).length
    }
  };
}

export function getPublicGameResult(match: FleetMatch) {
  const participants = Object.keys(match.playerTeams).map((id) => ({
    id,
    name: match.playerNames[id] ?? 'Jugador',
    team: match.playerTeams[id]
  }));

  const winners =
    match.status === 'finished' && match.winnerTeam
      ? participants.filter((p) => p.team === match.winnerTeam)
      : [];

  return {
    gameId: match.gameId,
    roomCode: match.roomCode,
    status: match.status,
    winnerTeam: match.winnerTeam,
    winners,
    cancelReason: match.cancelReason ?? null
  };
}
