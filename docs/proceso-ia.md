# Proceso de desarrollo con IA — Hundir la Flota (dam-pool)

Este documento registra únicamente las acciones, decisiones y pruebas que se han ejecutado realmente a lo largo de las distintas fases del proyecto.

## Etapa 1: Conexión, salas y lobby

### 1. Prompt inicial del usuario
El usuario solicitó desarrollar **DAM Pool**, un juego web multijugador de billar arcade con React, TypeScript y Vite en el cliente; Node.js, TypeScript y Express en el servidor; Socket.IO para la comunicación; Canvas 2D para futuras etapas; y Git para el historial. En esta primera etapa pidió:
- Inspeccionar la carpeta del proyecto (que estaba vacía) y proponer arquitectura y etapas.
- Inicializar Git.
- Implementar únicamente la conexión, las salas y el lobby con todas sus reglas de equipos, anfitrión, preparación, inicio y cancelación por desconexión.
- No implementar todavía mesa, bolas ni física.
- Añadir pruebas automatizadas para las reglas del lobby y ejecutarlas.
- Crear `README.md`, `docs/proceso-ia.md` y `docs/guion-presentacion.md`.

### 2. Decisiones técnicas tomadas
- **Separación `client/` y `server/`:** Se crearon dos subproyectos TypeScript independientes con un `package.json` en la raíz para lanzar ambos fácilmente.
- **Lógica del lobby aislada en `LobbyManager` (`server/src/lobbyManager.ts`):** Se separaron las reglas de negocio del lobby de los eventos de Socket.IO (`server/src/socketHandlers.ts`) para poder probarlas directamente con Vitest sin levantar servidores reales en cada test unitario.
- **Código de sala flexible:** Al crear una sala, el usuario puede escribir un código propio (3 a 12 caracteres) o dejar el campo vacío para que el servidor genere un código aleatorio de 6 caracteres.
- **Equilibrio y preparación:** Al cambiar de equipo (`switchTeam`), el estado `isReady` del jugador se reinicia a `false` para obligar a confirmar que está listo en el nuevo equipo.
- **Proxy de desarrollo en Vite:** En `client/vite.config.ts` se configuró un proxy de `/socket.io` hacia `http://localhost:3001` para simplificar la conexión en desarrollo local.

### 3. Acciones y comprobaciones ejecutadas
1. Se inspeccionó la carpeta `dam-pool` (vacía) y se verificaron las versiones instaladas (`node v24.13.0`, `npm 11.6.2`, `git 2.52.0.windows.1`).
2. Se inicializó el repositorio Git con `git init` y se creó `.gitignore`.
3. Se implementaron el servidor (`server/src/index.ts`, `server/src/types.ts`, `server/src/lobbyManager.ts`, `server/src/socketHandlers.ts`) y el cliente (`client/src/App.tsx`, `client/src/socket.ts`, `client/src/types.ts`, `client/src/styles.css`).
4. Se instalaron las dependencias npm de `server/` (146 paquetes) y `client/` (76 paquetes).
5. Se ejecutaron las pruebas unitarias con `npm --prefix server test` (Vitest): **1 archivo de pruebas, 8 tests aprobados** en `server/tests/lobbyManager.test.ts`.
6. Se ejecutó `npm --prefix server run build` (`tsc`): compilación sin errores.
7. Se ejecutó `npm --prefix client run build` (`tsc -b && vite build`): falló inicialmente por falta de tipos de `import.meta.env`; se añadió `client/src/vite-env.d.ts` y la segunda ejecución compiló sin errores.

### 4. Comprobaciones pendientes
- **Prueba manual en navegador con dos pestañas:** No se ha ejecutado todavía una prueba interactiva con el servidor y el cliente levantados en navegador real ni pruebas de integración end-to-end con sockets reales.

---

## Cambio de especificación a Hundir la Flota — Fase 2: Flotas y tableros filtrados

### 1. Nuevo prompt del usuario
El usuario indicó sustituir el proyecto de billar por **Hundir la Flota**, reutilizando la conexión, salas, equipos y lobby existentes sin crear un proyecto nuevo desde cero. En esta intervención pidió generar las flotas en el servidor y mostrar los dos tableros con la información filtrada correctamente, sin enviar a un cliente las posiciones ocultas de los barcos rivales y dejando el modo contra robot fuera del alcance inicial.

### 2. Código reutilizado vs. modificado
- **Reutilizado sin cambios funcionales:** `server/src/lobbyManager.ts`, `server/tests/lobbyManager.test.ts`, `client/src/socket.ts`, `server/src/index.ts` y toda la lógica de crear/unirse a sala, equipos y preparación en `client/src/App.tsx`.
- **Nuevo código añadido:** `server/src/fleetGame.ts` (generación de 5 barcos de tamaños `5, 4, 3, 3, 2` en cuadrícula 10x10 y función `getPlayerGameView` que oculta las casillas intactas del rival) y `server/tests/fleetGame.test.ts`.
- **Modificado:** `server/src/types.ts` y `client/src/types.ts` (tipos de tablero y vista filtrada), `server/src/socketHandlers.ts` (creación de `FleetMatch` al iniciar sala y envío individual por `io.to(player.id).emit('game:state', ...)`), `client/src/App.tsx`, `client/src/styles.css` y `client/index.html` (visualización de los dos tableros 10x10).

### 3. Pruebas y compilaciones ejecutadas
- `npm --prefix server test` (Vitest): **2 archivos de pruebas, 11 tests aprobados** (`8` en `tests/lobbyManager.test.ts` y `3` en `tests/fleetGame.test.ts`).
- `npm --prefix server run build` (`tsc`): compilación sin errores.
- `npm --prefix client run build` (`tsc -b && vite build`): compilación sin errores.

### 4. Comprobaciones pendientes
- Falta implementar los disparos, la alternancia de turnos (1v1 y 2v2) y la condición de victoria.
- No se ha realizado todavía prueba manual en navegador ni pruebas entre varios ordenadores.

---

## Fase 3: Disparos, turnos y sincronización

### 1. Cambios implementados
- **Lógica autoritativa de disparos y turnos (`server/src/fleetGame.ts`, `server/src/types.ts`):**
  - `buildTurnOrder` genera el orden alterno `A1 -> B1` (1v1) o `A1 -> B1 -> A2 -> B2` (2v2), empezando por el equipo elegido aleatoriamente al crear la partida.
  - En la versión inicial de esta fase, `processShot` cambiaba el turno tras cada disparo válido (`agua`, `tocado` o `hundido`). Esa regla se modificó posteriormente; el cambio está registrado al final de esta bitácora.
  - `getPlayerGameView` añade `activePlayerId`, `activePlayerName`, `activeTeam`, `isMyTurn`, `winnerTeam`, `finished` y `lastShot`, manteniendo ocultas las casillas intactas del rival y compartiendo el tablero propio entre compañeros de equipo.
- **Socket.IO (`server/src/socketHandlers.ts`):**
  - Evento `game:shoot` que solo recibe `{ row, col }` y utiliza `socket.id` para identificar y autorizar al jugador activo.
  - Tras un disparo válido, emite `game:state` actualizado individualmente a cada participante.
- **Cliente (`client/src/App.tsx`, `client/src/types.ts`, `client/src/styles.css`):**
  - Banner de turno activo, último resultado (`AGUA`, `TOCADO`, `HUNDIDO`) y banner de victoria.
  - Tablero rival interactivo solo cuando `isMyTurn` es `true`, deshabilitando casillas ya disparadas y bloqueando clics mientras la petición está en curso (`isShooting`) para evitar dobles clics.

### 2. Pruebas y compilaciones ejecutadas
- `npm --prefix server test` (Vitest): **2 archivos de pruebas, 15 tests aprobados** (`8` en `tests/lobbyManager.test.ts` y `7` en `tests/fleetGame.test.ts`, incluyendo cambio de turno 1v1 y 2v2, tocado, hundido, disparos inválidos y victoria).
  - Nota: en una primera ejecución fallaron 4 tests nuevos porque se pasó un generador constante `() => 0.1` a `createFleetMatch` que afectaba también a `generateFleet`; se corrigió en los tests usando `makeTeamAStartsRng()` y los 15 tests pasaron.
- `npm --prefix server run build` (`tsc`): compilación sin errores.
- `npm --prefix client run build` (`tsc -b && vite build`): compilación sin errores.

### 3. Comprobaciones pendientes
- Endpoints HTTP de la siguiente fase (pendientes de implementar).
- Prueba manual en navegador con dos pestañas en local y pruebas desde varios ordenadores.

---

## Prueba manual en local (Fase 3) y Fase 4: Endpoints HTTP y estados finales

### 1. Resultado de prueba manual en local (aportado con capturas)
- Se comprobó manualmente una partida **1 contra 1 en dos pestañas locales** del navegador: ambas pestañas vieron sincronizados el mismo disparo, el submarino hundido y el cambio de turno.
- **Aclaración:** esta prueba se realizó únicamente en local (dos pestañas en el mismo equipo); **no se ha probado desde dos ordenadores distintos**.

### 2. Cambios implementados en Fase 4
- **Identificador de partida y estados finales (`server/src/fleetGame.ts`, `server/src/types.ts`):**
  - Cada partida creada (incluida cualquier revancha) genera un `gameId` único (`randomUUID()`) y una nueva distribución aleatoria de barcos.
  - Se añadieron los estados `playing`, `finished` y `cancelled`, la función `cancelFleetMatch`, y la revelación de barcos intactos del rival (`'ship'`) en `getPlayerGameView` únicamente cuando `status === 'finished'`.
  - Se implementaron `getPublicGameInfo` y `getPublicGameResult` para exponer los datos seguros por API sin revelar posiciones ocultas en partidas en curso.
- **Endpoints HTTP (`server/src/app.ts`, `server/src/index.ts`, `client/vite.config.ts`):**
  - `GET /api/games/:gameId` y `GET /api/games/:gameId/result` con respuesta `404` si el `gameId` no existe y proxy `/api` en Vite.
  - Almacenamiento en memoria (`gamesById`), documentando en `README.md` que reiniciar el servidor elimina los datos.
- **Cancelación, vuelta a la sala y revancha (`server/src/lobbyManager.ts`, `server/src/socketHandlers.ts`, `client/src/App.tsx`):**
  - `LobbyManager.returnToLobby` y evento `room:return-to-lobby` para que los jugadores conectados vuelvan a la sala tras una cancelación por desconexión o tras finalizar una partida para jugar una revancha.
  - En `client/src/App.tsx` se muestra el `gameId`, enlaces directos a los dos endpoints, ambos tableros revelados al terminar y botones para volver a la sala.

### 3. Pruebas y compilaciones ejecutadas
- `npm --prefix server test` (Vitest): **3 archivos de pruebas, 19 tests aprobados**:
  - `tests/lobbyManager.test.ts`: 8 tests.
  - `tests/fleetGame.test.ts`: 7 tests.
  - `tests/apiGames.test.ts`: 4 tests (404 en ambos endpoints, estado en curso sin posiciones ocultas y coincidencia de resultado API/pantalla al finalizar, cancelación por desconexión + vuelta a la sala, y `gameId` + flotas distintas en revancha).
- `npm --prefix server run build` (`tsc`): compilación sin errores.
- `npm --prefix client run build` (`tsc -b && vite build`): compilación sin errores.

### 4. Comprobaciones pendientes
- Prueba manual en navegador de los nuevos flujos de revancha, revelación final de tableros y consulta de `/api/games/:gameId` y `/api/games/:gameId/result`.
- Prueba en red desde dos ordenadores distintos (hasta ahora solo se ha probado en local).

---

## Fase final: Responsive, accesibilidad y cierre

### 1. Cambios implementados
- **Responsive ordenador y móvil (`client/src/styles.css`):**
  - Ajuste de `.grid-2` y `.boards-layout` con `minmax(min(100%, ...), 1fr)` y media query `@media (max-width: 640px)` para reducir márgenes, rellenos y tamaño de rejilla en pantallas estrechas sin desbordamiento horizontal.
- **Accesibilidad (`client/src/App.tsx`, `client/src/styles.css`):**
  - Foco visible de alto contraste (`:focus-visible`) en botones, enlaces, entradas y celdas del tablero.
  - Navegación con flechas del teclado (`ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`) dentro del tablero rival.
  - Símbolos además de colores en las casillas (`■` barco, `·` agua, `X` tocado, `#` hundido) y leyenda actualizada.
  - Etiquetas `aria-label` descriptivas en cada casilla y `aria-live="polite"` en el banner de turno/resultado.
- **Estados finales (`client/src/App.tsx`):**
  - En estado de cancelación también se conserva `lastGameId` para poder consultar `/api/games/:gameId/result` antes de volver a la sala.

### 2. Comprobaciones finales realizadas
- Se completó una partida hasta la victoria.
- Se comprobó la revancha y que al terminar se muestran los dos tableros revelados.
- Se consultaron los endpoints de la partida (`/api/games/:gameId`) y del resultado (`/api/games/:gameId/result`).
- Se probó con un compañero desde otro ordenador conectado a la **misma red WiFi** y la partida funcionó correctamente (prueba realizada dentro de la misma WiFi, no desde redes distintas).

### 3. Resumen final: qué está probado y qué sigue pendiente
- **Probado en tests automatizados (`npm --prefix server test`):** **3 archivos, 19 tests aprobados** (`lobbyManager.test.ts` 8, `fleetGame.test.ts` 7, `apiGames.test.ts` 4).
- **Compilación (`npm --prefix server run build` y `npm --prefix client run build`):** ambos compilan sin errores.
- **Probado manualmente en dos pestañas locales:** partida 1 contra 1 (mismo disparo visible, submarino hundido y cambio de turno).
- **Probado manualmente entre dos ordenadores en la misma WiFi:** partida completa hasta la victoria, revelación de ambos tableros al acabar, revancha y consulta de los endpoints de partida y resultado.
- **Pendiente de probar:**
  - Comprobación en un dispositivo móvil real.
  - Prueba desde redes distintas (fuera de la misma WiFi).
  - Prueba manual completa de 2 contra 2 con 4 jugadores reales.

---

## Mejora posterior: repetir turno tras un acierto

### Petición y decisión
- Se propuso que el jugador que acierta una casilla de barco pueda disparar de nuevo hasta fallar.
- Esta regla sustituye la alternancia obligatoria después de cada disparo: `TOCADO` y `HUNDIDO` mantienen al mismo jugador; `AGUA` pasa el turno al siguiente del orden establecido.
- En 2v2 se mantiene el orden base `A1 -> B1 -> A2 -> B2`; el jugador activo repite si acierta antes de avanzar.
- El modo contra robot se deja fuera de esta mejora para mantener un alcance pequeño.

### Cambios realizados con ayuda de ChatGPT (Codex)
- Se modificó `server/src/fleetGame.ts` para que solo los disparos `AGUA` avancen el índice del turno; los aciertos y hundimientos mantienen al jugador activo, salvo que la partida termine.
- Se actualizaron `server/tests/fleetGame.test.ts` y `server/tests/apiGames.test.ts` para reflejar la regla en las comprobaciones de 1v1, 2v2 y victoria.
- Se actualizó el texto de ayuda en `client/src/App.tsx`, además de `README.md` y `docs/guion-presentacion.md`.

### Verificación de esta mejora
- Se intentó ejecutar `npm --prefix server test`, pero Vitest no estaba instalado en la copia (`vitest: not found`).
- Se intentó `npm ci --prefix server --offline`, pero no pudo completarse porque faltaba en la caché el paquete `ws@8.23.2`. El ZIP no incluye `node_modules` y no se pudieron ejecutar las pruebas ni las compilaciones de esta mejora en este entorno.
- **Pendiente:** probar manualmente en navegador que el mismo jugador conserva el turno tras `TOCADO` y `HUNDIDO`, y que lo pasa tras `AGUA`.
- Las pruebas y comprobaciones manuales de fases anteriores se describen en sus apartados; no verifican esta nueva regla.

---

## Investigaciones personales del estudiante

> Espacios reservados para que el autor añada sus propias notas, búsquedas, pruebas manuales y aprendizajes.

- **Conceptos investigados por mi cuenta:**
  - *(Añadir aquí)*
- **Dudas resueltas o experimentos propios:**
  - *(Añadir aquí)*
- **Pruebas manuales realizadas en navegador:**
  - *(Añadir aquí)*

## Preparación de flotas y diseño naval

Se añadió una fase para colocar o generar los barcos antes de disparar.
El primer jugador de cada equipo decide y su compañero ve la flota.
El servidor valida las posiciones, confirma ambos equipos y solo envía al rival
las coordenadas de los barcos hundidos o revelados al finalizar.
Se añadió una vista previa y marcas distintas por tipo de barco.
La instalación de dependencias del servidor recibió un error HTTP 403 para
`ws@8.23.2`. Queda pendiente comprobar la nueva interfaz en el navegador.
Se comprobó directamente con Node la colocación manual y aleatoria, los límites
y solapamientos, los permisos, la privacidad, la doble confirmación y el turno extra.
