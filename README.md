# Hundir la Flota (Multijugador)

Juego web multijugador de **Hundir la Flota** por equipos (1v1 o 2v2) desarrollado por fases con React, TypeScript, Vite, Node.js, Express y Socket.IO.

> Nota: El repositorio conserva el nombre de carpeta `dam-pool` de la fase inicial del proyecto. Se ha reutilizado íntegramente la base de conexión, salas, equipos y lobby.

## Arquitectura del proyecto

- `client/`: aplicación web con React, TypeScript y Vite. Gestiona la conexión Socket.IO, el lobby y la visualización de los dos tableros 10x10 (flota propia y flota rival filtrada).
- `server/`: servidor Node.js con Express y Socket.IO en TypeScript:
  - `LobbyManager`: reglas de salas, equipos A y B, anfitrión, preparación y cancelación por desconexión.
  - `fleetGame`: generación aleatoria de flotas válidas (5 barcos por equipo en 10x10) y construcción de vistas filtradas por equipo (`getPlayerGameView`).
- `docs/`: documentación del proceso con IA y guion de presentación.

## Fases del proyecto

1. **Fase 1 (completada y reutilizada): Conexión, salas y lobby**
   - Crear y unirse a salas con nombre y código.
   - Equipos A y B (máximo 2 jugadores por equipo), anfitrión y estado de preparación.
   - Iniciar solo con 2 o 4 jugadores, equipos equilibrados y todos preparados.
   - Bloqueo de entrada cuando la partida ya ha comenzado, reasignación de anfitrión en espera y cancelación por desconexión en partida.
2. **Fase 2 (completada): Flotas en el servidor y tableros filtrados**
   - Generación de 5 barcos por equipo (tamaños 5, 4, 3, 3 y 2) en tablero 10x10 sin solapamientos.
   - Envío individualizado por socket (`game:state`) para que cada equipo vea su propia flota y reciba el tablero rival completamente oculto (sin coordenadas de barcos enemigos).
3. **Fase 3 (pendiente): Disparos, turnos y victoria**
   - Turnos alternos (prioridad 1v1 y después 2v2), resolución de agua/tocado/hundido en el servidor y fin de partida al hundir los 5 barcos rivales.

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

Abre `http://localhost:5173` en dos pestañas del navegador para probar una sala 1v1 en local.

## Pruebas automatizadas

```bash
npm test
```
