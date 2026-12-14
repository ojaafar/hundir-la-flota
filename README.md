# DAM Pool

Juego web multijugador de billar arcade desarrollado por etapas con React, TypeScript, Vite, Node.js, Express y Socket.IO.

## Arquitectura del proyecto

El proyecto está dividido en dos aplicaciones dentro del mismo repositorio:

- `client/`: aplicación web con React, TypeScript y Vite. Gestiona la conexión por Socket.IO y la interfaz del lobby (crear sala, unirse, elegir equipo, marcar preparación, iniciar partida y ver estados de partida iniciada o cancelada).
- `server/`: servidor Node.js con Express y Socket.IO en TypeScript. Mantiene la autoridad sobre las salas y las reglas del lobby en `LobbyManager`.
- `docs/`: documentación del proceso con IA y guion de presentación.

## Etapas propuestas

1. **Etapa 1 (actual): Conexión, salas y lobby**
   - Crear y unirse a salas con nombre y código.
   - Equipos A y B (máximo 2 jugadores por equipo).
   - Mostrar jugadores, equipo, anfitrión y estado de preparación.
   - Iniciar solo con 2 o 4 jugadores, equipos equilibrados y todos preparados.
   - Bloquear la entrada de jugadores cuando la partida ha comenzado.
   - Reasignar anfitrión si sale durante la espera y cancelar la partida si alguien se desconecta en juego.
2. **Etapa 2: Mesa, bolas y renderizado en Canvas 2D**
   - Dibujo de la mesa, troneras, taco y las 5 bolas por equipo más la bola blanca.
   - Generación de posiciones iniciales válidas en el servidor.
3. **Etapa 3: Física autoritativa en el servidor y turnos**
   - Cálculo de colisiones, rozamiento y bolas embocadas en el servidor.
   - Alternancia de turnos tras cada tiro (también al meter bola) y condición de victoria al meter las 5 bolas del equipo.
4. **Etapa 4: Pulido arcade, pruebas de integración y cierre**
   - Indicadores de turno, marcador, fin de partida y revancha.

## Requisitos

- Node.js (probado con v24.13.0) y npm.

## Instalación

```bash
npm --prefix server install
npm --prefix client install
```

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

Abre `http://localhost:5173` en tu navegador.

## Cómo probar una sala con dos pestañas del navegador

1. Abre `http://localhost:5173` en una pestaña, escribe tu nombre (por ejemplo, `Ana`) y pulsa **Crear sala** (puedes escribir un código como `MESA1` o dejarlo vacío para generar uno).
2. Abre `http://localhost:5173` en una segunda pestaña, escribe otro nombre (por ejemplo, `Luis`), introduce el código de la sala y pulsa **Unirse a sala**.
3. Verás que `Ana` aparece en el **Equipo A** como **Anfitrión** y `Luis` en el **Equipo B**.
4. En ambas pestañas pulsa **Marcar como preparado**.
5. En la pestaña del anfitrión (`Ana`), pulsa **Iniciar partida**. Ambas pestañas pasarán a la pantalla de partida iniciada.
6. Para probar la cancelación por desconexión, cierra una pestaña o pulsa **Abandonar partida**: la otra pestaña mostrará que la partida ha sido cancelada.

## Pruebas automatizadas

```bash
npm test
```
