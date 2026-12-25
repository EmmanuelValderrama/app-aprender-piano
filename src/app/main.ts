import { LESSONS } from '../content/lessons'
import { SONGS } from '../content/songs'
import { starsFor } from '../engine/session'
import { type LiveInput, midiSupported, openInput, type Source } from '../input/input'
import { fullName, type Naming } from '../input/notes'
import * as store from '../storage/store'
import { mountPractice } from './practice'
import { escapeHtml, keyboardSvg, stars } from './ui'
import './style.css'

const app = document.getElementById('app')!
let unmount = () => {}

const { settings, saveSettings } = store
const scoreStars = (id: string) => {
  const score = store.progress.scores[id]
  return score ? stars(starsFor(score.accuracy)) : ''
}

const nav = (current: string) => `
  <nav class="top"><a class="brand" href="#inicio">Teclas</a>
    ${[['inicio', 'Lecciones'], ['canciones', 'Canciones'], ['ajustes', 'Ajustes']]
      .map(([hash, text]) => `<a href="#${hash}" ${hash === current ? 'aria-current="page"' : ''}>${text}</a>`)
      .join('')}<claude-share></claude-share></nav>`

// ---- Inicio ----

function home() {
  const { scores, days } = store.progress
  const done = LESSONS.filter((l) => scores[l.id]).length
  const next = LESSONS.find((l) => !scores[l.id])
  const run = store.streak(days)
  const status = [
    done ? `${done} de ${LESSONS.length} lecciones` : '',
    run ? `${run} ${run === 1 ? 'día seguido' : 'días seguidos'}` : '',
  ].filter(Boolean)
  app.innerHTML = `${nav('inicio')}
    <main>
      <section class="hero">
        <div class="intro">
          <h1>${next ? (done ? escapeHtml(next.title) : 'Aprende a tocar el piano') : 'Terminaste las 10 lecciones'}</h1>
          <p>${
            done
              ? `${status.join(' y ')}.`
              : 'Pon el teléfono o la tablet en el atril. La app muestra qué tocar, te escucha y espera a que aciertes.'
          }</p>
          <a class="button primary" href="${settings.ready ? (next ? `#${next.id}` : '#canciones') : '#empezar'}">${
            !settings.ready ? 'Empezar' : next ? `Ir a la lección ${LESSONS.indexOf(next) + 1}` : 'Tocar canciones'
          }</a>
        </div>
        <ol class="path" aria-label="Lecciones">${LESSONS.map(
          (l, i) => `<li class="${l === next ? 'next' : ''} ${[1, 2, 4, 5, 6, 8, 9].includes(i + 1) ? 'sharp' : ''}">
            <a href="#${l.id}" aria-label="Lección ${i + 1}: ${escapeHtml(l.title)}">
              ${scoreStars(l.id)}<b>${i + 1}</b><span>${escapeHtml(l.short)}</span></a></li>`,
        ).join('')}</ol>
      </section>
      <section class="wrap"><h2>Canciones</h2>${songList()}</section>
    </main>`
}

const songList = () => `<ul class="songs">${SONGS.map(
  (s) => `<li><a href="#cancion-${s.id}">
    ${contour(s.notes)}<span><b>${escapeHtml(s.title)}</b><small>${escapeHtml(s.origin)}</small></span>
    <em>${scoreStars(s.id) || s.level}</em></a></li>`,
).join('')}</ul>`

/** El comienzo de la canción, dibujado como barras: sirve de portada. */
function contour(notes: (typeof SONGS)[number]['notes']) {
  const shown = notes.filter((n) => n.beat < 16)
  const low = Math.min(...shown.map((n) => n.midi))
  return `<svg viewBox="0 0 160 56" aria-hidden="true">${shown
    .map((n) => `<rect x="${n.beat * 10 + 1}" y="${46 - (n.midi - low) * 4}" width="${n.duration * 10 - 2}" height="7" rx="2"/>`)
    .join('')}</svg>`
}

function songsPage() {
  app.innerHTML = `${nav('canciones')}<main class="wrap"><h1>Canciones</h1>
    <p>Melodías de dominio público, en arreglos de una sola voz. Se tocan con la mano derecha.</p>${songList()}</main>`
}

// ---- Lección ----

function lessonPage(i: number) {
  const lesson = LESSONS[i]
  app.innerHTML = `${nav('inicio')}
    <main>
      <section class="lesson-head"><div class="wrap">
        <p>Lección ${i + 1} ${scoreStars(lesson.id)}</p><h1>${escapeHtml(lesson.title)}</h1>
        ${keyboardSvg(lesson.exercises.flatMap((e) => e.notes), settings.naming)}
      </div></section>
      <div class="wrap lesson">
        <ul class="tips">${lesson.tips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
        <div><h2>${lesson.exercises.length} ejercicios</h2>
          <ol>${lesson.exercises.map((e) => `<li>${escapeHtml(e.title)}</li>`).join('')}</ol>
          <a class="button primary" href="#${lesson.id}-tocar">Tocar</a></div>
      </div>
    </main>`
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
        location.hash = 'leccion-1'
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
        <a class="button" id="skip" href="#leccion-1">Saltar este paso</a></div></main>`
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
          // Un piano muy desafinado puede sonar como la tecla vecina.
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
          button.outerHTML = '<a class="button primary" href="#leccion-1">Ir a la lección 1</a>'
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
      ${select('source', 'Tocas con', settings.source, SOURCES.map(([v, t]) => [v, t]))}
      ${select('keyboard', 'Teclado en pantalla', settings.keyboard, [['touch', 'Tocable'], ['guide', 'Solo guía'], ['hidden', 'Oculto']])}
      ${select('naming', 'Nombres de las notas', settings.naming, [['do', 'Do Re Mi'], ['c', 'C D E']])}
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
  $<HTMLSelectElement>('source').onchange = (e) => {
    chooseSource((e.target as HTMLSelectElement).value as Source)
    settingsPage()
    $('source').focus()
  }
  $('keyboard').onchange = (e) => saveSettings({ keyboard: (e.target as HTMLSelectElement).value as store.KeyboardView })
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
  const lesson = /^(leccion-\d+)(-tocar)?$/.exec(hash)
  const i = lesson ? LESSONS.findIndex((l) => l.id === lesson[1]) : -1
  const song = SONGS.find((s) => `cancion-${s.id}` === hash)
  const practicing = Boolean(song || (i >= 0 && lesson?.[2]))
  document.documentElement.classList.toggle('playing', practicing)
  if (song) {
    unmount = mountPractice(app, { id: song.id, title: song.title, exercises: [song], exitHash: '#canciones' })
  } else if (i >= 0 && lesson?.[2]) {
    const following = LESSONS[i + 1]
    unmount = mountPractice(app, {
      id: LESSONS[i].id,
      title: `Lección ${i + 1}`,
      exercises: LESSONS[i].exercises,
      exitHash: `#${LESSONS[i].id}`,
      next: following ? { hash: `#${following.id}`, title: following.title } : { hash: '#canciones', title: 'canciones' },
    })
  } else if (i >= 0) lessonPage(i)
  else if (hash === 'canciones') songsPage()
  else if (hash === 'ajustes') settingsPage()
  else if (hash === 'empezar') welcome()
  else if (hash === 'afinar') unmount = calibration()
  else home()
  window.scrollTo(0, 0)
}

window.addEventListener('hashchange', route)
route()
void store.connectCloud(() => {
  if (['', '#inicio', '#canciones'].includes(location.hash)) route()
})

if (import.meta.env.PROD && import.meta.env.MODE !== 'artifact' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('./sw.js').catch(() => {})
}
