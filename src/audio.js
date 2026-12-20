import {createAmbience} from './ambience.js'
// 云上的三拍子 — F major, 3/4. Each row holds the bass harmony and six
// eighth-note slots. Zeros let the last key ring until the next attack.
const chords = {
  F:  [41,48,53,57,60],  FM: [41,48,52,57,60],   FA: [45,48,53,57,60],
  CE: [40,48,52,55,60],  C:  [48,55,60,64,67],   C7: [48,55,58,62,64],
  A:  [45,52,55,61,64],  Am: [45,52,55,60,64],   Dm: [38,45,53,57,62],
  DF: [41,50,53,57,62],  Bb: [46,53,57,62,65],   Gm: [43,50,53,58,62],
  GD: [50,53,58,62,65],  Em: [40,50,55,58,62],   Bc: [48,53,58,62,65]
}
const garden = [
  ['F',69,0,72,74,72,0],  ['CE',67,0,0,64,65,67],
  ['Dm',69,0,65,69,72,0], ['Am',64,0,0,0,0,0],
  ['Bb',65,0,69,72,74,0], ['FA',72,0,69,0,65,67],
  ['Gm',70,0,69,67,65,0], ['C',64,0,0,60,64,67],
  ['FM',69,0,72,74,76,0], ['A',73,0,0,69,71,73],
  ['Dm',74,0,69,72,74,76],['C',79,0,0,77,76,0],
  ['Bb',74,0,0,72,70,69], ['Gm',67,0,65,0,62,0],
  ['C7',64,0,67,70,69,67],['F',65,0,0,0,0,0]
]
const lake = [
  ['Dm',62,0,65,0,69,0],  ['Am',67,0,64,0,0,60],
  ['Bb',62,65,69,0,0,67], ['FA',65,0,60,0,0,0],
  ['Gm',58,0,62,65,67,0], ['DF',69,0,74,0,72,0],
  ['Em',70,0,67,65,64,0], ['A',61,0,0,0,0,57],
  ['Dm',62,64,65,0,69,0], ['Am',72,0,0,69,67,64],
  ['Bb',65,0,70,69,65,0], ['FA',60,0,0,0,0,60],
  ['Gm',62,0,65,0,70,0],  ['GD',74,0,72,70,67,0],
  ['Bc',65,0,0,62,65,0],  ['C',64,0,0,0,67,0]
]
const fireworks = [
  ['F',72,0,0,69,72,0],   ['Am',76,0,72,0,69,0],
  ['Bb',77,0,0,76,74,72], ['C',67,0,0,0,0,0],
  ['Dm',74,0,69,0,65,69], ['C',72,0,76,0,79,0],
  ['Bb',77,0,74,72,70,0], ['C7',67,0,0,64,65,67],
  ['FA',69,0,72,0,77,0],  ['Am',76,0,72,0,0,72],
  ['Dm',74,0,77,0,81,0],  ['C',79,0,0,76,72,0],
  ['Bb',77,0,0,74,70,0],  ['Gm',74,0,0,70,67,0],
  ['Bc',65,0,67,70,72,0], ['C',76,0,0,0,0,0]
]
const score = [...garden,...lake,...fireworks,...garden]
const semitone = n => 2**(n/12)

// Locally render a small multisample bank once. A stretched harmonic series
// and two slightly detuned strings give the felt piano its slow beating.
function sample(ctx, midi, bell) {
  const rate = 24000, buffer = ctx.createBuffer(1,rate*(bell?3:4),rate)
  const data = buffer.getChannelData(0)
  const hz = 440*semitone(midi-69)
  const partials = bell
    ? [[1,.60,.59],[1.003,.17,.49],[2.01,.12,.32],[2.738,.055,.18],[5.401,.019,.12]]
    : [[1,.46,.74],[.9987,.206,.93],[2.001,.168,.57],[2.004,.068,.45],
       [3.006,.084,.37],[4.011,.039,.245],[5.027,.022,.16],[6.04,.017,.125]]
  for(const [ratio,amp,seconds] of partials) {
    const phase = 2*Math.PI*hz*ratio/rate, angle = Math.cos(phase), sine = Math.sin(phase)
    const decay = Math.exp(-1/(seconds*rate))
    let a = amp, b = 0
    for(let i=0;i<data.length;i++) {
      data[i] += b
      const next = (a*angle-b*sine)*decay
      b = (b*angle+a*sine)*decay
      a = next
    }
  }
  const attack = rate*(bell?.005:.011)
  for(let i=0;i<attack;i++) data[i] *= .5-.5*Math.cos(Math.PI*i/attack)
  for(let i=0;i<2400;i++) data[data.length-1-i] *= i/2400
  return buffer
}

function room(ctx) {
  const size = Math.floor(ctx.sampleRate*2.24)
  const impulse = ctx.createBuffer(2,size,ctx.sampleRate)
  for(let channel=0;channel<2;channel++) {
    const data = impulse.getChannelData(channel)
    let last = 0
    for(let i=Math.floor(.018*ctx.sampleRate);i<size;i++) {
      last = .6*last + .4*(Math.random()*2-1)
      data[i] = last*(1-i/size)**3.14
    }
  }
  const reverb = ctx.createConvolver()
  reverb.buffer = impulse
  return reverb
}

export function createAudio() {
  let ctx, master, bus, enabled = false, clock, fadeTimer
  let ambience, air, filter, lastSpeed=0
  let bar = 0, next = 0, lastFx = -1
  const bank = new Map()
  function init() {
    const Context = window.AudioContext || window.webkitAudioContext
    if(!Context) return false
    ctx = new Context()
    bus = ctx.createGain()
    master = ctx.createGain()
    master.gain.value = 0
    const wet = ctx.createGain()
    wet.gain.value = .205
    bus.connect(room(ctx)).connect(wet).connect(master)
    bus.connect(master).connect(ctx.destination)
    ambience=createAmbience(ctx,master)
    return true
  }
  function note(midi,t,level,length,bell=false,pan=0) {
    const key = 40+Math.round((midi-40)/7)*7
    const id = bell ? key+128 : key
    if(!bank.has(id)) bank.set(id,sample(ctx,key,bell))
    const source = ctx.createBufferSource(), gain = ctx.createGain()
    source.buffer = bank.get(id)
    source.playbackRate.value = semitone(midi-key)
    gain.gain.setValueAtTime(level,t)
    gain.gain.setValueAtTime(level,t+length)
    gain.gain.exponentialRampToValueAtTime(.00001,t+length+.38)
    source.connect(gain)
    if(ctx.createStereoPanner) {
      const stereo = ctx.createStereoPanner()
      stereo.pan.value = pan
      gain.connect(stereo).connect(bus)
    } else gain.connect(bus)
    source.start(t)
    source.stop(t+length+.41)
  }
  function measure(i,t) {
    const [name,...melody] = score[i], chord = chords[name]
    const slow = i>=16 && i<32, reprise = i>=48
    const beat = 60/(slow ? 76 : i>=32 && i<48 ? 86 : 81)
      * (i%16===15?1.13:1+.016*Math.sin(i*1.53))
    const pulse = beat*.5
    const accent = slow?.87:reprise?.91:1
    const voicing = slow ? [0,1,2,3,4,3] : reprise ? [0,0,3,2,4,0]
      : i%2 ? [0,1,3,0,2,0] : [0,1,2,3,4,0]
    for(let j=0;j<6;j++) {
      if(!j || (voicing[j] && i%8!==7)) {
        note(chord[voicing[j]],t+j*pulse,accent*(j===0?.132:.068),j===0?beat*2.62:beat*1.26,false,-.23)
      }
      if(!melody[j]) continue
      let end = j+1
      while(end<6 && !melody[end]) end++
      const onset = t+j*pulse+.014+.008*Math.sin(i+j*2)
      const level = accent*(j===0?.205:j%2?.145:.176)
      const duration = (end-j)*pulse+.19
      note(melody[j],onset,level,duration,false,.107)
      if(!slow && !(j%2)) note(melody[j],onset+.016,level*(reprise?.34:.215),duration+.2,true,.286)
    }
    if((i%4===3 || reprise && i%4===1) && i!==63) {
      note(chord[4]+12,t+beat*1.59,.069,1,true,-.28)
      note(chord[3]+12,t+beat*2.07,.046,1,true,-.12)
    }
    ambience.measure(t,beat,chord)
    return beat*3
  }
  function schedule() {
    if(!enabled) return
    const now = ctx.currentTime
    if(next<now+.016) next = now+.075
    while(next<now+1.1) {
      next += measure(bar,next)
      bar = (bar+1)%score.length
    }
  }
  function toggle() {
    if(!ctx && !init()) return false
    if(enabled)wind(0)
    enabled = !enabled
    clearTimeout(fadeTimer)
    clearInterval(clock)
    const now = ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setTargetAtTime(enabled?.83:0,now,enabled?.075:.033)
    if(enabled) {
      ctx.resume().catch(()=>{})
      schedule()
      clock = setInterval(schedule,260)
    } else {
      fadeTimer = setTimeout(()=>{ if(!enabled) ctx.suspend().catch(()=>{}) },240)
    }
    return enabled
  }
  function chime(id) {
    if(!enabled) return
    const now = ctx.currentTime
    if(now-lastFx<.09) return
    lastFx = now
    const tones = {
      pop:[79,84], enter:[72,77,81], ride:[65,72,77],
      firework:[72,77,81,84,89]
    }[id]
    if(!tones) return
    const gap = id==='pop'?.045:id==='firework'?.067:.113
    tones.forEach((m,i)=>{
      const v = (id==='pop'?.111:.155)/(1+i*.26)
      note(m,now+.012+gap*i,v,id==='pop'?.16:.74,true,(i-1)*.15)
    })
  }
  // Low, filtered wind builds with the dive and trails off through braking.
  function wind(speed) {
    if(!enabled || speed===lastSpeed)return
    if(!air){
      const noise=ctx.createBufferSource()
      noise.buffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
      const samples=noise.buffer.getChannelData(0)
      for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1
      noise.loop=true
      filter=ctx.createBiquadFilter()
      filter.type='lowpass'
      filter.Q.value=-2
      air=ctx.createGain()
      air.gain.value=0
      noise.connect(filter).connect(air).connect(master)
      noise.start()
    }
    lastSpeed=speed
    filter.frequency.setTargetAtTime(215+speed*1190,ctx.currentTime,.09)
    air.gain.setTargetAtTime(.43*speed*speed,ctx.currentTime,.105)
  }
  function listen(camera,night,overview){
    if(enabled)ambience.update(camera,night,overview)
  }
  return {toggle,chime,wind,listen,get on(){return enabled}}
}
