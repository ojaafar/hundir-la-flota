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
export type OpponentCellState = 'unknown' | 'miss' | 'hit' | 'sunk' | 'ship';
export type GameStatus = 'placing' | 'playing' | 'finished' | 'cancelled';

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

export type PlacementAction =
  | { kind: 'random' | 'confirm' }
  | { kind: 'place'; shipId: string; row: number; col: number; vertical: boolean };

export interface FleetMatch {
  readyFleets?: Record<TeamId, boolean>;
  gameId: string;
  roomCode: string;
  boardSize: number;
  status: GameStatus;
  cancelReason?: string;
  fleets: Record<TeamId, TeamFleetState>;
  turnOrder: string[];
  currentTurnIndex: number;
  playerTeams: Record<string, TeamId>;
  playerNames: Record<string, string>;
  winnerTeam: TeamId | null;
  finished: boolean;
  lastShot: ShotSummary | null;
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

export interface ShotActionResult {
  ok: boolean;
  error?: string;
  shot?: ShotSummary;
}
