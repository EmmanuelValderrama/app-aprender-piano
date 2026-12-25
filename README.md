# App para aprender piano

El plan completo está en [plan.md](plan.md). Ahora mismo: **Fase 0, prueba del micrófono**.

## Abrir la página

```bash
npm install
npm run dev
```

- En este ordenador: `https://localhost:5173`
- En la tablet o el teléfono, conectado a la misma red wifi: la dirección `Network` que muestra la terminal. Tiene que empezar por `https://`.

El navegador avisará de que el certificado no es de confianza. Es normal: es un certificado local. Elige continuar.

## Hacer la prueba

1. Enciende el micrófono y toca algunas notas para comprobar que las reconoce.
2. Sin usar el pedal, haz la prueba de 37 notas (de Do3 a Do6).
3. Si te equivocas de tecla, pulsa "Me equivoqué yo" para que no cuente como fallo del detector.

Para guardar la grabación, marca la casilla antes de empezar y descarga los dos archivos al final. Al copiarlos a `tests/fixtures/` con el mismo nombre, `npm test` los comprobará automáticamente.
