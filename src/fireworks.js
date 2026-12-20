import * as T from 'three'

// Camera-facing ribbons. Each cross section samples an earlier point on
// the same ballistic arc, so even at low frame rates trails stay continuous.
export function shell(center,radius,palette,willow){
  const positions=[],params=[],colors=[],indices=[],steps=16
  function trail(x,y,z,kind,delay,color){
    const start=positions.length/3,seed=Math.random()
    for(let j=0;j<=steps;j++){
      for(const side of [-1,1]){
        positions.push(x,y,z)
        params.push(side,j/steps,kind,delay)
        colors.push(...color,seed)
      }
      const k=start+j*2
      if(j)indices.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  const gold=[1,.69,.24]
  trail(0,0,0,0,0,gold)
  for(let i=0;i<108;i++){
    const inner=i>=76
    const a=i*2.39996+.033*Math.random()
    const depth=inner?(i-92)/16:(i-38)/38
    const r=Math.sqrt(1-depth*depth)*(.80+.28*Math.random())*(inner?.53:1)
    const x=r*Math.cos(a),y=r*Math.sin(a),z=depth*(inner?.46:.81)
    trail(x,y,z,1,inner?.105:0,inner?gold:palette[i%2])
    // Short-lived gold fragments peel away behind the leading sparks.
    for(let n=0;n<3;n++){
      const k=.72+.27*Math.random()
      trail(x*k,y*k,z*k,2,.18+.76*Math.random(),n===1?palette[1]:gold)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('trail',new T.Float32BufferAttribute(params,4))
  geo.setAttribute('tint',new T.Float32BufferAttribute(colors,4))
  geo.setIndex(indices)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{f:{value:0},radius:{value:radius},fall:{value:willow?.46:.27}},
    vertexShader:`
      uniform float f,radius,fall;
      attribute vec4 trail,tint;
      varying vec3 hue;
      varying float side,alpha,head;
      void main(){
        float age=f*3.15-.61;
        side=trail.x;
        float u=trail.y,seed=tint.w;
        bool rocket=trail.z<.5,ember=trail.z>1.5;
        float time=age-trail.w;
        float life=ember?.32+.59*seed:1.38+.96*seed;
        float lengthSec=ember?.029:mix(.51,.78,seed);
        float t=max(0.,time-u*min(lengthSec,max(time,0.)));
        float drag=exp(-2.32*t);
        vec3 p=position*(1.-drag);
        vec3 velocity=position*2.32*drag;
        p.y-=fall*t*t;
        velocity.y-=2.*fall*t;
        float width=ember?.012:.012+.008*seed;
        alpha=step(0.,time)*(1.-smoothstep(life*.48,life,time));
        if(ember){
          alpha*=.68+.32*sin(27.*t+81.*seed);
          p.y-=.11*time*time;
        }
        if(rocket){
          float q=min(0.,age-u*.32);
          p=vec3(.23*q,1.32*q-1.9*q*q,0.);
          velocity=vec3(.23,1.32-3.8*q,0.);
          alpha=1.-smoothstep(0.,.21,age);
          width=.022;
        }
        vec4 view=modelViewMatrix*vec4(radius*p,1.);
        vec2 tangent=(modelViewMatrix*vec4(velocity,0.)).xy;
        vec2 normal=normalize(vec2(-tangent.y,tangent.x)+vec2(.00001));
        // Round the white-hot leading tip and feather the tail.
        float cap=1.-smoothstep(0.,.125,u);
        view.xy+=normal*side*radius*width*(1.-.91*u)*(1.-.83*cap);
        view.xy+=vec2(normal.y,-normal.x)*radius*width*cap;
        gl_Position=projectionMatrix*view;
        head=1.-smoothstep(0.,.21,u);
        hue=mix(tint.rgb,vec3(1.,.58,.22),smoothstep(.72,1.94,t)*.72);
        alpha*=(1.-u)*(.6+.4*smoothstep(0.,.07,u));
      }`,
    fragmentShader:`
      varying vec3 hue;
      varying float side,alpha,head;
      void main(){
        float x=abs(side);
        float core=1.-smoothstep(.04,.44,x);
        float glow=1.-smoothstep(.12,1.,x);
        vec3 col=mix(hue,vec3(1.,.99,.88),core*(.32+.64*head));
        gl_FragColor=vec4(col,alpha*min(1.,.82*core+.48*glow));
      }`
  })
  mat.forceSinglePass=true
  const obj=new T.Mesh(geo,mat)
  obj.position.copy(center);obj.frustumCulled=false;obj.renderOrder=13;obj.visible=false
  return obj
}
