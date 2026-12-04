import { chores, openingChannel, titleChannel, type openingView } from '../../src/opening.ts'
import type { Action } from '../../src/key-bindings.ts'
import { flashlightChannel, ruinChannel } from '../../src/ruin.ts'
import { sisterVoiceOggBase64 } from './sister-voice.ogg.base64.ts'

type View = ReturnType<typeof openingView>

export function installOpeningHud(parent: HTMLElement, controls: HTMLElement, crosshair: HTMLElement,
  port: MessagePort | undefined, labels: (action: Action) => string, audioContext: () => AudioContext | undefined, output: () => AudioNode | undefined) {
  const layer = document.createElement('div')
  layer.style.cssText = 'position:absolute;inset:0;pointer-events:none;container-type:size'
  const fade = document.createElement('div')
  fade.style.cssText = 'position:absolute;inset:0;background:#000;opacity:1'
  const objective = document.createElement('div')
  objective.style.cssText = 'position:absolute;top:20px;left:20px;max-width:49%;padding:10px 14px;background:#1d1919e0;border-left:2px solid #e5b78a;white-space:pre-line'
  const subtitle = document.createElement('div')
  subtitle.style.cssText = 'position:absolute;bottom:15%;left:50%;transform:translateX(-50%);width:max-content;max-width:84%;text-align:center;padding:7px 13px;background:#151211e8;border-radius:4px;font-size:clamp(15px,2vw,21px)'
  subtitle.setAttribute('aria-live', 'polite')
  const action = document.createElement('div')
  action.style.cssText = 'position:absolute;top:58%;left:50%;transform:translateX(-50%);max-width:86%;width:max-content;padding:6px 10px;background:#171719df;border-radius:4px'
  const toast = document.createElement('div')
  toast.style.cssText = 'position:absolute;top:30%;left:50%;transform:translateX(-50%);width:max-content;max-width:86%;padding:6px 10px;background:#171719df;border-radius:4px'
  const pickup = document.createElement('kbd')
  pickup.dataset.flashlightPickup = ''
  pickup.style.cssText = 'position:absolute;transform:translateY(-50%);max-width:12ch;padding:2px 6px;background:#171719f2;border:1px solid #c9ba9b;border-radius:4px;color:#fff;font:600 13px system-ui;text-align:center'
  for (const item of [objective, subtitle, action, toast, pickup]) item.hidden = true
  layer.append(fade, objective, subtitle, action, toast, pickup)
  parent.append(layer)
  controls.hidden = true
  crosshair.style.visibility = 'hidden'
  let current: View | undefined
  let active = false
  let flashlightAcquired = false
  let pickupMarker: readonly [number, number] | null = null
  let cue = ''
  let voice = -1
  let pendingVoice = -1
  let pendingLine = ''
  let birdAt = 0
  let ambience: { stop: () => void; mode: string } | undefined
  let decodedContext: AudioContext | undefined
  let activeSource: AudioBufferSourceNode | undefined
  let voiceDecodeFailed = false
  const voiceBuffers: (AudioBuffer | undefined)[] = Array.from({ length: sisterVoiceOggBase64.length })
  const voices = typeof window !== 'undefined' ? window.speechSynthesis : undefined
  function text(element: HTMLElement, content: string) {
    element.textContent = content
    element.hidden = !content
  }
  function render() {
    if (!current) return
    const { phase, completed, active: task, target, tip, line, notice, skippable } = current
    const outdoors = phase === 'tutorial' || phase === 'explore'
    fade.style.opacity = String(current.fade)
    controls.hidden = !outdoors || phase === 'tutorial'
    crosshair.style.visibility = ['wake', 'rise', 'reminder', 'reveal'].includes(phase) ? 'hidden' : ''
    const choreLines = chores.map(({ name }, index) => `${completed & (1 << index) ? '✓' : '□'} ${name}`)
    if (phase === 'chores' && completed !== (1 << chores.length) - 1) choreLines.push(`按 ${labels('chores')} 跳过全部家务`)
    text(objective, phase === 'chores' ? ['准备出门', ...choreLines].join('\n')
      : phase === 'leave' ? '下楼寻找妹妹' : outdoors && !flashlightAcquired ? '拿起走廊窗沿上的手电筒'
        : phase === 'tutorial' ? `探索废墟，寻找离开的道路\n${labels('flashlight')} 开关手电筒` : '')
    text(pickup, active && outdoors && pickupMarker ? labels('interact') : '')
    if (pickupMarker) {
      pickup.style.left = `clamp(8px, calc(50% + ${pickupMarker[0]}cqh + 18px), calc(100% - 7ch))`
      pickup.style.top = `${pickupMarker[1]}%`
    }
    text(subtitle, line ? `妹妹　${line}` : '')
    const hints = [`${['forward', 'left', 'backward', 'right'].map(key => labels(key as Action)).join('　')} 移动`,
      `按住 ${labels('sprint')} 奔跑`, `按 ${labels('crouch')} 下蹲，穿过横梁`, `在地面木条附近按 ${labels('jump')} 跳过碎石`,
      `面对储物间的破口，按 ${labels('jump')} 攀爬`]
    text(action, task >= 0 ? `${chores[task]!.name}中…` : target === 'door' ? `按 ${labels('interact')} 打开房门`
      : typeof target === 'number' ? `按 ${labels('interact')} ${chores[target]!.name}`
        : skippable ? `按 ${labels('skip')} 跳过这段` : hints[tip] ?? '')
    text(toast, notice < 0 ? '' : completed === 15 ? '准备工作完成' : chores[notice]?.done ?? '')
  }

  function noise(ctx: AudioContext, seconds: number, volume: number, cutoff: number, when = 0, loop = false) {
    const source = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * seconds), ctx.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    filter.type = 'lowpass'
    filter.frequency.value = cutoff
    source.buffer = buffer
    source.loop = loop
    source.connect(filter).connect(gain).connect(output() ?? ctx.destination)
    const t = ctx.currentTime + when
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(volume, t + 0.045)
    if (!loop) gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds)
    source.start(t)
    return () => {
      const end = ctx.currentTime + 0.55
      gain.gain.cancelScheduledValues(ctx.currentTime)
      gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12)
      source.stop(end)
    }
  }
  function chirp(ctx: AudioContext, time: number, pitch: number, volume: number) {
    const bird = ctx.createOscillator()
    const gain = ctx.createGain()
    bird.frequency.setValueAtTime(pitch, time)
    bird.frequency.linearRampToValueAtTime(pitch * 1.24, time + 0.09)
    bird.frequency.linearRampToValueAtTime(pitch * 0.94, time + 0.17)
    gain.gain.setValueAtTime(0, time)
    gain.gain.linearRampToValueAtTime(volume, time + 0.035)
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.18)
    bird.connect(gain).connect(output() ?? ctx.destination)
    bird.start(time)
    bird.stop(time + 0.19)
  }
  function ambienceMode() {
    if (!titleActive && (!active || !current)) return
    const ctx = audioContext()
    if (!ctx || ctx.state !== 'running') return
    ensureVoiceBuffers(ctx)
    if (pendingVoice >= 0 && voice === pendingVoice && voiceBuffers[pendingVoice]) {
      playDecodedBuffer(ctx, voiceBuffers[pendingVoice]!)
    }
    // The ruin channel reports the zone the player stands in, which is finer than the phase.
    // Once the player leaves the bedroom the dedicated ruin bus owns every voice, so this
    // bedroom bed sleeps instead of stacking a second low drone under it.
    if (!titleActive && outsideProtectedRoom) { ambience?.stop(); ambience = undefined; return }
    if (ambience?.mode !== 'morning') {
      ambience?.stop()
      ambience = { mode: 'morning', stop: noise(ctx, 2, 0.035, 340, 0, true) }
    }
    if (ctx.currentTime > birdAt) {
      const opened = current ? (current.completed & 8) !== 0 : false
      const time = ctx.currentTime + 0.02
      const pitch = 1850 + Math.random() * 500
      for (const delay of [0, 0.21, 0.43]) chirp(ctx, time + delay, pitch + delay * 500, opened ? 0.028 : 0.014)
      birdAt = time + (opened ? 2.1 : 4.6) + Math.random() * 1.8
    }
  }
  function sound(name: string) {
    const ctx = audioContext()
    if (!active || !ctx || ctx.state !== 'running') return
    if (name === 'knock') {
      for (const delay of [0, 0.24]) noise(ctx, 0.13, 0.42, 235, delay)
    } else if (name === 'barricade') {
      for (const delay of [0,.135,.27]) noise(ctx, .11, .29, 410, delay)
    } else if (name === 'steps' || name === 'steps-away' || name === 'approach') {
      const count = name === 'approach' ? 2 : 7
      for (let i = 0; i < count; i++) noise(ctx, 0.14, name === 'steps-away' ? 0.17 - i * 0.019 : 0.058 + i * 0.01, 260, i * 0.43)
    } else if (name === 'water') {
      noise(ctx, 0.16, 0.18, 400)
      noise(ctx, 3.14, 0.19, 2400, 0.1)
      noise(ctx, 0.15, 0.14, 400, 3.26)
    } else if (name === 'reveal') {
      noise(ctx, 1.6, 0.21, 220)
      noise(ctx, 0.75, 0.11, 490, 0.9)
    } else if (name === 'window') {
      noise(ctx, 0.18, 0.14, 520)
      noise(ctx, 0.82, 0.08, 950, 0.14)
    } else if (name === 'cloth') noise(ctx, 1.05, 0.08, 1200)
    else if (name === 'close') noise(ctx, 0.32, 0.16, 280)
  }
  function stopVoicePlayback() {
    pendingVoice = -1
    pendingLine = ''
    if (activeSource) {
      try {
        activeSource.onended = null
        activeSource.stop()
      } catch {
        // Source may already be stopped.
      }
      activeSource.disconnect()
      activeSource = undefined
    }
    voices?.cancel()
  }
  function playDecodedBuffer(ctx: AudioContext, buffer: AudioBuffer) {
    stopVoicePlayback()
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    gain.gain.value = 0.92
    source.buffer = buffer
    source.connect(gain).connect(output() ?? ctx.destination)
    source.onended = () => {
      if (activeSource === source) activeSource = undefined
      gain.disconnect()
    }
    activeSource = source
    source.start()
  }
  function ensureVoiceBuffers(ctx: AudioContext) {
    if (decodedContext === ctx || voiceDecodeFailed) return
    decodedContext = ctx
    sisterVoiceOggBase64.forEach((b64, index) => {
      const bin = atob(b64)
      const bytes = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
      void ctx.decodeAudioData(bytes.buffer.slice(0)).then(buffer => {
        voiceBuffers[index] = buffer
        if (active && pendingVoice === index && voice === index && ctx.state === 'running') {
          playDecodedBuffer(ctx, buffer)
        }
      }).catch(() => {
        voiceDecodeFailed = true
        if (active && pendingVoice === index && voice === index && pendingLine) {
          speakFallback(pendingLine)
        }
      })
    })
  }
  function speakFallback(line: string) {
    if (!active || !voices || !line) return
    voices.cancel()
    const choices = voices.getVoices()
    const chosen = choices.find(item => /yaoyao|晓晓|xiaoxiao|huihui/i.test(item.name) && /^zh/i.test(item.lang))
      ?? choices.find(item => /^zh/i.test(item.lang))
    if (!chosen) return
    const speech = new SpeechSynthesisUtterance(line)
    speech.lang = chosen.lang
    speech.voice = chosen
    speech.pitch = 1.16
    speech.rate = 1.14
    speech.volume = 0.75
    voices.speak(speech)
  }
  let outsideProtectedRoom = false
  let titleActive = true
  function speak(voiceIndex: number, line: string) {
    stopVoicePlayback()
    if (!active || voiceIndex < 0 || !line) return
    const ctx = audioContext()
    if (ctx && !voiceDecodeFailed && voiceIndex < sisterVoiceOggBase64.length) {
      ensureVoiceBuffers(ctx)
      const buffer = voiceBuffers[voiceIndex]
      if (buffer && ctx.state === 'running') {
        playDecodedBuffer(ctx, buffer)
        return
      }
      pendingVoice = voiceIndex
      pendingLine = line
      if (ctx.state !== 'running') {
        void ctx.resume().then(() => {
          const ready = voiceBuffers[voiceIndex]
          if (active && pendingVoice === voiceIndex && voice === voiceIndex && ready) {
            playDecodedBuffer(ctx, ready)
          }
        }).catch(() => {})
      }
      return
    }
    speakFallback(line)
  }
  const listener = ({ data }: MessageEvent) => {
    if (data?.channel === flashlightChannel) {
      flashlightAcquired = data.acquired === true
      pickupMarker = data.marker
      render()
      return
    }
    if (data?.channel === titleChannel) {
      // The title card drives the short blackout; the wake take inherits the same fade.
      fade.style.opacity = String(data.fade)
      // Bedroom ambience runs behind the title card too, as soon as audio is unlocked.
      if (titleActive) ambienceMode()
      return
    }
    if (data?.channel === ruinChannel) { outsideProtectedRoom = data.zone !== 'bedroom'; ambienceMode(); return }
    if (data?.channel !== openingChannel) return
    titleActive = false
    current = data.view as View
    active = true
    const ctx = audioContext()
    if (ctx) ensureVoiceBuffers(ctx)
    if (cue !== current.cue && current.phase !== 'reveal') sound(current.cue)
    cue = current.cue
    if (voice !== current.voice) {
      voice = current.voice
      if (current.voice >= 0) speak(current.voice, current.line)
      else stopVoicePlayback()
    }
    render()
    ambienceMode()
  }
  const pause = () => {
    active = false
    pickup.hidden = true
    stopVoicePlayback()
    ambience?.stop()
    ambience = undefined
  }
  const pauseKey = (event: KeyboardEvent) => { if (event.code === 'Escape') pause() }
  const pointerDown = (event: PointerEvent) => {
    if (event.target instanceof HTMLButtonElement && event.target.textContent === '暂停游戏') pause()
  }
  const timer = window.setInterval(ambienceMode, 350)
  port?.addEventListener('message', listener)
  window.addEventListener('keydown', pauseKey)
  window.addEventListener('pointerdown', pointerDown)
  window.addEventListener('blur', pause)
  return { render, dispose() {
    pause()
    window.clearInterval(timer)
    port?.removeEventListener('message', listener)
    window.removeEventListener('keydown', pauseKey)
    window.removeEventListener('pointerdown', pointerDown)
    window.removeEventListener('blur', pause)
    layer.remove()
  } }
}
