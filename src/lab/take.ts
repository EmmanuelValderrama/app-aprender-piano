/** Una nota pedida durante la prueba. Tiempos en segundos desde el inicio de la grabación. */
export type Label = {
  midi: number
  from: number
  to: number
  /** Nota que se detectó, o null si no se detectó ninguna. */
  detected: number | null
  latencyMs: number | null
  cents: number | null
}

export type Take = { device: string; sampleRate: number; a4: number; labels: Label[] }

export const GOAL = { accuracy: 0.95, latencyMs: 150, lowest: 48, highest: 84 }

export function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

export function summarize(labels: Label[]) {
  const hits = labels.filter((label) => label.detected === label.midi)
  const numbers = (key: 'latencyMs' | 'cents') =>
    hits.map((label) => label[key]).filter((value) => value !== null)
  const accuracy = labels.length ? hits.length / labels.length : 0
  const latencyMs = median(numbers('latencyMs'))
  return {
    total: labels.length,
    hits: hits.length,
    accuracy,
    latencyMs,
    cents: median(numbers('cents')),
    passed: accuracy >= GOAL.accuracy && latencyMs !== null && latencyMs < GOAL.latencyMs,
  }
}
