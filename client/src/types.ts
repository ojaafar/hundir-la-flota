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

export type OwnCellState = 'empty' | 'ship' | 'hit' | 'miss' | 'sunk';
export type OpponentCellState = 'unknown' | 'miss' | 'hit' | 'sunk';

export interface FleetShipSummary {
  id: string;
  name: string;
  size: number;
  sunk: boolean;
}

export interface PlayerGameView {
  roomCode: string;
  boardSize: number;
  myTeam: TeamId;
  opponentTeam: TeamId;
  ownBoard: OwnCellState[][];
  opponentBoard: OpponentCellState[][];
  ownShips: FleetShipSummary[];
  opponentShipsRemaining: number;
}
