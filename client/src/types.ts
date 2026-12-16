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
export type OpponentCellState = 'unknown' | 'miss' | 'hit' | 'sunk' | 'ship';
export type GameStatus = 'placing' | 'playing' | 'finished' | 'cancelled';

export interface FleetShipSummary {
  id: string;
  name: string;
  size: number;
  sunk: boolean;
}

export type ShotOutcome = 'agua' | 'tocado' | 'hundido';

export interface ShotSummary {
  shooterId: string;
  shooterName: string;
  shooterTeam: TeamId;
  row: number;
  col: number;
  outcome: ShotOutcome;
  sunkShipName?: string;
}

export interface ShotActionResult {
  ok: boolean;
  error?: string;
  shot?: ShotSummary;
}

export interface VisibleShip {
  id: string;
  name: string;
  cells: { row: number; col: number }[];
}

export interface PlayerGameView {
  placement: { canEdit: boolean; ownReady: boolean; opponentReady: boolean } | null;
  ownVisibleShips: VisibleShip[];
  opponentVisibleShips: VisibleShip[];
  gameId: string;
  roomCode: string;
  boardSize: number;
  status: GameStatus;
  cancelReason?: string;
  myTeam: TeamId;
  opponentTeam: TeamId;
  ownBoard: OwnCellState[][];
  opponentBoard: OpponentCellState[][];
  ownShips: FleetShipSummary[];
  opponentShipsRemaining: number;
  activePlayerId: string;
  activePlayerName: string;
  activeTeam: TeamId;
  isMyTurn: boolean;
  winnerTeam: TeamId | null;
  finished: boolean;
  lastShot: ShotSummary | null;
}
