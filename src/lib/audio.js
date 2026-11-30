// Synthesised alert audio — no asset files, no network. All calls are
// gesture-safe: the AudioContext is only created after the first user click.

let ctx = null
let muted = true

export function setMuted(value) {
  muted = Boolean(value)
}

export function isMuted() {
  return muted
}

export function ensureAudio() {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    ctx = new AudioCtx()
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
  return ctx
}

function tone({ freq = 880, to = null, dur = 0.12, gain = 0.06, type = 'sine', at = 0 }) {
  const c = ensureAudio()
  if (!c) return
  const start = c.currentTime + at
  const osc = c.createOscillator()
  const amp = c.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), start + dur)

  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.014)
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur)

  osc.connect(amp)
  amp.connect(c.destination)
  osc.start(start)
  osc.stop(start + dur + 0.03)
}

function noiseBurst(dur = 0.18, gain = 0.05, at = 0) {
  const c = ensureAudio()
  if (!c) return
  const frames = Math.max(1, Math.floor(c.sampleRate * dur))
  const buffer = c.createBuffer(1, frames, c.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < frames; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 2
  }
  const src = c.createBufferSource()
  const filter = c.createBiquadFilter()
  const amp = c.createGain()
  filter.type = 'bandpass'
  filter.frequency.value = 1400
  filter.Q.value = 0.8
  amp.gain.value = gain
  src.buffer = buffer
  src.connect(filter)
  filter.connect(amp)
  amp.connect(c.destination)
  src.start(c.currentTime + at)
}

export function playPing(distance = 100) {
  if (muted) return
  const d = Math.min(200, Math.max(2, distance))
  const near = 1 - d / 200
  const freq = 520 + near * 620
  tone({ freq, dur: 0.085, gain: 0.055 + near * 0.03 })
  tone({ freq: freq * 1.5, dur: 0.05, gain: 0.022, at: 0.075 })
}

export function playClick() {
  if (muted) return
  tone({ freq: 1500, dur: 0.035, gain: 0.022, type: 'triangle' })
}

export function playAlarm(kind = 'collapse') {
  if (muted) return
  if (kind === 'gas') {
    tone({ freq: 740, dur: 0.16, gain: 0.07, type: 'square' })
    tone({ freq: 560, dur: 0.16, gain: 0.07, type: 'square', at: 0.19 })
    tone({ freq: 740, dur: 0.22, gain: 0.07, type: 'square', at: 0.38 })
    noiseBurst(0.2, 0.03, 0.02)
  } else {
    tone({ freq: 320, to: 980, dur: 0.55, gain: 0.075, type: 'sawtooth' })
    tone({ freq: 980, to: 380, dur: 0.45, gain: 0.06, type: 'sawtooth', at: 0.6 })
    noiseBurst(0.3, 0.045, 0.01)
  }
}

export function playChime() {
  if (muted) return
  ;[523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    tone({ freq, dur: 0.34, gain: 0.045, at: i * 0.1, type: 'sine' })
  })
}

export function playDispatch() {
  if (muted) return
  tone({ freq: 440, to: 660, dur: 0.18, gain: 0.05, type: 'triangle' })
  tone({ freq: 660, to: 880, dur: 0.26, gain: 0.05, type: 'triangle', at: 0.2 })
  tone({ freq: 1320, dur: 0.12, gain: 0.03, at: 0.48 })
}

export function playBroadcast() {
  if (muted) return
  tone({ freq: 196, dur: 0.5, gain: 0.06, type: 'square' })
  tone({ freq: 294, dur: 0.5, gain: 0.05, type: 'square', at: 0.08 })
  tone({ freq: 392, to: 196, dur: 0.7, gain: 0.05, type: 'sawtooth', at: 0.6 })
  noiseBurst(0.6, 0.02, 0.55)
}

export function playAcknowledge() {
  if (muted) return
  tone({ freq: 880, dur: 0.09, gain: 0.04, type: 'sine' })
  tone({ freq: 1174.7, dur: 0.16, gain: 0.035, type: 'sine', at: 0.09 })
}
