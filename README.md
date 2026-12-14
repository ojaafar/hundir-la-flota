# Hundir la Flota (Multijugador)

Juego web multijugador de **Hundir la Flota** por equipos (1v1 o 2v2) desarrollado por fases con React, TypeScript, Vite, Node.js, Express y Socket.IO.

> Nota: El repositorio conserva el nombre de carpeta `dam-pool` de la fase inicial del proyecto.

## Arquitectura del proyecto

- `client/`: aplicación web con React, TypeScript y Vite. Gestiona la conexión Socket.IO, el lobby, los tableros 10x10, los disparos por turno, la revancha y el acceso a los endpoints de estado/resultado.
- `server/`: servidor Node.js con Express y Socket.IO en TypeScript:
  - `LobbyManager`: reglas de salas, equipos A y B, anfitrión, preparación, cancelación por desconexión y vuelta a la sala (`returnToLobby`).
  - `fleetGame`: generación aleatoria de flotas válidas (5 barcos por equipo en 10x10), gestión de `gameId` único por partida, turnos alternos (`A1 → B1` en 1v1, `A1 → B1 → A2 → B2` en 2v2), validación de disparos, revelación final de tableros y vistas públicas para la API.
  - `app.ts`: endpoints HTTP REST sobre Express.
- `docs/`: documentación del proceso con IA y guion de presentación.

## Persistencia en memoria

Todas las salas y partidas (`gamesById`) se almacenan **en memoria** en el servidor Node.js. Reiniciar el servidor elimina las salas y el historial de partidas consultables por API.

## Endpoints HTTP

- `GET /api/games/:gameId`: devuelve participantes, equipos, estado (`playing`, `finished`, `cancelled`), turno actual y barcos restantes por equipo. **No** revela posiciones ocultas de barcos durante una partida en curso. Devuelve `404` si el `gameId` no existe.
- `GET /api/games/:gameId/result`: devuelve si la partida está en curso (`playing`), finalizada (`finished`) o cancelada (`cancelled`), junto con `winnerTeam`, `winners` (participantes del equipo ganador) o `cancelReason`. Devuelve `404` si el `gameId` no existe.

## Cómo arrancar el proyecto

Abre dos terminales en la carpeta raíz `dam-pool`:

1. **Terminal 1 (Servidor en puerto 3001):**
   ```bash
   npm run dev:server
   ```
2. **Terminal 2 (Cliente Vite en puerto 5173):**
   ```bash
   npm run dev:client
   ```

Abre `http://localhost:5173` en dos pestañas del navegador para probar una partida 1v1 en local.

## Cómo probar desde otro ordenador en la misma WiFi

1. Arranca el servidor y el cliente en el ordenador anfitrión:
   ```bash
   npm run dev:server
   npm run dev:client
   ```
   Tanto Vite (`host: true` en puerto `5173`) como Express/Socket.IO (`0.0.0.0` en puerto `3001`) aceptan conexiones desde la red local.
2. Averigua la IP local del ordenador anfitrión en Windows ejecutando `ipconfig` (busca **Dirección IPv4**, por ejemplo `192.168.1.35`).
3. En el **segundo ordenador** (conectado a la misma WiFi), abre en el navegador:
   ```text
   http://<IP-DEL-ORDENADOR-ANFITRION>:5173
   ```
   (Por ejemplo: `http://192.168.1.35:5173`). El cliente de Socket.IO se conectará automáticamente a ese mismo host y Vite reenviará `/socket.io` y `/api` al servidor en el puerto `3001`.
4. Si el segundo ordenador no puede cargar la página, comprueba que el Firewall de Windows del ordenador anfitrión permite el tráfico entrante en el puerto TCP `5173` (y `3001` si se consulta directamente).

## Pruebas automatizadas y estado de verificación

```bash
npm test
```

- **Probado con tests automatizados (Vitest):** 19 tests en 3 archivos (`lobbyManager.test.ts`, `fleetGame.test.ts`, `apiGames.test.ts`) cubriendo lobby, generación de flotas, filtrado de posiciones ocultas, turnos 1v1 y 2v2, impactos, hundimientos, disparos inválidos, victoria, endpoints `/api/games/:gameId` y `/result`, 404, cancelación por desconexión y `gameId` distinto en revancha.
- **Probado manualmente en local (2 pestañas):** partida 1v1 con disparo sincronizado, submarino hundido y cambio de turno.
- **Pendiente de comprobación manual:** completar una partida hasta la victoria y revancha en navegador, revisar los endpoints desde el navegador, comprobar el diseño en un dispositivo móvil real y probar desde varios ordenadores.

