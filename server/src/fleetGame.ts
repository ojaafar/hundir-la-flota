import {
  Coordinate,
  FleetMatch,
  FleetShipSummary,
  OpponentCellState,
  OwnCellState,
  PlayerGameView,
  Ship,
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

export function createFleetMatch(roomCode: string, rng: () => number = Math.random): FleetMatch {
  return {
    roomCode,
    boardSize: BOARD_SIZE,
    fleets: {
      A: createTeamFleetState(rng),
      B: createTeamFleetState(rng)
    }
  };
}

/**
 * Construye la vista de partida para un equipo concreto.
 * NUNCA incluye las posiciones ocultas de los barcos rivales.
 */
export function getPlayerGameView(match: FleetMatch, myTeam: TeamId): PlayerGameView {
  const opponentTeam: TeamId = myTeam === 'A' ? 'B' : 'A';
  const myFleet = match.fleets[myTeam];
  const opponentFleet = match.fleets[opponentTeam];

  // 1. Tablero propio: muestra barcos propios, agua disparada, tocados y hundidos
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

  // 2. Tablero rival: solo muestra casillas ya disparadas (miss/hit/sunk) y 'unknown' en el resto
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

  return {
    roomCode: match.roomCode,
    boardSize: match.boardSize,
    myTeam,
    opponentTeam,
    ownBoard,
    opponentBoard,
    ownShips,
    opponentShipsRemaining
  };
}
