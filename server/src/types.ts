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

export interface Coordinate {
  row: number;
  col: number;
}

export interface Ship {
  id: string;
  name: string;
  size: number;
  cells: Coordinate[];
  hits: boolean[];
}

export type OwnCellState = 'empty' | 'ship' | 'hit' | 'miss' | 'sunk';
export type OpponentCellState = 'unknown' | 'miss' | 'hit' | 'sunk';

export interface FleetShipSummary {
  id: string;
  name: string;
  size: number;
  sunk: boolean;
}

export interface TeamFleetState {
  ships: Ship[];
  shotsReceived: boolean[][];
}

export interface FleetMatch {
  roomCode: string;
  boardSize: number;
  fleets: Record<TeamId, TeamFleetState>;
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
