# Guion de presentación — Hundir la Flota (Proyecto completo en memoria)

## 1. Introducción (30 s)
- **Qué es:** juego web multijugador de **Hundir la Flota** por equipos (1v1 o 2v2) con React + TypeScript + Vite en el cliente y Node.js + Express + Socket.IO en el servidor.
- **Arquitectura:** servidor autoritativo en memoria (reiniciar el servidor borra las salas y partidas).

## 2. Lobby y preparación (45 s)
- Crear y unirse a salas por nombre y código.
- Equipos A y B (máx. 2 por equipo), anfitrión, estado de preparación e inicio solo con 2 o 4 jugadores equilibrados y todos listos.
- Bloqueo de entrada en partida iniciada y reasignación de anfitrión en espera.

## 3. Partida en tiempo real y seguridad (1 min 15 s)
- Al iniciar, el servidor genera un `gameId` único y 5 barcos por equipo (5, 4, 3, 3, 2) en `10x10`.
- Cada jugador recibe su vista filtrada por Socket.IO: ve su flota y el tablero rival oculto (`unknown`).
- Regla actual: el servidor decide el turno por `socket.id`; al hacer agua pasa al siguiente jugador y, al tocar o hundir, el mismo jugador puede repetir. La prueba manual en dos ordenadores se realizó antes de esta mejora, así que hay que volver a comprobarla en navegador antes de presentarla como verificada. Al terminar se revelan ambos tableros y se habilita la revancha con un nuevo `gameId`.
- Si alguien se desconecta en partida, se cancela y los demás pueden volver a la sala.

## 4. Endpoints HTTP, accesibilidad y pruebas (45 s)
- Mostrar `GET /api/games/:gameId` (sin revelar posiciones ocultas en curso) y `GET /api/games/:gameId/result` (y `404` con ID inexistente).
- Destacar accesibilidad (navegación por flechas, foco visible, símbolos `■ · X #` y diseño adaptable a móvil).
- Ejecutar `npm test` y mostrar el resultado real después del cambio de turno extra. La versión anterior tenía 19 tests aprobados en Vitest. Explicar que se probó manualmente el 1v1 entre dos ordenadores de la misma WiFi; queda pendiente la prueba manual 2v2 con cuatro personas y en un móvil real.

## Preparación de flotas

Mostrar un equipo colocando a mano y el otro con **Colocar al azar**.
Confirmar ambos y explicar que el servidor comprueba los solapamientos
y mantiene oculta la flota rival. Señalar las letras C y S para distinguir
el crucero del submarino.
