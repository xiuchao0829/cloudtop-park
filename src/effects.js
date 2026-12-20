import {shell} from './fireworks.js'
import * as T from 'three'
import {V,PI,TAU,sin,cos,clamp,seed} from './park.js'
// Iridescent bubbles with a thin-film highlight and bright, asymmetric glints.
function bubbles(scene){
  const random=seed(38)
  const geo=new T.SphereGeometry(1,26,18)
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 n;
      varying vec3 dir;
      void main(){
        n=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        dir=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 n;
      varying vec3 dir;
      float glint(vec2 p, vec2 at,float r){
        vec2 d=p-at;
        return exp(-dot(d,d)/r);
      }
      void main(){
        vec3 q=normalize(n),d=normalize(dir);
        float edge=1.-max(dot(q,d),0.);
        vec2 p=q.xy;
        float wave=6.*p.y+9.*edge+4.*p.x;
        vec3 col=.811+.176*sin(vec3(1.,2.6,4.8)+wave);
        float highlight=.64*glint(p,vec2(-.38,.63),.027)+.8*glint(p,vec2(.53,-.58),.014)+1.31*glint(p,vec2(-.56,.41),.004);
        col=mix(col,vec3(1.,.994,.97),clamp(edge*edge+highlight,0.,1.));
        float a=.105+.41*edge+.425*smoothstep(.44,.78,edge)+highlight;
        a+=.17*sin(wave)*smoothstep(.3,.6,edge);
        gl_FragColor=vec4(col,clamp(a*1.21,0.,1.));
      }`
  })
  const spheres=[]
  const points=[[-37,28,13,1.4],[-27,6,18,.81],[-10,32.7,-12,1.21],[34,16.2,3,1.17],[26.6,5.4,24,1.28],[12,27,-2,.42],[-30,15,19,.52],[29,-1,18,.57],[26,28,11,.64],[-21.8,3.2,32,.9],[2,1,32,.42],[21.4,-.1,34,1.31],[-25,18,-12,.41],[-24,1,28,.42]]
  for(let j=0;j<39;j++){
    const a=random()*TAU,r=20+random()*22
    points.push([sin(a)*r,random()*18-4,cos(a)*r,.14+random()*.41])
  }
  points.forEach(([x,y,z,r],i)=>{
    const m=new T.Mesh(geo,mat);m.userData={x,y,z,r,i,pop:-50}
    m.renderOrder=-100.75;spheres.push(m);scene.add(m)
  })
  return {spheres,update(t,camera){
    spheres.forEach(m=>{
      const {x,y,z,r,i,pop}=m.userData
      m.position.set(x+1.18*sin(t*.21+i*4),y+1.21*sin(t*.39+i*1.77),z+.65*cos(i*.3+t*.41))
      const near=clamp((m.position.distanceTo(camera.position)-3*r-1)*.61)
      const s=clamp((t-pop-2)*1.4)*r*near
      m.visible=s>.01;m.scale.setScalar(s)
    })
  }}
}
export function sparkles(scene){
  const air=bubbles(scene)
  let now=0
  const bursts=[]
  function burst(center,radius,delay=0,small=false){
    const geo=new T.BufferGeometry(),dirs=[],seeds=[]
    const count=small?32:154
    for(let i=0;i<count;i++){
      const h=Math.random()*2-1,r=Math.sqrt(1-h*h),a=i*2.39996
      dirs.push(r*sin(a),h,r*cos(a));seeds.push(Math.random())
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(dirs,3))
    geo.setAttribute('seed',new T.Float32BufferAttribute(seeds,1))
    const tint=new T.Color([0xff427d,0x548bff,0xff8b33,0xa781ff,0x2fd0ee][~~(Math.random()*5)])
    const mat=new T.ShaderMaterial({
      depthWrite:false,transparent:true,
      uniforms:{f:{value:0},radius:{value:radius},tint:{value:tint},scale:{value:small?.55:1}},
      vertexShader:`
        attribute float seed;
        uniform float f,radius,scale;
        varying float a,bright;
        void main(){
          float time=clamp(f,0.,1.);
          float k=(1.-pow(1.-time,3.))*(.63+.42*seed);
          vec3 p=position*k*radius;
          p.y-=.69*time*time*radius;
          vec4 view=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*view;
          gl_PointSize=clamp(360./max(-view.z,1.),9.,44.)*(.43+seed)*scale;
          bright=seed;
          a=(1.-smoothstep(.34,.96,time))*(.79+.25*cos(37.*time+42.*seed));
        }
      `,
      fragmentShader:`
        varying float a,bright;
        uniform vec3 tint;
        void main(){
          vec2 p=abs(gl_PointCoord-.5)*2.;
          float r=length(p);
          float s=pow(max(0.,1.-r),2.)+.68*exp(-18.*min(p.x,p.y)-2.*r);
          vec3 col=mix(tint,vec3(1.,.96,.78),smoothstep(.3,.86,bright)+.56*exp(-22.*r*r));
          gl_FragColor=vec4(col,a*min(s*1.86,1.));
        }
      `
    })
    const obj=new T.Points(geo,mat)
    obj.position.copy(center);obj.frustumCulled=false;obj.renderOrder=12;obj.visible=false
    scene.add(obj);bursts.push({obj,start:now+delay,duration:small?.8:1.93})
  }
  function fireworks(p,dir){
    const right=V().crossVectors(dir,V(0,1,0)).normalize()
    const palettes=[
      [[1,.18,.46],[1,.52,.72]],[[.21,.84,1],[.56,.42,1]],
      [[1,.51,.11],[1,.86,.42]],[[.93,.35,1],[.45,.81,1]]
    ]
    const start=Math.floor(Math.random()*4)
    for(const [i,[x,y,delay,size]] of [[-.46,.22,0,.29],[.44,.16,.32,.32],[0,.36,.84,.41]].entries()){
      const d=18+Math.random()*3
      const pt=p.clone().addScaledVector(dir,d).addScaledVector(right,x*d)
      pt.y+=y*d
      const obj=shell(pt,d*size,palettes[(start+i)%4],i===2)
      scene.add(obj)
      bursts.push({obj,start:now+delay,duration:3.15})
    }
  }
  return {air,fireworks,burst,update(t,camera){
    now=t;air.update(t,camera)
    for(let i=bursts.length-1;i>=0;i--){
      const {obj,start,duration}=bursts[i]
      let f=(t-start)/duration
      obj.visible=f>=0
      obj.material.uniforms.f.value=f
      if(f>1){scene.remove(obj);obj.geometry.dispose();obj.material.dispose();bursts.splice(i,1)}
    }
  }}
}
