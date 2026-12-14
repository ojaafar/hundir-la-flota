import http from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { registerSocketHandlers } from './socketHandlers.js';

const PORT = Number(process.env.PORT) || 3001;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

const { app, lobbyManager, gamesById } = createApp(CLIENT_ORIGIN);
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: CLIENT_ORIGIN,
    methods: ['GET', 'POST']
  }
});

registerSocketHandlers(io, lobbyManager, gamesById);

server.listen(PORT, () => {
  console.log(`Servidor Hundir la Flota escuchando en http://localhost:${PORT}`);
});
