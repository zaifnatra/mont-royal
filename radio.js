// Original loops. Music is scheduled on the audio clock, independent of frame rate.
const stations = ['Café de nuit', 'Métro bleu', 'Vent du mont']
let audio,
  master,
  hiss,
  beat = 0,
  nextBeat = 0,
  station = 0,
  playing = false
function note(midi, at, length, volume, wave = 'sine', slide = 0) {
  const osc = audio.createOscillator(),
    env = audio.createGain()
  osc.type = wave
  const hz = 440 * 2 ** ((midi - 69) / 12)
  osc.frequency.setValueAtTime(hz, at)
  osc.frequency.exponentialRampToValueAtTime(hz * 2 ** (slide / 12), at + length)
  env.gain.setValueAtTime(0, at)
  env.gain.linearRampToValueAtTime(volume, at + 0.018)
  env.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(env).connect(master)
  osc.start(at)
  osc.stop(at + length)
}
function brush(at, duration, amount, freq) {
  const src = audio.createBufferSource(),
    filter = audio.createBiquadFilter(),
    env = audio.createGain()
  src.buffer = hiss
  filter.type = 'bandpass'
  filter.frequency.value = freq
  env.gain.setValueAtTime(amount, at)
  env.gain.exponentialRampToValueAtTime(0.0001, at + duration)
  src.connect(filter).connect(env).connect(master)
  src.start(at)
  src.stop(at + duration)
}
const chords = [
  [41, 57, 60, 64, 67],
  [40, 55, 59, 62, 67],
  [38, 53, 57, 60, 64],
  [43, 53, 59, 62, 69],
]
function schedule() {
  if (!playing || station === 2) return
  if (nextBeat < audio.currentTime) nextBeat = audio.currentTime + 0.035
  const step = station ? 0.131 : 0.194
  while (nextBeat < audio.currentTime + 0.16) {
    const k = beat % 16,
      chord = chords[Math.floor(beat / 16) % 4],
      at = nextBeat + (!station && k % 2 ? 0.04 : 0)
    if (k === 0 || k === 7 || k === 10) {
      chord
        .slice(1)
        .forEach((p, i) =>
          note(p + station * 12, at + i * 0.012, step * 11, 0.046, station ? 'triangle' : 'sine'),
        )
      note(chord[0] + (k === 10 ? 7 : 0), at, 0.81, 0.145, 'triangle')
    }
    if (k % 4 === 0) note(46, at, 0.25, 0.21, 'sine', -22)
    if (k % 8 === 4) brush(at, 0.31, 0.09, 1600)
    if (k % 2 === 0 || station) brush(at, 0.1, k % 4 === 2 ? 0.075 : 0.032, 6500)
    if ([2, 5, 9, 12, 14].includes(k)) {
      const pitch = chord[1 + ((k + Math.floor(beat / 32)) % 4)] + 12
      note(pitch, at, 1.52, 0.066)
      note(pitch + 12, at, 0.32, 0.015)
    }
    nextBeat += step
    beat++
  }
}
function initAudio() {
  audio = new AudioContext()
  master = audio.createGain()
  master.gain.value = 0
  master.connect(audio.destination)
  hiss = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate)
  const samples = hiss.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const wind = audio.createBufferSource(),
    filter = audio.createBiquadFilter(),
    amp = audio.createGain()
  wind.buffer = hiss
  wind.loop = true
  filter.frequency.value = 320
  amp.gain.value = 0.18
  wind.connect(filter).connect(amp).connect(master)
  wind.start()
  const lfo = audio.createOscillator(),
    depth = audio.createGain()
  lfo.frequency.value = 0.11
  depth.gain.value = 160
  lfo.connect(depth).connect(filter.frequency)
  lfo.start()
  setInterval(schedule, 65)
}
function tune(on) {
  if (!audio) initAudio()
  audio.resume()
  playing = on
  master.gain.setTargetAtTime(on ? (station === 2 ? 2 : 0.72) : 0, audio.currentTime, 0.045)
  schedule()
  icon('play', on ? 'pause' : 'play')
  icon('sound', on ? 'volume' : 'mute')
  $('tune').textContent = stations[station]
}
