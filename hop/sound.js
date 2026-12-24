// Martial score and combat effects, all synthesized. Each course has a low
// drone, a marching drum pattern and a sparse brass motif. The first line is
// the harmony (one chord per bar). Each motif uses scale degrees, with dots for
// rests and - for ties. Drums: k kick, s snare, t tom, T low tom, . rest.
const minor = [0, 2, 3, 5, 7, 8, 10]
const phrygian = [0, 1, 3, 5, 7, 8, 10]
const harmonic = [0, 2, 3, 5, 7, 8, 11]
// Locrian: a flat second and a tritone where the fifth should be.
const locrian = [0, 1, 3, 5, 6, 8, 10]

// A slow, low horn call.
const call = [
  '1---.5..', '4---3...', '1---.5.6', '5-------',
  '1---.5..', '6---5...', '4---3.2.', '1-------',
  '........', '5---4...', '3---2...', '5-------',
  '1---.3..', '4---6.5.', '4---2...', '1-------'
]
// A marching figure on repeated notes.
const march = [
  '1.1.5---', '4.4.3---', '1.1.6-5-', '5-------',
  '3.3.4---', '5.5.6---', '5.4.3.2.', '1-------',
  '8---7---', '6---5---', '4.4.3.4.', '5-------',
  '1.1.5---', '6.6.5---', '4.3.2.7.', '1-------'
]
// Long, ominous tones.
const dirge = [
  '1-------', '2-------', '1-------', '7-------',
  '1-------', '4---3---', '2-------', '1-------',
  '5-------', '6---5---', '4-------', '5-------',
  '1-------', '2---1---', '7-------', '1-------'
]

// Survival horror: a creeping figure that keeps leaning on the flat second.
const creep = [
  '1-------', '........', '2-------', '........',
  '1---.5--', '........', '1---2---', '........',
  '5-------', '........', '4---2---', '........',
  '1-------', '........', '2---1---', '........'
]

export const HORROR = 9
const scores = [
  { // Meadow · a dusty march
    root: 62, scale: minor, tempo: 112, swing: .5, chords: '1164116511641465',
    lead: march, bass: '1..51..5', drums: 'k..sk.s.'
  },
  { // Tropics · toms under a low horn call
    root: 60, scale: minor, tempo: 104, swing: .52, chords: '1641164511643165',
    lead: call, bass: '1..5.1..', drums: 'k.tsk.t.'
  },
  { // Carnival · a driving, uneasy march
    root: 64, scale: harmonic, tempo: 124, swing: .5, chords: '1615146516151465',
    lead: march, bass: '1...5...', drums: 'k.sk.ks.'
  },
  { // Fjord · wind, a distant drum and a held drone
    root: 64, scale: minor, tempo: 96, swing: .5, chords: '1161146111641651',
    lead: dirge, bass: '1....5..', drums: 'T.......'
  },
  { // Clock · machinery turning under a phrygian call
    root: 60, scale: phrygian, tempo: 120, swing: .5, chords: '1121162111216521',
    lead: call, bass: '1.5.1.5.', drums: 'k.s.k.s.'
  },
  { // Reef · storm swells and slow war drums
    root: 59, scale: minor, tempo: 108, swing: .5, chords: '1641164511643165',
    lead: dirge, bass: '1..55..5', drums: 'T..sT.s.'
  },
  { // Cinder · heavy toms and a low horn ostinato
    root: 65, scale: minor, tempo: 118, swing: .52, chords: '1165116511643651',
    lead: march, bass: '1..1.5.1', drums: 'T.tsT.ts'
  },
  { // Neon · an industrial pulse
    root: 61, scale: phrygian, tempo: 132, swing: .5, chords: '1121162111216521',
    lead: call, bass: '1.81.85.', drums: 'k.skk.sk'
  },
  { // Eclipse · a funeral drone with a distant echo
    root: 63, scale: harmonic, tempo: 92, swing: .5, chords: '1145116511641571',
    lead: dirge, bass: '1.....5.', drums: 'T...t...'
  },
  { // Zombies · a heartbeat, a sick drone and things moving in the dark
    root: 50, scale: locrian, tempo: 66, swing: .5, chords: '1111211151112111',
    lead: creep, bass: '1.......', drums: 'k.k.....'
  }
]

// The battle theme shares the course's tonic. Later phases add parts to the
// same phrase so the music keeps building as the boss changes tactics.
const battle = {
  scale: minor, swing: .5, chords: '1161156116461165',
  lead: [
    '1.1.1.5.', '6-5-4.3.', '1.1.1.5.', '7---5...',
    '1.1.1.5.', '6-5-4.6.', '5.4.3.2.', '1---....',
    '8.8.7.5.', '6---5...', '4.4.3.2.', '5---....',
    '1.1.1.5.', '6-5-4.3.', '2.3.4.7.', '1---....'
  ],
  bass: ['1..51.5.', '1.151.51', '18151.81'],
  drums: ['k.s.k.s.', 'k.skk.sk', 'kkskkksk']
}

const hz = midi => 440 * 2 ** ((midi - 69) / 12)
const minInterval = {
  land: .125, empty: .24, flesh: .05, headshot: .05, winded: 1, breath: .5, gunfire: .05, defeat: 2, splatter: .08, bite: .15, spit: .2, acid: .1, fuse: .3, slam: .5, growl: .8, roar: 2, punch: .3, danger: .20, reload: .75, warn: .48,
  shield: .16, break: .32, boom: .07, shieldHit: .12, swap: .08, wave: .34, boost: .28, bossDown: 1, phase: .55
}

export function createAudio() {
  // master gates everything; music and effects each have their own volume.
  let ctx, master, music, musicVolume, effects, left, right, sideL, sideR, noise, bass
  let paused = false, muted = false, disabled = false
  const volume = { music: 1, effects: 1 }
  let level = 0, step = 0, next = 0, timer
  let phase = 0, requestedPhase = 0, resumeStep = 0, tempo = scores[0].tempo
  const voices = new Set(), last = new Map()

  function setup() {
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -13
    limiter.knee.value = 8
    limiter.ratio.value = 6
    limiter.release.value = .14
    limiter.connect(ctx.destination)
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(limiter)
    musicVolume = ctx.createGain()
    musicVolume.connect(master)
    music = ctx.createGain()
    music.connect(musicVolume)
    effects = ctx.createGain()
    effects.connect(master)
    applyVolume()
    function pan(position, to) {
      const bus = ctx.createStereoPanner()
      bus.pan.value = position
      bus.connect(to)
      return bus
    }
    left = pan(-.37, music)
    right = pan(.37, music)
    sideL = pan(-.37, effects)
    sideR = pan(.37, effects)
    const wave = (...partials) => ctx.createPeriodicWave(
      new Float32Array(partials.length + 1), new Float32Array([0, ...partials]))
    bass = wave(1, .5, .3, .18, .1, .05)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }

  // Every sound has a finite envelope and stop time, including the voices
  // scheduled slightly ahead for the music. No background loops or audio files.
  function envelope(src, signal, bus, t, length, gain, attack, hold = 0) {
    const volume = ctx.createGain()
    const g = volume.gain
    g.setValueAtTime(0, t)
    g.linearRampToValueAtTime(gain, t + attack)
    if (hold) g.linearRampToValueAtTime(gain * .72, t + attack + hold)
    g.exponentialRampToValueAtTime(.00001, t + length)
    signal.connect(volume).connect(bus)
    src.onended = () => voices.delete(src)
    voices.add(src)
    src.start(t)
    src.stop(t + length + .005)
  }

  function tone(t, f, length, gain, wave = 'sine', to = f, bus = effects, hold = 0, attack = .004) {
    const o = ctx.createOscillator()
    if (typeof wave === 'string') o.type = wave
    else o.setPeriodicWave(wave)
    o.frequency.setValueAtTime(f, t)
    if (f !== to) o.frequency.exponentialRampToValueAtTime(to, t + length * .45)
    envelope(o, o, bus, t, length, gain, attack, hold)
  }

  // Filtered noise: bandpass by default, or highpass/lowpass for cracks and rumble.
  function puff(t, f, length, gain, bus = effects, to = f, attack = .002, type = 'bandpass', q = .86) {
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter()
    // Looped, so a long swell isn't cut off when the one-second clip runs out.
    src.buffer = noise
    src.loop = true
    src.playbackRate.value = .91 + .18 * Math.random()
    band.type = type
    band.frequency.setValueAtTime(f, t)
    if (f !== to) band.frequency.exponentialRampToValueAtTime(to, t + length * .6)
    band.Q.value = q
    src.connect(band)
    envelope(src, band, bus, t, length, gain, attack)
  }

  // One human breath, in or out: rushing air shaped by a throat and mouth. The
  // resonances stay put, as they do in a real mouth; sliding them sounds like
  // a broom. Air flow wavers, breaths in build and stop short, and breaths out
  // start with a push and die away. voiced adds a trace of throat to a hard one.
  function breath(t, out, length, gain, open, voiced = 0) {
    const src = ctx.createBufferSource(), flow = ctx.createGain(), curve = new Float32Array(72)
    src.buffer = noise
    src.loop = true
    let waver = 0
    for (let i = 0; i < curve.length; i++) {
      const x = i / (curve.length - 1)
      waver += (Math.random() * 2 - 1 - waver) * .45
      const shape = out
        ? Math.min(1, x / .09) * Math.exp(-2.5 * x) * Math.min(1, (1 - x) / .3)
        : (.25 + .75 * x) * Math.min(1, x / .2) * Math.min(1, (1 - x) / .16)
      curve[i] = gain * shape * (1 + .3 * waver)
    }
    curve[0] = curve[curve.length - 1] = 0
    flow.gain.setValueAtTime(0, 0)
    flow.gain.setValueCurveAtTime(curve, t, length)
    flow.connect(effects)
    // Throat and mouth: an open "hah" going out, a tighter "hih" coming in.
    // Through the nose at rest, the upper resonances fade.
    const size = .96 + .08 * Math.random()
    const mouth = out
      ? [[260, 1.2, .5], [690, 4, 1], [1180, 5, .8 * open + .15], [2550, 6, .5 * open], [3500, 5, .22 * open]]
      : [[420, 3, .45], [1050, 4, .55], [1750, 5, .9 * open + .1], [2700, 6, .65 * open], [3900, 4, .3 * open]]
    const into = ctx.createGain()
    src.connect(into)
    for (const [f, q, level] of mouth) {
      const band = ctx.createBiquadFilter(), part = ctx.createGain()
      band.type = 'bandpass'
      band.frequency.value = f * size
      band.Q.value = q
      // Narrow bands let less noise through, so even them out.
      part.gain.value = level * Math.sqrt(q * 1200 / f)
      into.connect(band).connect(part).connect(flow)
    }
    const sources = [src]
    if (voiced > 0) {
      const cords = ctx.createOscillator(), level = ctx.createGain(), pitch = 118 + 14 * Math.random()
      cords.type = 'sawtooth'
      cords.frequency.setValueAtTime(pitch, t)
      cords.frequency.linearRampToValueAtTime(pitch * .74, t + length)
      level.gain.setValueAtTime(voiced, t)
      level.gain.linearRampToValueAtTime(0, t + length * .55)
      cords.connect(level).connect(into)
      sources.push(cords)
    }
    for (const s of sources) {
      s.onended = () => voices.delete(s)
      voices.add(s)
      s.start(t, ...(s === src ? [Math.random()] : []))
      s.stop(t + length + .01)
    }
  }

  // A brass-like voice: a sawtooth whose filter opens on the attack.
  function horn(t, f, length, gain, bus = effects, hold = 0, attack = .03, bright = 4) {
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(f, t)
    o.detune.value = (Math.random() - .5) * 14
    lp.type = 'lowpass'
    lp.Q.value = .7
    lp.frequency.setValueAtTime(f * 1.2, t)
    lp.frequency.linearRampToValueAtTime(f * bright, t + attack + .04)
    lp.frequency.exponentialRampToValueAtTime(f * 1.15, t + length)
    o.connect(lp)
    envelope(o, lp, bus, t, length, gain, attack, hold)
  }

  // Struck metal: inharmonic partials that decay faster as they rise.
  function clank(t, f, length, gain, bus = effects) {
    tone(t, f, length, gain, 'triangle', f * .985, bus)
    tone(t, f * 2.76, length * .6, gain * .5, 'sine', f * 2.74, bus)
    tone(t, f * 5.4, length * .35, gain * .3, 'sine', f * 5.37, bus)
  }

  function drum(kind, t, scale, bus) {
    switch (kind) {
      case 'k': {
        // The kick stays centred: on the music bus in the score, on effects in a sting.
        const centre = bus === effects ? effects : music
        tone(t, 112, .3, .088 * scale, 'sine', 40, centre)
        puff(t, 180, .06, .03 * scale, centre, 120, .001, 'lowpass')
        break
      }
      case 's':
        puff(t, 1900, .17, .05 * scale, bus, 1200, .001, 'bandpass', .6)
        tone(t, 205, .08, .024 * scale, 'triangle', 160, bus)
        break
      case 't':
        tone(t, 158, .34, .066 * scale, 'sine', 86, bus)
        puff(t, 420, .18, .028 * scale, bus, 160)
        break
      case 'T':
        tone(t, 98, .5, .08 * scale, 'sine', 52, bus)
        puff(t, 260, .3, .034 * scale, bus, 90)
        break
    }
  }

  function tick(t) {
    // Switch on the next beat. Let the previous instruments ring out and slew
    // the tempo over several notes. This never cuts off effects or stings.
    if (step % 2 === 0 && phase !== requestedPhase) {
      if (!phase) {
        resumeStep = (Math.ceil(step / 8) * 8) % 256
        step = 0
      } else if (!requestedPhase) step = resumeStep
      phase = requestedPhase
      puff(t, 1800, .6, .045, left, 180)
      drum('T', t, 1.2, right)
    }
    const {root} = scores[level]
    const song = phase ? battle : scores[level]
    const {scale, swing} = song
    const target = phase ? 126 + 10 * phase : song.tempo
    tempo += Math.max(-4, Math.min(4, target - tempo))
    const degree = d => root + scale[(d - 1) % 7] + 12 * Math.floor((d - 1) / 7)
    const beat = 60 / tempo
    const bar = Math.floor(step / 8) % 16, i = step % 8
    const chord = Number(song.chords[bar]), melody = song.lead[bar]
    const answering = step >= 128
    const rest = answering && bar % 8 < 4
    const bassLine = phase ? song.bass[phase - 1] : song.bass
    const drums = phase ? song.drums[phase - 1] : song.drums
    const style = phase ? 'battle' : level
    const soft = style === 3 || style === 8 || style === HORROR

    // A low, slowly opening drone on the chord root and fifth.
    if (i === 0) {
      const f = hz(degree(chord) - 24), length = beat * 4.4
      horn(t, f, length, soft ? .026 : .02, left, beat * 2.6, beat * .9, 2.3)
      horn(t, f * 1.498, length, soft ? .016 : .012, right, beat * 2.6, beat * 1.1, 2)
    }
    if (bassLine[i] !== '.') {
      const offset = Number(bassLine[i]) - 1
      let note = degree(chord + offset % 7) - 24
      if (note > 51) note -= 12
      if (offset === 7) note += 12
      if (bar % 4 === 3 && i >= 5) note = degree(Number(song.chords[(bar + 1) % 16])) - 25
      const strength = (i === 0 ? .07 : .048) * (soft ? .7 : 1)
      tone(t, hz(note), beat * .95, strength, bass, hz(note) * .99, music, .03)
    }
    const key = Number(melody[i])
    if (key && !rest) {
      let n = 1
      while (melody[i + n] === '-') n++
      const f = hz(degree(key) - 12), hold = (n - 1) * beat * .45
      horn(t, f, hold + beat * .9, phase ? .04 : .034, right, hold, .045, phase ? 5 : 3.4)
      // A quieter octave below thickens the brass.
      horn(t, f / 2, hold + beat * .8, .018, left, hold, .06, 3)
      if (soft) horn(t + beat * 1.5, f * 1.002, beat * 1.2, .008, left, 0, .1, 2.5)
    }
    if (drums[i] !== '.') drum(drums[i], t, soft ? .8 : 1, i % 4 < 2 ? left : right)
    // A snare roll leading into each four-bar phrase.
    if (!soft && bar % 4 === 3 && i >= 4) {
      for (let j = 0; j < 2; j++) puff(t + j * beat * .25, 2000, .09, .014 + .006 * (i - 4), left, 1300, .001, 'bandpass', .6)
    }

    switch (style) {
      case 3:
        // Bitter wind.
        if (i === 0 && bar % 2 === 0) puff(t, 900, beat * 6, .028, right, 2400, beat * 2)
        break
      case 4:
        // Heavy machinery turning over, far below.
        if (i % 4 === 0) puff(t, 130, beat * 1.7, .05, i ? left : right, 85, beat * .5, 'lowpass', .8)
        break
      case 5:
        // Storm swells.
        if (!i && bar % 4 === 3) puff(t, 300, beat * 3.6, .05, right, 1900, beat * 1.3)
        if (i === 3) puff(t + beat / 6, 700, .2, .03, left, 200)
        break
      case 6:
        // Heavy tom ostinato.
        if (i === 3 || i === 6) drum('T', t, .8, right)
        break
      case 7:
        // A pulsing, detuned saw on every beat.
        if (i % 2 === 0) {
          const f = hz(degree(chord) - 12)
          horn(t, f, beat * .45, .016, right, 0, .01, 6)
          horn(t, f * 1.01, beat * .45, .012, left, 0, .01, 6)
        }
        break
      case 8:
        // A distant bell toll.
        if (i === 0 && bar % 4 === 0) clank(t, hz(degree(chord) - 12), 2.6, .012, left)
        break
      case HORROR: {
        const low = degree(1)
        // A second drone a semitone up, beating against the first.
        if (i === 0 && bar % 2 === 0) horn(t, hz(low - 24) * 1.0595, beat * 9, .015, right, beat * 6, beat * 2, 1.6)
        // A low groan sliding down.
        if (i === 4 && bar % 4 === 1) tone(t, hz(low - 17), beat * 3, .022, 'sawtooth', hz(low - 23), left, beat, .4)
        // Metal dragged across concrete.
        if (i === 6 && bar % 4 === 2) puff(t, 2600, beat * 2.5, .02, left, 900, beat * .8, 'bandpass', 6)
        // A thin whistle high above, falling out of tune.
        if (i === 2 && bar % 8 === 6) tone(t, hz(degree(5) + 12), beat * 4, .007, 'sine', hz(degree(5) + 10), right, beat * 2, .6)
        // A broken music box, slightly sharp.
        if (bar % 8 >= 4 && i % 4 === 1 && (bar + i) % 3 === 0) {
          const f = hz(degree(chord + 4) + 24) * 1.013
          tone(t, f, .9, .006, 'triangle', f * .997, right)
        }
        break
      }
      case 'battle':
        if (phase >= 2 && i === 0 && bar % 2 === 0) {
          // Brass stabs on the downbeat.
          for (const o of [0, 2, 4]) horn(t, hz(degree(chord + o) - 12), beat * .7, .016, o ? right : left, 0, .02, 6)
        }
        if (phase === 3 && i % 2 === 0) {
          drum('k', t + beat / 4, .7, music)
          drum('t', t + beat / 4, .6, right)
        }
        break
    }
    step = (step + 1) % 256
    return beat * (i % 2 ? 1 - swing : swing)
  }

  function schedule() {
    const now = ctx.currentTime
    if (next < now) next = now + .01
    while (next < now + .17) next += tick(next)
  }

  function sync(reset = false) {
    if (reset) step = 0
    if (!ctx) return
    const active = !paused && !muted
    if (!reset && active === (timer !== undefined)) return
    clearInterval(timer)
    timer = undefined
    const t = ctx.currentTime
    master.gain.cancelScheduledValues(t)
    master.gain.setTargetAtTime(0, t, .006)
    for (const v of voices) v.stop(t + .037)
    last.clear()
    music.gain.cancelScheduledValues(t)
    music.gain.setValueAtTime(1, t)
    if (active) {
      master.gain.setTargetAtTime(.87, t + (reset ? .039 : .001), .014)
      next = t + .06
      schedule()
      timer = setInterval(schedule, 55)
    }
  }

  // Sliders run 0–1; squaring makes the low end of each slider feel even.
  function applyVolume() {
    if (!ctx) return
    const t = ctx.currentTime
    musicVolume.gain.setTargetAtTime(volume.music * volume.music, t, .02)
    effects.gain.setTargetAtTime(volume.effects * volume.effects, t, .02)
  }

  function unlock() {
    if (disabled) return
    try {
      if (!ctx) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
        if (!Audio) { disabled = true; return }
        ctx = new Audio()
        setup()
        sync()
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {})
    } catch {
      // The game can still run in a browser that blocks Web Audio.
      disabled = true
      clearInterval(timer)
      ctx?.close().catch(() => {})
      ctx = null
    }
  }

  // amount: how strong the sound is, for the few that vary (breathing).
  // period: seconds until the next one is due.
  function play(name, amount = 1, period = 1) {
    if (!ctx || muted || paused) return
    const t = ctx.currentTime + .004
    const elapsed = t - (last.get(name) ?? -Infinity)
    if (elapsed < (minInterval[name] ?? .04)) return
    last.set(name, t)
    const pitch = .955 + .09 * Math.random()
    const root = scores[level].root
    function duck(seconds) {
      music.gain.cancelScheduledValues(t)
      music.gain.setTargetAtTime(.12, t, .025)
      music.gain.setTargetAtTime(1, t + seconds, .21)
    }
    // A grim brass chord: root, minor third and fifth, low and wide.
    function chord(at, base, length, gain, hold) {
      for (const [offset, bus] of [[-24, sideL], [-12, sideR], [-9, sideL], [-5, sideR]])
        horn(at, hz(base + offset), length, gain, bus, hold, .05, 3.5)
    }
    function roll(at, length, gain) {
      for (let k = 0, n = Math.floor(length / .045); k < n; k++)
        puff(at + k * .045, 2100, .08, gain * (.4 + .6 * k / n), effects, 1300, .001, 'bandpass', .6)
    }
    switch (name) {
      case 'jump':
        // Boot push and a short servo whine.
        puff(t, 700, .1, .08, effects, 260)
        tone(t, 88, .14, .085, 'sine', 140)
        tone(t + .01, 300 * pitch, .16, .02, 'sawtooth', 520 * pitch)
        break
      case 'land':
        tone(t, 104, .2, .1, 'sine', 40)
        puff(t, 520, .15, .13, effects, 170)
        clank(t + .008, 230, .09, .02)
        break
      case 'shoot': {
        // A rifle report: crack, body and thump, with the bolt clicking home.
        // Shorten the tail and ease the level for a continuous stream.
        const burst = elapsed < .24
        puff(t, 3600 * pitch, .05, burst ? .11 : .14, effects, 2200, .001, 'highpass', .7)
        puff(t, 1000 * pitch, burst ? .1 : .14, burst ? .09 : .12, effects, 280)
        tone(t, 150 * pitch, burst ? .1 : .14, burst ? .09 : .12, 'sine', 44)
        tone(t + .045, 2300, .018, .018, 'square', 1700)
        break
      }
      case 'scatter':
        // A heavy shotgun blast, then the pump racking back and forward.
        tone(t, 96 * pitch, .38, .18, 'sine', 32, effects, .05)
        puff(t, 1300, .4, .24, effects, 170)
        puff(t, 5200, .09, .13, effects, 2600, .001, 'highpass', .7)
        puff(t + .32, 2600, .05, .07)
        clank(t + .32, 410, .08, .04)
        puff(t + .41, 2300, .05, .08)
        clank(t + .41, 360, .1, .05)
        break
      case 'lance':
        // An electric crack with a buzzing arc and stray sparks.
        tone(t, 1900 * pitch, .13, .055, 'sawtooth', 280, effects, .01)
        tone(t, 62, .26, .045, 'square', 55, effects, .05)
        puff(t, 6200, .2, .13, effects, 3000, .001, 'highpass', .8)
        for (let i = 0; i < 4; i++) puff(t + .03 + Math.random() * .16, 4500 + Math.random() * 3000, .025, .06, effects, 4000, .001, 'bandpass', 3)
        tone(t + .01, 100, .28, .09, 'sine', 50, effects, .04)
        break
      case 'rocket':
        // Ignition thump and a rising launch whoosh.
        tone(t, 90 * pitch, .26, .13, 'sine', 40)
        puff(t, 320, .62, .17, effects, 2500, .03)
        puff(t, 4200, .3, .05, effects, 7000, .02, 'highpass', .7)
        break
      case 'boom':
        // A deep blast with a crack on top and a long rumbling tail.
        duck(.3)
        puff(t, 3000, .14, .15, effects, 900, .001)
        puff(t, 520, 1.05, .3, effects, 60, .003, 'lowpass', .7)
        tone(t, 82, .9, .22, 'sine', 28, effects, .1)
        puff(t + .14, 190, 1.25, .1, effects, 55, .2, 'lowpass', .7)
        break
      case 'swap':
        // A gear rattle: four quick clacks and a latch.
        for (let i = 0; i < 4; i++) puff(t + i * .022, 2600 + 400 * i, .025, .05, effects, 2000, .001, 'bandpass', 2)
        clank(t + .1, 520, .07, .035)
        break
      case 'powerup':
        // Picking up a weapon: grab, slide back and the chamber racking home.
        puff(t, 900, .08, .08, effects, 300)
        puff(t + .07, 1300, .1, .07, effects, 2800, .02)
        clank(t + .07, 380, .07, .04)
        puff(t + .19, 2500, .05, .11)
        clank(t + .19, 540, .14, .06)
        tone(t + .19, 120, .12, .08, 'sine', 55)
        break
      case 'shieldHit':
        // A round slamming into plate.
        clank(t, 300 * pitch, .55, .09)
        tone(t, 120, .2, .1, 'sine', 50)
        puff(t, 3000, .12, .1, effects, 1200)
        break
      case 'reload':
        // Magazine out, a fresh one seated, then the charging handle racked.
        clank(t, 430, .08, .05)
        puff(t, 1800, .07, .1)
        puff(t + .16, 900, .16, .05, effects, 1700, .04)
        clank(t + .4, 360, .12, .07)
        puff(t + .4, 2200, .06, .13)
        tone(t + .4, 140, .1, .07, 'sine', 60)
        puff(t + .64, 2600, .05, .1)
        clank(t + .64, 610, .06, .045)
        puff(t + .74, 2300, .06, .12)
        clank(t + .74, 470, .12, .06)
        break
      case 'empty':
        // A dry trigger click.
        tone(t, 1800, .025, .05, 'square', 1200)
        puff(t, 4200, .03, .06, effects, 3000, .001, 'bandpass', 2)
        break
      case 'hit':
        // A meaty impact.
        puff(t, 1200, .09, .14, effects, 380)
        tone(t, 180 * pitch, .08, .09, 'triangle', 78)
        puff(t, 4500, .03, .04, effects, 3000, .001, 'highpass', .7)
        break
      case 'gunfire': {
        // Someone else's rifle: a dry crack and a boxy thud, duller with distance.
        const near = amount * amount
        puff(t, 1500 + 1900 * near, .06, .05 + .1 * near, effects, 1100, .001, 'highpass', .6)
        puff(t, 620 * pitch, .13, .05 + .12 * amount, effects, 210)
        tone(t, 125 * pitch, .11, .04 + .08 * amount, 'sine', 42)
        puff(t + .07, 480, .34, .02 + .02 * amount, effects, 190, .03)
        break
      }
      case 'danger':
        // A harsh two-tone klaxon.
        horn(t, 440, .2, .05, effects, .12, .01, 6)
        horn(t + .2, 330, .2, .05, effects, .12, .01, 6)
        tone(t, 110, .4, .03, 'square', 110, effects, .2)
        break
      case 'warn':
        for (const offset of [0, .16]) {
          horn(t + offset, 400, .14, .05, effects, .06, .006, 6)
          tone(t + offset, 200, .13, .025, 'square', 200, effects, .05)
        }
        break
      case 'shield':
        // Plate armour locking on.
        clank(t, 260 * pitch, .3, .06)
        puff(t, 2600, .1, .05)
        tone(t, 150, .12, .06, 'sine', 70)
        break
      case 'break':
        // Shield crystal shattering into hot shrapnel.
        tone(t, 200, .36, .11, 'sine', 50, effects, .04)
        puff(t, 4200, .38, .15, effects, 600)
        for (let i = 0; i < 5; i++) clank(t + i * .035 + Math.random() * .02, 900 + Math.random() * 1400, .16, .025)
        break
      case 'wave':
        // A ground shock wave.
        puff(t, 300, .65, .14, effects, 1900, .15)
        puff(t + .19, 900, .5, .12, effects, 160, .06, 'lowpass', .7)
        tone(t, 70, .6, .09, 'sine', 34, effects, .17)
        break
      case 'boost':
        // A hydraulic burst.
        puff(t, 260, .5, .11, effects, 2600, .12)
        tone(t, 70, .38, .08, 'sawtooth', 160, effects, .1)
        clank(t + .3, 330, .1, .03)
        break
      case 'phase':
        // Three low brass stabs over war drums.
        duck(.42)
        for (const n of [0, 1, 2]) {
          horn(t + n * .14, hz(root - 24 + 3 * n), .42, .07, effects, .08, .015, 5)
          horn(t + n * .14, hz(root - 12 + 3 * n), .36, .03, effects, .06, .015, 4)
          tone(t + n * .14, 96, .4, .09, 'sine', 50)
        }
        break
      case 'bossDown':
        // Collapse: a long rumble, falling debris and a slow descending brass chord.
        duck(1.13)
        puff(t, 600, 1.4, .2, effects, 50, .01, 'lowpass', .7)
        tone(t, 90, 1.1, .16, 'sine', 30, effects, .2)
        for (let i = 0; i < 7; i++) clank(t + .15 + i * .11 + Math.random() * .05, 260 + Math.random() * 500, .2, .03)
        chord(t + .55, root, 1.6, .03, .7)
        break
      case 'bite':
        // Teeth: a crunch, a tearing rasp and a low snarl.
        puff(t, 3200, .07, .12, effects, 1400, .001, 'bandpass', 2.5)
        puff(t + .05, 1300, .22, .1, effects, 500, .005, 'bandpass', 3)
        tone(t, 90, .35, .07, 'sawtooth', 62)
        break
      case 'spit':
        // A wet hock as a spitter lets fly.
        puff(t, 600 * pitch, .16, .14, effects, 1800, .004, 'bandpass', 2.2)
        puff(t + .03, 2600, .1, .06, effects, 1200, .002, 'bandpass', 3)
        tone(t, 220 * pitch, .12, .05, 'sawtooth', 120)
        break
      case 'acid':
        // Acid landing: a splat and a fizzing hiss.
        puff(t, 700, .1, .12, effects, 250, .001, 'lowpass', 2)
        puff(t + .02, 5200, .55, .07, effects, 3600, .01, 'highpass', .7)
        break
      case 'fuse':
        // An exploder swelling: a rising, bubbling groan and a hiss.
        puff(t, 400, .8, .14, effects, 1600, .05, 'bandpass', 4)
        tone(t, 70, .8, .12, 'sawtooth', 160)
        puff(t, 4200, .8, .04, effects, 6000, .2, 'highpass', .8)
        break
      case 'slam':
        // The Abomination's fists hitting the ground: a huge, low impact.
        duck(.4)
        tone(t, 55, .9, .3, 'sine', 24, effects, .05)
        puff(t, 380, 1.1, .32, effects, 45, .002, 'lowpass', .8)
        puff(t, 2200, .12, .12, effects, 700, .001)
        break
      case 'growl':
        // The boss rearing up for a slam.
        tone(t, 62, .7, .14, 'sawtooth', 48, effects, .1, .08)
        puff(t, 300, .7, .12, effects, 180, .08, 'bandpass', 3)
        break
      case 'roar':
        // A boss wave begins: a long, distorted roar.
        duck(1.2)
        tone(t, 48, 1.8, .2, 'sawtooth', 40, effects, .3, .15)
        tone(t, 73, 1.6, .12, 'sawtooth', 52, effects, .3, .2)
        puff(t, 520, 1.8, .2, effects, 220, .2, 'bandpass', 2.4)
        puff(t + .1, 1500, 1.2, .06, effects, 700, .3, 'bandpass', 2)
        break
      case 'defeat':
        // The round is lost: a low brass fall and a dull drum.
        tone(t, 196, .5, .09, 'sawtooth', 185, effects, .2)
        tone(t + .42, 165, .55, .09, 'sawtooth', 155, effects, .2)
        tone(t + .9, 131, 1.1, .1, 'sawtooth', 98, effects, .4)
        puff(t + .9, 220, .7, .16, effects, 70, .005, 'lowpass', 1.4)
        break
      case 'headshot':
        // A clean headshot: a hard crack with a short, bright ring over it.
        puff(t, 3200, .05, .17, effects, 1400, .001, 'bandpass', 1.6)
        tone(t, 1320, .18, .07, 'triangle', 1240)
        tone(t, 240 * pitch, .07, .12, 'triangle', 90)
        break
      case 'breath': {
        // Your own breath. At rest it is slow, soft and through the nose. Effort
        // opens the mouth, and by the end of a sprint you are panting out loud.
        const pace = period * (.94 + .1 * Math.random()), open = Math.min(1, .12 + 1.25 * amount)
        const gain = (.016 + .042 * amount) * (.9 + .2 * Math.random())
        breath(t, false, pace * .37, gain * .75, open)
        breath(t + pace * .42, true, pace * .5, gain, open, Math.max(0, amount - .5) * .5)
        break
      }
      case 'winded':
        // Out of breath: one big gulp of air, then a groaning push out.
        breath(t, false, .42, .048, 1)
        breath(t + .46, true, .58, .062, 1, .35)
        break
      case 'flesh':
        // A round into a zombie: a wet slap with a dull thud under it.
        puff(t, 520 * pitch, .12, .16, effects, 160, .001, 'lowpass', 2.5)
        puff(t, 1700, .05, .07, effects, 700, .001, 'bandpass', 3)
        tone(t, 120 * pitch, .1, .1, 'sine', 55)
        break
      case 'splatter':
        // A zombie going down: a burst of gore, a crack and a heavy, wet collapse.
        puff(t, 900, .28, .2, effects, 140, .002, 'lowpass', 1.8)
        puff(t, 2400, .08, .08, effects, 900, .001, 'bandpass', 2)
        tone(t, 95 * pitch, .3, .16, 'sine', 38)
        puff(t + .32, 400, .22, .12, effects, 90, .01, 'lowpass', 1.2)
        tone(t + .32, 70, .2, .1, 'sine', 40)
        break
      case 'pop':
        // An enemy blown apart: a wet crunch with a thump.
        puff(t, 750, .16, .15, effects, 200)
        tone(t, 150 * pitch, .18, .13, 'sine', 44)
        puff(t, 3800, .05, .06, effects, 2400, .001, 'highpass', .7)
        break
      case 'punch':
        // A rifle-butt swing: a short whoosh and a dull thud.
        puff(t, 900, .12, .1, effects, 300, .001, 'bandpass', 1.2)
        tone(t + .05, 120 * pitch, .1, .14, 'sine', 55)
        clank(t + .05, 260, .08, .025)
        break
      case 'stomp':
        // A heavy boot crushing armour.
        tone(t, 110, .26, .16, 'sine', 36)
        puff(t, 620, .2, .15, effects, 140)
        clank(t + .01, 180, .14, .04)
        break
      case 'coin':
        // A short scrap clink, a little higher when collected in a run.
        clank(t, (elapsed < .59 ? 2300 : 1900) * pitch, .12, .05)
        break
      case 'gem':
        // A heavy, resonant metal ping.
        clank(t, 620, .95, .07)
        clank(t + .06, 932, .7, .035)
        tone(t, 155, .5, .04, 'sine', 155)
        break
      case 'bonus':
        // A supply crate splitting open.
        puff(t, 1500, .12, .17, effects, 480)
        tone(t, 130, .14, .1, 'triangle', 58)
        for (let i = 0; i < 3; i++) puff(t + .02 + i * .03, 3000 + 800 * i, .03, .05, effects, 2000, .001, 'bandpass', 2)
        clank(t + .09, 1500, .2, .035)
        break
      case 'spring':
        // A hydraulic launch hiss.
        puff(t, 3000, .45, .12, effects, 700, .01, 'highpass', .7)
        tone(t, 64, .34, .13, 'sine', 140, effects, .05)
        clank(t, 280, .12, .04)
        break
      case 'checkpoint':
        // Radio chatter: a squelch of static and two roger beeps.
        duck(.6)
        puff(t, 2400, .22, .07, effects, 1800, .005, 'bandpass', 3)
        tone(t + .06, 1200, .06, .035, 'square', 1200, effects, .03)
        tone(t + .14, 1600, .07, .035, 'square', 1600, effects, .03)
        puff(t + .22, 2000, .14, .05, effects, 1400, .002, 'bandpass', 4)
        horn(t + .3, hz(root - 12), .7, .03, effects, .2, .04, 3)
        break
      case 'hurt':
        // A pained, gritty thud.
        tone(t, 95, .3, .16, 'sine', 40)
        puff(t, 450, .26, .16, effects, 140)
        tone(t, 72, .3, .05, 'sawtooth', 52, effects, .08)
        break
      case 'fall':
        // Wind rushing past and a falling, sour drone.
        duck(.67)
        puff(t, 1800, .9, .09, effects, 220, .12)
        horn(t, 220, .82, .05, effects, .3, .05, 3)
        tone(t + .088, 160, .78, .04, 'sawtooth', 50, effects, .26)
        break
      case 'respawn':
        // A radio crackle and armour powering up.
        puff(t, 2000, .16, .05, effects, 1500, .003, 'bandpass', 3)
        tone(t + .05, 60, .34, .05, 'sawtooth', 130, effects, .1)
        clank(t + .3, 330, .14, .04)
        break
      case 'clear':
      case 'win': {
        // A grim brass-and-drum sting: a snare roll, then low minor chords.
        const finale = name === 'win'
        duck(finale ? 2.46 : 1.43)
        roll(t, .55, .05)
        tone(t + .55, 100, .55, .13, 'sine', 45)
        puff(t + .55, 2000, .2, .09, effects, 1300)
        const progression = finale ? [0, -4, -2, 0] : [-5, 0]
        progression.forEach((n, i) => {
          const at = t + .55 + i * .48, end = i === progression.length - 1
          chord(at, root + n, end ? 1.6 : .5, .03, end ? .5 : .1)
          drum('T', at, 1.1, effects)
          if (end && finale) roll(at - .3, .3, .04)
        })
        break
      }
      case 'select':
        // A tactile switch click.
        tone(t, 2200, .02, .05, 'square', 1500)
        puff(t, 3200, .03, .05, effects, 2400, .001, 'bandpass', 2)
        tone(t, 170, .04, .03, 'sine', 120)
        break
    }
  }

  return {
    unlock, play,
    setLevel(index) {
      level = scores[index] ? index : 0
      phase = requestedPhase = resumeStep = 0
      tempo = scores[level].tempo
      sync(true)
    },
    setBoss(value) { requestedPhase = Math.max(0, Math.min(3, Math.trunc(value) || 0)) },
    setPaused(value) { paused = Boolean(value); sync() },
    setMuted(value) { muted = Boolean(value); sync() },
    setVolume({ music: m = volume.music, effects: e = volume.effects } = {}) {
      const clamp = v => Math.max(0, Math.min(1, Number(v) || 0))
      volume.music = clamp(m); volume.effects = clamp(e)
      applyVolume()
    }
  }
}
