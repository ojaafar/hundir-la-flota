export type TeamId = 'A' | 'B';

export type RoomStatus = 'waiting' | 'playing' | 'cancelled';

export interface Player {
  id: string;
  name: string;
  team: TeamId;
  isHost: boolean;
  isReady: boolean;
}

export interface RoomView {
  code: string;
  status: RoomStatus;
  players: Player[];
  cancelReason?: string;
  canStart: boolean;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
  room?: RoomView;
}
