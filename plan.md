# Plan: app para aprender a tocar el piano

## 1. Visión

Una app web para tablets y teléfonos que se apoya en el atril del piano, muestra qué tocar, **escucha lo que tocas** y responde al momento: nota correcta, incorrecta o a destiempo.

**Usuario inicial (supuesto):** principiante, hispanohablante, con un piano acústico o teclado propio.

**Principios**

- **Primero tablet y teléfono.** Se diseña para tablet horizontal y luego se adapta a teléfono. El escritorio funciona, pero no es prioridad.
- **Manos en el piano, no en la pantalla.** Durante la práctica casi no hay que tocar el dispositivo.
- **Ante la duda, no castigar.** Marcar como error una nota bien tocada frustra más que dejar pasar un fallo.
- **El audio no sale del dispositivo.** Se analiza localmente y no se graba.

## 2. Alcance del MVP

**Incluye**

- Escuchar por micrófono notas sueltas (una a la vez).
- Entrada MIDI donde el navegador la soporte.
- Teclado en pantalla, para probar sin piano.
- Modo espera: la canción no avanza hasta que tocas la nota correcta.
- Notas que caen sobre un teclado, con nombres Do-Re-Mi o C-D-E.
- Unas 10 lecciones y 5 canciones de dominio público.
- Progreso guardado en el dispositivo.
- Instalable como PWA y usable sin conexión.

**Queda para después:** acordes por micrófono, partitura, modo ritmo, cuentas y sincronización, importar canciones, pagos y tiendas de apps.

## 3. El reto principal: escuchar las notas

Es la parte con más riesgo, por eso se prueba **antes** de construir el resto.

### Fuentes de entrada

| Fuente | Ventaja | Límite |
|---|---|---|
| Micrófono | Sirve con cualquier piano | Ruido, resonancia, acordes difíciles |
| MIDI (USB/Bluetooth) | Casi exacto, incluye acordes e intensidad | Necesita teclado digital; Safari en iPhone/iPad no soporta Web MIDI |
| Teclado en pantalla | Siempre disponible | No enseña técnica real |

Las tres emiten el mismo evento, así que el resto de la app no sabe de dónde viene la nota:

```ts
type NoteEvent = {
  type: 'on' | 'off'
  midi: number        // 60 = Do central
  time: number        // segundos, en el reloj de AudioContext
  velocity?: number   // 0..1
  confidence: number  // 0..1; MIDI y pantalla siempre 1
  source: 'mic' | 'midi' | 'screen'
}
```

### Cómo funciona el micrófono

1. `getUserMedia` pidiendo desactivar `echoCancellation`, `noiseSuppression` y `autoGainControl`, que están pensados para voz y deforman el piano. El navegador puede ignorarlo, así que se comprueba con `getSettings()`.
2. `AudioWorklet` captura el audio fuera del hilo principal.
3. Detección de ataque, para distinguir una nota repetida de una que sigue sonando.
4. Detección de tono: algoritmo McLeod o YIN.
5. Filtros de volumen, confianza y estabilidad antes de emitir el evento.

**Ventaja clave:** la app ya sabe qué nota espera. Comprobar "¿sonó un Sol?" es más fácil que transcribir cualquier sonido. Esto será la base para los acordes.

### Evolución

1. **Notas sueltas** con McLeod/YIN (MVP).
2. **Acordes esperados:** comprobar en el espectro la energía de cada nota esperada y sus armónicos.
3. **Polifonía con un modelo** (por ejemplo, Basic Pitch de Spotify), solo si lo anterior no alcanza. Hay que medir su latencia en dispositivos reales.

### Problemas conocidos

- **Errores de octava**, por los armónicos: usar la nota esperada para desambiguar.
- **Notas graves:** necesitan ventanas de análisis más largas, o sea, más latencia. Las primeras lecciones van en el registro medio.
- **La app se escucha a sí misma:** en modo espera no suena la nota objetivo mientras se escucha; para acompañamiento, recomendar audífonos.
- **Piano desafinado:** calibración inicial que mide la desviación respecto a La = 440 Hz.
- **Latencia variable:** calibración por dispositivo, necesaria para el modo ritmo.

## 4. Restricciones de tablets y teléfonos

- El micrófono exige **HTTPS**, también al probar desde la tablet en la red local.
- El audio solo arranca tras un toque del usuario: hará falta un botón "Empezar".
- En iOS todos los navegadores han usado históricamente el motor de Safari: hay que probar en un iPhone/iPad real.
- Safari puede borrar datos locales de sitios que no se usan: recomendar instalar la app y ofrecer exportar el progreso.
- No se puede forzar la orientación en iOS: mostrar un aviso de "gira el dispositivo".
- Usar Wake Lock para que la pantalla no se apague al practicar.
- Al recibir una llamada o cambiar de app, el audio se interrumpe: pausar y ofrecer reanudar.
- En un teléfono no caben 88 teclas legibles: mostrar solo el rango de la canción.

## 5. Experiencia

**Primera vez:** elegir fuente de entrada → explicar por qué se pide el micrófono → tocar Do central para calibrar → primera lección.

**Pantallas**

1. **Inicio:** continuar donde quedaste, racha y camino de lecciones.
2. **Práctica:** notas que caen, teclado, respuesta visual, pausa, velocidad y repetir sección.
3. **Resultado:** precisión, notas difíciles y siguiente paso.
4. **Canciones:** por dificultad.
5. **Ajustes:** entrada, calibración, nombres de notas y teclado en pantalla.

**Respuesta visual:** correcto e incorrecto se distinguen por color **y** por forma o icono, para personas con daltonismo. Botones de al menos 48 px y textos legibles a distancia de atril.

### Teclado en pantalla: opciones

- **Tocable:** se ve y se puede tocar; para practicar sin piano.
- **Solo guía:** se ve y marca qué tecla tocar, pero ignora los toques. Por defecto al usar micrófono o MIDI.
- **Oculto:** no se ve, y las notas que caen ocupan todo el espacio.

Se cambia en Ajustes o desde la pausa, y la app recuerda la elección. Al ocultarlo, las notas que caen mantienen su nombre visible para saber cuál tocar.

### Modos de práctica

- **Espera** (MVP): avanza al acertar.
- **Ritmo:** la canción avanza sola y se evalúa el tiempo.
- **Manos separadas:** tocas una y la app toca la otra.
- **Bucle:** repite los compases difíciles, más lento.

## 6. Contenido inicial

| Lección | Tema |
|---|---|
| 1 | Postura, y encontrar el Do central |
| 2 | Do, Re, Mi con la mano derecha |
| 3 | Fa y Sol: posición de cinco dedos |
| 4 | Pulso y duración: negras y blancas |
| 5 | Primera melodía completa |
| 6 | Mano izquierda: posición de cinco dedos |
| 7 | Melodía con la mano izquierda |
| 8 | Alternar las manos |
| 9 | Teclas negras: sostenidos y bemoles |
| 10 | Repaso y canción final |

La postura y la digitación se enseñan, pero la app no puede verificarlas escuchando.

**Canciones candidatas:** Himno de la alegría, Estrellita, Martinillo, Mary Had a Little Lamb y Jingle Bells. Confirmar que cada melodía y arreglo sean de dominio público, y crear arreglos propios.

### Formato de canción

JSON propio y sencillo; más adelante, un conversor desde MIDI o MusicXML.

```json
{
  "id": "himno-alegria",
  "title": "Himno de la alegría",
  "bpm": 80,
  "timeSignature": [4, 4],
  "notes": [
    { "midi": 64, "beat": 0, "duration": 1, "hand": "R", "finger": 3 }
  ]
}
```

## 7. Tecnología propuesta

**Lo construido difiere en parte:** se hizo con TypeScript sin React, Zustand ni Dexie, porque la interfaz son pocas pantallas y un canvas. El piano se sintetiza en vez de usar muestras, el progreso va en `localStorage` (y en la cuenta, dentro del artefacto) y el service worker es propio.

| Área | Elección | Motivo |
|---|---|---|
| Base | React + TypeScript + Vite | Conocido, rápido, con mucho soporte |
| Notas que caen | Canvas 2D | Fluido sin redibujar React en cada cuadro |
| Audio | Web Audio + AudioWorklet | Baja latencia, nativo |
| Tono | `pitchy` (McLeod) para empezar | Pequeña; reemplazable |
| Sonido de piano | Muestras con licencia libre | Verificar licencia y peso |
| Estado | Zustand | Simple |
| Datos locales | IndexedDB con Dexie | Funciona sin conexión |
| PWA | `vite-plugin-pwa` | Instalación y caché |
| Pruebas | Vitest + Playwright | Lógica e interfaz |
| Hosting | Cualquier hosting estático con HTTPS | El MVP no necesita servidor |

### Estructura

```text
src/
  input/      micrófono, MIDI y teclado en pantalla -> NoteEvent
  audio/      AudioContext, worklets, reproducción
  engine/     compara notas esperadas y tocadas; sin interfaz
  render/     canvas: notas y teclado
  features/   inicio, práctica, resultados, ajustes
  content/    lecciones y canciones (JSON)
  storage/    progreso y ajustes
tests/
  fixtures/   grabaciones de piano con sus notas anotadas
```

El motor (`engine/`) no depende de la interfaz ni del audio, así que puede probarse solo con eventos simulados.

## 8. Fases

### Fase 0: prueba del micrófono

- [x] Página mínima que muestre la nota detectada, su confianza y la latencia.
- [ ] Probar en al menos un Android y un iPhone/iPad, con piano real.
- [ ] Grabar un conjunto de muestras anotadas para pruebas automáticas.

**Para continuar:** entre Do3 y Do6, en una habitación tranquila, al menos 95 % de notas sueltas correctas y respuesta típica menor a 150 ms. Son metas iniciales, a ajustar con los datos. Si no se alcanzan, probar otro algoritmo antes de seguir.

### Fase 1: una canción jugable

- [x] Proyecto base y despliegue con HTTPS (artefacto de Claude).
- [x] `NoteEvent` con micrófono y teclado en pantalla.
- [x] Motor en modo espera, con pruebas.
- [x] Notas que caen y respuesta visual.

**Lista cuando:** se puede completar una canción en una tablet usando un piano real.

### Fase 2: MVP

- [x] Primera vez, permisos y calibración.
- [x] 10 lecciones y 5 canciones.
- [x] Resultados y progreso guardado.
- [x] Entrada MIDI.
- [x] PWA sin conexión, Wake Lock y manejo de interrupciones.
- [x] Adaptación a teléfono.

**Lista cuando:** 3 a 5 principiantes completan la primera lección sin ayuda.

### Fase 3: ritmo y acordes

- [x] Calibración de latencia, metrónomo y modo ritmo.
- [ ] Acordes de 2 y 3 notas por micrófono.
- [x] Bucles: repetir un tramo de compases.
- [ ] Manos separadas.

### Fase 4: crecimiento

- [ ] Partitura (evaluar VexFlow u OpenSheetMusicDisplay).
- [ ] Importar MIDI o MusicXML.
- [ ] Cuentas y sincronización.
- [ ] Práctica adaptada a las notas que más fallas.
- [ ] Evaluar empaquetar con Capacitor, que también permitiría MIDI en iOS mediante código nativo.

## 9. Riesgos

| Riesgo | Mitigación |
|---|---|
| El micrófono falla en algunos dispositivos | Fase 0, calibración y alternativas MIDI/pantalla |
| Correcciones injustas | Umbrales tolerantes y botón "sí la toqué" |
| Diferencias en iOS | Probar en dispositivo real en cada fase |
| Derechos de autor | Solo dominio público y arreglos propios |
| El proyecto crece demasiado | No pasar de fase sin cumplir su criterio |

## 10. Decisiones pendientes

1. ¿Qué piano y qué dispositivos hay para probar? Define la Fase 0.
2. ¿Público infantil, adulto o ambos? Cambia el diseño, y con niños también la privacidad.
3. ¿Proyecto personal o producto comercial? Afecta a cuentas, pagos y licencias.
4. ¿Do-Re-Mi o C-D-E por defecto? Propuesta: Do-Re-Mi.
5. ¿Nombre de la app?

## 11. Siguiente paso

El MVP está construido, pero solo se ha probado con sonido sintetizado. Falta tocarlo con un piano real en una tablet y un teléfono (prueba de 37 notas, en `README.md`) y verlo usar a 3 a 5 principiantes.
