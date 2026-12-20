// Park ambience shares the master mute and clock with the piano.
export function createAmbience(ctx,master){
  const noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  function layer(){
    const gain=ctx.createGain()
    gain.gain.value=0
    const stereo=ctx.createStereoPanner?.()
    if(stereo)gain.connect(stereo).connect(master)
    else gain.connect(master)
    return {input:gain,set(level,pan){
      gain.gain.setTargetAtTime(level,ctx.currentTime,.24)
      stereo?.pan.setTargetAtTime(pan,ctx.currentTime,.16)
    }}
  }
  function rush(layer,hz,q,rate){
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    src.buffer=noise;src.loop=true;src.playbackRate.value=rate
    filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=q
    src.connect(filter).connect(layer.input)
    src.start(0,Math.random()*3)
    return filter.frequency
  }
  const breeze=layer(),lake=layer(),falls=layer(),organ=layer(),wildlife=layer()
  const rustle=rush(breeze,430,.71,.79)
  rush(breeze,185,1.1,.52)
  rush(lake,960,1.6,.97)
  rush(falls,480,.75,.87)
  rush(falls,2120,1.1,1.18)
  // Short pitch sweeps for birds, insects and water droplets.
  function sweep(layer,time,start,peak,end,length,level){
    const wave=ctx.createOscillator(),env=ctx.createGain()
    wave.frequency.setValueAtTime(start,time)
    wave.frequency.exponentialRampToValueAtTime(peak,time+length*.44)
    wave.frequency.exponentialRampToValueAtTime(end,time+length)
    env.gain.setValueAtTime(0,time)
    env.gain.linearRampToValueAtTime(level,time+length*.22)
    env.gain.exponentialRampToValueAtTime(.00001,time+length)
    wave.connect(env).connect(layer.input)
    wave.start(time);wave.stop(time+length)
  }
  let last=-1,call=1.5,drop=0
  function update(camera,night,overview){
    const now=ctx.currentTime
    if(now-last<.055)return
    last=now
    const {x,y,z}=camera.position,{x:qx,y:qy,z:qz,w:qw}=camera.quaternion
    const rx=1-2*(qy*qy+qz*qz),rz=2*(qx*qz-qw*qy)
    function place(layer,a,b,c,r,volume){
      const dx=a-x,dz=c-z,d=Math.hypot(dx,b-y,dz)
      const strength=overview?.095:1/(1+(d/r)**2)
      layer.set(volume*strength,.83*(rx*dx+rz*dz)/Math.max(2,d))
      return strength
    }
    const gust=.5+.29*Math.sin(now*.54)+.21*Math.sin(now*1.13)
    rustle.setTargetAtTime(325+gust*390,now,.35)
    breeze.set((.064+.065*gust)*(1-.23*night),.32*Math.sin(.36*now))
    const water=place(lake,11.8,.3,24,8,.152*(.78+.22*Math.sin(1.8*now)))
    place(falls,.3,5,-8.6,8,.113)
    place(organ,-16,5,-2.5,8,.057)
    if(water>.16&&now>drop){
      drop=now+.21+Math.random()*.72
      const hz=460+Math.random()*490
      sweep(lake,now,hz,hz*1.7,hz*1.92,.064,.075)
    }
    if(now>call){
      call=now+4+Math.random()*7
      wildlife.set(overview?.36:.86,Math.random()*1.5-.75)
      const hz=1580+Math.random()*480
      for(let i=0;i<3;i++){
        sweep(wildlife,now+i*.184,hz,hz*(i===1?1.11:1.42),hz*.83,.154,.013*(1-night))
        sweep(wildlife,now+i*.09,3410,3640,3420,.071,.006*night)
      }
    }
  }
  // Play the carousel in the key and tempo of the current piano measure.
  function measure(t,beat,chord){
    for(const [j,k] of [2,4,3,4].entries()){
      const hz=440*2**((chord[k]+12-69)/12)
      const start=t+[0,1,1.5,2][j]*beat
      sweep(organ,start,hz,hz,hz,.87*beat,.49)
      sweep(organ,start,hz*2,hz*2,hz*2,.59*beat,.085)
    }
  }
  return {update,measure}
}
