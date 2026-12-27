import { earnedStickerIds, KID_ROUTINE, KID_REVIEW_CHECKLIST } from '../content/kids'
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
import {
  formatSyncStatus,
  initSyncBindings,
  PASSWORD_MAX,
  PASSWORD_MIN,
  syncClient,
  validatePasswordChangeForm,
  validateRegistrationForm,
} from '../storage/sync'
import { type MascotMood, mascotSvg, stickerSvg } from './mascot'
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
import { hasSpanishVoice, isSpeaking, onVoicesChange, setMicActiveForVoice, speakSpanish, stopSpeech } from './voice'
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

const unitLabel = (unit: Lesson) => {
  if (settings.kidMode && unit.kid) return unit.kid.short
  return unit.kind === 'test' ? unit.code : `${unit.code} · ${unit.short}`
}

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

const voiceButtonHtml = (speakText: string, id = 'voice-btn') =>
  `<button type="button" id="${id}" class="voice-btn" data-speak="${escapeHtml(speakText)}" aria-pressed="${isSpeaking()}" ${
    hasSpanishVoice() ? '' : 'hidden'
  }>${icon(isSpeaking() ? 'stop' : 'speaker')}<span>${isSpeaking() ? 'Parar' : 'Escuchar'}</span></button>`

const mascotBarHtml = (mood: MascotMood, text: string, speakText = text) =>
  `<div class="mascot-bar">
    ${mascotSvg(mood, 76)}
    <div class="mascot-bubble">
      <p>${escapeHtml(text)}</p>
      ${voiceButtonHtml(speakText)}
    </div>
  </div>`

function bindVoiceButtons(root: HTMLElement): () => void {
  const sync = () => {
    const available = hasSpanishVoice()
    const speaking = isSpeaking()
    root.querySelectorAll<HTMLButtonElement>('.voice-btn').forEach((btn) => {
      btn.hidden = !available
      btn.setAttribute('aria-pressed', String(speaking))
      btn.innerHTML = `${icon(speaking ? 'stop' : 'speaker')}<span>${speaking ? 'Parar' : 'Escuchar'}</span>`
    })
  }
  root.querySelectorAll<HTMLButtonElement>('.voice-btn').forEach((btn) => {
    btn.onclick = () => {
      if (isSpeaking()) {
        stopSpeech()
      } else {
        speakSpanish(btn.dataset.speak ?? '')
      }
      sync()
    }
  })
  sync()
  return onVoicesChange(sync)
}

function toggleKidMode() {
  stopSpeech()
  saveSettings({ kidMode: !settings.kidMode })
  route()
}

const nav = (current: string) => {
  const kid = settings.kidMode
  const links: [string, string][] = kid
    ? [
        ['inicio', 'Camino'],
        ['canciones', 'Canciones'],
        ['album', 'Álbum'],
        ['ajustes', 'Ajustes'],
      ]
    : [
        ['inicio', 'Camino'],
        ['canciones', 'Canciones'],
        ['ajustes', 'Ajustes'],
      ]
  const run = store.streak(store.progress.days)
  const starsCount = totalStars()
  const session = syncClient.getSession()
  const accountLabel = session ? escapeHtml(session.nombre) : kid ? 'Entrar' : 'Entrar'
  const accountBtn = `<a href="#cuenta" class="account-link ${kid ? 'is-kid-discreet' : ''}" aria-label="${
    session ? `Tu cuenta: ${escapeHtml(session.nombre)}` : 'Entrar a tu cuenta'
  }">${accountLabel}</a>`
  const snap = syncClient.snapshot()
  const expiredBar =
    snap.kind === 'expired' && current !== 'ajustes'
      ? `<p class="auth-expired-bar" role="status" aria-live="polite">${escapeHtml(
          kid ? 'Vuelve a entrar en Ajustes para guardar en la nube. Aquí no se borró nada.' : 'Tu sesión venció. Tu progreso local sigue guardado; vuelve a entrar en Ajustes.',
        )} <a href="#cuenta">Entrar</a></p>`
      : ''
  return `
  <nav class="top">
    <a class="brand" href="#inicio">Teclas</a>
    <div class="nav-links">
      ${links
        .map(([hash, text]) => `<a href="#${hash}" ${hash === current ? 'aria-current="page"' : ''}>${text}</a>`)
        .join('')}
    </div>
    <button type="button" id="kid-toggle" class="kid-toggle" aria-pressed="${kid}">${
      kid ? 'Modo niño: sí' : 'Modo niño'
    }</button>
    ${accountBtn}
    ${
      kid
        ? ''
        : `<div class="nav-stats" aria-label="Resumen de avance">
            <span class="stat" title="Días seguidos">${icon('flame')}<b>${run}</b></span>
            <span class="stat" title="Estrellas ganadas">${stars(1)}<b>${starsCount}</b></span>
          </div>`
    }
  </nav>${expiredBar}`
}

// ---- Inicio: Camino estilo Duolingo ----

function home() {
  const kid = settings.kidMode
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
        const ariaUnitTitle = kid && unit.kid ? unit.kid.title : unit.title
        const inner = `
          <span class="node-disc">
            ${active ? '<span class="node-ring" aria-hidden="true"></span>' : ''}
            <span class="node-glyph">${mainIcon}</span>
            ${lockBadge}
          </span>
          <span class="node-meta">
            ${active ? `<em class="node-pill">${kid ? '¡Sigue!' : 'Siguiente'}</em>` : ''}
            <b>${escapeHtml(labelText)}</b>
            ${completed ? scoreStars(unit.id) : locked ? '<small>Bloqueada</small>' : ''}
          </span>`

        if (locked) {
          return `<li class="step offset-${offset} ${unit.kind === 'test' ? 'is-test' : ''}">
            <button type="button" class="node ${stateClass}" data-locked-msg="${
              kid
                ? `Termina la lección de antes para abrir ${escapeHtml(labelText)}.`
                : `Completa la unidad anterior para desbloquear ${escapeHtml(unit.code)}.`
            }" aria-disabled="true">
              ${inner}
            </button>
          </li>`
        }
        return `<li class="step offset-${offset} ${unit.kind === 'test' ? 'is-test' : ''}">
          <a class="node ${stateClass}" href="#${unit.id}" aria-label="${escapeHtml(labelText)}: ${escapeHtml(ariaUnitTitle)}">
            ${inner}
          </a>
        </li>`
      })
      .join('')

    const repHtml = repertoire.length
      ? `<div class="level-rep">
          <h3>${kid ? `Canciones del Nivel ${level.number}` : `Repertorio del Nivel ${level.number}`}</h3>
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

    const lvTitle = kid && level.kid ? level.kid.title : level.title
    const lvGoal = kid && level.kid ? level.kid.goal : level.goal

    return `<section class="level-block level-${level.number} ${levelUnlocked ? '' : 'level-locked'}" id="${level.id}">
      <header class="level-banner">
        <div class="level-badge" aria-hidden="true">${icon(lvIconName)}</div>
        <div class="level-info">
          <span class="level-kicker">Nivel ${level.number} de ${LEVELS.length}</span>
          <h2>${escapeHtml(lvTitle)}</h2>
          <p>${escapeHtml(lvGoal)}</p>
        </div>
        ${kid ? '' : `<div class="level-count"><strong>${levelDone}/${level.units.length}</strong><small>completadas</small></div>`}
      </header>
      <ol class="duo-path" aria-label="Unidades del Nivel ${level.number}">${nodes}</ol>
      ${repHtml}
    </section>`
  }).join('')

  if (kid) {
    const heroHeading = next ? (next.kid?.title ?? next.title) : '¡Terminaste todos los niveles!'
    const heroGreeting = next
      ? next.kid?.mascot ?? '¡Vamos a tocar el piano!'
      : '¡Qué increíble! Ganaste todos los stickers del álbum.'
    const shortRoutine = KID_ROUTINE.map(
      (r, i) => `<li class="r-item r-${i}"><b>${r.minutes} min</b><span>${escapeHtml(r.activity)}</span></li>`,
    ).join('')
    const primaryHref = settings.ready ? (next ? `#${next.id}` : '#album') : '#empezar'
    const primaryLabel = !settings.ready ? '¡Empezar!' : next ? '¡Vamos!' : 'Ver mis stickers'

    app.innerHTML = `${nav('inicio')}
      <main>
        <section class="hero duo-hero kid-hero">
          <div class="wrap kid-hero-inner">
            ${mascotBarHtml(next ? 'greet' : 'celebrate', heroGreeting)}
            <h1>${escapeHtml(heroHeading)}</h1>
            <div class="actions hero-actions">
              <a class="button primary" href="${primaryHref}">${primaryLabel}</a>
            </div>
          </div>
        </section>

        <div class="wrap kid-camino">
          <section class="kid-routine-card" aria-label="Tu ratito de piano">
            <h2>Tu ratito de hoy (8 min)</h2>
            <ul class="routine-list">${shortRoutine}</ul>
          </section>
          <p id="lock-toast" class="lock-toast" role="status" hidden></p>
          ${pathHtml}
        </div>
      </main>`

    const toast = document.getElementById('lock-toast')!
    app.querySelectorAll<HTMLButtonElement>('[data-locked-msg]').forEach((btn) => {
      btn.onclick = () => {
        toast.textContent = btn.dataset.lockedMsg ?? ''
        toast.hidden = false
        toast.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }
    })
    return bindVoiceButtons(app)
  }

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
  const kid = settings.kidMode
  const groups = [2, 3, 4, 5]
    .map((num) => {
      const lv = LEVELS.find((l) => l.number === num)!
      const list = SONGS.filter((s) => s.levelNum === num)
      return `<section class="song-group">
        <h2>Nivel ${num}: ${escapeHtml(kid && lv.kid ? lv.kid.title : lv.title)}</h2>
        <ul class="songs">${list.map(songRow).join('')}</ul>
      </section>`
    })
    .join('')
  app.innerHTML = `${nav('canciones')}<main class="wrap">
    ${kid ? mascotBarHtml('greet', '¡Elige una canción y diviértete tocando!') : ''}
    <h1>${kid ? 'Canciones' : 'Repertorio'}</h1>
    <p>${kid ? 'Toca estas melodías despacito y a tu ritmo.' : 'Las 12 piezas del plan de estudio, organizadas por nivel en arreglos listos para practicar.'}</p>${groups}</main>`
  return kid ? bindVoiceButtons(app) : undefined
}

// ---- Álbum de stickers (calculado desde el progreso ya guardado) ----

function albumPage() {
  const earned = earnedStickerIds(store.progress.scores)
  const count = earned.size
  const mood: MascotMood = count > 0 ? 'celebrate' : 'greet'
  const message =
    count === 0
      ? '¡Termina tu primera lección para ganar un sticker!'
      : count === LESSONS.length
        ? '¡Completaste todo el álbum! ¡Qué artista!'
        : `¡Ya ganaste ${count} ${count === 1 ? 'sticker' : 'stickers'}! Sigue jugando para llenar el álbum.`

  const cards = LESSONS.map((lesson) => {
    const stk = lesson.kid?.sticker
    if (!stk) return ''
    const has = earned.has(stk.id)
    return `<li class="sticker-card ${has ? 'is-earned' : ''}">
      ${stickerSvg(stk.motif, stk.color, has, stk.name)}
      <b>${has ? escapeHtml(stk.name) : escapeHtml(lesson.kid?.short ?? lesson.short)}</b>
      <small>${has ? '¡Ganado!' : 'Por ganar'}</small>
    </li>`
  }).join('')

  app.innerHTML = `${nav('album')}
    <main class="wrap album-page">
      ${mascotBarHtml(mood, message)}
      <h1>Álbum de stickers</h1>
      <div class="actions"><a class="button primary" href="#inicio">Ir al camino</a></div>
      <ul class="sticker-grid" aria-label="Stickers del plan">${cards}</ul>
    </main>`
  return bindVoiceButtons(app)
}

// ---- Unidad / Prueba ----

function lessonPage(lesson: Lesson, globalIdx: number) {
  const kid = settings.kidMode
  const kidText = kid ? lesson.kid : undefined
  const level = LEVELS.find((lv) => lv.number === lesson.level)!
  const lvTitle = kid && level.kid ? level.kid.title : level.title
  const locked = isLocked(globalIdx)
  const quizAnswers = new Map<number, number>()
  const checks = store.getReviewChecks(lesson.id)
  const displayTitle = kidText ? kidText.title : lesson.title
  const displaySummary = kidText ? kidText.summary : lesson.summary
  const displayTips = kidText ? kidText.tips : lesson.tips
  const checklist = kid ? KID_REVIEW_CHECKLIST : REVIEW_CHECKLIST

  const quizHtml = lesson.quiz?.length
    ? `<section class="quiz-box" aria-label="Comprobación rápida">
        <h2>${kid ? 'Preguntitas rápidas' : 'Comprobación rápida'}</h2>
        <div class="quiz-list">${lesson.quiz
          .map((q, qi) => {
            const kq = kidText?.quiz?.[qi]
            const qText = kq ? kq.question : q.question
            const qOpts = kq ? kq.options : q.options
            return `<article class="quiz-card" data-q="${qi}">
              <p class="quiz-q"><b>${qi + 1}.</b> ${escapeHtml(qText)}</p>
              <div class="quiz-opts">${qOpts
                .map((opt, oi) => `<button type="button" data-q="${qi}" data-o="${oi}">${escapeHtml(opt)}</button>`)
                .join('')}</div>
              <p class="quiz-feedback" id="qf-${qi}" hidden></p>
            </article>`
          })
          .join('')}</div>
      </section>`
    : ''

  const reviewHtml =
    lesson.kind === 'test'
      ? `<section class="review-box">
          <h2>${kid ? `Así te fue (Nivel ${level.number})` : `Revisión de avance (Nivel ${level.number})`}</h2>
          <p>${kid ? 'Marca lo que lograste hoy:' : 'Grábate tocando y comprueba estos puntos antes de dar por superado el nivel:'}</p>
          <div class="review-list">${checklist
            .map(
              (item, i) => `<label class="check"><input type="checkbox" data-review="${i}" ${checks[i] ? 'checked' : ''}> <span>${escapeHtml(item)}</span></label>`,
            )
            .join('')}</div>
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
      ${pianoMiniMapSvg(zoomedRange, settings.pianoSize, settings.naming, false, kid)}
      ${rangeWarning}
    </div>
    <div class="keys-scroll" tabindex="0" aria-label="${
      showFull ? 'Teclado completo desplazable' : 'Zona ampliada del teclado'
    }">
      ${keyboardSvg(allNotes, settings.naming, showFull ? { fullRange, highlightRange: zoomedRange, kidMode: kid } : { kidMode: kid })}
    </div>`

  const nextAvailable = LESSONS[nextIndex()]
  const spokenLesson = kidText ? `${kidText.mascot} ${kidText.summary} ${kidText.tips.join(' ')}` : ''
  const stickerBanner =
    kid && kidText
      ? `<div class="unit-sticker-pill">${stickerSvg(kidText.sticker.motif, kidText.sticker.color, Boolean(store.progress.scores[lesson.id]), kidText.sticker.name)}<span>${
          store.progress.scores[lesson.id] ? `Ganaste: ${escapeHtml(kidText.sticker.name)}` : `Sticker: ${escapeHtml(kidText.sticker.name)}`
        }</span></div>`
      : ''

  app.innerHTML = `${nav('inicio')}
    <main>
      <section class="lesson-head"><div class="wrap">
        <p class="unit-kicker"><a href="#${level.id}">Nivel ${level.number}: ${escapeHtml(lvTitle)}</a> · ${escapeHtml(lesson.code)} ${scoreStars(lesson.id)}</p>
        <h1>${escapeHtml(displayTitle)}</h1>
        <p class="unit-summary">${escapeHtml(displaySummary)}</p>
        ${kid && kidText ? mascotBarHtml(store.progress.scores[lesson.id] ? 'celebrate' : 'encourage', kidText.mascot, spokenLesson) : ''}
        ${stickerBanner}
        ${staffHtml}
        <div id="lesson-keys-area" class="keys-area">${renderKeysArea()}</div>
      </div></section>
      <div class="wrap lesson-body">
        ${
          locked && nextAvailable
            ? `<div class="lock-banner">
                <p>${
                  kid
                    ? `Primero prueba <b>${escapeHtml(nextAvailable.kid?.short ?? nextAvailable.short)}</b> para abrir esta.`
                    : `En el modo guiado, primero completa <b>${escapeHtml(nextAvailable.code)} · ${escapeHtml(nextAvailable.title)}</b>.`
                }</p>
                <div class="actions">
                  <a class="button primary" href="#${nextAvailable.id}">Ir a ${escapeHtml(kid ? nextAvailable.kid?.short ?? nextAvailable.code : nextAvailable.code)}</a>
                  <button type="button" id="unlock-all">Desbloquear todo el plan</button>
                </div>
              </div>`
            : ''
        }
        <div class="lesson">
          <ul class="tips">${displayTips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
          <div class="exercise-box">
            <h2>${lesson.exercises.length === 1 ? (kid ? 'A tocar' : 'Práctica') : `${lesson.exercises.length} ejercicios`}</h2>
            <ol>${lesson.exercises.map((e) => `<li>${escapeHtml(e.title)}</li>`).join('')}</ol>
            <a class="button primary" href="#${lesson.id}-tocar">${kid ? (lesson.kind === 'test' ? '¡Hacer reto!' : '¡Tocar!') : lesson.kind === 'test' ? 'Hacer prueba' : 'Tocar ahora'}</a>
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
      const kq = kidText?.quiz?.[qi]
      const explain = kq ? kq.explain : q.explain
      quizAnswers.set(qi, oi)
      const card = btn.closest('.quiz-card')!
      card.querySelectorAll<HTMLButtonElement>('button').forEach((b, j) => {
        b.classList.remove('correct', 'wrong', 'kid-try')
        if (j === oi) b.classList.add(oi === q.answer ? 'correct' : kid ? 'kid-try' : 'wrong')
        if (oi !== q.answer && j === q.answer) b.classList.add('correct')
      })
      const fb = document.getElementById(`qf-${qi}`)!
      fb.hidden = false
      fb.className = `quiz-feedback ${oi === q.answer ? 'is-ok' : kid ? 'is-try' : 'is-bad'}`
      fb.textContent = `${oi === q.answer ? (kid ? '¡Muy bien! ' : '¡Exacto! ') : kid ? '¡Casi! Prueba otra vez. ' : 'Casi. '}${explain}`
    }
  })

  app.querySelectorAll<HTMLInputElement>('[data-review]').forEach((box) => {
    box.onchange = () => store.setReviewCheck(lesson.id, Number(box.dataset.review), box.checked)
  })
  return kid ? bindVoiceButtons(app) : undefined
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
      ${keyboardSvg(LESSONS[0].exercises[0].notes, settings.naming, { kidMode: settings.kidMode })}
      <p id="heard" class="heard" aria-live="polite">El navegador te pedirá permiso para usar el micrófono.</p>
      <div class="level" hidden><i></i></div>
      <div class="actions"><button id="listen" class="primary">Encender micrófono</button>
        <a class="button" id="skip" href="#${LESSONS[0].id}">Saltar este paso</a></div></main>`
  const status = document.getElementById('heard')!
  const button = document.getElementById('listen') as HTMLButtonElement
  const level = app.querySelector<HTMLElement>('.level')!
  document.getElementById('skip')!.onclick = () => saveSettings({ ready: true })

  const stop = () => {
    setMicActiveForVoice(false)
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
    stopSpeech()
    setMicActiveForVoice(true)
    try {
      const opened = await openInput(
        'mic',
        440,
        (note) => {
          if (note.type !== 'on' || closed) return
          if (note.midi !== 60) {
            const extra = note.midi % 12 === 0 ? ' (otra octava)' : ''
            status.textContent = `Oí ${fullName(note.midi)}${extra}. Prueba con el Do central.`
            return
          }
          heard.push(note.cents ?? 0)
          if (heard.length < NEEDED) {
            status.textContent = `¡Te oigo! Tócalo ${NEEDED - heard.length === 1 ? 'una vez' : `${NEEDED - heard.length} veces`} más.`
            return
          }
          const cents = [...heard].sort((a, b) => a - b)[Math.floor(NEEDED / 2)]
          const nextA4 = Math.max(427, Math.min(453, Math.round(440 * 2 ** (cents / 1200) * 10) / 10))
          saveSettings({ a4: nextA4, ready: true })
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
      if (closed) {
        setMicActiveForVoice(false)
        return opened.close()
      }
      input = opened
      level.hidden = false
      const filterWarn = opened.micWarnings?.length
        ? ` Aviso: tu navegador dejó activa la ${opened.micWarnings.join(', ')}, que puede deformar el sonido del piano.`
        : ''
      status.textContent = `Toca el Do central ${NEEDED} veces, dejando que suene.${filterWarn}`
      meter()
    } catch (error) {
      setMicActiveForVoice(false)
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

let authTab: 'login' | 'register' = 'login'
let registerDraft = { usuario: '', nombre: '' }
let loginDraftUser = ''
let accountNotice = ''
let accountPanel: 'none' | 'change-pass' | 'delete-account' = 'none'

function settingsPage(focusAccount = false) {
  const kid = settings.kidMode
  const snap = syncClient.snapshot()
  const session = snap.session
  const statusText = formatSyncStatus(snap, kid)
  if (session) accountNotice = ''
  const select = (id: string, text: string, value: string, items: [string, string][]) =>
    `<label class="row"><span>${text}</span><select id="${id}">${items
      .map(([v, t]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${t}</option>`)
      .join('')}</select></label>`

  const accountSection = session
    ? `<section id="tu-cuenta" class="account-box" aria-labelledby="account-heading">
        <h2 id="account-heading">Tu cuenta</h2>
        <p class="account-user">${kid ? 'Hola, ' : 'Conectado como '}<b>${escapeHtml(session.nombre)}</b> (${escapeHtml(session.usuario)})</p>
        <p id="sync-status" class="sync-status is-${snap.kind}" role="status" aria-live="polite">${escapeHtml(statusText)}</p>
        <div class="actions">
          <button type="button" id="sync-now">${kid ? 'Guardar ahora' : 'Sincronizar ahora'}</button>
          <button type="button" id="logout-btn">Cerrar sesión</button>
          <button type="button" id="change-pass-toggle" aria-expanded="${accountPanel === 'change-pass'}" aria-controls="change-pass-panel">Cambiar contraseña</button>
          <button type="button" id="delete-account-toggle" aria-expanded="${accountPanel === 'delete-account'}" aria-controls="delete-account-panel">Borrar mi cuenta</button>
        </div>
        <p id="logout-warn" class="account-msg" role="alert" hidden></p>
        <div id="logout-confirm-actions" class="actions" hidden>
          <button type="button" id="logout-force">Salir igual</button>
          <button type="button" id="logout-cancel">Seguir conectado</button>
        </div>
        <div id="change-pass-panel" class="sub-panel" ${accountPanel === 'change-pass' ? '' : 'hidden'}>
          <h3>Cambiar contraseña</h3>
          <form id="change-pass-form" class="login-form" novalidate>
            <label class="field"><span>Contraseña actual</span>
              <div class="pass-row">
                <input id="chg-current" name="current-password" type="password" autocomplete="current-password" aria-describedby="chg-current-err" required>
                <button type="button" data-toggle-pass="chg-current" aria-pressed="false" aria-controls="chg-current">Mostrar</button>
              </div>
              <span id="chg-current-err" class="field-err" role="alert" aria-live="polite"></span>
            </label>
            <label class="field"><span>Contraseña nueva</span>
              <small class="field-hint" id="chg-new-hint">De ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres.</small>
              <div class="pass-row">
                <input id="chg-new" name="new-password" type="password" autocomplete="new-password" aria-describedby="chg-new-hint chg-new-err" required>
                <button type="button" data-toggle-pass="chg-new" aria-pressed="false" aria-controls="chg-new">Mostrar</button>
              </div>
              <span id="chg-new-err" class="field-err" role="alert" aria-live="polite"></span>
            </label>
            <label class="field"><span>Repetir contraseña nueva</span>
              <div class="pass-row">
                <input id="chg-new2" name="new-password-confirm" type="password" autocomplete="new-password" aria-describedby="chg-new2-err" required>
                <button type="button" data-toggle-pass="chg-new2" aria-pressed="false" aria-controls="chg-new2">Mostrar</button>
              </div>
              <span id="chg-new2-err" class="field-err" role="alert" aria-live="polite"></span>
            </label>
            <div class="actions">
              <button type="submit" id="chg-submit" class="primary">Guardar contraseña</button>
              <button type="button" id="chg-cancel">Cancelar</button>
            </div>
            <p id="change-pass-msg" class="account-msg" role="status" aria-live="polite"></p>
          </form>
        </div>
        <div id="delete-account-panel" class="sub-panel danger-panel" ${accountPanel === 'delete-account' ? '' : 'hidden'}>
          <h3>Borrar mi cuenta</h3>
          <p class="account-note">Esto eliminará tu cuenta y todo su progreso en el servidor, sin vuelta atrás. También se borrará la copia local de esta cuenta en este dispositivo y volverás al progreso sin cuenta.</p>
          <form id="delete-account-form" class="login-form" novalidate>
            <label class="field"><span>Tu contraseña</span>
              <div class="pass-row">
                <input id="del-pass" name="password" type="password" autocomplete="current-password" aria-describedby="del-pass-err" required>
                <button type="button" data-toggle-pass="del-pass" aria-pressed="false" aria-controls="del-pass">Mostrar</button>
              </div>
              <span id="del-pass-err" class="field-err" role="alert" aria-live="polite"></span>
            </label>
            <label class="check-row">
              <input id="del-confirm" type="checkbox" aria-describedby="del-confirm-err">
              <span>Entiendo que se borrará mi cuenta y mi progreso sin vuelta atrás.</span>
            </label>
            <span id="del-confirm-err" class="field-err" role="alert" aria-live="polite"></span>
            <div class="actions">
              <button type="submit" id="del-submit" class="danger-btn">Eliminar mi cuenta definitivamente</button>
              <button type="button" id="del-cancel">Cancelar</button>
            </div>
            <p id="delete-account-msg" class="account-msg" role="status" aria-live="polite"></p>
          </form>
        </div>
      </section>`
    : `<section id="tu-cuenta" class="account-box" aria-labelledby="account-heading">
        <h2 id="account-heading">Tu cuenta</h2>
        <p class="account-note">${
          kid
            ? 'Entrar es opcional. Tu progreso se guarda primero en este aparato.'
            : 'Entrar es opcional: la app funciona igual sin cuenta y primero guarda todo en este dispositivo.'
        }</p>
        ${
          syncClient.hasPendingAnonChoice()
            ? `<div id="anon-choice" class="anon-choice" role="group" aria-label="Progreso en este dispositivo">
                <p><b>¿Sumar a tu cuenta lo que hiciste en este dispositivo?</b></p>
                <div class="actions">
                  <button type="button" id="anon-yes" class="primary">Sí, sumarlo</button>
                  <button type="button" id="anon-no">No, dejarlo aparte</button>
                  <button type="button" id="anon-cancel">Cancelar</button>
                </div>
              </div>`
            : `<div class="mode-switch account-tabs" role="group" aria-label="Opciones de cuenta">
                <button type="button" id="tab-login" aria-pressed="${authTab === 'login'}">Entrar</button>
                <button type="button" id="tab-register" aria-pressed="${authTab === 'register'}">Crear cuenta</button>
              </div>
              ${
                authTab === 'register'
                  ? `${
                      kid
                        ? '<p class="account-kid-tip" role="note">Pide ayuda a un adulto para crear tu cuenta.</p>'
                        : ''
                    }
                    <p class="account-note"><b>Consejo:</b> no uses tu nombre completo ni otros datos personales como usuario.</p>
                    <p class="account-warn" role="note">Guarda bien tu contraseña: como no pedimos correo, solo el administrador puede cambiarla si la olvidas.</p>
                    <form id="register-form" class="login-form" novalidate>
                      <label class="field"><span>Usuario</span>
                        <small class="field-hint" id="reg-user-hint">De 3 a 30 caracteres: letras sin tilde, números, punto (.), guion (-) o guion bajo (_).</small>
                        <input id="reg-user" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" value="${escapeHtml(registerDraft.usuario)}" aria-describedby="reg-user-hint reg-user-err" required>
                        <span id="reg-user-err" class="field-err" role="alert" aria-live="polite"></span>
                      </label>
                      <label class="field"><span>Nombre para mostrar (opcional)</span>
                        <input id="reg-name" name="nickname" type="text" autocomplete="nickname" maxlength="40" value="${escapeHtml(registerDraft.nombre)}" aria-describedby="reg-name-err">
                        <span id="reg-name-err" class="field-err" role="alert" aria-live="polite"></span>
                      </label>
                      <label class="field"><span>Contraseña</span>
                        <small class="field-hint" id="reg-pass-hint">De ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres.</small>
                        <div class="pass-row">
                          <input id="reg-pass" name="password" type="password" autocomplete="new-password" aria-describedby="reg-pass-hint reg-pass-err" required>
                          <button type="button" data-toggle-pass="reg-pass" aria-pressed="false" aria-controls="reg-pass">Mostrar</button>
                        </div>
                        <span id="reg-pass-err" class="field-err" role="alert" aria-live="polite"></span>
                      </label>
                      <label class="field"><span>Repetir contraseña</span>
                        <div class="pass-row">
                          <input id="reg-pass2" name="password-confirm" type="password" autocomplete="new-password" aria-describedby="reg-pass2-err" required>
                          <button type="button" data-toggle-pass="reg-pass2" aria-pressed="false" aria-controls="reg-pass2">Mostrar</button>
                        </div>
                        <span id="reg-pass2-err" class="field-err" role="alert" aria-live="polite"></span>
                      </label>
                      <div class="actions">
                        <button type="submit" id="reg-submit" class="primary">Crear cuenta</button>
                      </div>
                    </form>
                    <p class="auth-switch-line">¿Ya tienes cuenta? <button type="button" id="switch-to-login" class="link-btn">Entrar</button></p>`
                  : `<form id="login-form" class="login-form" novalidate>
                      <label class="field"><span>Usuario</span><input id="login-user" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" value="${escapeHtml(loginDraftUser)}" required></label>
                      <label class="field"><span>Contraseña</span>
                        <div class="pass-row">
                          <input id="login-pass" name="password" type="password" autocomplete="current-password" required>
                          <button type="button" data-toggle-pass="login-pass" aria-pressed="false" aria-controls="login-pass">Mostrar</button>
                        </div>
                      </label>
                      <div class="actions">
                        <button type="submit" id="login-submit" class="primary">Entrar</button>
                      </div>
                    </form>
                    <p class="auth-switch-line">¿No tienes cuenta? <button type="button" id="switch-to-register" class="link-btn">Crear cuenta</button></p>`
              }`
        }
        <p id="auth-msg" class="account-msg" role="status" aria-live="polite">${escapeHtml(
          accountNotice || (snap.kind === 'expired' ? statusText : ''),
        )}</p>
      </section>`

  app.innerHTML = `${nav('ajustes')}
    <main class="wrap narrow"><h1>Ajustes</h1>
      <div class="row"><span>Modo niño<small>Para 6 a 10 años: teclas de colores, frases cortas, voz opcional y álbum de stickers.</small></span>
        <button type="button" id="kid-toggle-settings" class="kid-toggle ${settings.kidMode ? 'primary' : ''}" aria-pressed="${settings.kidMode}">${
          settings.kidMode ? 'Activado (apagar)' : 'Activar Modo niño'
        }</button>
      </div>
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
      <label class="row"><span>Afinación del La, en Hz${
        Math.abs(settings.a4 - 440) >= 8
          ? `<small>Muy distinta de 440 Hz: puede hacer que las notas salgan corridas un semitono o más.</small>`
          : ''
      }</span><input id="a4" type="number" inputmode="decimal" min="400" max="480" step="0.1" value="${settings.a4}"></label>
      <label class="row"><span>Retraso del dispositivo, en milisegundos<small>Solo cuenta en el modo ritmo.</small></span><input id="latency" type="number" inputmode="numeric" min="0" max="400" step="10" value="${Math.round(settings.latency * 1000)}"></label>
      <div class="actions">
        <a class="button" href="#afinar">Calibrar con el micrófono</a>
        ${settings.a4 !== 440 ? '<button type="button" id="reset-a4">Volver a 440 Hz</button>' : ''}
      </div>
      ${accountSection}
      <h2>Tu progreso</h2>
      <p id="saved">${
        session
          ? 'Tu progreso se guarda en este dispositivo y se sincroniza con tu cuenta.'
          : 'Cópialo para guardarlo o pasarlo a otro dispositivo.'
      }</p>
      <div class="actions"><button id="copy">Copiar progreso</button><button id="wipe">Borrar progreso</button></div>
      <label class="paste"><span>Restaurar una copia</span><textarea id="backup" rows="3" placeholder="Pega aquí el texto copiado"></textarea></label>
      <button id="restore">Restaurar</button>
    </main>`
  const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
  const saved = $('saved')
  $('kid-toggle-settings').onclick = () => {
    toggleKidMode()
    document.getElementById('kid-toggle-settings')?.focus()
  }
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
  document.getElementById('reset-a4')?.addEventListener('click', () => {
    saveSettings({ a4: 440 })
    settingsPage()
    document.getElementById('a4')?.focus()
  })

  // ---- Eventos de cuenta ----
  app.querySelectorAll<HTMLButtonElement>('[data-toggle-pass]').forEach((btn) => {
    btn.onclick = () => {
      const targetId = btn.dataset.togglePass!
      const passInput = document.getElementById(targetId) as HTMLInputElement | null
      if (!passInput) return
      const show = passInput.type === 'password'
      passInput.type = show ? 'text' : 'password'
      btn.setAttribute('aria-pressed', String(show))
      btn.textContent = show ? 'Ocultar' : 'Mostrar'
    }
  })

  const switchTab = (next: 'login' | 'register', focusId: string) => {
    authTab = next
    accountNotice = ''
    settingsPage()
    document.getElementById(focusId)?.focus({ preventScroll: true })
  }
  document.getElementById('tab-login')?.addEventListener('click', () => switchTab('login', 'login-user'))
  document.getElementById('switch-to-login')?.addEventListener('click', () => switchTab('login', 'login-user'))
  document.getElementById('tab-register')?.addEventListener('click', () => switchTab('register', 'reg-user'))
  document.getElementById('switch-to-register')?.addEventListener('click', () => switchTab('register', 'reg-user'))

  const setFieldError = (inputId: string, errId: string, text?: string) => {
    const input = document.getElementById(inputId)
    const err = document.getElementById(errId)
    if (err) err.textContent = text ?? ''
    if (input) {
      if (text) input.setAttribute('aria-invalid', 'true')
      else input.removeAttribute('aria-invalid')
    }
  }

  const loginForm = document.getElementById('login-form') as HTMLFormElement | null
  if (loginForm) {
    let loginBusy = false
    const userField = $<HTMLInputElement>('login-user')
    userField.addEventListener('input', () => {
      loginDraftUser = userField.value
    })
    loginForm.onsubmit = async (e) => {
      e.preventDefault()
      if (loginBusy) return
      const passField = $<HTMLInputElement>('login-pass')
      const submitBtn = $<HTMLButtonElement>('login-submit')
      const msg = $('auth-msg')
      const usuario = userField.value
      const clave = passField.value
      loginDraftUser = usuario
      passField.value = ''
      accountNotice = ''
      loginBusy = true
      submitBtn.disabled = true
      msg.textContent = 'Entrando…'
      try {
        const result = await syncClient.login(usuario, clave)
        if (!result.ok) {
          msg.textContent = result.message
          return
        }
        loginDraftUser = ''
        settingsPage()
        document.getElementById(result.needsAnonChoice ? 'anon-yes' : 'tu-cuenta')?.focus()
      } finally {
        loginBusy = false
        if (document.body.contains(submitBtn)) submitBtn.disabled = false
      }
    }
  }

  const regForm = document.getElementById('register-form') as HTMLFormElement | null
  if (regForm) {
    let regBusy = false
    const userField = $<HTMLInputElement>('reg-user')
    const nameField = $<HTMLInputElement>('reg-name')
    const passField = $<HTMLInputElement>('reg-pass')
    const pass2Field = $<HTMLInputElement>('reg-pass2')
    userField.addEventListener('input', () => {
      registerDraft.usuario = userField.value
    })
    nameField.addEventListener('input', () => {
      registerDraft.nombre = nameField.value
    })
    regForm.onsubmit = async (e) => {
      e.preventDefault()
      if (regBusy) return
      const msg = $('auth-msg')
      const submitBtn = $<HTMLButtonElement>('reg-submit')
      accountNotice = ''
      registerDraft = { usuario: userField.value, nombre: nameField.value }

      const check = validateRegistrationForm({
        usuario: userField.value,
        nombre: nameField.value,
        clave: passField.value,
        confirmar: pass2Field.value,
      })
      setFieldError('reg-user', 'reg-user-err', check.errors.usuario)
      setFieldError('reg-name', 'reg-name-err', check.errors.nombre)
      setFieldError('reg-pass', 'reg-pass-err', check.errors.clave)
      setFieldError('reg-pass2', 'reg-pass2-err', check.errors.confirmar)

      if (!check.ok) {
        msg.textContent = 'Revisa los campos marcados.'
        const firstId = check.errors.usuario
          ? 'reg-user'
          : check.errors.nombre
            ? 'reg-name'
            : check.errors.clave
              ? 'reg-pass'
              : 'reg-pass2'
        document.getElementById(firstId)?.focus()
        return
      }

      const usuario = userField.value
      const nombre = nameField.value
      const clave = passField.value
      passField.value = ''
      pass2Field.value = ''
      regBusy = true
      submitBtn.disabled = true
      msg.textContent = 'Creando tu cuenta…'
      try {
        const result = await syncClient.register({ usuario, nombre, clave })
        if (!result.ok) {
          msg.textContent = result.message
          return
        }
        registerDraft = { usuario: '', nombre: '' }
        authTab = 'login'
        settingsPage()
        document.getElementById(result.needsAnonChoice ? 'anon-yes' : 'tu-cuenta')?.focus()
      } finally {
        regBusy = false
        if (document.body.contains(submitBtn)) submitBtn.disabled = false
      }
    }
  }

  document.getElementById('anon-yes')?.addEventListener('click', async () => {
    await syncClient.resolveAnonProgress(true)
    settingsPage()
  })
  document.getElementById('anon-no')?.addEventListener('click', async () => {
    await syncClient.resolveAnonProgress(false)
    settingsPage()
  })
  document.getElementById('anon-cancel')?.addEventListener('click', () => {
    syncClient.cancelPendingLogin()
    settingsPage()
  })
  document.getElementById('sync-now')?.addEventListener('click', async () => {
    const btn = $<HTMLButtonElement>('sync-now')
    btn.disabled = true
    await syncClient.syncNow()
    if (document.getElementById('sync-now')) settingsPage()
  })
  document.getElementById('logout-btn')?.addEventListener('click', async () => {
    const res = await syncClient.logout(false)
    if (!res.ok) {
      const warn = $('logout-warn')
      warn.textContent = res.message
      warn.hidden = false
      $('logout-confirm-actions').hidden = false
      $('logout-cancel').focus()
      return
    }
    accountPanel = 'none'
    settingsPage()
  })
  document.getElementById('logout-force')?.addEventListener('click', async () => {
    await syncClient.logout(true)
    accountPanel = 'none'
    settingsPage()
  })
  document.getElementById('logout-cancel')?.addEventListener('click', () => {
    $('logout-warn').hidden = true
    $('logout-confirm-actions').hidden = true
  })

  // Paneles de cuenta con sesión: cambiar contraseña y borrar cuenta.
  document.getElementById('change-pass-toggle')?.addEventListener('click', () => {
    accountPanel = accountPanel === 'change-pass' ? 'none' : 'change-pass'
    settingsPage()
    if (accountPanel === 'change-pass') document.getElementById('chg-current')?.focus()
  })
  document.getElementById('chg-cancel')?.addEventListener('click', () => {
    accountPanel = 'none'
    settingsPage()
    document.getElementById('change-pass-toggle')?.focus()
  })
  const chgForm = document.getElementById('change-pass-form') as HTMLFormElement | null
  if (chgForm) {
    let chgBusy = false
    chgForm.onsubmit = async (e) => {
      e.preventDefault()
      if (chgBusy) return
      const curField = $<HTMLInputElement>('chg-current')
      const newField = $<HTMLInputElement>('chg-new')
      const new2Field = $<HTMLInputElement>('chg-new2')
      const submitBtn = $<HTMLButtonElement>('chg-submit')
      const msg = $('change-pass-msg')
      const check = validatePasswordChangeForm({
        actual: curField.value,
        nueva: newField.value,
        confirmar: new2Field.value,
      })
      setFieldError('chg-current', 'chg-current-err', check.errors.actual)
      setFieldError('chg-new', 'chg-new-err', check.errors.nueva)
      setFieldError('chg-new2', 'chg-new2-err', check.errors.confirmar)
      if (!check.ok) {
        msg.textContent = 'Revisa los campos marcados.'
        const firstId = check.errors.actual ? 'chg-current' : check.errors.nueva ? 'chg-new' : 'chg-new2'
        document.getElementById(firstId)?.focus()
        return
      }
      const actual = curField.value
      const nueva = newField.value
      curField.value = ''
      newField.value = ''
      new2Field.value = ''
      chgBusy = true
      submitBtn.disabled = true
      msg.textContent = 'Guardando contraseña…'
      try {
        const res = await syncClient.changePassword(actual, nueva)
        if (!res.ok) {
          if (res.status === 401) {
            settingsPage()
            return
          }
          msg.textContent = res.message
          return
        }
        msg.textContent = 'Contraseña actualizada.'
      } finally {
        chgBusy = false
        if (document.body.contains(submitBtn)) submitBtn.disabled = false
      }
    }
  }

  document.getElementById('delete-account-toggle')?.addEventListener('click', () => {
    accountPanel = accountPanel === 'delete-account' ? 'none' : 'delete-account'
    settingsPage()
    if (accountPanel === 'delete-account') document.getElementById('del-pass')?.focus()
  })
  document.getElementById('del-cancel')?.addEventListener('click', () => {
    accountPanel = 'none'
    settingsPage()
    document.getElementById('delete-account-toggle')?.focus()
  })
  const delForm = document.getElementById('delete-account-form') as HTMLFormElement | null
  if (delForm) {
    let delBusy = false
    delForm.onsubmit = async (e) => {
      e.preventDefault()
      if (delBusy) return
      const passField = $<HTMLInputElement>('del-pass')
      const confirmCheck = $<HTMLInputElement>('del-confirm')
      const submitBtn = $<HTMLButtonElement>('del-submit')
      const msg = $('delete-account-msg')
      const passErr = passField.value ? undefined : 'Escribe tu contraseña para confirmar.'
      const confirmErr = confirmCheck.checked
        ? undefined
        : 'Marca la casilla para confirmar que entiendes que no hay vuelta atrás.'
      setFieldError('del-pass', 'del-pass-err', passErr)
      setFieldError('del-confirm', 'del-confirm-err', confirmErr)
      if (passErr || confirmErr) {
        msg.textContent = 'Revisa los campos marcados.'
        document.getElementById(passErr ? 'del-pass' : 'del-confirm')?.focus()
        return
      }
      const clave = passField.value
      passField.value = ''
      delBusy = true
      submitBtn.disabled = true
      msg.textContent = 'Borrando tu cuenta…'
      try {
        const res = await syncClient.deleteAccount(clave)
        if (!res.ok) {
          if (res.status === 401) {
            settingsPage()
            return
          }
          msg.textContent = res.message
          return
        }
        accountPanel = 'none'
        authTab = 'login'
        accountNotice = 'Tu cuenta fue eliminada. Ahora usas el progreso de este dispositivo.'
        settingsPage()
        document.getElementById('tu-cuenta')?.focus()
      } finally {
        delBusy = false
        if (document.body.contains(submitBtn)) submitBtn.disabled = false
      }
    }
  }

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
    const signedIn = Boolean(syncClient.getSession())
    if (!armed) {
      armed = true
      $('wipe').textContent = signedIn ? '¿Seguro? También se borrará en tu cuenta' : '¿Seguro? Borrar todo'
      return
    }
    store.clearProgress()
    armed = false
    $('wipe').textContent = 'Borrar progreso'
    saved.textContent = signedIn ? 'Progreso borrado en este dispositivo y pendiente de borrar en tu cuenta.' : 'Progreso borrado.'
  }
  if (focusAccount) {
    document.getElementById('tu-cuenta')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    const focusId = session ? 'sync-now' : authTab === 'register' ? 'reg-user' : 'login-user'
    document.getElementById(focusId)?.focus({ preventScroll: true })
  }
}

// ---- Rutas ----

function route() {
  stopSpeech()
  setMicActiveForVoice(false)
  unmount()
  unmount = () => {}
  document.documentElement.classList.toggle('kid-mode', settings.kidMode)
  const hash = location.hash.slice(1)
  const unitMatch = /^((?:u\d+-\d+|nivel-\d+-prueba))(-tocar)?$/.exec(hash)
  const i = unitMatch ? LESSONS.findIndex((l) => l.id === unitMatch[1]) : -1
  const song = SONGS.find((s) => `cancion-${s.id}` === hash)
  const practicing = Boolean(song || (i >= 0 && unitMatch?.[2]))
  document.documentElement.classList.toggle('playing', practicing)

  let maybeUnmount: void | (() => void) = undefined
  if (song) {
    unmount = mountPractice(app, { id: song.id, title: song.title, exercises: [song], exitHash: '#canciones' })
  } else if (i >= 0 && unitMatch?.[2]) {
    const current = LESSONS[i]
    const following = LESSONS[i + 1]
    unmount = mountPractice(app, {
      id: current.id,
      title: settings.kidMode && current.kid ? current.kid.title : `${current.code}: ${current.title}`,
      exercises: current.exercises,
      exitHash: `#${current.id}`,
      next: following ? { hash: `#${following.id}`, title: unitLabel(following) } : { hash: settings.kidMode ? '#album' : '#canciones', title: settings.kidMode ? 'tu álbum' : 'repertorio' },
      sticker: current.kid?.sticker,
      kidPrompt: current.kid?.mascot,
    })
  } else if (i >= 0) maybeUnmount = lessonPage(LESSONS[i], i)
  else if (hash === 'canciones') maybeUnmount = songsPage()
  else if (hash === 'album') maybeUnmount = albumPage()
  else if (hash === 'ajustes') settingsPage(false)
  else if (hash === 'cuenta') settingsPage(true)
  else if (hash === 'empezar') welcome()
  else if (hash === 'afinar') unmount = calibration()
  else maybeUnmount = home()
  if (typeof maybeUnmount === 'function') unmount = maybeUnmount

  const kidBtn = document.getElementById('kid-toggle')
  if (kidBtn) kidBtn.onclick = toggleKidMode

  if (/^nivel-\d+$/.test(hash)) {
    document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' })
  } else if (hash !== 'cuenta') {
    window.scrollTo(0, 0)
  }
}

window.addEventListener('hashchange', route)
route()
initSyncBindings(
  () => {
    // Nunca interrumpir la pantalla de práctica al cambiar el estado de sincronización.
    if (document.documentElement.classList.contains('playing')) return
    const statusEl = document.getElementById('sync-status')
    if (statusEl) {
      const snap = syncClient.snapshot()
      statusEl.className = `sync-status is-${snap.kind}`
      statusEl.textContent = formatSyncStatus(snap, settings.kidMode)
    }
    const hash = location.hash.slice(1)
    if (hash === 'ajustes' || hash === 'cuenta') {
      const loginActive = document.activeElement?.closest('#login-form, #register-form, #change-pass-form, #delete-account-form')
      if (!loginActive) {
        const snap = syncClient.snapshot()
        const authMsg = document.getElementById('auth-msg')
        if (authMsg && snap.kind === 'expired') authMsg.textContent = formatSyncStatus(snap, settings.kidMode)
      }
    }
  },
  () => {
    if (['', '#inicio', '#canciones', '#album'].includes(location.hash)) route()
  },
)
void store.connectCloud(() => {
  if (['', '#inicio', '#canciones', '#album'].includes(location.hash)) route()
})

if (import.meta.env.PROD && import.meta.env.MODE !== 'artifact' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('./sw.js').catch(() => {})
}
