/* Includes adapted cloud and particle shaders from 云绒小筑, MIT (assets/clouds-license.txt). */
import {islands,bridges} from './park.js'
import * as T from 'three'
import clouds from '../assets/volume.webp'

const tau = Math.PI * 2
export function seeded(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
}

export async function buildSky(scene) {
  const random = seeded(4410)
  const tex = await new T.TextureLoader().loadAsync(clouds)
  tex.anisotropy = 2
  const overview={value:0}, sunset={value:0}, night = {value:0}, time = {value:0}
  const sky = new T.Mesh(new T.SphereGeometry(440,48,32), new T.ShaderMaterial({
    uniforms: {night, time,sunset,overview}, side:T.BackSide, depthWrite:false,
    vertexShader:`
      varying vec3 pos; varying vec2 skyClip;
      void main(){
        pos=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
        skyClip=gl_Position.yw;
      }`,
    fragmentShader:`
      uniform float night,time,sunset,overview;
      varying vec3 pos; varying vec2 skyClip;
      float hash(vec2 p){
        vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float noise(vec2 p){
        vec2 k=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(k),hash(k+vec2(1.,0.)),f.x),
                   mix(hash(k+vec2(0.,1.)),hash(k+vec2(1.)),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(pos);
        float h=smoothstep(-.71,.16,d.y);
        vec3 day=mix(vec3(.982,.864,.94),vec3(.438,.696,.963),h);
        day=mix(day,vec3(.35,.56,.9),smoothstep(.1,.8,d.y));
        float sun=pow(max(dot(d,normalize(vec3(-.65,.34,-.68))),0.),6.);
        day+=sun*vec3(.16,.1,.043);
        vec3 dusk=mix(vec3(.225,.191,.409),vec3(.018,.038,.146),smoothstep(-.51,.23,d.y));
        dusk+=vec3(.018,.03,.073)*sun;
        vec2 st=vec2(4.6*d.x+2.3*d.z,22.*d.y-1.05*d.z)+vec2(.007*time,0.);
        float g=noise(st)+.52*noise(st*2.12)+.29*noise(4.3*st)+.18*noise(st*9.)+.085*noise(st*18.);
        float wisps=smoothstep(1.15,1.77,g);
        vec3 col=mix(day,dusk,night);
        // Keep the violet band visible above the park even when orbiting downhill.
        float altitude=mix(d.y,.085+.54*skyClip.x/max(.001,skyClip.y),overview);
        vec3 peach=mix(vec3(.87,.48,.72),vec3(1.,.78,.56),smoothstep(-.67,.023,altitude));
        peach=mix(peach,vec3(.99,.52,.65),smoothstep(.02,.24,altitude));
        peach=mix(peach,vec3(.245,.215,.665),smoothstep(.105,.585,altitude));
        float dist=length(d-normalize(vec3(-.46,.105,-1.)));
        peach+=vec3(.15,.19,.095)*exp(-dist*5.);
        peach=mix(peach,vec3(1.,.99,.81),1.-smoothstep(.042,.044,dist));
        col=mix(col,peach,sunset);
        col=mix(col,vec3(1.,.934,1.),wisps*(.23-night*.15));
        col+=(hash(gl_FragCoord.xy)-.5)/255.;
        gl_FragColor=vec4(col,1.);
      }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=-200
  scene.add(sky)

  // The visible cloud skin uses the optical depth integrated in the cloud atlas.
  // Each clump has a 3D centre and writes its curved surface to the depth buffer.
  const landings=bridges.flatMap(({path})=>[path.getPoint(0),path.getPoint(1)])
  const blocks = {far:[], body:[]}
  function puff(group,x,y,z,r,h,pink,shade=0,motion=0) {
    blocks[group].push([x,y,z,2*r,h,pink,shade,motion,Math.floor(random()*4),random()*tau])
  }
  for(const [k,[x,y,z,a,b]] of islands.entries()){
    const s=k===0?1.44:k===6?.66:.99
    const layers=[[1.026,-.98,1.85,.70],[1.035,-2.22,3.14,.78],[.93,-3.38,3.38,.78],[.69,-4.52,3.23,.72],[.34,-5.4,3.42,.76],[0,-5.88,3.3,.7]]
    for(let i=0;i<layers.length;i++){
      const [scale,low,rad,h]=layers[i]
      const n=Math.ceil(Math.PI*(a+b)*scale/(s*rad*(i<2?.84:1.19)))||1
      for(let j=0;j<n;j++){
        const dir=tau*(j+.22*i+random()*.34)/n
        const size=s*rad*(.85+.35*random())
        const f=scale+.057*(random()-.5)
        const shade=i*.021+random()*.053
        const pink=.19+random()*.34+.24*Math.sin(dir*3+i*.52)+.045*i
        const px=x+Math.sin(dir)*a*f, pz=z+Math.cos(dir)*b*f
        const atWater=(k===0&&pz>29&&Math.abs(px-11.6)<4.7)||(k===4&&pz>-15&&Math.abs(px-.65)<2.6)
        // Keep the top of the cloud bank clear of each staircase and its two rails.
        const nearStep=landings.some(p=>p.y===y&&Math.hypot(p.x-px,p.z-pz)<2.74+size*.68)
        const edgeOffset=nearStep?.139:0
        puff('body',px-(px-x)*edgeOffset,y+s*(low+random()*.32)-(atWater?1.55:nearStep?1.58:.05),
          pz-(pz-z)*edgeOffset,size,h,pink,shade)
      }
    }
  }
  function cloud(x,y,z,s,haze){
    const a=Math.atan2(-x,-z)
    const step=(dx,dy,dz,r,ht,pink)=>puff('far',x+s*(dx*Math.cos(a)+dz*Math.sin(a)),y+dy*s,z+s*(-dx*Math.sin(a)+dz*Math.cos(a)),r*s,ht,pink,haze,1.34)
    step(-.1,0,0,1.31,.43,.08)
    for(let j=0;j<6;j++){
      const f=(j+.25*random())*.4-1, q=1-f*f
      step(f*1.29,(random()*.35+.33)*q-.19,random()*.54,.50+q*random()*.45,.64+random()*.34,.08+random()*.32)
    }
    step(.25,.61,-.26,.85,.83,.11)
  }
  for(let j=0;j<28;j++){
    const a=tau*j/28, d=124+random()*86
    cloud(d*Math.sin(a),20+random()*67,d*Math.cos(a),5+random()*14,.12+random()*.22)
  }
  for(let j=0;j<32;j++){
    const a=tau*j/32, d=95+random()*48
    cloud(d*Math.sin(a),-43+random()*18,d*Math.cos(a),7+random()*12,.13+random()*.21)
  }
  for(let j=0;j<24;j++){
    const a=tau*j/24, d=48+random()*39
    cloud(d*Math.sin(a),-30+random()*14,d*Math.cos(a),6+random()*9,.12+random()*.17)
  }
  for(let i=0;i<123;i++){
    const a=tau*random(),d=Math.sqrt(random())*71
    puff('far',Math.sin(a)*d,-30+random()*4,Math.cos(a)*d,8+random()*12,.63+random()*.22,random()*.51,.14+random()*.12,.39)
  }
  cloud(-71,-14,-66,10,.15)
  cloud(67,-17,-50,12,.13)
  cloud(98,-8,-91,12,.16)
  cloud(-134,28,-52,9,.19)
  cloud(80,9,-34,15.2,.116)
  cloud(-99,3,-55,19,.12)
  cloud(64,18,-62,11.3,.093)
  cloud(-64,56,-51,13,.21)
  // A height mask prevents nearby curved cloud edges from overlapping the steps.
  const size=512,heights=new Uint8Array(size*size).fill(255)
  for(const {path,w} of bridges){
    const width=(w+.11)*size/80
    path.getPoints(88).forEach(p=>{
      const cx=(p.x+40)*size/80,cz=(p.z+40)*size/80
      for(let y=Math.floor(cz-width);y<=cz+width;y++)for(let x=Math.floor(cx-width);x<=cx+width;x++){
        if((x-cx)**2+(y-cz)**2>width*width)continue
        const idx=x+y*size
        heights[idx]=Math.min(heights[idx],Math.floor((p.y+4.4)*10))
      }
    })
  }
  const mask=new T.DataTexture(heights,size,size,T.RedFormat)
  mask.needsUpdate=true
  function batch(data,kind){
    const quad=new T.PlaneGeometry(1,1),geo=new T.InstancedBufferGeometry()
    geo.index=quad.index
    geo.attributes={...quad.attributes}
    for(const [name,offset,size] of [['center',0,3],['style',3,4],['params',7,3]]){
      geo.setAttribute(name,new T.InstancedBufferAttribute(Float32Array.from(data.flatMap(p=>p.slice(offset,offset+size))),size))
    }
    geo.instanceCount=data.length
    const mat=new T.ShaderMaterial({
      transparent:true,alphaToCoverage:true,depthWrite:true,uniforms:{atlas:{value:tex},mask:{value:mask},time,night},
      defines:{[kind.toUpperCase()]:1},
      vertexShader:`
        attribute vec3 center,params;
        attribute vec4 style;
        uniform float time;
        varying vec2 vUv;
        varying vec4 spec;
        varying vec3 info;
        varying vec3 rayDir;
        void main(){
          vec3 p=center;
          float size=style.x;
          float alpha=1.;

          #ifdef FAR
            p.x+=params.x*2.6*sin(.053*time+.075*center.z);
            p.y+=params.x*.29*sin(.16*time+.15*center.x);
          #endif
          vec4 view=viewMatrix*vec4(p,1.);
          float rise=abs(viewMatrix[1][2]);
          float ht=mix(style.y,1.,rise*rise);
          view.xy+=size*position.xy*vec2(1.,ht);
          gl_Position=projectionMatrix*view;
          vUv=(uv+vec2(mod(params.y,2.),floor(params.y*.5)))*.5;
          spec=vec4(size,style.z,style.w,alpha);
          info=vec3(-view.z,p.x,p.y);
          rayDir=vec3(view.xy / max(.055,-view.z),-1.)*mat3(viewMatrix);
        }`,
      fragmentShader:`
        varying vec2 vUv;
        varying vec4 spec;
        varying vec3 info;
        varying vec3 rayDir;
        uniform sampler2D atlas,mask;
        uniform float night;
        uniform mat4 projectionMatrix;
        void main(){
          vec4 v=texture2D(atlas,vUv);
          if(v.a<.17) discard;
          float depth=info.x-(v.b-.5)*spec.x*.9;
          if(depth<.055) discard;

          #ifdef BODY
            vec3 point=cameraPosition+depth*rayDir;
            if(point.y>texture2D(mask,point.xz/80.+.5).r*25.5-5.)discard;
          #endif
          gl_FragDepth=.5+.5*(projectionMatrix[3][2]/depth-projectionMatrix[2][2]);
          float pink=spec.y,occlusion=0.;
          #ifdef BODY
            occlusion=spec.z+.041;
          #endif
          float lt=v.x*.69+v.y*.29+v.b*.117+.046-occlusion;

          #ifdef FAR
            lt-=.051;
          #endif

          vec3 low=mix(vec3(.715,.657,.816),vec3(.836,.387,.584),pink);
          vec3 mid=mix(vec3(1.,.868,.855),vec3(1.,.644,.746),pink);
          vec3 high=mix(vec3(1.035,1.022,.986),vec3(1.04,.881,.907),pink);
          #ifdef FAR
            low=mix(vec3(.621,.632,.849),vec3(.774,.451,.679),pink);
            mid=mix(vec3(.994,.852,.89),vec3(1.,.671,.822),pink);
          #endif
          vec3 c=mix(low,mid,smoothstep(-.065,.47,lt));
          c=mix(c,high,smoothstep(.36,1.,lt));
          vec3 dusk=mix(vec3(.178,.144,.376),vec3(.5,.418,.73),smoothstep(-.04,.62,lt));
          dusk=mix(dusk,vec3(.943,.821,1.),smoothstep(.53,1.15,lt));
          dusk+=pink*vec3(.176,.007,.021);

          c=mix(c,dusk,night);
          #ifdef FAR
            vec3 fog=mix(vec3(.601,.749,.994),vec3(.185,.203,.461),night);
            c=mix(c,fog,min(.77,spec.z+smoothstep(68.,260.,info.x)*.134));
          #endif
          gl_FragColor=vec4(c,smoothstep(.15,.41,v.a)*spec.w);

        }`
    })
    const obj=new T.Mesh(geo,mat)
    obj.renderOrder=kind==='far'?-105:kind==='body'?-100:-80
    obj.frustumCulled=false
    scene.add(obj)
  }
  for(const kind in blocks)batch(blocks[kind],kind)
  const stars=makeStars(scene,random,night,time)
  motes(scene,random,night,time)
  return {update(t,n,s,orbit){overview.value=orbit?1:0;sunset.value=s;time.value=t;night.value=n;stars.visible=n>.005}}
}

function makeStars(scene,random,night,time){
  const geo=new T.BufferGeometry(),pos=[],seeds=[]
  for(let i=0;i<6100;i++){
    const a=random()*tau, y=random()*1.2-.2, r=Math.sqrt(1-y*y)
    pos.push(r*Math.cos(a)*375,y*375,r*Math.sin(a)*375)
    seeds.push(random())
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,1))
  const mat=new T.ShaderMaterial({uniforms:{night,time},transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,
    vertexShader:`attribute float seed; uniform float time; varying float glow;
      void main(){
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
        glow=.65+.35*sin(time*1.7+seed*313.);
        gl_PointSize=1.6+seed*3.7+12.*step(.938,seed)*glow;
      }`,
    fragmentShader:`varying float glow;uniform float night;
      void main(){
        vec2 q=abs(gl_PointCoord-.5)*2.;
        float a=exp(-6.*length(q))+.74*pow(max(0.,1.-q.x-q.y),2.);
        a+=.41*exp(-27.*min(q.x,q.y)-2.*max(q.x,q.y));
        gl_FragColor=vec4(1.,.92,.75,glow*night*a*1.43);
      }`})
  const stars=new T.Points(geo,mat)
  stars.frustumCulled=false
  stars.renderOrder=-110
  scene.add(stars)
  return stars
}

function motes(scene,random,night,time){
  const geo=new T.BufferGeometry(),positions=[],seeds=[]
  for(let j=0;j<415;j++){
    const a=random()*tau,r=7+random()*32
    const y=random()<.7?random()*12-1:random()*32-8
    positions.push(Math.sin(a)*r,y,Math.cos(a)*r*.78)
    seeds.push(random())
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,1))
  const mat=new T.ShaderMaterial({uniforms:{night,time},transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,
    vertexShader:`attribute float seed;
      varying float power;
      uniform float night,time,sunset;
      void main(){
        float t=time*(.43+.28*seed)+seed*76.;
        vec3 p=position+vec3(.49*sin(t),.62*cos(t*.6),.64*cos(t));
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        power=pow(.5+.5*sin(t*2.33),3.)*(.77+.55*night)*smoothstep(.45,2.,-mv.z);
        gl_PointSize=clamp(655./max(.1,-mv.z),5.,27.)*(.63+power);
      }`,
    fragmentShader:`varying float power;
      void main(){
        vec2 q=abs(gl_PointCoord-.5)*2.;
        float r=length(q);
        float a=1.5*exp(-61.*r*r)+.44*exp(-4.6*r);
        a+=.53*exp(-22.*min(q.x,q.y)-3.*r);
        gl_FragColor=vec4(1.,.812,.415,power*a);
      }`})
  const points=new T.Points(geo,mat)
  points.renderOrder=11
  scene.add(points)
}
