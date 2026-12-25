# Teclas: app para aprender piano

Muestra qué tocar con notas que caen, escucha lo que tocas y espera a que aciertes. Incluye 10 lecciones, 5 canciones, modo ritmo y repetición de compases. Se toca con micrófono, teclado MIDI o el teclado en pantalla. El plan y lo pendiente están en [plan.md](plan.md).

## Abrir la app

```bash
npm install
npm run dev
```

- En este ordenador: `https://localhost:5173`
- En la tablet o el teléfono, conectado a la misma red wifi: la dirección `Network` que muestra la terminal. Tiene que empezar por `https://`.

El navegador avisará de que el certificado no es de confianza. Es normal: es un certificado local. Elige continuar.

## Comandos

- `npm test`: detector de notas, motor, contenido y progreso.
- `npm run build`: versión web instalable, en `dist/`. Sirve en cualquier hosting estático con HTTPS.
- `npm run build:artifact`: una sola página para publicar como artefacto de Claude, en `dist-artifact/`. Ahí no hay MIDI ni instalación sin conexión.

## Prueba del micrófono con un piano real

En `/prueba-microfono.html`:

1. Enciende el micrófono y toca algunas notas para comprobar que las reconoce.
2. Sin usar el pedal, haz la prueba de 37 notas (de Do3 a Do6).
3. Si te equivocas de tecla, pulsa "Me equivoqué yo" para que no cuente como fallo del detector.

Para guardar la grabación, marca la casilla antes de empezar y descarga los dos archivos al final. Al copiarlos a `tests/fixtures/` con el mismo nombre, `npm test` los comprobará automáticamente.
