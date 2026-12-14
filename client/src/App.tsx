import { FormEvent, Fragment, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { socket } from './socket';
import {
  ActionResult,
  OpponentCellState,
  OwnCellState,
  Player,
  PlayerGameView,
  RoomView,
  ShotActionResult,
  TeamId
} from './types';

const ROW_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

function formatCoord(row: number, col: number): string {
  return `${ROW_LABELS[row] ?? row + 1}${col + 1}`;
}

function getCellSymbol(state: OwnCellState | OpponentCellState): string {
  if (state === 'ship') return '■';
  if (state === 'hit') return 'X';
  if (state === 'sunk') return '#';
  if (state === 'miss') return '·';
  return '';
}

function getCellAriaLabel(
  coord: string,
  state: OwnCellState | OpponentCellState,
  isOpponent: boolean,
  canShoot: boolean
): string {
  if (state === 'ship') return `${coord}: ${isOpponent ? 'Barco revelado' : 'Barco propio'}`;
  if (state === 'hit') return `${coord}: Tocado`;
  if (state === 'sunk') return `${coord}: Hundido`;
  if (state === 'miss') return `${coord}: Agua`;
  if (state === 'unknown') {
    return canShoot ? `${coord}: Casilla oculta, pulsar para disparar` : `${coord}: Casilla oculta`;
  }
  return `${coord}: Agua`;
}

function FleetBoard({
  title,
  subtitle,
  board,
  team,
  canShoot,
  onCellClick
}: {
  title: string;
  subtitle: string;
  board: (OwnCellState | OpponentCellState)[][];
  team: TeamId;
  canShoot?: boolean;
  onCellClick?: (row: number, col: number) => void;
}) {
  const gridRef = useRef<HTMLDivElement>(null);

  const handleCellKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    rowIdx: number,
    colIdx: number
  ) => {
    let nextRow = rowIdx;
    let nextCol = colIdx;
    if (e.key === 'ArrowUp') nextRow = Math.max(0, rowIdx - 1);
    else if (e.key === 'ArrowDown') nextRow = Math.min(board.length - 1, rowIdx + 1);
    else if (e.key === 'ArrowLeft') nextCol = Math.max(0, colIdx - 1);
    else if (e.key === 'ArrowRight') nextCol = Math.min(board.length - 1, colIdx + 1);
    else return;

    e.preventDefault();
    const target = gridRef.current?.querySelector<HTMLButtonElement>(
      `button[data-row="${nextRow}"][data-col="${nextCol}"]`
    );
    target?.focus();
  };

  return (
    <section className="board-card" aria-label={title}>
      <div className="board-header">
        <h3 className={team === 'A' ? 'team-title-a' : 'team-title-b'}>{title}</h3>
        <span className="hint-text" style={{ margin: 0 }}>
          {subtitle}
        </span>
      </div>

      <div ref={gridRef} className="board-grid" role="grid" aria-label={title}>
        <div className="board-axis" aria-hidden="true" />
        {Array.from({ length: board.length }, (_, col) => (
          <div key={`col-${col}`} className="board-axis" aria-hidden="true">
            {col + 1}
          </div>
        ))}

        {board.map((row, rowIdx) => (
          <Fragment key={`row-${rowIdx}`}>
            <div className="board-axis" aria-hidden="true">
              {ROW_LABELS[rowIdx] ?? rowIdx + 1}
            </div>
            {row.map((cell, colIdx) => {
              const coordLabel = formatCoord(rowIdx, colIdx);
              if (onCellClick) {
                const isInteractive = Boolean(canShoot && cell === 'unknown');
                const label = getCellAriaLabel(coordLabel, cell, true, isInteractive);
                return (
                  <button
                    key={`cell-${rowIdx}-${colIdx}`}
                    type="button"
                    data-row={rowIdx}
                    data-col={colIdx}
                    className={`board-cell cell-${cell} ${isInteractive ? 'clickable' : ''}`}
                    aria-disabled={!isInteractive}
                    aria-label={label}
                    title={label}
                    onKeyDown={(e) => handleCellKeyDown(e, rowIdx, colIdx)}
                    onClick={() => {
                      if (isInteractive) {
                        onCellClick(rowIdx, colIdx);
                      }
                    }}
                  >
                    <span aria-hidden="true">{getCellSymbol(cell)}</span>
                  </button>
                );
              }

              const ownLabel = getCellAriaLabel(coordLabel, cell, false, false);
              return (
                <div
                  key={`cell-${rowIdx}-${colIdx}`}
                  className={`board-cell cell-${cell}`}
                  aria-label={ownLabel}
                  title={ownLabel}
                >
                  <span aria-hidden="true">{getCellSymbol(cell)}</span>
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </section>
  );
}

function TeamPanel({
  team,
  players,
  currentPlayerId,
  canSwitch,
  onSwitchTeam
}: {
  team: TeamId;
  players: Player[];
  currentPlayerId: string | undefined;
  canSwitch: boolean;
  onSwitchTeam: (team: TeamId) => void;
}) {
  const isFull = players.length >= 2;
  const isInThisTeam = players.some((p) => p.id === currentPlayerId);

  return (
    <section className="team-card">
      <div className="team-header">
        <h3 className={team === 'A' ? 'team-title-a' : 'team-title-b'}>
          Equipo {team} ({players.length}/2)
        </h3>
        {canSwitch && !isInThisTeam && (
          <button
            type="button"
            className="btn-secondary"
            disabled={isFull}
            onClick={() => onSwitchTeam(team)}
          >
            {isFull ? 'Equipo lleno' : `Unirse al Equipo ${team}`}
          </button>
        )}
      </div>

      {players.length === 0 ? (
        <p className="hint-text">Sin jugadores todavía.</p>
      ) : (
        <ul className="player-list">
          {players.map((player) => (
            <li key={player.id} className="player-item">
              <span>
                <strong>{player.name}</strong>
                {player.id === currentPlayerId ? ' (Tú)' : ''}
              </span>
              <div className="badges">
                {player.isHost && <span className="badge badge-host">Anfitrión</span>}
                <span className={`badge ${player.isReady ? 'badge-ready' : 'badge-waiting'}`}>
                  {player.isReady ? 'Preparado' : 'Esperando'}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function App() {
  const [connected, setConnected] = useState(socket.connected);
  const [socketId, setSocketId] = useState<string | undefined>(socket.id);
  const [room, setRoom] = useState<RoomView | null>(null);
  const [gameState, setGameState] = useState<PlayerGameView | null>(null);
  const [lastGameId, setLastGameId] = useState<string | null>(null);
  const [isShooting, setIsShooting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [playerName, setPlayerName] = useState('');
  const [createCode, setCreateCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onConnect = () => {
      setConnected(true);
      setSocketId(socket.id);
    };

    const onDisconnect = () => {
      setConnected(false);
      setSocketId(undefined);
      setRoom(null);
      setGameState(null);
      setLastGameId(null);
    };

    const onRoomUpdated = (updatedRoom: RoomView) => {
      setRoom(updatedRoom);
      if (updatedRoom.status === 'waiting') {
        setGameState(null);
        setLastGameId(null);
      } else if (updatedRoom.status !== 'playing') {
        setGameState(null);
      }
    };

    const onGameState = (nextGameState: PlayerGameView) => {
      setGameState(nextGameState);
      setLastGameId(nextGameState.gameId);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:updated', onRoomUpdated);
    socket.on('game:state', onGameState);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:updated', onRoomUpdated);
      socket.off('game:state', onGameState);
    };
  }, []);

  const handleActionResponse = (res: ActionResult) => {
    if (!res.ok) {
      setError(res.error || 'Error inesperado.');
      return;
    }
    setError(null);
    if (res.room) {
      setRoom(res.room);
    }
  };

  const handleCreateRoom = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    socket.emit(
      'room:create',
      { playerName, roomCode: createCode },
      handleActionResponse
    );
  };

  const handleJoinRoom = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    socket.emit(
      'room:join',
      { playerName, roomCode: joinCode },
      handleActionResponse
    );
  };

  const handleSwitchTeam = (team: TeamId) => {
    socket.emit('room:switch-team', { team }, handleActionResponse);
  };

  const handleToggleReady = () => {
    socket.emit('room:toggle-ready', handleActionResponse);
  };

  const handleStartGame = () => {
    socket.emit('room:start', handleActionResponse);
  };

  const handleLeaveRoom = () => {
    socket.emit('room:leave');
    setRoom(null);
    setGameState(null);
    setIsShooting(false);
    setError(null);
  };

  const handleReturnToLobby = () => {
    socket.emit('room:return-to-lobby', handleActionResponse);
    setGameState(null);
    setIsShooting(false);
  };

  const handleShoot = (row: number, col: number) => {
    if (!gameState || !gameState.isMyTurn || gameState.finished || isShooting) {
      return;
    }
    setIsShooting(true);
    setError(null);
    socket.emit('game:shoot', { row, col }, (res: ShotActionResult) => {
      setIsShooting(false);
      if (!res.ok) {
        setError(res.error || 'No se pudo realizar el disparo.');
      }
    });
  };

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const currentPlayer = room?.players.find((p) => p.id === socketId);
  const teamAPlayers = room?.players.filter((p) => p.team === 'A') ?? [];
  const teamBPlayers = room?.players.filter((p) => p.team === 'B') ?? [];

  return (
    <div className="app-container">
      <header className="app-header">
        <div>
          <h1 className="app-title">Hundir la Flota</h1>
          <p className="app-subtitle">Juego multijugador por equipos (1v1 y 2v2)</p>
        </div>
        <span className={`status-pill ${connected ? 'online' : 'offline'}`}>
          {connected ? 'Conectado al servidor' : 'Desconectado'}
        </span>
      </header>

      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn-secondary" onClick={() => setError(null)}>
            Cerrar
          </button>
        </div>
      )}

      {!room && (
        <main>
          <section className="card" style={{ marginBottom: '16px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label htmlFor="player-name">Tu nombre de jugador</label>
              <input
                id="player-name"
                type="text"
                placeholder="Ej. Ana"
                maxLength={20}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
              />
            </div>
          </section>

          <div className="grid-2">
            <form className="card" onSubmit={handleCreateRoom}>
              <h2 style={{ marginTop: 0 }}>Crear sala</h2>
              <div className="form-group">
                <label htmlFor="create-code">Código de sala (opcional)</label>
                <input
                  id="create-code"
                  type="text"
                  placeholder="Déjalo vacío para generar uno"
                  maxLength={12}
                  value={createCode}
                  onChange={(e) => setCreateCode(e.target.value.toUpperCase())}
                />
              </div>
              <button type="submit" className="btn-primary" disabled={!connected}>
                Crear sala
              </button>
            </form>

            <form className="card" onSubmit={handleJoinRoom}>
              <h2 style={{ marginTop: 0 }}>Unirse a una sala</h2>
              <div className="form-group">
                <label htmlFor="join-code">Código de sala</label>
                <input
                  id="join-code"
                  type="text"
                  placeholder="Ej. MESA1"
                  maxLength={12}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                />
              </div>
              <button type="submit" className="btn-primary" disabled={!connected}>
                Unirse a sala
              </button>
            </form>
          </div>
        </main>
      )}

      {room && room.status === 'waiting' && (
        <main className="card">
          <div className="lobby-top">
            <div className="room-code-box">
              <span>Sala:</span>
              <span className="room-code">{room.code}</span>
              <button type="button" className="btn-secondary" onClick={handleCopyCode}>
                {copied ? 'Copiado' : 'Copiar código'}
              </button>
            </div>
            <span className="hint-text">{room.players.length}/4 jugadores en sala</span>
          </div>

          <div className="grid-2">
            <TeamPanel
              team="A"
              players={teamAPlayers}
              currentPlayerId={socketId}
              canSwitch={room.status === 'waiting'}
              onSwitchTeam={handleSwitchTeam}
            />
            <TeamPanel
              team="B"
              players={teamBPlayers}
              currentPlayerId={socketId}
              canSwitch={room.status === 'waiting'}
              onSwitchTeam={handleSwitchTeam}
            />
          </div>

          <div className="lobby-actions">
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button type="button" className="btn-primary" onClick={handleToggleReady}>
                {currentPlayer?.isReady ? 'Cancelar preparación' : 'Marcar como preparado'}
              </button>

              {currentPlayer?.isHost && (
                <button
                  type="button"
                  className="btn-primary"
                  disabled={!room.canStart}
                  onClick={handleStartGame}
                >
                  Iniciar partida
                </button>
              )}
            </div>

            <button type="button" className="btn-secondary" onClick={handleLeaveRoom}>
              Salir de la sala
            </button>
          </div>

          <p className="hint-text">
            {room.canStart
              ? 'Todo listo: el anfitrión puede iniciar la partida.'
              : 'Para iniciar se necesitan 2 o 4 jugadores, equipos equilibrados (1v1 o 2v2) y todos preparados.'}
          </p>
        </main>
      )}

      {room && room.status === 'playing' && (
        <main className="card">
          <div className="lobby-top" style={{ marginBottom: '12px' }}>
            <div>
              <h2 style={{ margin: 0 }}>
                {gameState?.finished ? 'Partida finalizada' : 'Partida en curso'} · Sala {room.code}
              </h2>
              <p className="hint-text" style={{ marginTop: '4px' }}>
                {gameState?.finished
                  ? 'Ambos tableros han quedado revelados. Podéis volver a la sala para jugar una revancha.'
                  : 'Cada disparo válido cambia el turno. Haz clic en una casilla oculta del rival cuando sea tu turno.'}
              </p>
              {gameState && (
                <p className="hint-text" style={{ marginTop: '4px' }}>
                  ID de partida: <code>{gameState.gameId}</code> ·{' '}
                  <a href={`/api/games/${gameState.gameId}`} target="_blank" rel="noreferrer">
                    Ver estado API
                  </a>{' '}
                  ·{' '}
                  <a href={`/api/games/${gameState.gameId}/result`} target="_blank" rel="noreferrer">
                    Ver resultado API
                  </a>
                </p>
              )}
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {gameState?.finished && (
                <button type="button" className="btn-primary" onClick={handleReturnToLobby}>
                  Volver a la sala (revancha)
                </button>
              )}
              <button type="button" className="btn-danger" onClick={handleLeaveRoom}>
                {gameState?.finished ? 'Salir al inicio' : 'Abandonar partida'}
              </button>
            </div>
          </div>

          {gameState ? (
            <>
              <div
                aria-live="polite"
                className={`turn-banner ${
                  gameState.finished ? 'victory' : gameState.isMyTurn ? 'my-turn' : ''
                }`}
              >
                <div>
                  {gameState.finished ? (
                    <strong>
                      ¡Victoria del Equipo {gameState.winnerTeam}!{' '}
                      {gameState.winnerTeam === gameState.myTeam
                        ? '(Tu equipo ha ganado)'
                        : '(El equipo rival ha ganado)'}
                    </strong>
                  ) : gameState.isMyTurn ? (
                    <strong>Tu turno: selecciona una casilla rival para disparar</strong>
                  ) : (
                    <span>
                      Turno de <strong>{gameState.activePlayerName}</strong> (Equipo{' '}
                      {gameState.activeTeam})
                    </span>
                  )}
                </div>

                {gameState.lastShot && (
                  <span className="shot-feedback">
                    Último disparo: <strong>{gameState.lastShot.shooterName}</strong> en{' '}
                    <strong>{formatCoord(gameState.lastShot.row, gameState.lastShot.col)}</strong>{' '}
                    →{' '}
                    <strong>
                      {gameState.lastShot.outcome.toUpperCase()}
                      {gameState.lastShot.sunkShipName
                        ? ` (${gameState.lastShot.sunkShipName})`
                        : ''}
                    </strong>
                  </span>
                )}
              </div>

              <div className="legend" aria-label="Leyenda del tablero">
                <span className="legend-item">
                  <span className="legend-swatch cell-ship" aria-hidden="true" /> Barco (■)
                </span>
                <span className="legend-item">
                  <span className="legend-swatch cell-unknown" aria-hidden="true" /> Casilla oculta
                </span>
                <span className="legend-item">
                  <span className="legend-swatch cell-miss" aria-hidden="true" /> Agua (·)
                </span>
                <span className="legend-item">
                  <span className="legend-swatch cell-hit" aria-hidden="true" /> Tocado (X)
                </span>
                <span className="legend-item">
                  <span className="legend-swatch cell-sunk" aria-hidden="true" /> Hundido (#)
                </span>
              </div>

              <div className="boards-layout">
                <div>
                  <FleetBoard
                    title={`Tu flota (Equipo ${gameState.myTeam})`}
                    subtitle="Tus 5 barcos"
                    board={gameState.ownBoard}
                    team={gameState.myTeam}
                  />
                  <div className="fleet-summary">
                    {gameState.ownShips.map((ship) => (
                      <span key={ship.id} className={`ship-pill ${ship.sunk ? 'sunk' : ''}`}>
                        {ship.name} ({ship.size})
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <FleetBoard
                    title={`Flota rival (Equipo ${gameState.opponentTeam})`}
                    subtitle={`Barcos restantes: ${gameState.opponentShipsRemaining}`}
                    board={gameState.opponentBoard}
                    team={gameState.opponentTeam}
                    canShoot={gameState.isMyTurn && !gameState.finished && !isShooting}
                    onCellClick={handleShoot}
                  />
                </div>
              </div>
            </>
          ) : (
            <p className="hint-text">Cargando tableros desde el servidor...</p>
          )}
        </main>
      )}

      {room && room.status === 'cancelled' && (
        <main className="card">
          <h2 style={{ marginTop: 0, color: '#fca5a5' }}>Partida cancelada</h2>
          <p>{room.cancelReason || 'La partida ha terminado por desconexión de un jugador.'}</p>
          {lastGameId && (
            <p className="hint-text" style={{ marginBottom: '14px' }}>
              ID de partida: <code>{lastGameId}</code> ·{' '}
              <a href={`/api/games/${lastGameId}/result`} target="_blank" rel="noreferrer">
                Ver resultado en API
              </a>
            </p>
          )}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="button" className="btn-primary" onClick={handleReturnToLobby}>
              Volver a la sala
            </button>
            <button type="button" className="btn-secondary" onClick={handleLeaveRoom}>
              Salir al inicio
            </button>
          </div>
        </main>
      )}
    </div>
  );
}

export default App;
