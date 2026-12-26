import { LESSONS, type Lesson, LEVELS, PRACTICE_ROUTINE, REVIEW_CHECKLIST } from '../content/lessons'
import { SONGS, type SongEntry } from '../content/songs'
import { starsFor } from '../engine/session'
import { type LiveInput, midiSupported, openInput, type Source } from '../input/input'
import { fullName, type Naming } from '../input/notes'
import {
  keyRange,
  keyRects,
  middleCHint,
  PIANO_RANGES,
  PIANO_SIZES,
  type PianoSize,
  visibleZoneInPiano,
} from '../render/keys'
import * as store from '../storage/store'
import { mountPractice } from './practice'
import {
  escapeHtml,
  heroPianoSvg,
  icon,
  type IconName,
  keyboardSvg,
  outOfRangeNotice,
  pianoMiniMapSvg,
  staffSvg,
  stars,
} from './ui'
import './style.css'

const app = document.getElementById('app')!
let unmount = () => {}

const { settings, saveSettings } = store
const LEVEL_ICON: Record<number, IconName> = {
  1: 'piano',
  2: 'hand',
  3: 'clef',
  4: 'chord',
  5: 'wave',
  6: 'compass',
}

const unitLabel = (unit: Lesson) => (unit.kind === 'test' ? unit.code : `${unit.code} · ${unit.short}`)

const scoreStars = (id: string) => {
  const score = store.progress.scores[id]
  return score ? stars(starsFor(score.accuracy)) : ''
}

const totalStars = () =>
  LESSONS.reduce((sum, l) => {
    const s = store.progress.scores[l.id]
    return sum + (s ? starsFor(s.accuracy) : 0)
  }, 0)

/** Índice de la primera unidad aún no completada; si todas están hechas, es LESSONS.length. */
const nextIndex = () => {
  const idx = LESSONS.findIndex((l) => !store.progress.scores[l.id])
  return idx < 0 ? LESSONS.length : idx
}

const isLocked = (idx: number) => {
  if (!settings.guidedMode) return false
  return idx > nextIndex()
}

const nextSongEntry = (): { song: SongEntry; reason: string } => {
  const { scores } = store.progress
  const pending = SONGS.find((s) => !scores[s.id])
  if (pending) return { song: pending, reason: `Nivel ${pending.levelNum} · Sin completar` }
  const lowest = [...SONGS].sort((a, b) => (scores[a.id]?.accuracy ?? 0) - (scores[b.id]?.accuracy ?? 0))[0]
  return { song: lowest, reason: `Mejor marca: ${scores[lowest.id]?.accuracy ?? 0} %` }
}

const nav = (current: string) => {
  const run = store.streak(store.progress.days)
  const starsCount = totalStars()
  return `
  <nav class="top">
    <a class="brand" href="#inicio">Teclas</a>
    <div class="nav-links">
      ${[
        ['inicio', 'Camino'],
        ['canciones', 'Canciones'],
        ['ajustes', 'Ajustes'],
      ]
        .map(([hash, text]) => `<a href="#${hash}" ${hash === current ? 'aria-current="page"' : ''}>${text}</a>`)
        .join('')}
    </div>
    <div class="nav-stats" aria-label="Resumen de avance">
      <span class="stat" title="Días seguidos">${icon('flame')}<b>${run}</b></span>
      <span class="stat" title="Estrellas ganadas">${stars(1)}<b>${starsCount}</b></span>
    </div>
  </nav>`
}

// ---- Inicio: Camino estilo Duolingo ----

function home() {
  const { scores, days } = store.progress
  const done = LESSONS.filter((l) => scores[l.id]).length
  const total = LESSONS.length
  const songsDone = SONGS.filter((s) => scores[s.id]).length
  const practicedToday = days.includes(store.dayKey())
  const run = store.streak(days)
  const idx = nextIndex()
  const next = LESSONS[idx]
  const currentLevel = next ? LEVELS.find((lv) => lv.number === next.level) : LEVELS[LEVELS.length - 1]
  const pct = Math.round((done / total) * 100)
  const { song: upNextSong, reason: upNextReason } = nextSongEntry()

  const pathHtml = LEVELS.map((level) => {
    const levelDone = level.units.filter((u) => scores[u.id]).length
    const levelUnlocked = !settings.guidedMode || level.units.some((u) => !isLocked(LESSONS.indexOf(u)))
    const lvIconName = LEVEL_ICON[level.number] ?? 'note'
    const repertoire = level.repertoireIds
      .map((id) => SONGS.find((s) => s.id === id))
      .filter((s): s is SongEntry => Boolean(s))
    const pattern = [0, -1, -2, -1, 0, 1, 0]

    const nodes = level.units
      .map((unit, uIdx) => {
        const globalIdx = LESSONS.indexOf(unit)
        const completed = Boolean(scores[unit.id])
        const active = unit === next
        const locked = isLocked(globalIdx)
        const offset = unit.kind === 'test' ? 0 : pattern[uIdx % pattern.length]
        const stateClass = locked ? 'locked' : active ? 'active' : completed ? 'done' : 'open'
        const mainIcon = unit.kind === 'test' ? icon('trophy') : completed ? icon('check') : icon(lvIconName)
        const lockBadge = locked ? `<span class="node-lock-badge" aria-hidden="true">${icon('lock')}</span>` : ''
        const labelText = unitLabel(unit)
        const inner = `
          <span class="node-disc">
            ${active ? '<span class="node-ring" aria-hidden="true"></span>' : ''}
            <span class="node-glyph">${mainIcon}</span>
            ${lockBadge}
          </span>
          <span class="node-meta">
            ${active ? '<em class="node-pill">Siguiente</em>' : ''}
            <b>${escapeHtml(labelText)}</b>
            ${completed ? scoreStars(unit.id) : locked ? '<small>Bloqueada</small>' : unit.kind === 'test' ? '' : `<small>${escapeHtml(unit.short === labelText ? '' : '')}</small>`}
          </span>`

        if (locked) {
          return `<li class="step offset-${offset} ${unit.kind === 'test' ? 'is-test' : ''}">
            <button type="button" class="node ${stateClass}" data-locked-msg="Completa la unidad anterior para desbloquear ${escapeHtml(unit.code)}." aria-disabled="true">
              ${inner}
            </button>
          </li>`
        }
        return `<li class="step offset-${offset} ${unit.kind === 'test' ? 'is-test' : ''}">
          <a class="node ${stateClass}" href="#${unit.id}" aria-label="${escapeHtml(labelText)}: ${escapeHtml(unit.title)}">
            ${inner}
          </a>
        </li>`
      })
      .join('')

    const repHtml = repertoire.length
      ? `<div class="level-rep">
          <h3>Repertorio del Nivel ${level.number}</h3>
          <div class="rep-grid">${repertoire
            .map(
              (s) => `<a class="rep-card" href="#cancion-${s.id}">
                <b>${escapeHtml(s.title)}</b>
                <small>${scoreStars(s.id) || (s.timeSignature[0] === 3 ? 'Compás 3/4' : 'Compás 4/4')}</small>
              </a>`,
            )
            .join('')}</div>
        </div>`
      : ''

    return `<section class="level-block level-${level.number} ${levelUnlocked ? '' : 'level-locked'}" id="${level.id}">
      <header class="level-banner">
        <div class="level-badge" aria-hidden="true">${icon(lvIconName)}</div>
        <div class="level-info">
          <span class="level-kicker">Nivel ${level.number} de ${LEVELS.length}</span>
          <h2>${escapeHtml(level.title)}</h2>
          <p>${escapeHtml(level.goal)}</p>
        </div>
        <div class="level-count"><strong>${levelDone}/${level.units.length}</strong><small>completadas</small></div>
      </header>
      <ol class="duo-path" aria-label="Unidades del Nivel ${level.number}">${nodes}</ol>
      ${repHtml}
    </section>`
  }).join('')

  const routineList = PRACTICE_ROUTINE.map(
    (r, i) => `<li class="r-item r-${i}"><b>${r.minutes} min</b><span>${escapeHtml(r.activity)}</span></li>`,
  ).join('')

  const sidePanel = `<aside class="side-panel" aria-label="Resumen diario y próxima canción">
    <section class="side-card goal-card">
      <div class="side-head">${icon('target')}<h2>Meta del día</h2></div>
      <p class="goal-status ${practicedToday ? 'is-done' : ''}">
        ${practicedToday ? '✓ Hoy ya practicaste.' : 'Sesión de 20 min pendiente hoy.'}
      </p>
      <ul class="routine-list">${routineList}</ul>
      <div class="side-metrics">
        <div><strong>${run}</strong><small>${run === 1 ? 'día seguido' : 'días seguidos'}</small></div>
        <div><strong>${done}/${total}</strong><small>unidades</small></div>
        <div><strong>${songsDone}/${SONGS.length}</strong><small>canciones</small></div>
      </div>
    </section>
    <section class="side-card next-song-card">
      <div class="side-head">${icon('note')}<h2>Próxima canción</h2></div>
      <a class="next-song-link" href="#cancion-${upNextSong.id}">
        ${contour(upNextSong.notes)}
        <div>
          <b>${escapeHtml(upNextSong.title)}</b>
          <small>${escapeHtml(upNextReason)} · ${upNextSong.timeSignature[0]}/4</small>
        </div>
      </a>
    </section>
  </aside>`

  app.innerHTML = `${nav('inicio')}
    <main>
      <section class="hero duo-hero">
        <div class="hero-grid">
          <div class="hero-copy">
            <p class="hero-kicker">${currentLevel ? `Nivel ${currentLevel.number} · ${escapeHtml(currentLevel.title)}` : 'Plan completado'}</p>
            <h1>${next ? (done ? `${escapeHtml(unitLabel(next))}` : 'Tu camino al piano') : '¡Completaste los 6 niveles!'}</h1>
            <p class="hero-sub">${
              next
                ? escapeHtml(done ? next.summary : 'Avanza por logros, nivel por nivel, siguiendo el plan desde cero hasta tocar con autonomía.')
                : 'Ya terminaste todas las unidades y pruebas. Sigue puliendo tu repertorio.'
            }</p>
            <div class="hero-progress" aria-label="Progreso total: ${pct} %">
              <div class="hero-track"><i style="width:${pct}%"></i></div>
              <span>${done} de ${total} unidades (${pct} %)</span>
            </div>
            <div class="actions hero-actions">
              <a class="button primary" href="${settings.ready ? (next ? `#${next.id}` : '#canciones') : '#empezar'}">${
                !settings.ready ? 'Empezar ahora' : next ? `Continuar: ${escapeHtml(next.kind === 'test' ? next.code : next.code)}` : 'Explorar canciones'
              }</a>
              <div class="mode-switch" role="group" aria-label="Modo de avance">
                <button type="button" data-guided="true" aria-pressed="${settings.guidedMode}">Guiado</button>
                <button type="button" data-guided="false" aria-pressed="${!settings.guidedMode}">Todo desbloqueado</button>
              </div>
            </div>
          </div>
          <div class="hero-art" aria-hidden="true">${heroPianoSvg()}</div>
        </div>
      </section>

      <div class="wrap camino-layout">
        <div class="camino-main">
          <p id="lock-toast" class="lock-toast" role="status" hidden></p>
          ${pathHtml}
        </div>
        ${sidePanel}
      </div>
    </main>`

  app.querySelectorAll<HTMLButtonElement>('[data-guided]').forEach((btn) => {
    btn.onclick = () => {
      const guided = btn.dataset.guided === 'true'
      if (guided === settings.guidedMode) return
      saveSettings({ guidedMode: guided })
      home()
    }
  })

  const toast = document.getElementById('lock-toast')!
  app.querySelectorAll<HTMLButtonElement>('[data-locked-msg]').forEach((btn) => {
    btn.onclick = () => {
      toast.textContent = btn.dataset.lockedMsg ?? ''
      toast.hidden = false
      toast.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  })
}

// ---- Canciones ----

const songRow = (s: SongEntry) => `<li><a href="#cancion-${s.id}">
  ${contour(s.notes)}<span><b>${escapeHtml(s.title)}</b><small>${escapeHtml(s.origin)}</small></span>
  <em>${scoreStars(s.id) || (s.timeSignature[0] === 3 ? '3/4' : '4/4')}</em></a></li>`

/** El comienzo de la canción, dibujado como barras: sirve de portada. */
function contour(notes: SongEntry['notes']) {
  const shown = notes.filter((n) => n.beat < 16)
  const low = Math.min(...shown.map((n) => n.midi))
  return `<svg viewBox="0 0 160 56" aria-hidden="true">${shown
    .map((n) => `<rect x="${n.beat * 10 + 1}" y="${46 - (n.midi - low) * 4}" width="${Math.max(3, n.duration * 10 - 2)}" height="7" rx="2"/>`)
    .join('')}</svg>`
}

function songsPage() {
  const groups = [2, 3, 4, 5]
    .map((num) => {
      const lv = LEVELS.find((l) => l.number === num)!
      const list = SONGS.filter((s) => s.levelNum === num)
      return `<section class="song-group">
        <h2>Nivel ${num}: ${escapeHtml(lv.title)}</h2>
        <ul class="songs">${list.map(songRow).join('')}</ul>
      </section>`
    })
    .join('')
  app.innerHTML = `${nav('canciones')}<main class="wrap"><h1>Repertorio</h1>
    <p>Las 12 piezas del plan de estudio, organizadas por nivel en arreglos listos para practicar.</p>${groups}</main>`
}

// ---- Unidad / Prueba ----

function lessonPage(lesson: Lesson, globalIdx: number) {
  const level = LEVELS.find((lv) => lv.number === lesson.level)!
  const locked = isLocked(globalIdx)
  const quizAnswers = new Map<number, number>()
  const checks = store.getReviewChecks(lesson.id)

  const quizHtml = lesson.quiz?.length
    ? `<section class="quiz-box" aria-label="Comprobación rápida">
        <h2>Comprobación rápida</h2>
        <div class="quiz-list">${lesson.quiz
          .map(
            (q, qi) => `<article class="quiz-card" data-q="${qi}">
              <p class="quiz-q"><b>${qi + 1}.</b> ${escapeHtml(q.question)}</p>
              <div class="quiz-opts">${q.options
                .map((opt, oi) => `<button type="button" data-q="${qi}" data-o="${oi}">${escapeHtml(opt)}</button>`)
                .join('')}</div>
              <p class="quiz-feedback" id="qf-${qi}" hidden></p>
            </article>`,
          )
          .join('')}</div>
      </section>`
    : ''

  const reviewHtml =
    lesson.kind === 'test'
      ? `<section class="review-box">
          <h2>Revisión de avance (Nivel ${level.number})</h2>
          <p>Grábate tocando y comprueba estos puntos antes de dar por superado el nivel:</p>
          <div class="review-list">${REVIEW_CHECKLIST.map(
            (item, i) => `<label class="check"><input type="checkbox" data-review="${i}" ${checks[i] ? 'checked' : ''}> <span>${escapeHtml(item)}</span></label>`,
          ).join('')}</div>
          <p class="pain-note">Si algo duele, para y revisa la postura.</p>
        </section>`
      : ''

  const staffHtml = lesson.staff
    ? `<div class="staff-wrap">${staffSvg(lesson.staff.clef, lesson.staff.midis, settings.naming)}</div>`
    : ''

  const allNotes = lesson.exercises.flatMap((e) => e.notes)
  const midis = allNotes.map((n) => n.midi)
  const zoomedRange = keyRange(midis, 10)
  const pianoRange = PIANO_RANGES[settings.pianoSize]
  const fullRange: [number, number] = [Math.min(pianoRange[0], ...midis), Math.max(pianoRange[1], ...midis)]
  const rangeWarning = outOfRangeNotice(midis, settings.pianoSize, settings.naming)
  const cHint = lesson.id === 'u1-1' ? ` ${middleCHint(settings.pianoSize)}` : ''
  let showFull = false

  const renderKeysArea = () => `
    <div class="minimap-wrap">
      <div class="minimap-head">
        <p class="minimap-caption">Aquí ves solo una parte de tu piano. Busca esta zona en el tuyo.${escapeHtml(cHint)}</p>
        <button type="button" id="toggle-full-keys" class="keys-toggle" aria-pressed="${showFull}">${
          showFull ? 'Ver zona ampliada' : 'Ver piano completo'
        }</button>
      </div>
      ${pianoMiniMapSvg(zoomedRange, settings.pianoSize, settings.naming, false)}
      ${rangeWarning}
    </div>
    <div class="keys-scroll" tabindex="0" aria-label="${
      showFull ? 'Teclado completo desplazable' : 'Zona ampliada del teclado'
    }">
      ${keyboardSvg(allNotes, settings.naming, showFull ? { fullRange, highlightRange: zoomedRange } : {})}
    </div>`

  const nextAvailable = LESSONS[nextIndex()]

  app.innerHTML = `${nav('inicio')}
    <main>
      <section class="lesson-head"><div class="wrap">
        <p class="unit-kicker"><a href="#${level.id}">Nivel ${level.number}: ${escapeHtml(level.title)}</a> · ${escapeHtml(lesson.code)} ${scoreStars(lesson.id)}</p>
        <h1>${escapeHtml(lesson.title)}</h1>
        <p class="unit-summary">${escapeHtml(lesson.summary)}</p>
        ${staffHtml}
        <div id="lesson-keys-area" class="keys-area">${renderKeysArea()}</div>
      </div></section>
      <div class="wrap lesson-body">
        ${
          locked && nextAvailable
            ? `<div class="lock-banner">
                <p>En el modo guiado, primero completa <b>${escapeHtml(nextAvailable.code)} · ${escapeHtml(nextAvailable.title)}</b>.</p>
                <div class="actions">
                  <a class="button primary" href="#${nextAvailable.id}">Ir a ${escapeHtml(nextAvailable.code)}</a>
                  <button type="button" id="unlock-all">Desbloquear todo el plan</button>
                </div>
              </div>`
            : ''
        }
        <div class="lesson">
          <ul class="tips">${lesson.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
          <div class="exercise-box">
            <h2>${lesson.exercises.length === 1 ? 'Práctica' : `${lesson.exercises.length} ejercicios`}</h2>
            <ol>${lesson.exercises.map((e) => `<li>${escapeHtml(e.title)}</li>`).join('')}</ol>
            <a class="button primary" href="#${lesson.id}-tocar">${lesson.kind === 'test' ? 'Hacer prueba' : 'Tocar ahora'}</a>
          </div>
        </div>
        ${quizHtml}
        ${reviewHtml}
      </div>
    </main>`

  const centerFullKeyboard = () => {
    const scrollEl = app.querySelector<HTMLElement>('.keys-scroll')
    const svgEl = scrollEl?.querySelector<SVGElement>('svg')
    if (!scrollEl || !svgEl) return
    const zone = visibleZoneInPiano(zoomedRange, fullRange)
    if (!zone) return
    const rects = keyRects(fullRange[0], fullRange[1], 1)
    const startRect = rects.find((k) => k.midi === zone[0])
    const endRect = rects.find((k) => k.midi === zone[1])
    if (!startRect || !endRect) return
    const centerRatio = (startRect.x + endRect.x + endRect.width) / 2
    const svgWidth = svgEl.getBoundingClientRect().width || svgEl.scrollWidth
    scrollEl.scrollLeft = Math.max(0, centerRatio * svgWidth - scrollEl.clientWidth / 2)
  }

  const bindKeysToggle = () => {
    const btn = document.getElementById('toggle-full-keys')
    if (!btn) return
    btn.onclick = () => {
      showFull = !showFull
      const area = document.getElementById('lesson-keys-area')
      if (!area) return
      area.innerHTML = renderKeysArea()
      bindKeysToggle()
      document.getElementById('toggle-full-keys')?.focus()
      if (showFull) requestAnimationFrame(centerFullKeyboard)
    }
  }
  bindKeysToggle()

  document.getElementById('unlock-all')?.addEventListener('click', () => {
    saveSettings({ guidedMode: false })
    lessonPage(lesson, globalIdx)
  })

  app.querySelectorAll<HTMLButtonElement>('.quiz-opts button').forEach((btn) => {
    btn.onclick = () => {
      const qi = Number(btn.dataset.q)
      const oi = Number(btn.dataset.o)
      const q = lesson.quiz![qi]
      quizAnswers.set(qi, oi)
      const card = btn.closest('.quiz-card')!
      card.querySelectorAll<HTMLButtonElement>('button').forEach((b, j) => {
        b.classList.remove('correct', 'wrong')
        if (j === oi) b.classList.add(oi === q.answer ? 'correct' : 'wrong')
        if (oi !== q.answer && j === q.answer) b.classList.add('correct')
      })
      const fb = document.getElementById(`qf-${qi}`)!
      fb.hidden = false
      fb.className = `quiz-feedback ${oi === q.answer ? 'is-ok' : 'is-bad'}`
      fb.textContent = `${oi === q.answer ? '¡Exacto! ' : 'Casi. '}${q.explain}`
    }
  })

  app.querySelectorAll<HTMLInputElement>('[data-review]').forEach((box) => {
    box.onchange = () => store.setReviewCheck(lesson.id, Number(box.dataset.review), box.checked)
  })
}

// ---- Primera vez ----

const SOURCES: [Source, string, string][] = [
  ['mic', 'Micrófono', 'Para cualquier piano o teclado. El sonido se analiza en tu dispositivo: no se graba ni se envía.'],
  ['midi', 'Cable o Bluetooth MIDI', 'Para teclados digitales. Es lo más exacto.'],
  ['screen', 'Teclado en pantalla', 'Para probar sin piano, con el dedo o con el teclado del ordenador.'],
]

function chooseSource(source: Source) {
  saveSettings({ source, keyboard: source === 'screen' ? 'touch' : 'guide' })
}

function welcome() {
  app.innerHTML = `${nav('')}
    <main class="wrap narrow"><h1>¿Con qué vas a tocar?</h1>
      <div class="choices">${SOURCES.map(
        ([value, name, text]) => `<button data-source="${value}" ${value === 'midi' && !midiSupported() ? 'disabled' : ''}>
          <b>${name}</b><span>${value === 'midi' && !midiSupported() ? 'Este navegador no lo admite.' : text}</span></button>`,
      ).join('')}</div>
      <p>Puedes cambiarlo cuando quieras en Ajustes.</p></main>`
  app.querySelectorAll<HTMLButtonElement>('[data-source]').forEach((button) => {
    button.onclick = () => {
      const source = button.dataset.source as Source
      chooseSource(source)
      if (source !== 'mic') {
        saveSettings({ ready: true })
        location.hash = LESSONS[0].id
      } else location.hash = 'afinar'
    }
  })
}

// ---- Calibración ----

const NEEDED = 3

function calibration() {
  let input: LiveInput | null = null
  let closed = false
  let frame = 0
  const heard: number[] = []
  app.innerHTML = `${nav('')}
    <main class="wrap narrow"><h1>Toca el Do central</h1>
      <p>Así la app comprueba que te oye y se adapta a la afinación de tu piano. Es la tecla blanca a la izquierda del grupo de dos negras más cercano al centro.</p>
      ${keyboardSvg(LESSONS[0].exercises[0].notes, settings.naming)}
      <p id="heard" class="heard" aria-live="polite">El navegador te pedirá permiso para usar el micrófono.</p>
      <div class="level" hidden><i></i></div>
      <div class="actions"><button id="listen" class="primary">Encender micrófono</button>
        <a class="button" id="skip" href="#${LESSONS[0].id}">Saltar este paso</a></div></main>`
  const status = document.getElementById('heard')!
  const button = document.getElementById('listen') as HTMLButtonElement
  const level = app.querySelector<HTMLElement>('.level')!
  document.getElementById('skip')!.onclick = () => saveSettings({ ready: true })

  const stop = () => {
    input?.close()
    input = null
    cancelAnimationFrame(frame)
    level.hidden = true
  }
  const meter = () => {
    if (!input) return
    ;(level.firstElementChild as HTMLElement).style.transform = `scaleX(${input.level()})`
    frame = requestAnimationFrame(meter)
  }
  button.onclick = async () => {
    button.disabled = true
    try {
      const opened = await openInput(
        'mic',
        440,
        (note) => {
          if (note.type !== 'on' || closed) return
          if (Math.abs(note.midi - 60) > 1) {
            status.textContent = `Oí ${fullName(note.midi)}. Prueba con el Do central.`
            return
          }
          heard.push((note.midi - 60) * 100 + (note.cents ?? 0))
          if (heard.length < NEEDED) {
            status.textContent = `¡Te oigo! Tócalo ${NEEDED - heard.length === 1 ? 'una vez' : `${NEEDED - heard.length} veces`} más.`
            return
          }
          const cents = [...heard].sort((a, b) => a - b)[Math.floor(NEEDED / 2)]
          saveSettings({ a4: Math.round(440 * 2 ** (cents / 1200) * 10) / 10, ready: true })
          stop()
          status.textContent =
            Math.abs(cents) < 10 ? 'Listo: tu piano está bien afinado.' : `Listo: la app se adaptó a tu piano (La = ${settings.a4} Hz).`
          button.outerHTML = `<a class="button primary" href="#${LESSONS[0].id}">Ir a la unidad 1.1</a>`
          document.getElementById('skip')?.remove()
        },
        (message) => {
          stop()
          status.textContent = message
          button.disabled = false
        },
      )
      if (closed) return opened.close()
      input = opened
      level.hidden = false
      status.textContent = `Toca el Do central ${NEEDED} veces, dejando que suene.`
      meter()
    } catch (error) {
      if (closed) return
      status.textContent = (error as Error).message
      button.disabled = false
    }
  }
  return () => {
    closed = true
    stop()
  }
}

// ---- Ajustes ----

function settingsPage() {
  const select = (id: string, text: string, value: string, items: [string, string][]) =>
    `<label class="row"><span>${text}</span><select id="${id}">${items
      .map(([v, t]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${t}</option>`)
      .join('')}</select></label>`
  app.innerHTML = `${nav('ajustes')}
    <main class="wrap narrow"><h1>Ajustes</h1>
      ${select('guided', 'Avance del plan', settings.guidedMode ? 'guided' : 'free', [
        ['guided', 'Guiado en orden (estilo Duolingo)'],
        ['free', 'Libre (todas desbloqueadas)'],
      ])}
      ${select('source', 'Tocas con', settings.source, SOURCES.map(([v, t]) => [v, t]))}
      ${select('keyboard', 'Teclado en pantalla', settings.keyboard, [
        ['touch', 'Tocable'],
        ['guide', 'Solo guía'],
        ['hidden', 'Oculto'],
      ])}
      ${select('pianoSize', '¿Cuántas teclas tiene tu piano?', String(settings.pianoSize), PIANO_SIZES.map((s) => {
        const [low, high] = PIANO_RANGES[s]
        return [String(s), `${s} teclas (${fullName(low)}–${fullName(high)})`]
      }))}
      ${select('naming', 'Nombres de las notas', settings.naming, [
        ['do', 'Do Re Mi'],
        ['c', 'C D E'],
      ])}
      <label class="row"><span>Afinación del La, en Hz</span><input id="a4" type="number" inputmode="decimal" min="400" max="480" step="0.1" value="${settings.a4}"></label>
      <label class="row"><span>Retraso del dispositivo, en milisegundos<small>Solo cuenta en el modo ritmo.</small></span><input id="latency" type="number" inputmode="numeric" min="0" max="400" step="10" value="${Math.round(settings.latency * 1000)}"></label>
      <p><a class="button" href="#afinar">Calibrar con el micrófono</a></p>
      <h2>Tu progreso</h2>
      <p id="saved">Cópialo para guardarlo o pasarlo a otro dispositivo.</p>
      <div class="actions"><button id="copy">Copiar progreso</button><button id="wipe">Borrar progreso</button></div>
      <label class="paste"><span>Restaurar una copia</span><textarea id="backup" rows="3" placeholder="Pega aquí el texto copiado"></textarea></label>
      <button id="restore">Restaurar</button>
    </main>`
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
  const saved = $('saved')
  $('guided').onchange = (e) => saveSettings({ guidedMode: (e.target as HTMLSelectElement).value === 'guided' })
  $<HTMLSelectElement>('source').onchange = (e) => {
    chooseSource((e.target as HTMLSelectElement).value as Source)
    settingsPage()
    $('source').focus()
  }
  $('keyboard').onchange = (e) => saveSettings({ keyboard: (e.target as HTMLSelectElement).value as store.KeyboardView })
  $('pianoSize').onchange = (e) => saveSettings({ pianoSize: Number((e.target as HTMLSelectElement).value) as PianoSize })
  $('naming').onchange = (e) => saveSettings({ naming: (e.target as HTMLSelectElement).value as Naming })
  const number = (id: string, low: number, high: number, save: (value: number) => void) => {
    const field = $<HTMLInputElement>(id)
    field.onchange = () => {
      const value = Math.max(low, Math.min(high, field.valueAsNumber || low))
      field.value = String(value)
      save(value)
    }
  }
  number('a4', 400, 480, (a4) => saveSettings({ a4 }))
  number('latency', 0, 400, (ms) => saveSettings({ latency: ms / 1000 }))
  $('copy').onclick = async () => {
    const text = JSON.stringify(store.progress)
    try {
      await navigator.clipboard.writeText(text)
      saved.textContent = 'Progreso copiado.'
    } catch {
      $<HTMLTextAreaElement>('backup').value = text
      $<HTMLTextAreaElement>('backup').select()
      saved.textContent = 'No se pudo copiar solo. El texto está abajo, seleccionado.'
    }
  }
  $('restore').onclick = () => {
    try {
      const value = JSON.parse($<HTMLTextAreaElement>('backup').value)
      if (!value?.scores) throw new Error()
      store.restoreProgress(value)
      saved.textContent = 'Progreso restaurado.'
    } catch {
      saved.textContent = 'Ese texto no es una copia de progreso.'
    }
  }
  let armed = false
  $('wipe').onclick = () => {
    if (!armed) {
      armed = true
      $('wipe').textContent = '¿Seguro? Borrar todo'
      return
    }
    store.clearProgress()
    armed = false
    $('wipe').textContent = 'Borrar progreso'
    saved.textContent = 'Progreso borrado.'
  }
}

// ---- Rutas ----

function route() {
  unmount()
  unmount = () => {}
  const hash = location.hash.slice(1)
  const unitMatch = /^((?:u\d+-\d+|nivel-\d+-prueba))(-tocar)?$/.exec(hash)
  const i = unitMatch ? LESSONS.findIndex((l) => l.id === unitMatch[1]) : -1
  const song = SONGS.find((s) => `cancion-${s.id}` === hash)
  const practicing = Boolean(song || (i >= 0 && unitMatch?.[2]))
  document.documentElement.classList.toggle('playing', practicing)

  if (song) {
    unmount = mountPractice(app, { id: song.id, title: song.title, exercises: [song], exitHash: '#canciones' })
  } else if (i >= 0 && unitMatch?.[2]) {
    const current = LESSONS[i]
    const following = LESSONS[i + 1]
    unmount = mountPractice(app, {
      id: current.id,
      title: `${current.code}: ${current.title}`,
      exercises: current.exercises,
      exitHash: `#${current.id}`,
      next: following ? { hash: `#${following.id}`, title: unitLabel(following) } : { hash: '#canciones', title: 'repertorio' },
    })
  } else if (i >= 0) lessonPage(LESSONS[i], i)
  else if (hash === 'canciones') songsPage()
  else if (hash === 'ajustes') settingsPage()
  else if (hash === 'empezar') welcome()
  else if (hash === 'afinar') unmount = calibration()
  else home()

  if (/^nivel-\d+$/.test(hash)) {
    document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' })
  } else {
    window.scrollTo(0, 0)
  }
}

window.addEventListener('hashchange', route)
route()
void store.connectCloud(() => {
  if (['', '#inicio', '#canciones'].includes(location.hash)) route()
})

if (import.meta.env.PROD && import.meta.env.MODE !== 'artifact' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('./sw.js').catch(() => {})
}
