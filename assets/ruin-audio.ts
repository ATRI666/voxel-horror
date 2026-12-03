import { ruinChannel } from '../src/ruin.ts'

/** Frontend-only procedural ambience. Every source belongs to the disposable room bus. */
export function installRuinAudio(port:MessagePort|undefined, audio:()=>AudioContext|undefined) {
  let bus:GainNode|undefined, context:AudioContext|undefined, zone='bedroom', lastThunder=-1, nextAccent=0
  let loop:AudioBufferSourceNode|undefined
  const voices = new Set<AudioScheduledSourceNode>()
  const stop = () => {
    if(bus) {bus.gain.cancelScheduledValues(0);bus.gain.value=0;bus.disconnect()}
    for(const source of voices) {try{source.stop()}catch{} source.disconnect()}
    voices.clear();loop=undefined;bus=undefined;zone='bedroom'
  }
  function sound(ctx:AudioContext, seconds:number, volume:number, cutoff:number, pan:number, continuous=false) {
    if(!bus)return
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), gain=ctx.createGain(), stereo=ctx.createStereoPanner()
    const buffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*seconds),ctx.sampleRate), data=buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    source.buffer=buffer;source.loop=continuous;filter.type='lowpass';filter.frequency.value=cutoff
    stereo.pan.value=Math.max(-1,Math.min(1,pan));gain.gain.value=volume
    source.connect(filter).connect(gain).connect(stereo).connect(bus)
    voices.add(source);source.onended=()=>{voices.delete(source);source.disconnect();filter.disconnect();gain.disconnect();stereo.disconnect()}
    if(!continuous){gain.gain.setValueAtTime(volume,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+seconds)}
    source.start()
    if(!continuous)source.stop(ctx.currentTime+seconds)
    return source
  }
  function tone(ctx:AudioContext, frequency:number, volume:number, duration:number) {
    if(!bus)return
    const source=ctx.createOscillator(),gain=ctx.createGain()
    source.frequency.setValueAtTime(frequency,ctx.currentTime);source.frequency.exponentialRampToValueAtTime(frequency*.6,ctx.currentTime+duration)
    gain.gain.setValueAtTime(volume,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+duration)
    source.connect(gain).connect(bus);voices.add(source);source.onended=()=>{voices.delete(source);source.disconnect();gain.disconnect()};source.start();source.stop(ctx.currentTime+duration)
  }
  const receive=({data}:MessageEvent)=>{
    if(data?.channel!==ruinChannel)return
    if(data.zone==='bedroom'){lastThunder=-1;stop();return}
    const ctx=audio();if(!ctx||ctx.state!=='running')return
    if(context!==ctx||zone!==data.zone||!bus){
      stop();context=ctx;zone=data.zone;bus=ctx.createGain();bus.gain.value=1;bus.connect(ctx.destination)
      const exteriorRain = zone === 'corridor' || zone === 'collapse'
      loop=sound(ctx,2,exteriorRain?.055:zone==='living'?.008:.013,exteriorRain?1800:250,-.35,true)
      nextAccent=data.time+1.4
    }
    // Rain and wind grow toward the boarded west window, never toward the bedroom.
    if(bus&&zone==='corridor')bus.gain.value=.22+.78*Math.max(0,1-Math.hypot(data.x+3.8,data.z-10.45)/7)
    if(data.thunder>=0&&data.thunder!==lastThunder){lastThunder=data.thunder;sound(ctx,2.2,.22,170,.12)}
    if(data.time>nextAccent){
      nextAccent=data.time+2.7+Math.random()*4.5
      if(zone==='kitchen'){tone(ctx,1450,.026,.18);if(Math.random()<.28)tone(ctx,520,.016,.8)}
      if(zone==='corridor'){sound(ctx,.22,.018,180,-.7);tone(ctx,920,.009,.10)}
      if(zone==='stairs'&&data.moving)tone(ctx,100,.022,.65)
    }
  }
  const pause=()=>stop()
  const key=(e:KeyboardEvent)=>{if(e.code==='Escape')pause()}
  port?.addEventListener('message',receive);window.addEventListener('blur',pause);window.addEventListener('keydown',key)
  return ()=>{stop();port?.removeEventListener('message',receive);window.removeEventListener('blur',pause);window.removeEventListener('keydown',key)}
}
