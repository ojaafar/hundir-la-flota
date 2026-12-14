import { FormEvent, useEffect, useState } from 'react';
import { socket } from './socket';
import { ActionResult, Player, RoomView, TeamId } from './types';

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
    };

    const onRoomUpdated = (updatedRoom: RoomView) => {
      setRoom(updatedRoom);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:updated', onRoomUpdated);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:updated', onRoomUpdated);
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
    setError(null);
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
          <h1 className="app-title">DAM Pool</h1>
          <p className="app-subtitle">Billar arcade multijugador · Etapa 1: Conexión y Lobby</p>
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
          <h2 style={{ marginTop: 0 }}>Partida iniciada · Sala {room.code}</h2>
          <p>
            Los jugadores han pasado del lobby a la partida. En esta primera etapa todavía no se han
            implementado la mesa, las bolas ni la física en Canvas 2D.
          </p>

          <div className="grid-2" style={{ marginBottom: '16px' }}>
            <TeamPanel
              team="A"
              players={teamAPlayers}
              currentPlayerId={socketId}
              canSwitch={false}
              onSwitchTeam={handleSwitchTeam}
            />
            <TeamPanel
              team="B"
              players={teamBPlayers}
              currentPlayerId={socketId}
              canSwitch={false}
              onSwitchTeam={handleSwitchTeam}
            />
          </div>

          <button type="button" className="btn-danger" onClick={handleLeaveRoom}>
            Abandonar partida (cancela la partida)
          </button>
        </main>
      )}

      {room && room.status === 'cancelled' && (
        <main className="card">
          <h2 style={{ marginTop: 0, color: '#fca5a5' }}>Partida cancelada</h2>
          <p>{room.cancelReason || 'La partida ha terminado por desconexión de un jugador.'}</p>
          <button type="button" className="btn-primary" onClick={handleLeaveRoom}>
            Volver al inicio
          </button>
        </main>
      )}
    </div>
  );
}

export default App;
