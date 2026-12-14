import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import {
  BOARD_SIZE,
  buildTurnOrder,
  createFleetMatch,
  generateFleet,
  getPlayerGameView,
  processShot,
  SHIP_TEMPLATES
} from '../src/fleetGame.js';
import { Player } from '../src/types.js';

function findEmptyCell(occupiedCoords: Set<string>): { row: number; col: number } {
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      if (!occupiedCoords.has(`${row},${col}`)) {
        return { row, col };
      }
    }
  }
  throw new Error('No hay casillas vacías');
}

function makeTeamAStartsRng(): () => number {
  let first = true;
  return () => {
    if (first) {
      first = false;
      return 0.1;
    }
    return Math.random();
  };
}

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

  it('alterna turnos en 1v1 tras agua, tocado y hundido', () => {
    const players: Player[] = [
      { id: 'pA', name: 'Ana', team: 'A', isHost: true, isReady: true },
      { id: 'pB', name: 'Luis', team: 'B', isHost: false, isReady: true }
    ];
    // empieza el Equipo A
    const match = createFleetMatch('SALA3', players, makeTeamAStartsRng());
    assert.deepEqual(match.turnOrder, ['pA', 'pB']);

    const bShipCells = new Set(
      match.fleets.B.ships.flatMap((s) => s.cells.map((c) => `${c.row},${c.col}`))
    );
    const aShipCells = new Set(
      match.fleets.A.ships.flatMap((s) => s.cells.map((c) => `${c.row},${c.col}`))
    );

    // 1. pA dispara a agua -> cambia el turno a pB
    const waterB = findEmptyCell(bShipCells);
    const shot1 = processShot(match, 'pA', waterB.row, waterB.col);
    assert.equal(shot1.ok, true);
    assert.equal(shot1.shot?.outcome, 'agua');
    assert.equal(match.turnOrder[match.currentTurnIndex], 'pB');

    // 2. pB dispara a un barco de A (tocado) -> cambia el turno a pA igualmente
    const targetA = match.fleets.A.ships[0].cells[0];
    const shot2 = processShot(match, 'pB', targetA.row, targetA.col);
    assert.equal(shot2.ok, true);
    assert.equal(shot2.shot?.outcome, 'tocado');
    assert.equal(match.turnOrder[match.currentTurnIndex], 'pA');

    // 3. pA hunde el destructor de B (2 casillas) alternando turnos
    const destroyerB = match.fleets.B.ships.find((s) => s.id === 'destroyer')!;
    const shot3 = processShot(match, 'pA', destroyerB.cells[0].row, destroyerB.cells[0].col);
    assert.equal(shot3.shot?.outcome, 'tocado');
    assert.equal(match.turnOrder[match.currentTurnIndex], 'pB');

    const waterA = findEmptyCell(aShipCells);
    processShot(match, 'pB', waterA.row, waterA.col);
    assert.equal(match.turnOrder[match.currentTurnIndex], 'pA');

    const shot4 = processShot(match, 'pA', destroyerB.cells[1].row, destroyerB.cells[1].col);
    assert.equal(shot4.ok, true);
    assert.equal(shot4.shot?.outcome, 'hundido');
    assert.equal(shot4.shot?.sunkShipName, 'Destructor');
    assert.equal(match.turnOrder[match.currentTurnIndex], 'pB');
  });

  it('alterna turnos en 2v2 siguiendo A1 -> B1 -> A2 -> B2 y permite observar a los compañeros', () => {
    const players2v2: Player[] = [
      { id: 'A1', name: 'Ana', team: 'A', isHost: true, isReady: true },
      { id: 'B1', name: 'Luis', team: 'B', isHost: false, isReady: true },
      { id: 'A2', name: 'Marta', team: 'A', isHost: false, isReady: true },
      { id: 'B2', name: 'Carlos', team: 'B', isHost: false, isReady: true }
    ];

    assert.deepEqual(buildTurnOrder(players2v2, 'A'), ['A1', 'B1', 'A2', 'B2']);
    assert.deepEqual(buildTurnOrder(players2v2, 'B'), ['B1', 'A1', 'B2', 'A2']);

    const match = createFleetMatch('SALA2V2', players2v2, makeTeamAStartsRng());
    assert.deepEqual(match.turnOrder, ['A1', 'B1', 'A2', 'B2']);

    // A2 no puede disparar cuando es el turno de A1
    assert.equal(processShot(match, 'A2', 0, 0).ok, false);
    assert.equal(getPlayerGameView(match, 'A', 'A1').isMyTurn, true);
    assert.equal(getPlayerGameView(match, 'A', 'A2').isMyTurn, false);

    // Ciclo completo A1 -> B1 -> A2 -> B2 -> A1
    assert.equal(processShot(match, 'A1', 0, 0).ok, true);
    assert.equal(match.turnOrder[match.currentTurnIndex], 'B1');

    assert.equal(processShot(match, 'B1', 0, 0).ok, true);
    assert.equal(match.turnOrder[match.currentTurnIndex], 'A2');

    assert.equal(processShot(match, 'A2', 0, 1).ok, true);
    assert.equal(match.turnOrder[match.currentTurnIndex], 'B2');

    assert.equal(processShot(match, 'B2', 0, 1).ok, true);
    assert.equal(match.turnOrder[match.currentTurnIndex], 'A1');
  });

  it('rechaza disparos fuera de turno, fuera del tablero, repetidos (doble clic) y tras finalizar', () => {
    const players: Player[] = [
      { id: 'pA', name: 'Ana', team: 'A', isHost: true, isReady: true },
      { id: 'pB', name: 'Luis', team: 'B', isHost: false, isReady: true }
    ];
    const match = createFleetMatch('SALA4', players, makeTeamAStartsRng());

    // Fuera de turno
    const wrongTurn = processShot(match, 'pB', 0, 0);
    assert.equal(wrongTurn.ok, false);

    // Fuera de tablero
    assert.equal(processShot(match, 'pA', -1, 0).ok, false);
    assert.equal(processShot(match, 'pA', 10, 0).ok, false);
    assert.equal(processShot(match, 'pA', 0, -1).ok, false);
    assert.equal(processShot(match, 'pA', 0, 10).ok, false);
    assert.equal(processShot(match, 'pA', 1.5, 2).ok, false);

    // Disparo válido en (0, 0) y rechazo de doble clic inmediato o repetición posterior
    assert.equal(processShot(match, 'pA', 0, 0).ok, true);
    assert.equal(processShot(match, 'pA', 0, 0).ok, false); // ya no es su turno
    assert.equal(processShot(match, 'pB', 0, 0).ok, true); // pB dispara a (0,0) de A
    assert.equal(processShot(match, 'pA', 0, 0).ok, false); // repetido en (0,0) de B
  });

  it('declara la victoria al hundir los 5 barcos rivales y rechaza disparos posteriores', () => {
    const players: Player[] = [
      { id: 'pA', name: 'Ana', team: 'A', isHost: true, isReady: true },
      { id: 'pB', name: 'Luis', team: 'B', isHost: false, isReady: true }
    ];
    const match = createFleetMatch('SALA5', players, makeTeamAStartsRng());

    const allBCells = match.fleets.B.ships.flatMap((s) => s.cells);
    const aShipCells = new Set(
      match.fleets.A.ships.flatMap((s) => s.cells.map((c) => `${c.row},${c.col}`))
    );

    // pB dispara siempre a casillas de agua de A mientras pA hunde toda la flota de B
    let bWaterRow = 0;
    let bWaterCol = 0;
    const nextBWater = () => {
      while (bWaterRow < BOARD_SIZE) {
        if (!aShipCells.has(`${bWaterRow},${bWaterCol}`) && !match.fleets.A.shotsReceived[bWaterRow][bWaterCol]) {
          return { row: bWaterRow, col: bWaterCol };
        }
        bWaterCol++;
        if (bWaterCol >= BOARD_SIZE) {
          bWaterCol = 0;
          bWaterRow++;
        }
      }
      throw new Error('Sin agua disponible');
    };

    for (let i = 0; i < allBCells.length; i++) {
      const target = allBCells[i];
      const resA = processShot(match, 'pA', target.row, target.col);
      assert.equal(resA.ok, true);

      if (i < allBCells.length - 1) {
        assert.equal(match.finished, false);
        const water = nextBWater();
        const resB = processShot(match, 'pB', water.row, water.col);
        assert.equal(resB.ok, true);
      }
    }

    assert.equal(match.finished, true);
    assert.equal(match.winnerTeam, 'A');

    const viewA = getPlayerGameView(match, 'A', 'pA');
    assert.equal(viewA.finished, true);
    assert.equal(viewA.winnerTeam, 'A');
    assert.equal(viewA.opponentShipsRemaining, 0);
    assert.equal(viewA.isMyTurn, false);

    // No se puede disparar tras terminar la partida
    const afterEnd = processShot(match, 'pB', 9, 9);
    assert.equal(afterEnd.ok, false);
  });
});
