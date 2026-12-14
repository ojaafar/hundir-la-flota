import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import { LobbyManager } from '../src/lobbyManager.js';

describe('LobbyManager', () => {
  it('crea una sala con nombre y código y asigna al creador como anfitrión en Equipo A', () => {
    const manager = new LobbyManager();
    const res = manager.createRoom('p1', 'Ana', 'mesa1');

    assert.equal(res.ok, true);
    assert.ok(res.room);
    assert.equal(res.room.code, 'MESA1');
    assert.equal(res.room.status, 'waiting');
    assert.equal(res.room.players.length, 1);
    assert.deepEqual(res.room.players[0], {
      id: 'p1',
      name: 'Ana',
      team: 'A',
      isHost: true,
      isReady: false
    });
  });

  it('impide crear dos salas con el mismo código', () => {
    const manager = new LobbyManager();
    manager.createRoom('p1', 'Ana', 'MESA1');
    const duplicate = manager.createRoom('p2', 'Luis', 'mesa1');

    assert.equal(duplicate.ok, false);
    assert.ok(duplicate.error);
  });

  it('permite unirse con nombre y código y limita los equipos a un máximo de 2 jugadores', () => {
    const manager = new LobbyManager();
    manager.createRoom('p1', 'Ana', 'MESA1');
    const j2 = manager.joinRoom('p2', 'Luis', 'MESA1');
    const j3 = manager.joinRoom('p3', 'Marta', 'MESA1');
    const j4 = manager.joinRoom('p4', 'Carlos', 'MESA1');
    const j5 = manager.joinRoom('p5', 'Elena', 'MESA1');

    assert.equal(j2.ok, true);
    assert.equal(j3.ok, true);
    assert.equal(j4.ok, true);
    assert.equal(j5.ok, false);

    // Equipo A ya tiene 2 (p1, p3) y Equipo B tiene 2 (p2, p4)
    const switchRes = manager.switchTeam('p2', 'A');
    assert.equal(switchRes.ok, false);
  });

  it('solo permite iniciar con 2 o 4 jugadores, equipos equilibrados y todos preparados', () => {
    const manager = new LobbyManager();
    manager.createRoom('p1', 'Ana', 'MESA1');

    // 1 jugador
    assert.equal(manager.startGame('p1').ok, false);

    // 2 jugadores pero sin estar preparados
    manager.joinRoom('p2', 'Luis', 'MESA1');
    manager.toggleReady('p1');
    assert.equal(manager.startGame('p1').ok, false);

    // 2 jugadores en el mismo equipo (2v0 -> desequilibrado)
    manager.toggleReady('p2');
    manager.switchTeam('p2', 'A');
    manager.toggleReady('p2'); // al cambiar de equipo se reinicia isReady
    assert.equal(manager.startGame('p1').ok, false);

    // Volver a equilibrar 1v1 y todos preparados
    manager.switchTeam('p2', 'B');
    manager.toggleReady('p2');
    // Un jugador que no es anfitrión no puede iniciar
    assert.equal(manager.startGame('p2').ok, false);

    const start1v1 = manager.startGame('p1');
    assert.equal(start1v1.ok, true);
    assert.equal(start1v1.room?.status, 'playing');
  });

  it('permite iniciar una partida 2v2 cuando los 4 jugadores están preparados', () => {
    const manager = new LobbyManager();
    manager.createRoom('p1', 'Ana', 'MESA2');
    manager.joinRoom('p2', 'Luis', 'MESA2');
    manager.joinRoom('p3', 'Marta', 'MESA2');

    // 3 jugadores -> no se puede iniciar aunque estén preparados
    manager.toggleReady('p1');
    manager.toggleReady('p2');
    manager.toggleReady('p3');
    assert.equal(manager.startGame('p1').ok, false);

    manager.joinRoom('p4', 'Carlos', 'MESA2');
    manager.toggleReady('p4');

    const start2v2 = manager.startGame('p1');
    assert.equal(start2v2.ok, true);
    assert.equal(start2v2.room?.status, 'playing');
  });

  it('no permite unirse como jugador cuando la partida ya ha comenzado', () => {
    const manager = new LobbyManager();
    manager.createRoom('p1', 'Ana', 'MESA1');
    manager.joinRoom('p2', 'Luis', 'MESA1');
    manager.toggleReady('p1');
    manager.toggleReady('p2');
    manager.startGame('p1');

    const lateJoin = manager.joinRoom('p3', 'Marta', 'MESA1');
    assert.equal(lateJoin.ok, false);
    assert.match(lateJoin.error ?? '', /comenzado/i);
  });

  it('asigna un nuevo anfitrión si el anfitrión sale durante la espera', () => {
    const manager = new LobbyManager();
    manager.createRoom('p1', 'Ana', 'MESA1');
    manager.joinRoom('p2', 'Luis', 'MESA1');

    const leaveResult = manager.handleLeaveOrDisconnect('p1');
    assert.equal(leaveResult.roomCode, 'MESA1');
    assert.ok(leaveResult.updatedRoom);
    assert.equal(leaveResult.updatedRoom.status, 'waiting');
    assert.equal(leaveResult.updatedRoom.players.length, 1);
    assert.equal(leaveResult.updatedRoom.players[0].id, 'p2');
    assert.equal(leaveResult.updatedRoom.players[0].isHost, true);
  });

  it('finaliza la partida como cancelada si alguien se desconecta durante la partida', () => {
    const manager = new LobbyManager();
    manager.createRoom('p1', 'Ana', 'MESA1');
    manager.joinRoom('p2', 'Luis', 'MESA1');
    manager.toggleReady('p1');
    manager.toggleReady('p2');
    manager.startGame('p1');

    const disconnectResult = manager.handleLeaveOrDisconnect('p2');
    assert.equal(disconnectResult.roomCode, 'MESA1');
    assert.ok(disconnectResult.updatedRoom);
    assert.equal(disconnectResult.updatedRoom.status, 'cancelled');
    assert.match(disconnectResult.updatedRoom.cancelReason ?? '', /desconectado/i);
  });
});
