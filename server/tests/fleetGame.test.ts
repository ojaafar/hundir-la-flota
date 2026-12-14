import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import {
  BOARD_SIZE,
  createFleetMatch,
  generateFleet,
  getPlayerGameView,
  SHIP_TEMPLATES
} from '../src/fleetGame.js';

describe('fleetGame', () => {
  it('genera una flota válida con 5 barcos de tamaños 5, 4, 3, 3 y 2 sin solapamientos dentro de 10x10', () => {
    const fleet = generateFleet();
    assert.equal(fleet.length, SHIP_TEMPLATES.length);

    const expectedSizes = SHIP_TEMPLATES.map((t) => t.size);
    const actualSizes = fleet.map((s) => s.size);
    assert.deepEqual(actualSizes, expectedSizes);

    const occupiedCoords = new Set<string>();
    for (const ship of fleet) {
      assert.equal(ship.cells.length, ship.size);
      for (const cell of ship.cells) {
        assert.ok(cell.row >= 0 && cell.row < BOARD_SIZE);
        assert.ok(cell.col >= 0 && cell.col < BOARD_SIZE);
        const key = `${cell.row},${cell.col}`;
        assert.equal(occupiedCoords.has(key), false, `Casilla duplicada en ${key}`);
        occupiedCoords.add(key);
      }
    }

    assert.equal(occupiedCoords.size, 17);
  });

  it('filtra la vista para que cada equipo vea sus barcos pero nunca las posiciones ocultas del rival', () => {
    const match = createFleetMatch('SALA1');
    const viewA = getPlayerGameView(match, 'A');
    const viewB = getPlayerGameView(match, 'B');

    assert.equal(viewA.myTeam, 'A');
    assert.equal(viewA.opponentTeam, 'B');
    assert.equal(viewA.opponentShipsRemaining, 5);

    // Equipo A ve exactamente sus 17 casillas de barco en ownBoard
    const ownShipCellsA = viewA.ownBoard.flat().filter((cell) => cell === 'ship').length;
    assert.equal(ownShipCellsA, 17);

    // Equipo A recibe TODAS las casillas del tablero rival como 'unknown'
    const opponentUnknownA = viewA.opponentBoard.flat().filter((cell) => cell === 'unknown').length;
    assert.equal(opponentUnknownA, BOARD_SIZE * BOARD_SIZE);

    // Equipo B ve exactamente sus 17 casillas de barco y oculta por completo las de A
    const ownShipCellsB = viewB.ownBoard.flat().filter((cell) => cell === 'ship').length;
    assert.equal(ownShipCellsB, 17);
    const opponentUnknownB = viewB.opponentBoard.flat().filter((cell) => cell === 'unknown').length;
    assert.equal(opponentUnknownB, BOARD_SIZE * BOARD_SIZE);
  });

  it('muestra en el tablero rival solo los impactos o hundimientos ya realizados, nunca barcos intactos', () => {
    const match = createFleetMatch('SALA2');
    const destroyerB = match.fleets.B.ships.find((s) => s.id === 'destroyer');
    assert.ok(destroyerB);

    // Simulamos un impacto en la primera casilla del destructor de B
    const firstCell = destroyerB.cells[0];
    match.fleets.B.shotsReceived[firstCell.row][firstCell.col] = true;
    destroyerB.hits[0] = true;

    const viewA = getPlayerGameView(match, 'A');
    assert.equal(viewA.opponentBoard[firstCell.row][firstCell.col], 'hit');
    // La segunda casilla del destructor de B sigue oculta como 'unknown'
    const secondCell = destroyerB.cells[1];
    assert.equal(viewA.opponentBoard[secondCell.row][secondCell.col], 'unknown');
    assert.equal(viewA.opponentShipsRemaining, 5);

    // Hundimos la segunda casilla del destructor de B
    match.fleets.B.shotsReceived[secondCell.row][secondCell.col] = true;
    destroyerB.hits[1] = true;

    const viewAAfterSunk = getPlayerGameView(match, 'A');
    assert.equal(viewAAfterSunk.opponentBoard[firstCell.row][firstCell.col], 'sunk');
    assert.equal(viewAAfterSunk.opponentBoard[secondCell.row][secondCell.col], 'sunk');
    assert.equal(viewAAfterSunk.opponentShipsRemaining, 4);
  });
});
