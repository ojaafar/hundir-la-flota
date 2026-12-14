import cors from 'cors';
import express from 'express';
import { getPublicGameInfo, getPublicGameResult } from './fleetGame.js';
import { LobbyManager } from './lobbyManager.js';
import { FleetMatch } from './types.js';

export interface ServerContext {
  app: express.Express;
  lobbyManager: LobbyManager;
  gamesById: Map<string, FleetMatch>;
}

export function createApp(clientOrigin?: string | boolean): ServerContext {
  const app = express();
  app.use(cors({ origin: clientOrigin ?? true }));
  app.use(express.json());

  const lobbyManager = new LobbyManager();
  const gamesById = new Map<string, FleetMatch>();

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'hundir-la-flota-server' });
  });

  app.get('/api/games/:gameId', (req, res) => {
    const match = gamesById.get(req.params.gameId);
    if (!match) {
      res.status(404).json({ error: 'Partida no encontrada.' });
      return;
    }

    res.json(getPublicGameInfo(match));
  });

  app.get('/api/games/:gameId/result', (req, res) => {
    const match = gamesById.get(req.params.gameId);
    if (!match) {
      res.status(404).json({ error: 'Partida no encontrada.' });
      return;
    }

    res.json(getPublicGameResult(match));
  });

  return { app, lobbyManager, gamesById };
}
