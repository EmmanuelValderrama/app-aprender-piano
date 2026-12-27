import { click, pianoOff, pianoOn, prepare, silence, unlockAudio } from '../audio/piano'
import { type Result, RhythmSession, starsFor, type Verdict, WaitSession } from '../engine/session'
import { barCount, type Mode, notesInBars, type Song, type SongNote } from '../engine/song'
import { type LiveInput, midiSupported, now, openInput } from '../input/input'
import { label, octave } from '../input/notes'
import type { NoteEvent } from '../input/types'
import type { KidSticker } from '../content/kids'
import { Stage } from '../render/stage'
import { type KeyboardView, recordScore, saveSettings, settings } from '../storage/store'
import { mascotSvg, stickerSvg } from './mascot'
import { escapeHtml, icon, outOfRangeNotice, pianoMiniMapSvg, stars } from './ui'
import { hasSpanishVoice, isSpeaking, onVoicesChange, setMicActiveForVoice, speakSpanish, stopSpeech } from './voice'

type Options = {
  id: string
  title: string
  exercises: Song[]
  exitHash: string
  next?: { hash: string; title: string }
  sticker?: KidSticker
  kidPrompt?: string
}

type State = 'ready' | 'opening' | 'playing' | 'demo' | 'paused' | 'result'

const COMPUTER_KEYS = 'awsedftgyhujkolpñ'
const SPEEDS = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2]

/** Monta la pantalla de práctica y devuelve la función que la desmonta. */
export function mountPractice(root: HTMLElement, { id, title, exercises, exitHash, next, sticker, kidPrompt }: Options) {
  const kid = settings.kidMode
  root.innerHTML = `
    <div class="practice">
      <header>
        <a class="round" href="${exitHash}" aria-label="Salir">${icon('back')}</a>
        <p id="say" aria-live="polite"></p>
        <span id="mic" class="mic" hidden><i></i></span>
        <button id="forgive" hidden>Sí la toqué</button>
        <button id="pause" class="round" aria-label="Pausa">${icon('pause')}</button>
      </header>
      <div class="bar"><i id="progress"></i></div>
      <div id="practice-minimap" class="practice-minimap"></div>
      <div class="stage"><canvas id="canvas" aria-label="Notas que caen y teclado"></canvas>
        <div id="panel" class="panel" role="dialog" aria-label="Opciones de práctica"></div>
      </div>
    </div>`
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T
  const canvas = $<HTMLCanvasElement>('#canvas')
  const panel = $('#panel')
  const say = $('#say')
  const miniMap = $('#practice-minimap')
  let lastRangeKey = ''
  const renderMiniMap = (range: readonly [number, number]) => {
    const key = `${range[0]}-${range[1]}-${settings.pianoSize}-${settings.naming}-${settings.keyboard}-${kid}`
    if (key === lastRangeKey) return
    lastRangeKey = key
    miniMap.innerHTML = pianoMiniMapSvg(range, settings.pianoSize, settings.naming, true, kid)
  }
  const stage = new Stage(canvas, (range) => renderMiniMap(range))
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches

  let destroyed = false
  let state: State = 'ready'
  let index = 0
  let song = exercises[0]
  let mode: Mode = song.mode ?? 'espera'
  let bars: [number, number] = [1, barCount(song)]
  let notes: SongNote[] = song.notes
  let session: WaitSession | RhythmSession = new WaitSession(notes)
  let beat = 0
  let lastFrame = now()
  let lastBeat = -Infinity
  let input: LiveInput | null = null
  let error = ''
  let ignoreUntil = 0
  let demoPlayed = new Set<SongNote>()
  let wakeLock: WakeLockSentinel | null = null
  let frame = 0
  let base = 60
  let flashes = new Map<number, { kind: 'ok' | 'wrong'; until: number }>()
  const held = new Map<number, number>() // tecla sonando -> cuántas fuentes la mantienen
  const pointers = new Map<number, number | null>()
  const accuracies: number[] = []

  const rate = () => (song.bpm / 60) * settings.speed
  const wholeSong = () => bars[0] === 1 && bars[1] === barCount(song)
  const touchable = () => settings.keyboard === 'touch'
  const showKeyboard = () => settings.keyboard !== 'hidden'
  const name = (note: SongNote) => label(note.midi, settings.naming, note.flat)
  const maxChordSize = (list: readonly SongNote[]) => {
    const counts = new Map<number, number>()
    let max = 0
    for (const n of list) {
      const next = (counts.get(n.beat) ?? 0) + 1
      counts.set(n.beat, next)
      if (next > max) max = next
    }
    return max
  }

  function syncExpected(resetStep = false) {
    input?.expect?.(
      session.expected.map((n) => n.midi),
      { stepSize: session.stepSize, resetStep },
    )
  }

  function load(i: number) {
    index = i
    song = exercises[i]
    mode = song.mode ?? 'espera'
    bars = [1, barCount(song)]
    reset()
  }

  function reset() {
    notes = wholeSong() ? song.notes : notesInBars(song, ...bars)
    session = mode === 'espera' ? new WaitSession(notes, song.strictOctave) : new RhythmSession(notes)
    beat = (notes[0]?.beat ?? 0) - (mode === 'ritmo' ? song.timeSignature[0] : 1)
    if (mode === 'ritmo') beat = (bars[0] - 1) * song.timeSignature[0] - song.timeSignature[0]
    lastBeat = beat - 0.001
    flashes.clear()
    stage.setNotes(song.notes)
    renderMiniMap(stage.range)
    syncExpected(true)
  }

  async function play() {
    if (state === 'opening') return
    unlockAudio()
    prepare(song.notes.map((n) => n.midi))
    error = ''
    if (input?.source !== settings.source) {
      state = 'opening'
      renderPanel()
      input?.close()
      input = null
      try {
        const opened = await openInput(settings.source, settings.a4, onNote, onLost)
        if (destroyed) return opened.close()
        input = opened
      } catch (problem) {
        if (destroyed) return
        error = (problem as Error).message
        state = 'ready'
        renderPanel()
        return
      }
    }
    if (session.done) reset()
    // Al reanudar en ritmo se retrocede un compás para volver a entrar.
    if (state !== 'demo' && mode === 'ritmo' && session.progress > 0) beat = Math.floor(beat) - 2
    lastBeat = beat - 0.001
    syncExpected(true)
    setState('playing')
    announce()
    void keepAwake()
  }

  function demo() {
    unlockAudio()
    prepare(song.notes.map((n) => n.midi))
    reset()
    demoPlayed = new Set()
    beat = notes[0].beat - 1
    setState('demo')
    say.textContent = 'Escucha y mira las teclas'
  }

  function setState(value: State) {
    state = value
    lastFrame = now()
    const micListening = value === 'playing' && input?.source === 'mic'
    setMicActiveForVoice(micListening)
    if (value !== 'playing') void wakeLock?.release().catch(() => {})
    if (value !== 'playing' && value !== 'demo') {
      silence()
      held.clear()
      pointers.clear()
    }
    renderPanel()
  }

  function pause(message = '') {
    if (state !== 'playing' && state !== 'demo') return
    if (state === 'demo') {
      reset()
      ignoreUntil = now() + 0.5
    }
    error = message
    setState(session.progress > 0 ? 'paused' : 'ready')
  }

  function onLost(message: string) {
    input?.close()
    input = null
    if (state === 'playing') pause(`${message} Pulsa el botón para continuar.`)
  }

  async function keepAwake() {
    try {
      wakeLock = (await navigator.wakeLock?.request('screen')) ?? null
    } catch {
      // La pantalla puede apagarse, pero la práctica funciona igual.
    }
  }

  function onNote(event: NoteEvent) {
    if (event.source !== 'mic') {
      if (event.type === 'off') {
        const count = (held.get(event.midi) ?? 1) - 1
        if (count > 0) held.set(event.midi, count)
        else {
          held.delete(event.midi)
          if (event.source === 'screen') pianoOff(event.midi)
        }
        return
      }
      held.set(event.midi, (held.get(event.midi) ?? 0) + 1)
      // Un teclado digital ya suena por sí mismo.
      if (event.source === 'screen') pianoOn(event.midi)
    }
    if (event.type === 'off' || state !== 'playing' || event.time < ignoreUntil) return

    const prevStep = session.stepIndex
    let verdict: Verdict
    if (session instanceof WaitSession) {
      verdict = session.play(event)
    } else {
      // `beat` es del último dibujo; se lleva al instante del ataque.
      const played = beat + (event.time - lastFrame - settings.latency) * rate()
      if (played < notes[0].beat - 0.6) return
      verdict = session.play(event, played, rate())
    }
    if (verdict.kind === 'ignored') return
    if (verdict.kind === 'hint') {
      announce(verdict)
      return
    }
    if (verdict.note && verdict.kind !== 'wrong') {
      const moved = session.stepIndex !== prevStep
      if (!moved) input?.markAccepted?.(verdict.note.midi)
      syncExpected(moved)
    }
    flashes.set(verdict.note && verdict.kind !== 'wrong' ? verdict.note.midi : event.midi, {
      kind: verdict.kind === 'wrong' ? 'wrong' : 'ok',
      until: now() + 0.45,
    })
    announce(verdict)
    if (session.done) finish()
  }

  function announce(verdict?: Verdict) {
    const target = session.expected[0]
    let text = target ? `Toca ${name(target)}` : ''
    if (song.strictOctave && target) text += ` ${octave(target.midi)}`
    if (verdict?.kind === 'wrong' && verdict.note) {
      const right = verdict.note.midi > verdict.midi
      const same = verdict.note.midi % 12 === verdict.midi % 12
      if (kid) {
        const where = same ? (right ? 'más arriba' : 'más abajo') : right ? 'a la derecha' : 'a la izquierda'
        text = `¡Casi! Prueba otra vez: ${name(verdict.note)} está ${where}`
      } else {
        const where = same ? (right ? 'pero más agudo' : 'pero más grave') : right ? 'más a la derecha' : 'más a la izquierda'
        const heardText = `${label(verdict.midi, settings.naming)}${octave(verdict.midi)}`
        text = `✕ Sonó ${heardText}. ${name(verdict.note)} está ${where}`
        if (same) text = `✕ Es ${name(verdict.note)}, ${where}`
      }
    } else if (verdict?.kind === 'hint' && verdict.note) {
      text = `Pista: aún falta ${name(verdict.note)}`
    } else if (verdict?.kind === 'early') text = 'Un poco pronto'
    else if (verdict?.kind === 'late') text = 'Un poco tarde'
    else if (verdict?.kind === 'ok' && mode === 'ritmo') text = kid ? '¡Súper! A tiempo' : '✓ A tiempo'
    say.textContent = text
    say.classList.toggle('wrong', !kid && verdict?.kind === 'wrong')
  }

  function finish() {
    const result = session.result()
    if (!wholeSong()) {
      // Un fragmento se repite hasta que se pausa, y no cuenta para la nota.
      say.textContent = `${result.accuracy} %. Otra vez`
      reset()
      ignoreUntil = now() + 0.3
      return
    }
    accuracies[index] = result.accuracy
    const last = index === exercises.length - 1
    if (last && accuracies.filter((a) => a !== undefined).length === exercises.length) {
      recordScore(id, Math.round(accuracies.reduce((a, b) => a + b, 0) / exercises.length))
    }
    window.setTimeout(() => {
      if (destroyed || state !== 'playing') return
      say.textContent = ''
      setState('result')
      renderResult(result, last)
    }, 500)
  }

  function tick() {
    if (destroyed) return
    frame = requestAnimationFrame(tick)
    const time = now()
    const elapsed = time - lastFrame
    // En ritmo el tiempo es exacto aunque el dibujo vaya lento.
    const dt = state === 'playing' && mode === 'ritmo' ? elapsed : Math.min(elapsed, 0.25)
    lastFrame = time
    let pulse = 0
    if (state === 'demo') {
      beat += dt * rate()
      for (const note of notes) {
        if (note.beat > beat || demoPlayed.has(note)) continue
        demoPlayed.add(note)
        const seconds = (note.duration / rate()) * 0.92
        pianoOn(note.midi, seconds)
        flashes.set(note.midi, { kind: 'ok', until: time + seconds * 0.8 })
      }
      const last = notes.at(-1)!
      if (beat > last.beat + last.duration) {
        reset()
        setState('ready')
      }
    } else if (state === 'playing' && session instanceof WaitSession) {
      const target = session.beat
      // Baja al tempo de la canción y espera en la línea. Si se toca más rápido, alcanza.
      if (session.done) beat += dt * rate()
      else if (beat < target) beat = Math.min(target, beat + dt * Math.max(rate(), (target - beat) * 7))
    } else if (state === 'playing' && session instanceof RhythmSession) {
      beat += dt * rate()
      pulse = Math.max(0, 1 - (beat - Math.floor(beat)) * 4)
      if (Math.floor(beat) > Math.floor(lastBeat)) {
        const inBar = ((Math.floor(beat) % song.timeSignature[0]) + song.timeSignature[0]) % song.timeSignature[0]
        // Con el micrófono el pulso es solo visual: la app se oiría a sí misma.
        if (settings.metronome && input?.source !== 'mic') click(inBar === 0)
        if (beat < notes[0].beat - 0.5 && session.progress === 0) say.textContent = `${inBar + 1}`
      }
      lastBeat = beat
      if (!session.done) {
        const prevStep = session.stepIndex
        const late = beat - settings.latency * rate()
        const lost = session.advance(late, rate())
        if (lost.length) {
          say.textContent = `Se pasó ${name(lost[0])}`
          syncExpected(session.stepIndex !== prevStep)
        }
        if (session.done) finish()
      }
    }

    const pressed = new Map<number, 'ok' | 'wrong' | 'plain'>()
    for (const midi of held.keys()) pressed.set(midi, 'plain')
    for (const [midi, flash] of flashes) {
      if (flash.until < time) flashes.delete(midi)
      else pressed.set(midi, flash.kind)
    }
    stage.draw({
      notes,
      beat,
      beatsPerBar: song.timeSignature[0],
      target: new Set(state === 'demo' ? [] : session.expected.map((n) => n.midi)),
      pressed,
      stateOf: (note) =>
        state === 'demo'
          ? undefined
          : session.played.has(note)
            ? 'played'
            : session instanceof RhythmSession && session.missed.has(note)
              ? 'missed'
              : undefined,
      naming: settings.naming,
      showKeyboard: showKeyboard(),
      hints: touchable() && finePointer ? computerHints() : new Map(),
      pulse,
      kidMode: kid,
    })
    $('#progress').style.width = `${session.progress * 100}%`
    if (input?.source === 'mic') $('#mic i').style.transform = `scaleY(${input.level()})`
  }

  /** Do que corresponde a la tecla A; cambia de octava solo si la nota pedida no alcanza. */
  function computerBase() {
    const target = session.expected[0]?.midi
    if (target !== undefined && (target < base || target >= base + COMPUTER_KEYS.length)) base = Math.floor(target / 12) * 12
    return base
  }
  const computerHints = () => new Map([...COMPUTER_KEYS].map((key, i) => [computerBase() + i, key.toUpperCase()]))

  // ---- Panel ----

  function renderPanel() {
    const active = state === 'playing' || state === 'demo'
    panel.hidden = active
    $('#pause').hidden = !active
    $('#mic').hidden = !(active && input?.source === 'mic')
    $('#forgive').hidden = !(state === 'playing' && mode === 'espera' && input?.source === 'mic')
    if (active || state === 'result') return
    say.textContent = ''
    const total = barCount(song)
    const options = (selected: number) =>
      Array.from({ length: total }, (_, i) => `<option ${i + 1 === selected ? 'selected' : ''}>${i + 1}</option>`).join('')
    const radio = (group: string, current: string, items: [string, string][]) =>
      items
        .map(
          ([value, text]) =>
            `<label><input type="radio" name="${group}" value="${value}" ${value === current ? 'checked' : ''}><span>${text}</span></label>`,
        )
        .join('')
    const hasFourNoteChord = maxChordSize(notes) >= 4
    const promptLine =
      kidPrompt ??
      (mode === 'espera' ? 'La canción te espera en cada nota.' : 'Sigue el ritmo y toca al llegar a la línea.')
    const canSpeak = kid && hasSpanishVoice() && state !== 'opening' && !(input?.source === 'mic' && state === 'playing')
    panel.innerHTML = `
      <div class="sheet">
        ${
          kid
            ? `<div class="mascot-bar compact">
                ${mascotSvg('encourage', 64)}
                <div class="mascot-bubble">
                  <p>${escapeHtml(promptLine)}</p>
                  <button type="button" id="practice-voice" class="voice-btn" data-speak="${escapeHtml(promptLine)}" aria-pressed="${isSpeaking()}" ${canSpeak ? '' : 'hidden'}>${icon(isSpeaking() ? 'stop' : 'speaker')}<span>${isSpeaking() ? 'Parar' : 'Escuchar'}</span></button>
                </div>
              </div>`
            : ''
        }
        <h1>${escapeHtml(exercises.length > 1 ? song.title : title)}</h1>
        ${
          kid
            ? `<p>${exercises.length > 1 ? `Ejercicio ${index + 1} de ${exercises.length}.` : `${total} compases.`}</p>`
            : `<p>${exercises.length > 1 ? `${escapeHtml(title)}. Ejercicio ${index + 1} de ${exercises.length}.` : `${total} compases.`}
                ${mode === 'espera' ? 'La canción espera a que toques cada nota.' : 'La canción avanza sola: toca cada nota al llegar a la línea.'}</p>`
        }
        ${
          hasFourNoteChord
            ? `<p class="mic-note">Con 4 notas a la vez el micrófono es menos fiable (72–76 % en pruebas)${midiSupported() ? ': si puedes, usa MIDI' : ''}.</p>`
            : ''
        }
        ${
          settings.source === 'mic' && Math.abs(settings.a4 - 440) >= 8
            ? `<p class="mic-note">La afinación está en La = ${settings.a4} Hz (normal: 440 Hz). Si reconoce notas corridas, revísala en <a href="#ajustes">Ajustes</a>.</p>`
            : ''
        }
        ${
          settings.source === 'mic' && input?.micWarnings?.length
            ? `<p class="mic-note">Tu navegador dejó activa la ${escapeHtml(input.micWarnings.join(', '))} en el micrófono, lo que puede dificultar el reconocimiento del piano.</p>`
            : ''
        }
        ${outOfRangeNotice(song.notes.map((n) => n.midi), settings.pianoSize, settings.naming)}
        ${error ? `<p class="error" role="alert">${escapeHtml(error)}</p>` : ''}
        <div class="actions">
          <button id="play" class="primary" ${state === 'opening' ? 'disabled' : ''}>${
            state === 'opening'
              ? 'Preparando…'
              : state === 'paused'
                ? kid ? '¡Seguir!' : 'Seguir'
                : kid ? '¡Tocar!' : 'Empezar'
          }</button>
          <button id="demo">${kid ? '¡Escuchar!' : 'Escuchar'}</button>
          ${state === 'paused' ? `<button id="restart">${kid ? 'De nuevo' : 'Desde el principio'}</button>` : ''}
        </div>
        <fieldset><legend>Modo</legend><div class="seg">${radio('mode', mode, [['espera', 'Espera'], ['ritmo', 'Ritmo']])}</div></fieldset>
        <fieldset><legend>Velocidad</legend><div class="stepper">
          <button id="slower" aria-label="Más lento">−</button><output>${Math.round(settings.speed * 100)} %</output><button id="faster" aria-label="Más rápido">+</button></div></fieldset>
        ${total > 1 ? `<fieldset><legend>Repetir compases</legend><div class="range"><label>del <select id="from">${options(bars[0])}</select></label><label>al <select id="to">${options(bars[1])}</select></label></div></fieldset>` : ''}
        <fieldset><legend>Tocas con</legend><div class="seg">${radio('source', settings.source, [['mic', 'Micrófono'], ['midi', 'MIDI'], ['screen', 'Pantalla']])}</div></fieldset>
        <fieldset><legend>Teclado en pantalla</legend><div class="seg">${radio('keyboard', settings.keyboard, [['touch', 'Tocable'], ['guide', 'Solo guía'], ['hidden', 'Oculto']])}</div></fieldset>
        ${mode === 'ritmo' ? `<label class="check"><input id="metronome" type="checkbox" ${settings.metronome ? 'checked' : ''}> Metrónomo${settings.source === 'mic' ? ' (con micrófono, solo visual)' : ''}</label>` : ''}
      </div>`
    syncPracticeVoiceBtn()
  }

  const syncPracticeVoiceBtn = () => {
    const btn = panel.querySelector<HTMLButtonElement>('#practice-voice')
    if (!btn) return
    const allowed = kid && hasSpanishVoice() && state !== 'opening' && !(input?.source === 'mic' && state === 'playing')
    const speaking = isSpeaking()
    btn.hidden = !allowed
    btn.setAttribute('aria-pressed', String(speaking))
    btn.innerHTML = `${icon(speaking ? 'stop' : 'speaker')}<span>${speaking ? 'Parar' : 'Escuchar'}</span>`
  }
  const offVoices = onVoicesChange(syncPracticeVoiceBtn)

  function renderResult(result: Result, last: boolean) {
    const count = starsFor(result.accuracy)
    const hard = [...result.hard].sort((a, b) => b[1] - a[1]).slice(0, 3)
    const offset = result.offset
    const lag = offset !== null && Math.abs(offset) >= 0.06
    const goOn = last
      ? next
        ? `<a class="button primary" href="${next.hash}">${kid ? `¡Sigue: ${escapeHtml(next.title)}!` : `Seguir: ${escapeHtml(next.title)}`}</a>`
        : `<a class="button primary" href="${exitHash}">${kid ? '¡Listo!' : 'Terminar'}</a>`
      : `<button id="next" class="primary">${kid ? 'Siguiente' : 'Siguiente ejercicio'}</button>`
    const stickerReward =
      kid && last && sticker
        ? `<div class="reward-sticker">${stickerSvg(sticker.motif, sticker.color, true, sticker.name)}<b>¡Ganaste el sticker «${escapeHtml(sticker.name)}»!</b></div>`
        : ''
    panel.innerHTML = `
      <div class="sheet result">
        ${kid ? mascotSvg('celebrate', 88) : ''}
        ${stars(count)}
        <h1>${kid ? (count === 3 ? '¡Súper bien!' : count === 2 ? '¡Qué bien lo hiciste!' : '¡Lo lograste!') : count === 3 ? '¡Muy bien!' : count === 2 ? 'Buen trabajo' : 'Lo terminaste'}</h1>
        ${stickerReward}
        <p class="score"><strong>${result.accuracy} %</strong> ${mode === 'espera' ? 'de notas acertadas a la primera' : 'de precisión en el ritmo'}</p>
        ${
          hard.length
            ? `<p>${kid ? 'Para practicar un poquito más: ' : 'Las que más costaron: '}${hard.map(([midi]) => `<b class="chip">${label(midi, settings.naming)}</b>`).join(' ')}</p>`
            : ''
        }
        ${
          !kid && lag
            ? `<p>Sueles tocar unos ${Math.round(Math.abs(offset) * 1000)} ms ${offset > 0 ? 'tarde' : 'pronto'}. Si crees que es retraso del dispositivo, ajústalo.</p>
               <button id="latency">Ajustar el retraso</button>`
            : ''
        }
        ${count < 3 && settings.speed > 0.6 ? `<button id="slow">${kid ? 'Ir más despacio' : 'Repetir más lento'}</button>` : ''}
        <div class="actions">${goOn}<button id="again">${kid ? 'Otra vez' : 'Repetir'}</button></div>
      </div>`
    const button = panel.querySelector<HTMLButtonElement>('#latency')
    if (button && offset !== null) {
      button.onclick = () => {
        saveSettings({ latency: Math.max(0, Math.min(0.4, settings.latency + offset)) })
        button.textContent = 'Retraso ajustado'
        button.disabled = true
      }
    }
    panel.querySelector<HTMLElement>('.primary')?.focus()
  }

  function changeSpeed(step: number) {
    const i = SPEEDS.reduce((best, s, j) => (Math.abs(s - settings.speed) < Math.abs(SPEEDS[best] - settings.speed) ? j : best), 0)
    saveSettings({ speed: SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i + step))] })
  }

  root.onclick = (event) => {
    const button = (event.target as HTMLElement).closest('button')
    if (!button) return
    switch (button.id) {
      case 'play':
        stopSpeech()
        return void play()
      case 'practice-voice':
        if (isSpeaking()) stopSpeech()
        else speakSpanish(button.dataset.speak ?? '')
        syncPracticeVoiceBtn()
        return
      case 'demo':
        stopSpeech()
        return demo()
      case 'pause':
        return pause()
      case 'restart':
      case 'again':
        reset()
        return void play()
      case 'slow':
        changeSpeed(-2)
        reset()
        return void play()
      case 'next':
        load(index + 1)
        return setState('ready')
      case 'forgive':
        if (session instanceof WaitSession && state === 'playing') {
          const prevStep = session.stepIndex
          session.forgive()
          syncExpected(session.stepIndex !== prevStep)
          announce()
          if (session.done) finish()
        }
        return
      case 'slower':
      case 'faster':
        changeSpeed(button.id === 'faster' ? 1 : -1)
        renderPanel()
        root.querySelector<HTMLElement>(`#${button.id}`)?.focus()
    }
  }

  panel.onchange = (event) => {
    const field = event.target as HTMLInputElement | HTMLSelectElement
    if (field.name === 'mode') {
      mode = field.value as Mode
      reset()
      state = 'ready'
    } else if (field.name === 'source') {
      const source = field.value as NoteEvent['source']
      saveSettings({ source, keyboard: source === 'screen' ? 'touch' : settings.keyboard === 'touch' ? 'guide' : settings.keyboard })
    } else if (field.name === 'keyboard') {
      saveSettings({ keyboard: field.value as KeyboardView })
    } else if (field.id === 'metronome') {
      saveSettings({ metronome: (field as HTMLInputElement).checked })
    } else if (field.id === 'from' || field.id === 'to') {
      const from = Number($<HTMLSelectElement>('#from').value)
      const to = Number($<HTMLSelectElement>('#to').value)
      const candidate: [number, number] = field.id === 'from' ? [from, Math.max(from, to)] : [Math.min(from, to), to]
      // Un compás sin notas nuevas no se puede practicar solo.
      if (notesInBars(song, ...candidate).length) bars = candidate
      reset()
      state = 'ready'
    }
    error = ''
    const focus = field.id ? `#${field.id}` : `[name=${field.name}][value=${field.value}]`
    renderPanel()
    panel.querySelector<HTMLElement>(focus)?.focus()
  }

  // ---- Teclado en pantalla y del ordenador ----

  const press = (midi: number) => onNote({ type: 'on', midi, time: now(), confidence: 1, source: 'screen' })
  const release = (midi: number) => onNote({ type: 'off', midi, time: now(), confidence: 1, source: 'screen' })
  const keyFrom = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    return stage.keyAt(event.clientX - box.left, event.clientY - box.top)
  }
  canvas.onpointerdown = (event) => {
    if (!touchable() || state !== 'playing') return
    event.preventDefault()
    unlockAudio()
    const midi = keyFrom(event)
    pointers.set(event.pointerId, midi)
    if (midi !== null) press(midi)
  }
  const lift = (event: PointerEvent) => {
    const midi = pointers.get(event.pointerId)
    pointers.delete(event.pointerId)
    if (midi != null) release(midi)
  }
  const down = new Map<string, number>()
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      if (state === 'playing' || state === 'demo') pause()
      return
    }
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
    if (state !== 'playing' || !touchable()) return
    const key = event.key.toLowerCase()
    const i = COMPUTER_KEYS.indexOf(key)
    if (i < 0 || key.length !== 1 || down.has(key)) return
    const midi = computerBase() + i
    down.set(key, midi)
    press(midi)
  }
  const onKeyUp = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase()
    const midi = down.get(key)
    down.delete(key)
    if (midi !== undefined) release(midi)
  }
  const onHidden = () => {
    if (!document.hidden) return
    pause('Se pausó al salir de la app.')
    input?.close()
    input = null
  }
  window.addEventListener('pointerup', lift)
  window.addEventListener('pointercancel', lift)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  document.addEventListener('visibilitychange', onHidden)

  load(0)
  setState('ready')
  tick()

  return () => {
    destroyed = true
    offVoices()
    stopSpeech()
    setMicActiveForVoice(false)
    cancelAnimationFrame(frame)
    input?.close()
    silence()
    stage.destroy()
    void wakeLock?.release().catch(() => {})
    root.onclick = null
    window.removeEventListener('pointerup', lift)
    window.removeEventListener('pointercancel', lift)
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    document.removeEventListener('visibilitychange', onHidden)
  }
}
