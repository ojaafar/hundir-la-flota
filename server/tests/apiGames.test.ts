import assert from 'node:assert/strict';
import http from 'node:http';
import { afterAll, beforeAll, describe, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  BOARD_SIZE,
  cancelFleetMatch,
  createFleetMatch,
  getPlayerGameView,
  processShot
} from '../src/fleetGame.js';
import { Player } from '../src/types.js';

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

describe('API /api/games y estados finales', () => {
  const { app, lobbyManager, gamesById } = createApp();
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    server = app.listen(0);
    await new Promise<void>((resolve) => {
      server.once('listening', () => resolve());
    });
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('No se pudo obtener el puerto de pruebas');
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('devuelve 404 cuando gameId no existe en ambos endpoints', async () => {
    const resInfo = await fetch(`${baseUrl}/api/games/inexistente-123`);
    assert.equal(resInfo.status, 404);

    const resResult = await fetch(`${baseUrl}/api/games/inexistente-123/result`);
    assert.equal(resResult.status, 404);
  });

  it('devuelve estado en curso sin revelar posiciones ocultas y coincide con la vista al finalizar', async () => {
    const players: Player[] = [
      { id: 'pA', name: 'Ana', team: 'A', isHost: true, isReady: true },
      { id: 'pB', name: 'Luis', team: 'B', isHost: false, isReady: true }
    ];
    const match = createFleetMatch('MESA1', players, makeTeamAStartsRng());
    gamesById.set(match.gameId, match);

    // 1. Durante partida en curso
    const resPlaying = await fetch(`${baseUrl}/api/games/${match.gameId}`);
    assert.equal(resPlaying.status, 200);
    const bodyPlaying = await resPlaying.json();

    assert.equal(bodyPlaying.gameId, match.gameId);
    assert.equal(bodyPlaying.status, 'playing');
    assert.equal(bodyPlaying.participants.length, 2);
    assert.equal(bodyPlaying.teams.A.length, 1);
    assert.equal(bodyPlaying.teams.B.length, 1);
    assert.equal(bodyPlaying.turn.activePlayerId, 'pA');
    assert.deepEqual(bodyPlaying.shipsRemaining, { A: 5, B: 5 });
    // No se envían coordenadas ni flotas ocultas
    assert.equal('fleets' in bodyPlaying, false);

    const resResultPlaying = await fetch(`${baseUrl}/api/games/${match.gameId}/result`);
    assert.equal(resResultPlaying.status, 200);
    const bodyResultPlaying = await resResultPlaying.json();
    assert.equal(bodyResultPlaying.status, 'playing');
    assert.equal(bodyResultPlaying.winnerTeam, null);
    assert.deepEqual(bodyResultPlaying.winners, []);

    // Mientras está en curso, el tablero rival NO revela barcos intactos
    const viewDuringPlay = getPlayerGameView(match, 'A', 'pA');
    assert.equal(viewDuringPlay.opponentBoard.flat().includes('ship'), false);

    // 2. Hundir toda la flota de B para finalizar
    const allBCells = match.fleets.B.ships.flatMap((s) => s.cells);
    const aShipCells = new Set(
      match.fleets.A.ships.flatMap((s) => s.cells.map((c) => `${c.row},${c.col}`))
    );
    const bUnavailable = new Set(
      match.fleets.B.ships.flatMap((s) => s.cells.map((c) => `${c.row},${c.col}`))
    );
    let wr = 0;
    let wc = 0;
    const nextWater = () => {
      while (wr < BOARD_SIZE) {
        if (!aShipCells.has(`${wr},${wc}`) && !match.fleets.A.shotsReceived[wr][wc]) {
          return { row: wr, col: wc };
        }
        wc++;
        if (wc >= BOARD_SIZE) {
          wc = 0;
          wr++;
        }
      }
      throw new Error('Sin agua');
    };
    const nextWaterOnB = () => {
      for (let row = 0; row < BOARD_SIZE; row++) {
        for (let col = 0; col < BOARD_SIZE; col++) {
          const key = `${row},${col}`;
          if (!bUnavailable.has(key)) {
            bUnavailable.add(key);
            return { row, col };
          }
        }
      }
      throw new Error('Sin agua en el tablero B');
    };

    for (let i = 0; i < allBCells.length; i++) {
      processShot(match, 'pA', allBCells[i].row, allBCells[i].col);
      if (i < allBCells.length - 1) {
        // A conserva el turno tras acertar; falla para que pueda disparar B.
        const missA = nextWaterOnB();
        processShot(match, 'pA', missA.row, missA.col);

        const w = nextWater();
        processShot(match, 'pB', w.row, w.col);
      }
    }

    // Al acabar, la vista de B revela los barcos intactos de A (si quedan) y ambos coinciden con la API
    const viewAfterEndB = getPlayerGameView(match, 'B', 'pB');
    assert.equal(viewAfterEndB.finished, true);
    assert.equal(viewAfterEndB.winnerTeam, 'A');
    assert.ok(viewAfterEndB.opponentBoard.flat().includes('ship'));

    const resFinishedResult = await fetch(`${baseUrl}/api/games/${match.gameId}/result`);
    assert.equal(resFinishedResult.status, 200);
    const bodyFinished = await resFinishedResult.json();
    assert.equal(bodyFinished.status, 'finished');
    assert.equal(bodyFinished.winnerTeam, viewAfterEndB.winnerTeam);
    assert.deepEqual(bodyFinished.winners, [{ id: 'pA', name: 'Ana', team: 'A' }]);
  });

  it('cancela la partida por desconexión, lo refleja en la API y permite volver a la sala', async () => {
    lobbyManager.createRoom('p1', 'Ana', 'SALA_C');
    lobbyManager.joinRoom('p2', 'Luis', 'SALA_C');
    lobbyManager.toggleReady('p1');
    lobbyManager.toggleReady('p2');
    const started = lobbyManager.startGame('p1');
    assert.equal(started.ok, true);

    const match = createFleetMatch('SALA_C', started.room!.players);
    gamesById.set(match.gameId, match);

    // p2 se desconecta durante la partida
    const disconnectRes = lobbyManager.handleLeaveOrDisconnect('p2');
    assert.equal(disconnectRes.updatedRoom?.status, 'cancelled');
    cancelFleetMatch(match, disconnectRes.updatedRoom!.cancelReason!);

    const resCancel = await fetch(`${baseUrl}/api/games/${match.gameId}/result`);
    assert.equal(resCancel.status, 200);
    const bodyCancel = await resCancel.json();
    assert.equal(bodyCancel.status, 'cancelled');
    assert.equal(bodyCancel.winnerTeam, null);
    assert.match(bodyCancel.cancelReason, /desconectado/i);

    // El jugador conectado p1 puede volver a la sala de espera
    const back = lobbyManager.returnToLobby('p1');
    assert.equal(back.ok, true);
    assert.equal(back.room?.status, 'waiting');
    assert.equal(back.room?.players[0].isHost, true);
    assert.equal(back.room?.players[0].isReady, false);
  });

  it('genera gameId distinto y nueva distribución de barcos en una revancha', () => {
    const players: Player[] = [
      { id: 'pA', name: 'Ana', team: 'A', isHost: true, isReady: true },
      { id: 'pB', name: 'Luis', team: 'B', isHost: false, isReady: true }
    ];

    const match1 = createFleetMatch('REV1', players);
    const match2 = createFleetMatch('REV1', players);

    assert.notEqual(match1.gameId, match2.gameId);

    const coords1 = match1.fleets.A.ships.flatMap((s) => s.cells.map((c) => `${c.row},${c.col}`)).join('|');
    const coords2 = match2.fleets.A.ships.flatMap((s) => s.cells.map((c) => `${c.row},${c.col}`)).join('|');
    assert.notEqual(coords1, coords2);
  });
});
