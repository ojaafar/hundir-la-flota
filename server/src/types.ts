export type TeamId = 'A' | 'B';

export type RoomStatus = 'waiting' | 'playing' | 'cancelled';

export interface Player {
  id: string;
  name: string;
  team: TeamId;
  isHost: boolean;
  isReady: boolean;
}

export interface Room {
  code: string;
  status: RoomStatus;
  players: Player[];
  cancelReason?: string;
}

export interface RoomView extends Room {
  canStart: boolean;
}

export interface ActionResult<T = RoomView> {
  ok: boolean;
  error?: string;
  room?: T;
}
