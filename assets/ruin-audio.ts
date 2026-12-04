import { chapterChannel, chapterDoorAudio, chapterLines, type ChapterCue, type ChapterLine } from '../src/chapter-one.ts'
import { collapseWindow, ruinRoofOpenings } from '../src/house-blockout.ts'
import { ruinChannel } from '../src/ruin.ts'
import type { Vec3 } from '../src/graybox.ts'
import { chapterSamples } from './chapter-samples.ts'
import { sisterSteps } from './sister-steps.ts'

const samples = { ...chapterSamples, ...sisterSteps }
type Sample = keyof typeof samples
type Pose = { x: number, y: number, z: number, yaw: number, zone: string, time: number, phase: string, nearThunder: boolean }
const westWindow: Vec3 = [-3.92, 1.7, 10.45]
const stormWindow: Vec3 = [collapseWindow.x, 1.8, collapseWindow.z+.7]
const roof = ruinRoofOpenings[0]
const roofRain: Vec3 = [(roof.x[0]+roof.x[1])/2, 3.06, (roof.z[0]+roof.z[1])/2]
const collapseRoof: Vec3 = [2.6, 3.0, 14.5]

function seamless(ctx: AudioContext, input: AudioBuffer) {
  const overlap = Math.min(Math.floor(input.sampleRate*.40), Math.floor(input.length/8))
  const result = ctx.createBuffer(input.numberOfChannels,input.length-overlap,input.sampleRate)
  for (let channel = 0; channel < input.numberOfChannels; channel++) {
    const src = input.getChannelData(channel), dst = result.getChannelData(channel)
    dst.set(src.subarray(0,dst.length))
    for (let i=0;i<overlap;i++) {
      const blend = i/overlap
      dst[i] = src[dst.length+i]!*(1-blend)+src[i]!*blend
    }
  }
  return result
}

function thunderExcerpt(ctx: AudioContext, input: AudioBuffer) {
  const sample = input.getChannelData(0)
  const stride = Math.floor(input.sampleRate*.08)
  let onset = stride, strongest = 0, previous = 0
  for (let i=stride;i+input.sampleRate*4<sample.length;i+=stride) {
    let energy = 0
    for (let j=i;j<i+stride;j+=4) energy += sample[j]!**2
    const score = Math.max(0,energy-previous)*Math.sqrt(energy)
    if (score > strongest) { strongest = score; onset = i }
    previous = energy
  }
  const start = Math.max(0,onset-Math.floor(input.sampleRate*.085))
  const length = Math.min(input.length-start,Math.round(input.sampleRate*6.7))
  const result = ctx.createBuffer(input.numberOfChannels,length,input.sampleRate)
  for (let channel=0;channel<input.numberOfChannels;channel++) {
    const src = input.getChannelData(channel), dst = result.getChannelData(channel)
    for (let i=0;i<length;i++) dst[i] = src[start+i]!*Math.min(1,i/(input.sampleRate*.008),(length-i)/(input.sampleRate*.45))
  }
  return result
}

export function createGameAudioBus(ctx: AudioContext) {
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -16
  compressor.knee.value = 22
  compressor.ratio.value = 7
  compressor.attack.value = .002
  compressor.release.value = .260
  const master = ctx.createGain()
  master.gain.value = .9
  compressor.connect(master).connect(ctx.destination)
  return compressor
}

export function installRuinAudio(parent: HTMLElement, port: MessagePort | undefined,
  audio: () => AudioContext | undefined, output: () => AudioNode | undefined) {
  const subtitle = document.createElement('div')
  subtitle.setAttribute('aria-live', 'off')
  subtitle.dataset.chapterSubtitle = ''
  subtitle.style.cssText = 'position:absolute;bottom:9%;left:50%;transform:translateX(-50%);width:84%;text-align:center;color:white;text-shadow:0 1px 2px #000,1px 0 2px #000,-1px 0 2px #000,0 -1px 2px #000;font:600 clamp(16px,2.4vw,23px) system-ui;pointer-events:none;z-index:6'
  parent.append(subtitle)
  const buffers = new Map<Sample, AudioBuffer>()
  const voices = new Set<AudioScheduledSourceNode>()
  const beds: { gain: GainNode, volume: (pose: Pose) => number }[] = []
  let ctx: AudioContext | undefined
  let decoded = false
  let preloadDone = false
  let room: GainNode | undefined
  let ambience: GainNode | undefined
  let noiseBuffer: AudioBuffer | undefined
  let distant: AudioScheduledSourceNode | undefined
  let pose: Pose | undefined
  let nextDistant = 0
  let nextCreak = 0
  let muted = false
  let soundStopped = false
  let fatal = false
  let available = true
  let lastTick = 0
  let current: { id: ChapterLine, at: number, shown: number, ticks: boolean } | undefined
  let pausedAt = 0
  const queue: ChapterLine[] = []
  let frame = 0

  function preload() {
    if (decoded || !(ctx = audio())) return
    decoded = true
    const context = ctx
    const loading = Object.entries(samples).map(async ([name, encoded]) => {
      const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0))
      const buffer = await context.decodeAudioData(bytes.buffer)
      if (available) buffers.set(name as Sample, name === 'thunder' ? thunderExcerpt(context,buffer)
        : name === 'rain' || name === 'heavy' || name === 'wind' ? seamless(context,buffer) : buffer)
    })
    void Promise.allSettled(loading).then(() => { preloadDone = true })
  }

  function end(source: AudioScheduledSourceNode | undefined) {
    if (!source) return
    try { source.stop() } catch { /* May have ended already. */ }
  }

  function track(source: AudioScheduledSourceNode, nodes: AudioNode[]) {
    voices.add(source)
    source.onended = () => {
      voices.delete(source)
      source.disconnect()
      for (const node of nodes) node.disconnect()
    }
  }

  function play(key: Sample, level: number, cutoff: number, sourceAt?: Vec3,
    bus = room, loop = false, rate = 1, tail = false, offset = 0) {
    const buffer = buffers.get(key)
    if (!ctx || ctx.state !== 'running' || !bus || !buffer) return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = loop
    source.playbackRate.value = rate
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = cutoff
    const gain = ctx.createGain()
    gain.gain.value = level
    source.connect(filter).connect(gain)
    const nodes: AudioNode[] = [filter, gain]
    let dry: AudioNode = gain
    if (sourceAt) {
      const spatial = ctx.createPanner()
      spatial.panningModel = 'HRTF'
      spatial.distanceModel = 'inverse'
      spatial.refDistance = 1.25
      spatial.rolloffFactor = .64
      spatial.maxDistance = 30
      spatial.positionX.value = sourceAt[0]
      spatial.positionY.value = sourceAt[1]
      spatial.positionZ.value = sourceAt[2]
      gain.connect(spatial)
      dry = spatial
      nodes.push(spatial)
    }
    dry.connect(bus)
    if (tail) {
      for (const [delay, strength] of [[.045,.14],[.092,.09],[.154,.05]]) {
        const echo = ctx.createDelay()
        echo.delayTime.value = delay!
        const wet = ctx.createGain()
        wet.gain.value = strength!
        dry.connect(echo).connect(wet).connect(bus)
        nodes.push(echo, wet)
      }
    }
    track(source, nodes)
    source.start(0, offset % buffer.duration)
    return { source, gain }
  }

  function startRoom() {
    const destination = output()
    if (!ctx || !destination || room) return
    room = ctx.createGain()
    room.gain.value = .82
    room.connect(destination)
    ambience = ctx.createGain()
    ambience.gain.value = 0
    ambience.connect(room)
    ambience.gain.setTargetAtTime(1, ctx.currentTime, .25)
    const distance = (p: Pose, v: Vec3) => Math.hypot(p.x-v[0],p.y-v[1],p.z-v[2])
    const rainAt = (p: Pose, v: Vec3, r: number) => Math.max(0,1-distance(p,v)/r)
    const layer = (key: Sample, cutoff: number, at: Vec3 | undefined, rate: number, offset: number, volume: (p: Pose) => number) => {
      const item = play(key,0,cutoff,at,ambience,true,rate,false,offset)
      if (item) beds.push({ gain: item.gain, volume })
    }
    layer('heavy',440,undefined,1,0, p => p.zone === 'corridor' || p.zone === 'collapse' ? .30 : .23)
    layer('heavy',1900,westWindow,1,3.2,p => rainAt(p,westWindow,8)*.48)
    layer('rain',1250,roofRain,.91,6.8,p => rainAt(p,roofRain,8)*.30)
    layer('heavy',2900,collapseRoof,1.06,9.1,p => rainAt(p,collapseRoof,9)*.39)
    layer('wind',460,westWindow,1,0,p => rainAt(p,westWindow,9)*.17)
  }

  function stopRoom() {
    for (const source of voices) end(source)
    voices.clear()
    beds.length = 0
    ambience?.disconnect()
    room?.disconnect()
    ambience = undefined
    room = undefined
    distant = undefined
  }

  function stopCues() {
    queue.length = 0
    current = undefined
    subtitle.textContent = ''
    subtitle.style.opacity = '0'
    lastTick = 0
  }

  function tickVoice() {
    const master = output()
    if (!ctx || !master || ctx.state !== 'running' || muted) return
    const now = ctx.currentTime
    if (!noiseBuffer) {
      noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate*.014), ctx.sampleRate)
      const data = noiseBuffer.getChannelData(0)
      for (let i=0;i<data.length;i++) data[i] = Math.random()*2-1
    }
    const noise = ctx.createBufferSource()
    noise.buffer = noiseBuffer
    const high = ctx.createBiquadFilter()
    high.type = 'highpass'
    high.frequency.value = 3800
    high.Q.value = 2
    const noiseGain = ctx.createGain()
    noiseGain.gain.setValueAtTime(.045, now)
    noiseGain.gain.exponentialRampToValueAtTime(.0001, now+.014)
    noise.connect(high).connect(noiseGain).connect(master)
    track(noise,[high,noiseGain])
    noise.start(now)
    const tone = ctx.createOscillator()
    const envelope = ctx.createGain()
    tone.type = 'square'
    tone.frequency.setValueAtTime(1250, now+.002)
    tone.frequency.exponentialRampToValueAtTime(900, now+.022)
    envelope.gain.setValueAtTime(.02,now+.002)
    envelope.gain.exponentialRampToValueAtTime(.0001,now+.022)
    tone.connect(envelope).connect(master)
    track(tone,[envelope])
    tone.start(now+.002)
    tone.stop(now+.022)
  }

  function startLine(id: ChapterLine, now: number) {
    // A future voiced asset can subscribe to the same ID in place of the letter ticks.
    const ticks = parent.dispatchEvent(new CustomEvent('voxel-horror:chapter-line', {
      cancelable: true, detail: { id, text: chapterLines[id][0] },
    }))
    current = { id, at: now, shown: 0, ticks }
  }

  function animate(now: number) {
    frame = requestAnimationFrame(animate)
    if (muted) return
    if (!current && queue.length) startLine(queue.shift()!,now)
    if (!current) return
    const [line,, duration] = chapterLines[current.id]
    const age = (now-current.at)/1000
    if (age >= duration) {
      current = undefined
      subtitle.textContent = ''
      return
    }
    const count = Math.min(line.length, 1+Math.floor(age/.046))
    if (count !== current.shown) {
      const newText = line.slice(current.shown,count)
      current.shown = count
      subtitle.textContent = line.slice(0,count)
      if (current.ticks && /[\p{L}\p{N}]/u.test(newText) && now-lastTick > 32) { tickVoice(); lastTick = now }
    }
    subtitle.style.opacity = String(Math.max(0,Math.min(1,age/.11,(duration-age)/.20)))
  }

  function cue(id: ChapterCue) {
    const line = chapterLines[id as ChapterLine]
    if (line) {
      if (line[1] >= 4 || (line[1] === 3 && (!current || line[1] > chapterLines[current.id][1]))) {
        if (line[1] >= 4) queue.length = 0
        startLine(id as ChapterLine,performance.now())
      } else {
        queue.push(id as ChapterLine)
        queue.sort((a,b) => chapterLines[b][1]-chapterLines[a][1])
      }
      return
    }
    if (id === 'hinge') play('hinge', .25, 1800, chapterDoorAudio, room, false, .86, true)
    else if (id === 'slam') play('slam', .79, 4200, chapterDoorAudio, room, false, .90, true)
    else if (id === 'thunder') {
      end(distant)
      distant = undefined
      nextDistant = (pose?.time ?? 0)+23
      play('thunder',.82,3300,stormWindow,room,false,1,true)
      play('thunder',.12,135,undefined,room,false,.93)
    } else play('plank',.48,1800,chapterDoorAudio,room,false,1.06-(Number(id.at(-1))*.09),true)
  }

  function updatePose(data: Pose) {
    pose = data
    if (data.zone === 'bedroom') {
      stopRoom(); stopCues(); fatal = false; soundStopped = false; nextDistant = 0; nextCreak = 0
      return
    }
    if (data.phase === 'blackout' || data.phase === 'complete' || soundStopped) return
    preload()
    if (!ctx || ctx.state !== 'running' || muted) return
    if (!room && preloadDone) startRoom()
    if (!room) return
    const at = ctx.currentTime
    const listener = ctx.listener
    listener.positionX.setValueAtTime(data.x, at)
    listener.positionY.setValueAtTime(data.y, at)
    listener.positionZ.setValueAtTime(data.z, at)
    listener.forwardX.setValueAtTime(Math.sin(data.yaw), at)
    listener.forwardY.setValueAtTime(0, at)
    listener.forwardZ.setValueAtTime(-Math.cos(data.yaw), at)
    for (const bed of beds) bed.gain.gain.setTargetAtTime(bed.volume(data),at,.22)
    if (fatal || data.phase === 'scare') {
      fatal = true
      ambience?.gain.setTargetAtTime(0,at,.25)
      end(distant)
      return
    }
    if (!nextDistant) nextDistant = data.time+20+Math.random()*25
    if (!nextCreak) nextCreak = data.time+11
    const closeToTrigger = data.y > -.3 && Math.hypot(data.x-stormWindow[0],data.z-stormWindow[2]) < 5.5
    if (data.nearThunder || closeToTrigger) end(distant)
    if (data.time >= nextDistant && !data.nearThunder && !closeToTrigger) {
      distant = play('thunder',.37,480,stormWindow,room,false,.75)?.source
      nextDistant = data.time+20+Math.random()*25
    }
    if (data.time >= nextCreak) {
      nextCreak = data.time+9+Math.random()*14
      if (!data.nearThunder && !closeToTrigger) play('hinge',.16,980,
        data.zone === 'corridor' ? chapterDoorAudio : [data.x+2,data.y-.7,data.z-1.5],room,false,.68,true)
    }
  }

  const receive = ({ data }: MessageEvent) => {
    if (data?.channel === ruinChannel) updatePose(data)
    if (data?.channel !== chapterChannel) return
    if (data.reset) { stopRoom(); stopCues(); fatal = false; soundStopped = false; return }
    if (data.phase === 'scare') {
      fatal = true
      if (ctx) ambience?.gain.setTargetAtTime(0,ctx.currentTime,.22)
      end(distant)
    }
    if (data.phase === 'blackout' || data.phase === 'complete') {
      soundStopped = true
      stopRoom()
    }
    const sisterSound = data.sisterSound as { at: Vec3; foot?: 0 | 1 } | undefined
    if (sisterSound) {
      if (sisterSound.foot === undefined) play('slam', .55, 1420, sisterSound.at, room, false, 1.12, true)
      else play(sisterSound.foot === 0 ? 'sisterStep1' : 'sisterStep2', .40, 2600, sisterSound.at, room, false,
        sisterSound.foot === 0 ? 1.18 : 1.10)
    }
    for (const id of (data.cues ?? []) as ChapterCue[]) cue(id)
  }
  const pause = () => {
    if (!muted) pausedAt = performance.now()
    muted = true
    if (ctx) room?.gain.setTargetAtTime(0,ctx.currentTime,.04)
    subtitle.hidden = true
  }
  const resume = () => {
    if (muted && current) current.at += performance.now()-Math.max(pausedAt,current.at)
    muted = false
    preload()
    if (ctx) room?.gain.setTargetAtTime(.82,ctx.currentTime,.12)
    subtitle.hidden = false
  }
  const key = (e: KeyboardEvent) => { if (e.code === 'Escape') pause(); else if (e.code === 'Enter') resume(); preload() }
  window.addEventListener('pointerdown', resume)
  window.addEventListener('keydown',key)
  window.addEventListener('blur',pause)
  port?.addEventListener('message',receive)
  frame = requestAnimationFrame(animate)
  return () => {
    available = false
    cancelAnimationFrame(frame)
    stopRoom()
    subtitle.remove()
    window.removeEventListener('pointerdown',resume)
    window.removeEventListener('keydown',key)
    window.removeEventListener('blur',pause)
    port?.removeEventListener('message',receive)
  }
}
