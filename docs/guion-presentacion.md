# Guion de presentación — Hundir la Flota (Fases 1 y 2)

## 1. Introducción del proyecto (30 s)
- **Qué es:** un juego web multijugador de **Hundir la Flota** por equipos (1v1 o 2v2) donde el servidor genera las flotas y controla qué información recibe cada jugador.
- **Stack:** React + TypeScript + Vite en el cliente, Node.js + Express + Socket.IO en el servidor.

## 2. Reutilización del lobby (Fase 1) (45 s)
- Mostrar que la conexión Socket.IO, creación/unión por código, equipos A y B (máx. 2 por equipo), anfitrión, estado de preparación y cancelación por desconexión se han reutilizado directamente.

## 3. Flotas en el servidor y filtrado de seguridad (Fase 2) (1 min)
1. Al pulsar **Iniciar partida**, el servidor genera dos flotas válidas de 5 barcos (5, 4, 3, 3, 2) en tableros 10x10 sin solapamientos.
2. En `socketHandlers.ts`, cada jugador recibe por su socket privado (`io.to(player.id)`) una vista filtrada (`getPlayerGameView`):
   - **Tu flota:** muestra tus 5 barcos.
   - **Flota rival:** todas las casillas llegan como `unknown`; nunca se envían las coordenadas ocultas del rival.

## 4. Pruebas automatizadas y próximos pasos (30 s)
- Ejecutar `npm test` para mostrar los 11 tests aprobados (8 del lobby + 3 de generación de flotas y filtrado).
- Próxima fase: disparos por coordenadas, turnos en 1v1 y 2v2, y detección de victoria.
