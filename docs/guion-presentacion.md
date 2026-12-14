# Guion de presentación — DAM Pool (Etapa 1)

## 1. Introducción del proyecto (30 s)
- **Qué es DAM Pool:** un juego web multijugador de billar arcade (1v1 o 2v2) donde cada equipo tiene 5 bolas y el servidor es la autoridad de turnos, física y resultado.
- **Stack elegido:** React + TypeScript + Vite en el cliente, Node.js + Express + Socket.IO en el servidor, y Canvas 2D para las siguientes etapas.

## 2. Enfoque por etapas (30 s)
- Explicar por qué se construye primero la base multijugador (conexión, salas y lobby) antes de añadir la mesa, las bolas y la física.
- Ventaja: validar desde el inicio la sincronización en tiempo real entre clientes y las reglas de sala en el servidor.

## 3. Demostración en vivo del lobby (1 min 30 s)
1. Arrancar servidor y cliente y abrir dos pestañas del navegador en `http://localhost:5173`.
2. Mostrar el indicador de estado **Conectado al servidor**.
3. En la pestaña 1, crear una sala con nombre y código.
4. En la pestaña 2, unirse usando el código de la sala.
5. Enseñar la distribución en **Equipo A** y **Equipo B** (máximo 2 por equipo), la etiqueta de **Anfitrión** y el estado **Preparado / Esperando**.
6. Comprobar que el botón **Iniciar partida** no se habilita hasta que todos estén preparados y los equipos equilibrados (1v1 o 2v2).
7. Marcar ambos como preparados e iniciar la partida.
8. Mostrar qué ocurre si alguien intenta unirse con la partida iniciada (bloqueado) o si alguien se desconecta en partida (cancelada).

## 4. Calidad y pruebas automatizadas (30 s)
- Mostrar `server/tests/lobbyManager.test.ts` y ejecutar `npm test`.
- Explicar brevemente que la lógica del lobby está separada en `LobbyManager` para poder probarla de forma aislada.

## 5. Próximos pasos (15 s)
- Etapa 2: dibujar la mesa y las bolas en Canvas 2D con posiciones iniciales válidas.
- Etapa 3: física autoritativa en el servidor y alternancia de turnos tras cada tiro.
