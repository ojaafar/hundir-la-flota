import { Server, Socket } from 'socket.io';
import { createFleetMatch, getPlayerGameView } from './fleetGame.js';
import { LobbyManager } from './lobbyManager.js';
import { ActionResult, FleetMatch, TeamId } from './types.js';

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

type AckCallback = (response: ActionResult) => void;

export function registerSocketHandlers(io: Server, lobbyManager: LobbyManager): void {
  const matches = new Map<string, FleetMatch>();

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
        const match = createFleetMatch(result.room.code);
        matches.set(result.room.code, match);

        io.to(result.room.code).emit('room:updated', result.room);

        for (const player of result.room.players) {
          const playerView = getPlayerGameView(match, player.team);
          io.to(player.id).emit('game:state', playerView);
        }
      }

      callback?.(result);
    });

    const leaveCurrentRoom = () => {
      const { roomCode, updatedRoom } = lobbyManager.handleLeaveOrDisconnect(socket.id);
      if (roomCode) {
        socket.leave(roomCode);
        if (!updatedRoom || updatedRoom.status === 'cancelled') {
          matches.delete(roomCode);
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
