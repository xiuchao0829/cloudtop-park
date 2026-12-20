import {planWalk,stepSurfaces} from './walk.js'
import * as T from 'three'
import {createPark} from './scene.js'
import {rides,islands,V,PI,TAU,sin,cos,hypot,abs,floorAt,clamp,up} from './park.js'
import {createAudio} from './audio.js'
import {rideIcon} from './icons.js'
import {sparkles} from './effects.js'

const $=id=>document.getElementById(id)
const touch=matchMedia('(pointer:coarse)').matches
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
const canvas=$('park'),body=document.body
const sound=createAudio()
let messageID=0
function message(text){
  const m=$('toast')
  m.textContent=text;m.classList.add('show')
  clearTimeout(messageID);messageID=setTimeout(()=>m.classList.remove('show'),2050)
}
function pressed(id,b,label){
  $(id).setAttribute('aria-pressed',String(b));$(id).setAttribute('aria-label',label)
}
function modal(){return $('picker').open||$('manual').open}
function stopFocus(e){e.currentTarget.blur()}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))

async function start(){
  const {renderer,scene,camera,objects,land,resize,update}=await createPark(canvas)
  const FX=sparkles(scene)
  const byId=Object.fromEntries(rides.map(r=>[r.id,r]))
  const keys=new Set()
  const joystick=new T.Vector2(),player=V(-2.3,0,28.6)
  const anchor=V(),eye=V(),focus=V(),gaze=V(),base=V()
  const carUp=V(),cameraRight=V()
  let bank=0
  const orbit={yaw:-.033,tilt:.398,zoom:1,destZoom:1}
  const look={yaw:0,pitch:0}
  let t=0,mode='orbit',ride=null,near=null,walkingTime=0,bob=0,night=0,sunset=0,phase=0
  let action=false,pulse=0,lastFire=-10,hovering=null,hasWalked=false,fromWalk=false
  let target=null,queued=false,locked=false,pressStick=null,walkY=0
  let px=1
  function fit(){
    px=Math.min(devicePixelRatio,1.75,Math.sqrt(3340000/(innerWidth*innerHeight)))
    resize(px)
  }
  fit();window.addEventListener('resize',fit)

  function moveToEntry(r){
    if(!r){player.set(-2.3,0,28.6);look.yaw=-.014;look.pitch=.15}
    else{
      const [x,z]=({wheel:[1.8,7.28],carousel:[4.16,6.74],coaster:[2.13,3.04],cups:[6.26,4.78],chairs:[-5.1,4.81],ship:[-4.74,5.64],tower:[-1.12,4.77],lake:[-8.4,.52],castle:[0,8.57]})[r.id]
      player.set(r.x+x,r.y,r.z+z);look.yaw=Math.atan2(x,z);look.pitch=r.id==='lake'?.03:.22
    }
    walkY=player.y
  }
  function resetStick(){pressStick=null;joystick.set(0,0);$('stick').firstElementChild.style.transform=''}
  function clearMotion(){
    resetStick();keys.clear();target=null;action=false;pulse=0;queued=false
    $('play').classList.remove('held')
  }
  function activeButton(label,key){
    $('play').hidden=!label
    $('play').querySelector('span').textContent=label||''
    $('play').querySelector('kbd').textContent=key
  }
  function syncUI(){
    body.dataset.mode=mode;body.dataset.ride=ride?.id||''
    $('back').querySelector('span').textContent=ride?ride.name:'自由漫游'
    $('back').setAttribute('aria-label','返回乐园全景')
    $('walk').querySelector('span').textContent=ride?(ride.id==='castle'?'离开阳台':ride.id==='lake'?'下船漫游':'下车漫游'):'入园漫游'
    $('walk').setAttribute('aria-label',ride?'回到地面漫游':'入园漫游')
    $('list').setAttribute('aria-label','选择游乐项目')
    $('guide').textContent=ride?'拖动环顾 · '+(touch?'按上方按钮互动':'空格互动 · Esc 返回'):touch?'左侧摇杆行走 · 拖动画面转头':'WASD 移动 · 拖动转头 · Shift 快走'
    activeButton(ride?.action,ride?'空格':'E')
    for(const el of $('grid').children)el.classList.toggle('current',el.dataset.id===ride?.id)
    noHover()
  }

  async function change(next,r=null){
    if(locked)return
    locked=true
    const last=ride
    if($('picker').open)$('picker').close()
    clearMotion();noHover()
    if(!reduced){$('mist').classList.add('show');await wait(130)}
    if(next==='walk'){
      if(last&&!fromWalk)moveToEntry(last)
      else if(!hasWalked)moveToEntry(null)
      else if(last){look.yaw=storedLook.yaw;look.pitch=storedLook.pitch}
      else if(storedLook){Object.assign(look,storedLook)}
      storedLook={...look};hasWalked=true;fromWalk=false
    }else{
      if(mode==='walk')storedLook={...look}
      if(next==='ride'){
        fromWalk=mode==='walk'&&r===near
        look.yaw=look.pitch=0
      }else{
        Object.assign(orbit,{yaw:-.033,tilt:.398,zoom:1,destZoom:1})
        anchor.set(0,0,0)
      }
    }
    mode=next;ride=r;near=null;bank=0
    syncUI()
    if(next!=='orbit')sound.chime(ride?'ride':'enter')
    requestAnimationFrame(()=>{requestAnimationFrame(()=>{$('mist').classList.remove('show');locked=false})})
  }
  let storedLook=null
  function choose(r){change('ride',r)}
  function orbitView(){change('orbit')}
  function walk(){change('walk')}
  for(const id of ['dock','grid']){
    for(const r of rides){
      const b=document.createElement('button')
      b.dataset.id=r.id
      b.innerHTML=rideIcon(r.id)+'<span>'+r.short+'</span>'
      b.title='体验'+r.name+'  ·  '+(r.i+1)
      b.setAttribute('aria-label','体验'+r.name)
      b.onclick=e=>{stopFocus(e);choose(r)}
      $(id).append(b)
    }
  }
  function noHover(){
    if(hovering)$('dock').children[hovering.i].classList.remove('hover')
    hovering=null;$('float').hidden=true;canvas.style.cursor=''
  }
  function cycleLight(){
    phase=(phase+1)%3
    const button=$('light'), labels=['白天','黄昏','夜景']
    button.dataset.phase=phase
    const label='切换到'+labels[(phase+1)%3]
    button.setAttribute('aria-label',label)
    button.title=label+'  ·  N'
    message(labels[phase])
  }
  function music(){
    const b=sound.toggle();pressed('sound',b,b?'关闭音乐与环境音':'开启音乐与环境音')
    if(!b&&typeof AudioContext==='undefined')message('当前浏览器不支持音频')
  }
  async function fullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    }catch{message('当前浏览器不支持全屏')}
  }
  document.onfullscreenchange=()=>pressed('full',!!document.fullscreenElement,document.fullscreenElement?'退出全屏':'进入全屏')
  function photo(){
    renderer.render(scene,camera)
    canvas.toBlob(blob=>{
      if(!blob)return message('暂时无法生成照片')
      const a=document.createElement('a')
      a.download='云端游乐园-'+(ride?.name|| (mode==='walk'?'自由漫游':'全景'))+'-'+Date.now()+'.png'
      a.href=URL.createObjectURL(blob);a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);message('已拍下乐园风景')
    },'image/png')
  }
  function openDialog(id){
    clearMotion();noHover();$(id).showModal()
  }
  for(const [id,fn] of Object.entries({light:cycleLight,sound:music,photo,full:fullscreen,help:()=>openDialog('manual'),list:()=>openDialog('picker'),back:orbitView,walk})){
    $(id).onclick=e=>{stopFocus(e);fn()}
  }
  for(const id of ['picker','manual'])$(id).onclick=e=>{
    const b=$(id).getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)$(id).close()
  }

  function engage(){
    if(locked)return
    if(ride){
      action=true;queued=true;pulse=t+(ride.id==='wheel'?.24:.48)
      $('play').classList.add('held')
    }else if(near)choose(near)
    else if(mode==='orbit')walk()
  }
  const release=()=>{action=false;$('play').classList.remove('held')}
  $('play').onpointerdown=e=>{e.preventDefault();$('play').setPointerCapture(e.pointerId);engage()}
  $('play').onlostpointercapture=release
  $('play').onclick=e=>{if(e.detail===0){engage();release()}}
  function pushStick(e){
    const r=$('stick').getBoundingClientRect(),d=r.width*.33
    joystick.set((e.clientX-r.x-r.width/2)/d,(e.clientY-r.y-r.height/2)/d).clampLength(0,1)
    $('stick').firstElementChild.style.transform='translate('+joystick.x*d+'px,'+joystick.y*d+'px)'
    target=null
  }
  $('stick').onpointerdown=e=>{pressStick=e.pointerId;$('stick').setPointerCapture(pressStick);pushStick(e)}
  $('stick').onpointermove=e=>{if(e.pointerId===pressStick)pushStick(e)}
  $('stick').onlostpointercapture=resetStick
  window.addEventListener('keydown',e=>{
    if(modal()||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.code==='Space'&&e.target.tagName==='BUTTON')return
    if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()
    if(e.repeat)return
    keys.add(e.code)
    if(/^Digit[1-9]$/.test(e.code))choose(rides[Number(e.code.slice(-1))-1])
    if(e.code==='Escape'){
      body.classList.remove('clean');orbitView()
    }
    if(e.code==='KeyH')body.classList.toggle('clean')
    if(e.code==='KeyN')cycleLight()
    if(e.code==='KeyM')music()
    if(e.code==='KeyF')fullscreen()
    if(e.code==='KeyP')photo()
    if(e.code==='KeyG')openDialog('picker')
    if(e.code==='KeyE'||e.code==='Space')engage()
    if(e.code==='KeyR'&&mode==='ride')look.pitch=look.yaw=0
    if(mode==='orbit'&&['KeyW','KeyA','KeyS','KeyD'].includes(e.code)){walk();keys.add(e.code)}
  })
  window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyE'||e.code==='Space')release()})
  window.addEventListener('blur',clearMotion)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)sound.wind(0)})
  const ray=new T.Raycaster()
  const marker=new T.Mesh(new T.RingGeometry(.29,.34,48),new T.MeshBasicMaterial({color:0xfff4dc,side:T.DoubleSide,transparent:true,opacity:.86}))
  marker.rotation.x=-PI/2;scene.add(marker)
  const shapes=rides.map(r=>{
    const m=new T.Mesh(r.id==='wheel'?new T.CylinderGeometry(10.8,10.8,3.94,28):r.id==='castle'?new T.BoxGeometry(19.4,15,11):
      new T.CylinderGeometry(r.r*(r.id==='lake'?1.07:.58),r.r,r.h*.86,18))
    m.position.set(r.x,r.y+r.h*.43,r.z)
    if(r.id==='wheel'){m.position.y=r.y+12.78;m.rotation.set(PI/2,.245,0,'YXZ')}
    if(r.id==='tower'){m.position.y=r.y+r.h*.5;m.scale.y=1/.86}
    if(r.id==='castle'){m.position.y=r.y+7.6}
    if(r.id==='lake'){m.position.y=r.y+.34;m.scale.set(1,.42,.77)}
    if(r.id==='coaster'){m.position.y=r.y+2.17;m.scale.set(1,1.43,2.1)}
    m.userData.ride=r;m.updateMatrixWorld()
    return m
  })
  const spire=new T.Mesh(new T.CylinderGeometry(1.4,7.4,12.6,16))
  spire.position.set(4,30,-23);spire.updateMatrixWorld();spire.userData.ride=byId.castle;shapes.push(spire)
  const rails=[new T.Mesh(new T.TubeGeometry(objects.coaster.path,268,.68,8,true))]
  for(const m of rails)m.userData.ride=byId.coaster
  const pickList=[...shapes,...land.grounds,...stepSurfaces(),...FX.air.spheres,...rails,...land.garden.flowerTargets]
  function hit(x,y){
    ray.setFromCamera({x:x*2/innerWidth-1,y:1-2*y/innerHeight},camera)
    return ray.intersectObjects(pickList,false).find(item=>item.object.visible)
  }
  const pointers=new Map()
  let drag=false,pinch=0,fromX=0,fromY=0,hoverT=0
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    noHover()
    pointers.set(e.pointerId,new T.Vector2(e.clientX,e.clientY))
    if(pointers.size===1){drag=false;fromX=e.clientX;fromY=e.clientY}
    else if(pointers.size===2){drag=true;const [a,b]=pointers.values();pinch=a.distanceTo(b)}
  }
  canvas.onpointermove=e=>{
    const x=e.clientX,y=e.clientY,p=pointers.get(e.pointerId)
    if(!p){
      if(ride||e.pointerType!=='mouse'||performance.now()-hoverT<55||modal())return
      hoverT=performance.now()
      const h=hit(x,y),r=h?.object.userData.ride
      noHover()
      if(r){
        hovering=r;$('float').hidden=false;$('float').textContent='体验'+r.name
        $('float').style.left=clamp(x,95,innerWidth-95)+'px';$('float').style.top=Math.max(y-14,52)+'px'
        $('dock').children[r.i].classList.add('hover')
      }
      if(r||mode==='walk'&&h?.object.userData.bridge||FX.air.spheres.includes(h?.object)||land.garden.flowerTargets.includes(h?.object))canvas.style.cursor='pointer'
      return
    }
    const dx=x-p.x,dy=y-p.y
    p.set(x,y)
    if(pointers.size>1){
      const [a,b]=pointers.values(),d=a.distanceTo(b)
      if(mode==='orbit'&&pinch>5)orbit.destZoom=clamp(orbit.destZoom*d/pinch,.72,3.6)
      pinch=d;return
    }
    if(hypot(x-fromX,y-fromY)>4)drag=true
    if(!drag)return
    if(mode==='orbit'){
      if(e.buttons===2||e.shiftKey){
        const k=73/(innerHeight*orbit.zoom)
        anchor.x=clamp(anchor.x-dx*k*cos(orbit.yaw),-29,29)
        anchor.z=clamp(anchor.z+dx*k*sin(orbit.yaw),-25,28)
        anchor.y=clamp(anchor.y+dy*k,-11,17)
      }else{
        orbit.yaw-=dx*.0058;orbit.tilt=clamp(orbit.tilt+dy*.0048,.045,1.42)
      }
    }else{
      const k=clamp(3.6/innerHeight,.0031,.0067)
      look.yaw-=dx*k;look.pitch=clamp(look.pitch-dy*k,-1.32,1.3)
    }
  }
  canvas.onpointerleave=noHover
  canvas.onpointercancel=e=>pointers.delete(e.pointerId)
  canvas.onpointerup=e=>{
    pointers.delete(e.pointerId)
    if(drag||e.button!==0||locked||ride||pointers.size)return
    const h=hit(e.clientX,e.clientY)
    if(!h)return
    const m=h.object
    if(m.userData.ride)choose(m.userData.ride)
    else if(FX.air.spheres.includes(m)){
      m.userData.pop=t;FX.burst(m.position,Math.max(m.scale.x*2,.6),0,true);sound.chime('pop')
    }else if(land.garden.flowerTargets.includes(m)){
      land.garden.bloom(...m.position.toArray());sound.chime('pop')
    }else if(mode==='walk'&&(land.grounds.includes(m)||m.userData.bridge)){
      const path=m.userData.bridge
      let destination=h.point
      if(path){
        const a=path.getPoint(0),b=path.getPoint(1)
        destination=player.distanceTo(a)<player.distanceTo(b)?b:a
      }
      const route=planWalk(player,destination)
      target=route.length?route:null
      if(target)marker.position.copy(route.at(-1)).addScaledVector(up,.11)
    }
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    if(mode==='orbit')orbit.destZoom=clamp(orbit.destZoom*Math.exp(-clamp(e.deltaY,-180,180)*.00136),.72,3.6)
  },{passive:false})
  const held=(...list)=>list.some(k=>keys.has(k))?1:0
  function nearby(){
    let best=3.24,result=null
    for(const r of rides){
      if(abs(player.y-r.y)>1.42)continue
      const x=player.x-r.x,z=player.z-r.z
      const d=r.id==='lake'?hypot(x/7.3,z/5.1)*6-6:r.id==='castle'?
        hypot(Math.max(0,abs(x)-9.9),Math.max(0,abs(z)-6.15)):
        r.id==='coaster'?hypot(x,Math.max(0,abs(z)-2.6))-1:hypot(x,z)-r.r
      if(d<best){best=d;result=r}
    }
    if(near!==result){
      near=result;activeButton(near?'体验'+near.short:null,'E')
    }
  }
  function onFoot(dt){
    let dx=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')+joystick.x
    let dz=held('KeyS','ArrowDown')-held('KeyW','ArrowUp')+joystick.y
    let k=Math.max(1,hypot(dx,dz))
    let mx=(dx*cos(look.yaw)+dz*sin(look.yaw))/k
    let mz=(-dx*sin(look.yaw)+dz*cos(look.yaw))/k
    if(hypot(mx,mz)>.04)target=null
    let dist=dt*(held('ShiftLeft','ShiftRight')?8.3:4.52)
    if(target){
      const p=target[0],d=hypot(p.x-player.x,p.z-player.z)
      if(d<.003){target.shift();if(!target.length)target=null}
      else {mx=(p.x-player.x)/d;mz=(p.z-player.z)/d;dist=Math.min(d,dist)}
    }
    const moving=hypot(mx,mz)>.04
    if(moving){
      const n=Math.ceil(dist/.092)
      for(let i=0;i<n;i++){
        const x=mx*dist/n,z=mz*dist/n
        const attempt=(a,b)=>{
          const y=floorAt(player.x+a,player.z+b,player.y)
          if(y===null)return false
          player.set(player.x+a,y,player.z+b);return true
        }
        if(!attempt(x,z)){
          target=null
          if(abs(x)>.001)attempt(x,0)
          if(abs(z)>.001)attempt(0,z)
        }
      }
      walkingTime+=dist*hypot(mx,mz)
    }
    bob+=((moving?.037:0)-bob)*Math.min(1,dt*12)
    walkY+=(player.y-walkY)*(1-Math.exp(-21*dt))
    eye.copy(player);eye.y=walkY+1.71+(reduced?0:bob*sin(3.54*walkingTime))
    nearby()
  }

  function pose(dt){
    const a=camera.aspect
    if(mode==='orbit'){
      const l=held('ArrowLeft')-held('ArrowRight'),u=held('ArrowUp')-held('ArrowDown')
      orbit.yaw+=l*dt;orbit.tilt=clamp(orbit.tilt+u*dt*.67,.045,1.42)
      orbit.zoom+=(orbit.destZoom-orbit.zoom)*(1-Math.exp(-13*dt))
      const {yaw,tilt,zoom}=orbit
      // Adapt the field of view to keep the whole park in frame on narrow screens.
      const d=126/Math.pow(zoom,.73)
      camera.fov=2*Math.atan(Math.max(.298,.337/a)/Math.pow(zoom,.27))*180/PI
      const offset=a<.88?-4.75:innerWidth>980&&innerHeight>560?-2.32:0
      focus.set(0,10.76+offset,0).add(anchor)
      const theta=tilt+clamp((.99-a)*2)*.089
      camera.position.set(d*sin(yaw)*cos(theta),d*sin(theta),d*cos(yaw)*cos(theta)).add(focus)
      // Keep millimetre-scale trim resolvable at panorama distances. Allow
      // close-ups again as the orbit enters the park's bounding sphere.
      camera.near=clamp(camera.position.distanceTo(parkCenter)-55,.1,5)
      camera.up.copy(up);camera.lookAt(focus)
    }else{
      const v=clamp(1/a-.78)
      camera.near=.09
      camera.fov=ride?(ride.id==='coaster'?81:75)+v*11:69+v*16
      if(ride){
        const ob=objects[ride.id]
        if(!reduced && ob.motion)camera.fov+=ob.motion.fov
        ob.camera.getWorldPosition(eye);ob.target.getWorldPosition(focus)
        const dir=gaze.copy(focus).sub(eye).normalize()
        look.yaw+=dt*1.4*(held('ArrowLeft','KeyA')-held('ArrowRight','KeyD'))
        look.pitch=clamp(look.pitch+dt*1.2*(held('KeyW','ArrowUp')-held('KeyS','ArrowDown')),-1.32,1.32)
        base.set(Math.asin(clamp(dir.y,-1,1)),Math.atan2(-dir.x,-dir.z),0)
      }else{
        onFoot(dt);base.set(0,0,0)
      }
      camera.position.copy(eye)
      camera.rotation.set(clamp(base.x+look.pitch,-1.49,1.49),base.y+look.yaw,0,'YXZ')
      if(ride?.id==='coaster'){
        // Keep the line of sight on the rails but let the rider's head
        // follow the car's bank gradually through the low hairpin.
        carUp.copy(up).transformDirection(objects.coaster.camera.matrixWorld)
        cameraRight.set(1,0,0).applyQuaternion(camera.quaternion)
        const targetBank=-Math.asin(clamp(carUp.dot(cameraRight),-.7,.7))
        bank=T.MathUtils.damp(bank,targetBank*(reduced?.22:.69),12,dt)
        camera.rotateZ(bank)
      }
    }
    camera.updateProjectionMatrix()
  }
  const parkCenter=V(0,10,0)
  let last=performance.now(),frames=0,slow=0
  function render(now){
    const elapsed=(now-last)*.001
    const dt=clamp(elapsed,.0001,.07)
    last=now
    const paused=modal()
    const delta=paused?0:dt
    t+=delta
    const blend=reduced?1:1-Math.exp(-dt*1.35)
    night+=((phase===2?1:0)-night)*blend
    sunset+=((phase===1?1:0)-sunset)*blend
    const doing=action||queued||t<pulse
    if(ride?.id==='castle'&&queued&&t-lastFire>.42){
      FX.fireworks(camera.position,camera.getWorldDirection(gaze));sound.chime('firework');lastFire=t
    }
    update(t,delta,night,ride?.id,doing,sunset,reduced,mode==='orbit')
    sound.wind(ride&&!paused&&!document.hidden ? objects[ride.id].motion?.wind??0 : 0)
    queued=false
    pose(delta)
    sound.listen(camera,night+.42*sunset,mode==='orbit')
    land.garden.detailAt(camera.position)
    marker.visible=!!target;marker.scale.setScalar(1+.18*sin(t*6))
    FX.update(t,camera)
    if(frames>24&&!paused&&!document.hidden&&px>.88){
      slow=elapsed>.052?slow+1:Math.max(0,slow-1)
      if(slow>36){px=Math.max(.86,px*.78);resize(px);slow=0}
    }
    renderer.render(scene,camera)
    if(++frames===1)body.classList.add('ready')
    requestAnimationFrame(render)
  }
  syncUI()
  requestAnimationFrame(render)
}
start().catch(e=>{
  console.error(e)
  $('waiting').textContent='乐园加载失败，请用支持 WebGL 2 的浏览器重新打开。'
})
