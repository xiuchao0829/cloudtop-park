import {tuneLights} from './halos.js'
import * as T from 'three'
import {buildCastle} from './castle.js'
import {buildCarousel,buildChairs,buildCups} from './roundrides.js'
import {buildWheel,buildTower,buildShip} from './thrillrides.js'
import {buildCoaster} from './coaster.js'
import {buildLake} from './lake.js'
import {buildSky} from './sky.js'
import {makeLand} from './land.js'
import {rides} from './park.js'

export async function createPark(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  // A cached shadow lags behind the rotating chairs by up to half a seat.
  renderer.shadowMap.autoUpdate=true
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(33,innerWidth/innerHeight,4,480)
  const skyReady=buildSky(scene)
  const sun=new T.DirectionalLight(0xfff4e5,2.01)
  sun.position.set(-39,65,49)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches?2048:3072)
  Object.assign(sun.shadow.camera,{left:-42,right:42,bottom:-40,top:49,near:8,far:161})
  sun.shadow.normalBias=.034
  sun.shadow.bias=-.00016
  sun.shadow.intensity=.7
  const ambient=new T.HemisphereLight(0xf4f8ff,0xffd8ed,1.95)
  const rim=new T.DirectionalLight(0xe1eeff,.69)
  rim.position.set(32,22,-47)
  scene.add(sun,ambient,rim)
  scene.fog=new T.FogExp2(0xffebff,.00196)
  const land=makeLand(scene)
  const factory={castle:buildCastle,carousel:buildCarousel,chairs:buildChairs,cups:buildCups,wheel:buildWheel,tower:buildTower,ship:buildShip,coaster:buildCoaster,lake:buildLake}
  const objects={}
  rides.forEach(r=>{
    const group=new T.Group()
    group.name=r.id;scene.add(group)
    objects[r.id]={...factory[r.id](group,r.x,r.y,r.z),group}
  })
  const sky=await skyReady
  function resize(pixelRatio){
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(innerWidth,innerHeight,false)
  }
  const colors=[ambient.color,ambient.groundColor,sun.color,rim.color,scene.fog.color]
  const day=colors.map(c=>c.clone()),night=[0xa4baff,0xff9bbf,0xd1cdff,0x9fbfff,0x655eaa].map(c=>new T.Color(c))
  const warm=[0xffdacb,0xffa0ae,0xffbd7f,0xff9acb,0xffbcaa].map(c=>new T.Color(c))
  function update(t,dt,n,ride,action,s,reduced,orbit){
    const skyNight=n
    n+=.37*s
    tuneLights(n,canvas.height);sky.update(t,skyNight,s,orbit);land.update(t,n,reduced,s)
    colors.forEach((c,i)=>c.lerpColors(day[i],night[i],skyNight).lerp(warm[i],s))
    sun.position.y=65-44*s
    ambient.intensity=1.72-.69*n-.43*skyNight
    sun.intensity=1.97-.87*n-.39*skyNight
    rim.intensity=.56+.12*n-.19*skyNight
    for(const [id,o] of Object.entries(objects))o.update(t,dt,ride===id,ride===id&&action,n,s)
  }
  return {renderer,scene,camera,objects,land,resize,update}
}
