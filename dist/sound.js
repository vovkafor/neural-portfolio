// All voices are synthesized locally. The sound button is the only start point.
const CHORDS = [
  [38, 50, 57, 60, 64, 69], // D minor 9
  [34, 46, 53, 57, 60, 65], // B-flat major 9
  [41, 53, 60, 64, 67, 69], // F major 9
  [36, 48, 55, 62, 64, 67]  // C add 9
]
const hz = note => 440 * 2 ** ((note - 69) / 12)
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export function ambience() {
  let ctx, master, music, effects, air, texture
  let enabled = false
  let interval, nextChord, chord = 0
  let lastGrains = -Infinity, lastPing = -Infinity
  const voices = new Set()

  function output(bus, amount, pan) {
    const gain = ctx.createGain()
    gain.gain.value = amount
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = clamp(pan, -.86, .86)
    gain.connect(stereo).connect(bus)
    return gain
  }

  function envelope(gain, start, level, attack, length) {
    gain.setValueAtTime(.00001, start)
    gain.exponentialRampToValueAtTime(Math.max(.00002, level), start + attack)
    gain.exponentialRampToValueAtTime(.00001, start + length)
  }

  function play(source, start, duration, gain, offset) {
    voices.add(source)
    source.onended = () => {
      voices.delete(source)
      source.disconnect()
      gain.disconnect()
    }
    if (offset === undefined) source.start(start)
    else source.start(start, offset)
    source.stop(start + duration + .025)
  }

  function tone(bus, start, {frequency, level, pan = 0, attack, tail, wave = 'sine', detune = 0}) {
    const osc = ctx.createOscillator()
    osc.type = wave
    osc.frequency.value = frequency
    osc.detune.value = detune
    const gain = output(bus, 0, pan)
    osc.connect(gain)
    envelope(gain.gain, start, level, attack, tail)
    play(osc, start, tail, gain)
  }

  function makeTexture() {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    return buffer
  }

  function noise(start, {center, q, level, pan, attack, tail}) {
    const source = ctx.createBufferSource()
    source.buffer = texture
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = center
    band.Q.value = q
    const gain = output(effects, 0, pan)
    source.connect(band).connect(gain)
    envelope(gain.gain, start, level, attack, tail)
    play(source, start, tail, gain, Math.random() * .83)
  }

  function pad(start, notes) {
    const pans = [0, -.26, .38, -.49, .34, .08]
    notes.forEach((note, i) => {
      const level = i < 2 ? .057 - .012 * i : .019 - .002 * (i - 2)
      tone(music, start, {frequency: hz(note), level, pan: pans[i], attack: 2.4 + i * .17, tail: 15.8 - i * .38})
      if (i > 1) tone(music, start + .42, {frequency: hz(note), level: level * .43, pan: -pans[i],
        attack: 3.5, tail: 14, wave: 'triangle', detune: i % 2 ? 3 : -4})
    })
    const melody = [notes[5] + 12, notes[3] + 12, notes[4] + 12]
    melody.forEach((note, i) => tone(music, start + 2.3 + i * 2.55, {
      frequency: hz(note), level: .010 - .0015 * i, pan: [-.38, .32, -.16][i], attack: .33, tail: 4.6
    }))
  }

  function tick() {
    if (!enabled || ctx.state !== 'running') return
    const now = ctx.currentTime
    if (nextChord < now - .3) nextChord = now + .06
    if (nextChord < now + .55) {
      pad(Math.max(now + .02, nextChord), CHORDS[chord])
      chord = (chord + 1) % CHORDS.length
      nextChord += 9.6
    }
  }

  function startAir() {
    const buffer = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate)
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel)
      let slow = 0
      for (let i = 0; i < data.length; i++) {
        slow = slow * .985 + (Math.random() - .5) * .015
        const fade = clamp(Math.min(i, data.length - i - 1) / (ctx.sampleRate * .055), 0, 1)
        data[i] = slow * fade
      }
    }
    const wind = ctx.createBufferSource()
    const windFilter = ctx.createBiquadFilter()
    const windVolume = ctx.createGain()
    windFilter.type = 'bandpass'
    windFilter.frequency.value = 570
    windFilter.Q.value = .54
    windVolume.gain.value = .15
    wind.buffer = buffer
    wind.loop = true
    wind.connect(windFilter).connect(windVolume).connect(music)
    wind.start()
    air = wind
  }

  function chip(at, strength, pan, pitch) {
    noise(at, {center: 1600 + pitch * .92, q: 1.15, level: .023 * strength, pan, attack: .002, tail: .072})
    tone(effects, at, {frequency: pitch, level: .016 * strength, pan, attack: .0026, tail: .19})
    tone(effects, at + .002, {frequency: pitch * 2.77, level: .0032 * strength, pan, attack: .002, tail: .087})
  }

  function shatter(direction = 1, weight = 1) {
    if (!enabled || ctx.state !== 'running') return
    const now = ctx.currentTime + .012
    noise(now, {center: 820, q: .65, level: .115 * weight, pan: -direction * .22, attack: .014, tail: .35})
    noise(now + .042, {center: 3100, q: .77, level: .057 * weight, pan: direction * .22, attack: .045, tail: .44})
    for (let i = 0; i < 17; i++) {
      const travel = i / 16
      const at = now + travel ** 1.6 * .70 + Math.random() * .020
      chip(at, weight * (1 - travel * .70) * (.65 + .55 * Math.random()),
        direction * (travel * 1.36 - .65) + (Math.random() - .5) * .32, 1010 + Math.random() * 1140)
    }
  }

  return {
    async toggle() {
      if (enabled) {
        enabled = false
        clearInterval(interval)
        const end = ctx.currentTime + .27
        master.gain.setTargetAtTime(0, ctx.currentTime, .048)
        air?.stop(end)
        air = undefined
        for (const source of voices) source.stop(end)
        return false
      }
      try {
        if (!ctx) {
          const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
          if (!Audio) return false
          ctx = new Audio()
          master = ctx.createGain()
          music = ctx.createGain()
          effects = ctx.createGain()
          const limiter = ctx.createDynamicsCompressor()
          limiter.threshold.value = -20
          limiter.ratio.value = 3
          master.gain.value = 0
          music.gain.value = .70
          effects.gain.value = .91
          music.connect(master)
          effects.connect(master)
          master.connect(limiter).connect(ctx.destination)
          texture = makeTexture()
        }
        await ctx.resume()
        enabled = ctx.state === 'running'
        if (!enabled) return false
        startAir()
        nextChord = ctx.currentTime + .06
        master.gain.setTargetAtTime(.72, ctx.currentTime, .25)
        tick()
        interval = setInterval(tick, 160)
        return true
      } catch {
        enabled = false
        return false
      }
    },
    shatter,
    glass(index) {
      shatter(index % 2 === 0 ? 1 : -1, .62)
    },
    grains(strength, pan) {
      if (!enabled || ctx.state !== 'running' || strength < .015) return
      const now = ctx.currentTime
      if (now - lastGrains < .13) return
      lastGrains = now
      const weight = clamp(strength * 1.3, .05, .85)
      for (let i = 0; i < 3; i++) chip(now + i * .033, weight * (1 - i * .21),
        pan + (Math.random() - .5) * .30, 1160 + Math.random() * 1600)
    },
    ping(index) {
      if (!enabled || ctx.state !== 'running') return
      const now = ctx.currentTime
      if (now - lastPing < .65) return
      lastPing = now
      tone(effects, now, {frequency: hz([62, 65, 69, 72, 67, 64, 65, 69, 74][index] ?? 62),
        level: .015, pan: -.14, attack: .049, tail: 1.1})
    },
    ice(closing) {
      if (!closing) {
        shatter(1, .77)
        return
      }
      if (!enabled || ctx.state !== 'running') return
      const now = ctx.currentTime
      noise(now, {center: 640, q: .81, level: .062, pan: 0, attack: .020, tail: .25})
      chip(now + .025, .48, -.12, 880)
      chip(now + .053, .30, .14, 1090)
    },
    visibility() {
      if (!ctx) return
      if (document.hidden) void ctx.suspend().catch(() => {})
      else if (enabled) void ctx.resume().catch(() => {})
    }
  }
}
