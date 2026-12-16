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
  TeamId,
  VisibleShip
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

const SHIPS = [
  { id: 'carrier', name: 'Portaaviones', size: 5, mark: 'P' },
  { id: 'battleship', name: 'Acorazado', size: 4, mark: 'A' },
  { id: 'cruiser', name: 'Crucero', size: 3, mark: 'C' },
  { id: 'submarine', name: 'Submarino', size: 3, mark: 'S' },
  { id: 'destroyer', name: 'Destructor', size: 2, mark: 'D' }
];

function FleetBoard({
  title,
  subtitle,
  board,
  team,
  canShoot,
  onCellClick,
  ships = [],
  placing = false,
  onPreview,
  onPreviewClear,
  preview
}: {
  title: string;
  subtitle: string;
  board: (OwnCellState | OpponentCellState)[][];
  team: TeamId;
  canShoot?: boolean;
  ships?: VisibleShip[];
  placing?: boolean;
  onPreview?: (row: number, col: number) => void;
  onPreviewClear?: () => void;
  preview?: { cells: { row: number; col: number }[]; valid: boolean; shipId: string; vertical: boolean };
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

      <div
        ref={gridRef}
        className="board-grid"
        role="grid"
        aria-label={title}
        onMouseLeave={onPreviewClear}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onPreviewClear?.();
        }}
      >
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
              const ship = ships.find((vessel) => vessel.cells.some(
                ({ row, col }) => row === rowIdx && col === colIdx
              ));
              const mark = SHIPS.find((item) => item.id === ship?.id)?.mark;
              const vertical = ship && ship.cells[0].col === ship.cells[1].col;
              const segment = ship?.cells.findIndex(({ row, col }) => row === rowIdx && col === colIdx);
              const end = segment === 0 ? ' bow' : segment === (ship?.cells.length ?? 0) - 1 ? ' stern' : '';
              const segmentClass = ship ? ` segment-${segment} length-${ship.cells.length}` : '';
              const shipClass = ship ? ` vessel vessel-${ship.id} ${vertical ? 'vertical' : ''}${end}${segmentClass}` : '';
              const previewIndex = preview?.cells.findIndex(({ row, col }) => row === rowIdx && col === colIdx) ?? -1;
              const isPreview = previewIndex >= 0;
              const previewEnd = previewIndex === 0 ? ' bow' : previewIndex === (preview?.cells.length ?? 0) - 1 ? ' stern' : '';
              const previewClass = isPreview && preview ? ` preview-vessel cell-ship vessel vessel-${preview.shipId}${preview.vertical ? ' vertical' : ''}${previewEnd} segment-${previewIndex} length-${preview.cells.length}${preview.valid ? ' preview-valid' : ' preview-invalid'}` : '';
              const labelSuffix = ship ? ` · ${ship.name}` : '';
              const symbol = cell === 'ship' ? mark ?? '■' : getCellSymbol(cell);
              if (onCellClick) {
                const isInteractive = Boolean(placing || (canShoot && cell === 'unknown'));
                const label = (placing ? `${coordLabel}: colocar barco aquí` :
                  getCellAriaLabel(coordLabel, cell, true, isInteractive)) + labelSuffix;
                return (
                  <button
                    key={`cell-${rowIdx}-${colIdx}`}
                    type="button"
                    data-row={rowIdx}
                    data-col={colIdx}
                    className={`board-cell cell-${cell} ${isInteractive ? 'clickable' : ''}${isPreview ? previewClass : shipClass}`}
                    aria-disabled={!isInteractive}
                    aria-label={label}
                    title={label}
                    onMouseEnter={() => onPreview?.(rowIdx, colIdx)}
                    onFocus={() => onPreview?.(rowIdx, colIdx)}
                    onKeyDown={(e) => handleCellKeyDown(e, rowIdx, colIdx)}
                    onClick={() => {
                      if (isInteractive) {
                        onCellClick(rowIdx, colIdx);
                      }
                    }}
                  >
                    <span aria-hidden="true">{symbol}</span>
                  </button>
                );
              }

              const ownLabel = getCellAriaLabel(coordLabel, cell, false, false) + labelSuffix;
              return (
                <div
                  key={`cell-${rowIdx}-${colIdx}`}
                  className={`board-cell cell-${cell}${shipClass}`}
                  aria-label={ownLabel}
                  title={ownLabel}
                >
                  <span aria-hidden="true">{symbol}</span>
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </section>
  );
}

function FleetPlacement({ game }: { game: PlayerGameView }) {
  const [shipId, setShipId] = useState(SHIPS[0].id);
  const [vertical, setVertical] = useState(false);
  const [anchor, setAnchor] = useState<{ row: number; col: number }>();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const placement = game.placement;
  const canEdit = Boolean(placement?.canEdit && !placement.ownReady);
  const ship = SHIPS.find((item) => item.id === shipId) ?? SHIPS[0];
  const cells = anchor ? Array.from({ length: ship.size }, (_, offset) => ({
    row: anchor.row + (vertical ? offset : 0),
    col: anchor.col + (vertical ? 0 : offset)
  })) : [];
  const valid = cells.every(({ row, col }) =>
    row < game.boardSize && col < game.boardSize &&
    !game.ownVisibleShips.some((item) => item.id !== shipId &&
      item.cells.some((cell) => cell.row === row && cell.col === col))
  );

  function send(action: object) {
    if (!canEdit || pending) return;
    setError('');
    setPending(true);
    socket.timeout(5000).emit('game:prepare', action, (failure: Error | null, result?: ShotActionResult) => {
      setPending(false);
      if (failure || !result?.ok) setError(result?.error ?? 'El servidor no ha respondido.');
      else setAnchor(undefined);
    });
  }

  return (
    <section className="placement-panel">
      <p aria-live="polite">
        Tu equipo: {placement?.ownReady ? 'listo' : 'preparando'} ·
        Rival: {placement?.opponentReady ? ' listo' : ' preparando'}
      </p>
      {canEdit ? (
        <div className="placement-controls">
          <label>Barco
            <select value={shipId} onChange={(event) => { setShipId(event.target.value); setAnchor(undefined); }}>
              {SHIPS.map((item) => <option key={item.id} value={item.id}>
                {item.mark} · {item.name} ({item.size}){game.ownVisibleShips.some((v) => v.id === item.id) ? ' ✓' : ''}
              </option>)}
            </select>
          </label>
          <label>Orientación
            <select value={vertical ? 'vertical' : 'horizontal'}
              onChange={(event) => { setVertical(event.target.value === 'vertical'); setAnchor(undefined); }}>
              <option value="horizontal">Horizontal →</option>
              <option value="vertical">Vertical ↓</option>
            </select>
          </label>
          <button type="button" className="btn-secondary" disabled={pending}
            onClick={() => send({ kind: 'random' })}>
            {game.ownVisibleShips.length === 5 ? 'Volver a generar' : 'Colocar al azar'}
          </button>
          <button type="button" className="btn-primary" disabled={pending || game.ownVisibleShips.length !== 5}
            onClick={() => send({ kind: 'confirm' })}>Confirmar flota</button>
        </div>
      ) : <p>{placement?.ownReady ? 'Flota confirmada. Esperando al rival.' : 'Tu compañero está colocando la flota.'}</p>}
      {error && <p role="alert">{error}</p>}
      <FleetBoard title="Tu flota" subtitle={`${game.ownVisibleShips.length}/5 barcos colocados`}
        board={game.ownBoard} team={game.myTeam} ships={game.ownVisibleShips}
        placing={canEdit} preview={canEdit ? { cells, valid, shipId, vertical } : undefined}
        onPreview={(row, col) => setAnchor({ row, col })}
        onPreviewClear={() => setAnchor(undefined)}
        onCellClick={canEdit ? (row, col) => send({ kind: 'place', shipId, row, col, vertical }) : undefined} />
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
    };

    const onRoomUpdated = (updatedRoom: RoomView) => {
      setRoom(updatedRoom);
      if (updatedRoom.status === 'waiting') {
        setGameState(null);
      } else if (updatedRoom.status !== 'playing') {
        setGameState(null);
      }
    };

    const onGameState = (nextGameState: PlayerGameView) => {
      setGameState(nextGameState);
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
                {gameState?.finished ? 'Partida finalizada' : gameState?.placement ? 'Preparar flota' : 'Partida en curso'} · Sala {room.code}
              </h2>
              <p className="hint-text" style={{ marginTop: '4px' }}>
                {gameState?.finished
                  ? 'Ambos tableros han quedado revelados. Podéis volver a la sala para jugar una revancha.'
                  : gameState?.placement ? 'Elige un barco y su orientación, o genera la flota al azar.'
                  : 'Si aciertas, repites. Si haces agua, pasa el turno. Selecciona una casilla oculta del rival cuando te toque.'}
              </p>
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

          {gameState?.placement ? <FleetPlacement key={gameState.gameId} game={gameState} /> : gameState ? (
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
                    ships={gameState.ownVisibleShips}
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
                    ships={gameState.opponentVisibleShips}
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
