# Proceso de desarrollo con IA — DAM Pool

Este documento registra únicamente las acciones, decisiones y pruebas que se han ejecutado realmente en la Etapa 1 del proyecto.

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

## Investigaciones personales del estudiante

> Espacios reservados para que el autor añada sus propias notas, búsquedas, pruebas manuales y aprendizajes.

- **Conceptos investigados por mi cuenta:**
  - *(Añadir aquí)*
- **Dudas resueltas o experimentos propios:**
  - *(Añadir aquí)*
- **Pruebas manuales realizadas en navegador:**
  - *(Añadir aquí)*
