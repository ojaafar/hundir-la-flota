import { Server, Socket } from 'socket.io';
import {
  cancelFleetMatch,
  createPlacementMatch,
  getPlayerGameView,
  prepareFleet,
  processShot
} from './fleetGame.js';
import { LobbyManager } from './lobbyManager.js';
import { ActionResult, FleetMatch, PlacementAction, RoomView, ShotActionResult, TeamId } from './types.js';

interface CreateRoomPayload {
  playerName: string;
  roomCode?: string;
}

interface JoinRoomPayload {
  playerName: string;
  roomCode: string;
}

interface SwitchTeamPayload {
  team: TeamId;
}

interface ShootPayload {
  row: number;
  col: number;
}

type AckCallback = (response: ActionResult) => void;
type ShotAckCallback = (response: ShotActionResult) => void;

function emitGameViews(io: Server, room: RoomView, match: FleetMatch): void {
  for (const player of room.players) {
    const playerView = getPlayerGameView(match, player.team, player.id);
    io.to(player.id).emit('game:state', playerView);
  }
}

export function registerSocketHandlers(
  io: Server,
  lobbyManager: LobbyManager,
  gamesById: Map<string, FleetMatch> = new Map()
): void {
  const activeMatchesByRoom = new Map<string, FleetMatch>();

  io.on('connection', (socket: Socket) => {
    socket.on('room:create', (payload: CreateRoomPayload, callback?: AckCallback) => {
      const result = lobbyManager.createRoom(
        socket.id,
        payload?.playerName ?? '',
        payload?.roomCode
      );

      if (result.ok && result.room) {
        socket.join(result.room.code);
        io.to(result.room.code).emit('room:updated', result.room);
      }

      callback?.(result);
    });

    socket.on('room:join', (payload: JoinRoomPayload, callback?: AckCallback) => {
      const result = lobbyManager.joinRoom(
        socket.id,
        payload?.playerName ?? '',
        payload?.roomCode ?? ''
      );

      if (result.ok && result.room) {
        socket.join(result.room.code);
        io.to(result.room.code).emit('room:updated', result.room);
      }

      callback?.(result);
    });

    socket.on('room:switch-team', (payload: SwitchTeamPayload, callback?: AckCallback) => {
      const result = lobbyManager.switchTeam(socket.id, payload?.team);

      if (result.ok && result.room) {
        io.to(result.room.code).emit('room:updated', result.room);
      }

      callback?.(result);
    });

    socket.on('room:toggle-ready', (callback?: AckCallback) => {
      const result = lobbyManager.toggleReady(socket.id);

      if (result.ok && result.room) {
        io.to(result.room.code).emit('room:updated', result.room);
      }

      callback?.(result);
    });

    socket.on('room:start', (callback?: AckCallback) => {
      const result = lobbyManager.startGame(socket.id);

      if (result.ok && result.room) {
        const match = createPlacementMatch(result.room.code, result.room.players);
        activeMatchesByRoom.set(result.room.code, match);
        gamesById.set(match.gameId, match);

        io.to(result.room.code).emit('room:updated', result.room);
        emitGameViews(io, result.room, match);
      }

      callback?.(result);
    });

    socket.on('room:return-to-lobby', (callback?: AckCallback) => {
      const result = lobbyManager.returnToLobby(socket.id);
      if (result.ok && result.room) {
        activeMatchesByRoom.delete(result.room.code);
        io.to(result.room.code).emit('room:updated', result.room);
      }
      callback?.(result);
    });

    socket.on('game:prepare', (action: PlacementAction, callback?: ShotAckCallback) => {
      const room = lobbyManager.findRoomByPlayerId(socket.id);
      const match = room && activeMatchesByRoom.get(room.code);
      if (!room || !match || room.status !== 'playing') {
        callback?.({ ok: false, error: 'No hay una partida en preparación.' });
        return;
      }
      const result = prepareFleet(match, socket.id, action);
      if (result.ok) emitGameViews(io, lobbyManager.toRoomView(room), match);
      callback?.(result);
    });

    socket.on('game:shoot', (payload: ShootPayload, callback?: ShotAckCallback) => {
      const room = lobbyManager.findRoomByPlayerId(socket.id);
      if (!room || room.status !== 'playing') {
        callback?.({ ok: false, error: 'No estás en una partida activa.' });
        return;
      }

      const match = activeMatchesByRoom.get(room.code);
      if (!match) {
        callback?.({ ok: false, error: 'Partida no encontrada.' });
        return;
      }

      const shotResult = processShot(match, socket.id, payload?.row, payload?.col);
      if (shotResult.ok) {
        emitGameViews(io, lobbyManager.toRoomView(room), match);
      }

      callback?.(shotResult);
    });

    const leaveCurrentRoom = () => {
      const { roomCode, updatedRoom } = lobbyManager.handleLeaveOrDisconnect(socket.id);
      if (roomCode) {
        socket.leave(roomCode);
        const activeMatch = activeMatchesByRoom.get(roomCode);
        if (updatedRoom?.status === 'cancelled' && activeMatch) {
          cancelFleetMatch(
            activeMatch,
            updatedRoom.cancelReason || 'La partida ha sido cancelada por desconexión.'
          );
        }
        if (!updatedRoom || updatedRoom.status === 'cancelled') {
          activeMatchesByRoom.delete(roomCode);
        }
        if (updatedRoom) {
          io.to(roomCode).emit('room:updated', updatedRoom);
        }
      }
    };

    socket.on('room:leave', () => {
      leaveCurrentRoom();
    });

    socket.on('disconnect', () => {
      leaveCurrentRoom();
    });
  });
}
