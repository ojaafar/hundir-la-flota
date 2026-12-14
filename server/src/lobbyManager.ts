import { ActionResult, Player, Room, RoomView, TeamId } from './types.js';

const MAX_PLAYERS_PER_TEAM = 2;
const MAX_PLAYERS_PER_ROOM = MAX_PLAYERS_PER_TEAM * 2;

export class LobbyManager {
  private rooms = new Map<string, Room>();

  /**
   * Normaliza un código de sala (sin espacios externos y en mayúsculas).
   */
  normalizeCode(code: string): string {
    return code.trim().toUpperCase();
  }

  /**
   * Genera un código aleatorio de 6 caracteres alfanuméricos no usado.
   */
  generateCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    do {
      code = Array.from({ length: 6 }, () => {
        const idx = Math.floor(Math.random() * chars.length);
        return chars[idx];
      }).join('');
    } while (this.rooms.has(code));
    return code;
  }

  /**
   * Comprueba si una sala cumple las condiciones para iniciar la partida:
   * - Estado 'waiting'
   * - 2 o 4 jugadores en total
   * - Equipos equilibrados (1v1 o 2v2)
   * - Todos los jugadores preparados
   */
  canStartRoom(room: Room): boolean {
    if (room.status !== 'waiting') {
      return false;
    }

    const totalPlayers = room.players.length;
    if (totalPlayers !== 2 && totalPlayers !== 4) {
      return false;
    }

    const teamACount = room.players.filter((p) => p.team === 'A').length;
    const teamBCount = room.players.filter((p) => p.team === 'B').length;

    if (teamACount !== teamBCount) {
      return false;
    }

    return room.players.every((p) => p.isReady);
  }

  toRoomView(room: Room): RoomView {
    return {
      code: room.code,
      status: room.status,
      players: room.players.map((p) => ({ ...p })),
      cancelReason: room.cancelReason,
      canStart: this.canStartRoom(room)
    };
  }

  getRoom(rawCode: string): RoomView | undefined {
    const room = this.rooms.get(this.normalizeCode(rawCode));
    return room ? this.toRoomView(room) : undefined;
  }

  findRoomByPlayerId(playerId: string): Room | undefined {
    for (const room of this.rooms.values()) {
      if (room.players.some((p) => p.id === playerId)) {
        return room;
      }
    }
    return undefined;
  }

  createRoom(playerId: string, rawPlayerName: string, rawCode?: string): ActionResult {
    const playerName = rawPlayerName.trim();
    if (!playerName) {
      return { ok: false, error: 'Debes introducir tu nombre.' };
    }

    if (this.findRoomByPlayerId(playerId)) {
      return { ok: false, error: 'Ya estás dentro de una sala.' };
    }

    const code = rawCode && rawCode.trim() ? this.normalizeCode(rawCode) : this.generateCode();

    if (!/^[A-Z0-9_-]{3,12}$/.test(code)) {
      return {
        ok: false,
        error: 'El código debe tener entre 3 y 12 caracteres (letras, números, - o _).'
      };
    }

    if (this.rooms.has(code)) {
      return { ok: false, error: `Ya existe una sala con el código ${code}.` };
    }

    const hostPlayer: Player = {
      id: playerId,
      name: playerName,
      team: 'A',
      isHost: true,
      isReady: false
    };

    const room: Room = {
      code,
      status: 'waiting',
      players: [hostPlayer]
    };

    this.rooms.set(code, room);
    return { ok: true, room: this.toRoomView(room) };
  }

  joinRoom(playerId: string, rawPlayerName: string, rawCode: string): ActionResult {
    const playerName = rawPlayerName.trim();
    const code = this.normalizeCode(rawCode);

    if (!playerName) {
      return { ok: false, error: 'Debes introducir tu nombre.' };
    }

    if (!code) {
      return { ok: false, error: 'Debes introducir el código de la sala.' };
    }

    if (this.findRoomByPlayerId(playerId)) {
      return { ok: false, error: 'Ya estás dentro de una sala.' };
    }

    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `No existe ninguna sala con el código ${code}.` };
    }

    if (room.status === 'playing') {
      return { ok: false, error: 'La partida ya ha comenzado. No puedes unirte como jugador.' };
    }

    if (room.status === 'cancelled') {
      return { ok: false, error: 'Esta partida fue cancelada.' };
    }

    if (room.players.length >= MAX_PLAYERS_PER_ROOM) {
      return { ok: false, error: 'La sala está llena (máximo 4 jugadores).' };
    }

    const duplicateName = room.players.some(
      (p) => p.name.toLowerCase() === playerName.toLowerCase()
    );
    if (duplicateName) {
      return { ok: false, error: 'Ya hay un jugador con ese nombre en la sala.' };
    }

    const teamACount = room.players.filter((p) => p.team === 'A').length;
    const teamBCount = room.players.filter((p) => p.team === 'B').length;
    const assignedTeam: TeamId = teamACount <= teamBCount ? 'A' : 'B';

    const newPlayer: Player = {
      id: playerId,
      name: playerName,
      team: assignedTeam,
      isHost: false,
      isReady: false
    };

    room.players.push(newPlayer);
    return { ok: true, room: this.toRoomView(room) };
  }

  switchTeam(playerId: string, targetTeam: TeamId): ActionResult {
    const room = this.findRoomByPlayerId(playerId);
    if (!room) {
      return { ok: false, error: 'No estás en ninguna sala.' };
    }

    if (room.status !== 'waiting') {
      return { ok: false, error: 'No puedes cambiar de equipo cuando la partida ya ha comenzado.' };
    }

    const player = room.players.find((p) => p.id === playerId);
    if (!player) {
      return { ok: false, error: 'Jugador no encontrado.' };
    }

    if (player.team === targetTeam) {
      return { ok: true, room: this.toRoomView(room) };
    }

    const targetCount = room.players.filter((p) => p.team === targetTeam).length;
    if (targetCount >= MAX_PLAYERS_PER_TEAM) {
      return {
        ok: false,
        error: `El Equipo ${targetTeam} ya tiene el máximo de ${MAX_PLAYERS_PER_TEAM} jugadores.`
      };
    }

    player.team = targetTeam;
    player.isReady = false;
    return { ok: true, room: this.toRoomView(room) };
  }

  toggleReady(playerId: string): ActionResult {
    const room = this.findRoomByPlayerId(playerId);
    if (!room) {
      return { ok: false, error: 'No estás en ninguna sala.' };
    }

    if (room.status !== 'waiting') {
      return { ok: false, error: 'La partida ya no está en espera.' };
    }

    const player = room.players.find((p) => p.id === playerId);
    if (!player) {
      return { ok: false, error: 'Jugador no encontrado.' };
    }

    player.isReady = !player.isReady;
    return { ok: true, room: this.toRoomView(room) };
  }

  startGame(playerId: string): ActionResult {
    const room = this.findRoomByPlayerId(playerId);
    if (!room) {
      return { ok: false, error: 'No estás en ninguna sala.' };
    }

    if (room.status !== 'waiting') {
      return { ok: false, error: 'La partida ya ha comenzado o fue cancelada.' };
    }

    const player = room.players.find((p) => p.id === playerId);
    if (!player || !player.isHost) {
      return { ok: false, error: 'Solo el anfitrión puede iniciar la partida.' };
    }

    const totalPlayers = room.players.length;
    if (totalPlayers !== 2 && totalPlayers !== 4) {
      return {
        ok: false,
        error: 'Se necesitan 2 o 4 jugadores para iniciar (1v1 o 2v2).'
      };
    }

    const teamACount = room.players.filter((p) => p.team === 'A').length;
    const teamBCount = room.players.filter((p) => p.team === 'B').length;
    if (teamACount !== teamBCount) {
      return {
        ok: false,
        error: 'Los equipos deben estar equilibrados (1v1 o 2v2).'
      };
    }

    if (!room.players.every((p) => p.isReady)) {
      return {
        ok: false,
        error: 'Todos los jugadores deben estar preparados para iniciar.'
      };
    }

    room.status = 'playing';
    return { ok: true, room: this.toRoomView(room) };
  }

  /**
   * Gestiona la salida voluntaria o desconexión de un jugador.
   * - En espera ('waiting'): elimina al jugador y, si era anfitrión, asigna otro.
   * - En partida ('playing'): cancela la partida para los jugadores restantes.
   */
  handleLeaveOrDisconnect(playerId: string): { roomCode?: string; updatedRoom?: RoomView } {
    const room = this.findRoomByPlayerId(playerId);
    if (!room) {
      return {};
    }

    const playerIndex = room.players.findIndex((p) => p.id === playerId);
    if (playerIndex === -1) {
      return {};
    }

    const [removedPlayer] = room.players.splice(playerIndex, 1);

    if (room.players.length === 0) {
      this.rooms.delete(room.code);
      return { roomCode: room.code };
    }

    if (room.status === 'waiting') {
      if (removedPlayer.isHost) {
        room.players[0].isHost = true;
      }
      return { roomCode: room.code, updatedRoom: this.toRoomView(room) };
    }

    if (room.status === 'playing') {
      if (removedPlayer.isHost) {
        room.players[0].isHost = true;
      }
      room.status = 'cancelled';
      room.cancelReason = `El jugador ${removedPlayer.name} se ha desconectado. La partida ha sido cancelada.`;
      return { roomCode: room.code, updatedRoom: this.toRoomView(room) };
    }

    if (removedPlayer.isHost) {
      room.players[0].isHost = true;
    }
    return { roomCode: room.code, updatedRoom: this.toRoomView(room) };
  }

  /**
   * Permite a los jugadores conectados volver a la sala de espera (revancha o tras cancelación).
   */
  returnToLobby(playerId: string): ActionResult {
    const room = this.findRoomByPlayerId(playerId);
    if (!room) {
      return { ok: false, error: 'No estás en ninguna sala.' };
    }

    room.status = 'waiting';
    room.cancelReason = undefined;
    for (const player of room.players) {
      player.isReady = false;
    }
    if (room.players.length > 0 && !room.players.some((p) => p.isHost)) {
      room.players[0].isHost = true;
    }

    return { ok: true, room: this.toRoomView(room) };
  }
}
