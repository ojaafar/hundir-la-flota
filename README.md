# Hundir la Flota

Juego web multijugador por equipos creado para el DevChallenge3. Dos o cuatro jugadores pueden reunirse en una sala y jugar una partida de Hundir la Flota desde sus navegadores.

## Funciones

- Partidas de **1 contra 1** o **2 contra 2**, con salas y códigos para que se unan los jugadores.
- Lobby con equipos, anfitrión y confirmación de disponibilidad antes de empezar.
- Tableros de **10 × 10** y una flota por equipo: portaaviones (5 casillas), acorazado (4), crucero (3), submarino (3) y destructor (2).
- Preparación de flotas con colocación manual o aleatoria. El servidor valida que los barcos estén dentro del tablero y no se solapen.
- Comunicación en tiempo real con Socket.IO. El servidor controla los turnos, valida los disparos y mantiene oculta la flota rival durante la partida.
- Si un disparo toca o hunde un barco, el mismo jugador conserva el turno. Si cae en agua, el turno pasa al siguiente jugador.
- Al finalizar se muestra el equipo ganador y se revelan los tableros. Los jugadores pueden volver a la sala para una revancha.
- Endpoints HTTP para consultar el estado y el resultado de cada partida.
- Interfaz adaptable a pantallas pequeñas, con foco visible, símbolos además de colores y navegación por teclado en el tablero.

## Tecnologías

- **Cliente:** React, TypeScript y Vite.
- **Servidor:** Node.js, TypeScript y Express.
- **Comunicación en tiempo real:** Socket.IO.
- **Pruebas automatizadas:** Vitest.
- **Control de versiones:** Git.

## Requisitos

- Node.js y npm instalados.
- Una terminal abierta en la carpeta raíz del proyecto, donde está este `README.md` y el `package.json` principal.

## Instalación y ejecución local

Desde la carpeta raíz del proyecto, instala las dependencias:

```bash
npm ci --prefix server
npm ci --prefix client
```

Abre dos terminales, ambas en la carpeta raíz. En la primera inicia el servidor:

```bash
npm run dev:server
```

En la segunda inicia el cliente:

```bash
npm run dev:client
```

Abre <http://localhost:5173> en dos o cuatro pestañas del navegador para probar una partida local. Un jugador crea la sala y comparte su código; los demás se unen con ese código. Para iniciar, los equipos deben estar equilibrados y todos los jugadores deben estar preparados.

### Jugar desde otro ordenador en la misma red Wi-Fi

1. Deja el servidor y el cliente funcionando en el ordenador anfitrión.
2. En ese ordenador, abre PowerShell y ejecuta `ipconfig`. Anota la dirección IPv4.
3. En el otro ordenador, conectado a la misma Wi-Fi, abre `http://DIRECCION-IP:5173` en el navegador; por ejemplo, `http://192.168.1.35:5173`.
4. Si no carga, revisa que el firewall del anfitrión permita las conexiones necesarias.

## Cómo se juega

1. Un jugador crea una sala y los demás se unen con el código.
2. Los jugadores eligen equipo y marcan que están preparados. El anfitrión inicia una partida 1 contra 1 o 2 contra 2.
3. El primer jugador de cada equipo prepara la flota de su equipo. Puede colocar cada barco manualmente eligiendo barco y orientación y seleccionando una casilla, o pedir que se coloque al azar. Después confirma la flota.
4. Cuando ambos equipos confirman, empieza la partida. En su turno, el jugador activo dispara a una casilla del tablero rival.
5. Un acierto permite repetir turno; un disparo al agua lo pasa al siguiente jugador. Gana el equipo que hunde todos los barcos del rival.
6. Al terminar, se muestran el resultado y los tableros revelados. Se puede volver a la sala para jugar otra partida.

## Endpoints HTTP

El servidor ofrece estos endpoints. Sustituye `GAME_ID` por el identificador que muestra la partida:

- `GET /api/games/GAME_ID`: devuelve el estado, los participantes, los equipos, el turno activo y los barcos que quedan. No revela la posición de barcos rivales intactos mientras la partida está en curso.
- `GET /api/games/GAME_ID/result`: devuelve el estado y, si la partida ha terminado, el equipo ganador y sus jugadores. También informa si se canceló.

Los estados de una partida son `placing`, `playing`, `finished` y `cancelled`. Ambos endpoints devuelven `404` si el identificador no existe.

Las partidas se guardan en memoria en el servidor. Si se reinicia el servidor, desaparecen las salas y el historial de partidas.

## Pruebas y compilación

Desde la carpeta raíz:

```bash
npm test
npm run build
```

La primera orden ejecuta las pruebas automatizadas del servidor; la segunda compila servidor y cliente.

## Comprobación manual

Se comprobó en el navegador la colocación manual y aleatoria de los barcos, la confirmación de las dos flotas, la repetición del turno después de un acierto, el cambio de turno después de un disparo al agua, el final de partida y la revancha.

