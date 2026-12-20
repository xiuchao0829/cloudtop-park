// Exercise full ride cycles, including a press immediately after boarding.
import assert from 'node:assert/strict'
import {Group,Matrix4} from 'three'
import {rides,V} from '../src/park.js'
import {buildCoaster} from '../src/coaster.js'
import {buildTower} from '../src/thrillrides.js'

function model(id,build){
  const {x,y,z}=rides.find(r=>r.id===id)
  return build(new Group(),x,y,z)
}
const tower=model('tower',buildTower),coaster=model('coaster',buildCoaster)
function ride(ob,fps,seconds,press){
  const dt=1/fps,p=V(),q=V()
  ob.update(0,dt,false,false)
  return Array.from({length:seconds*fps},(_,i)=>{
    const t=i*dt
    ob.update(t,dt,true,press(t))
    ob.camera.getWorldPosition(p)
    ob.target.getWorldPosition(q)
    const {wind,fov}=ob.motion
    assert(wind>=0&&wind<=1&&Math.abs(fov)<18)
    assert(Number.isFinite(p.length())&&q.distanceTo(p)>1)
    return {t,y:p.y,pitch:q.sub(p).normalize().y,wind}
  })
}
function countEntries(data,inside){
  return data.filter((v,i)=>inside(v)&&(!i||!inside(data[i-1]))).length
}
for(const fps of [24,60]){
  const auto=ride(tower,fps,10,()=>false)
  const early=ride(tower,fps,6,t=>t<.48)
  const base=auto[0].y
  assert(auto.every(v=>v.y>=base-.1 && v.y<base+17))
  assert(Math.max(...auto.map(v=>v.y))>base+16)
  assert.equal(countEntries(auto,v=>v.y<base+.3),3,'初始位置、主坠落和回弹后各到达一次底部')
  assert(early.some(v=>v.t<3.5&&v.wind>.65&&v.pitch<-.4),'低位按键应触发快升和下落')
  const normal=ride(coaster,fps,12,()=>false)
  const fast=ride(coaster,fps,10,()=>true)
  for(const run of [normal,fast]){
    assert(countEntries(run,v=>v.pitch<-.86)>=2,'过山车应通过两次陡降')
    const top=Math.max(...run.map(v=>v.y))
    assert(top>28 && top-Math.min(...run.map(v=>v.y))>22)
  }
  assert(fast.find(v=>v.pitch<-.86).t<normal.find(v=>v.pitch<-.86).t-1)
}

// The middle car has both hitch sockets. Project its actual geometry in
// each car's orientation to check for a gap, including on banked turns.
const {cars,couplers}=coaster
const vertices=[],matrix=new Matrix4()
for(const mesh of cars[1].children){
  if(!mesh.isMesh)continue
  const attr=mesh.geometry.attributes.position
  for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
    if(mesh.isInstancedMesh)mesh.getMatrixAt(i,matrix)
    else matrix.identity()
    for(let j=0;j<attr.count;j++)vertices.push(V().fromBufferAttribute(attr,j).applyMatrix4(matrix))
  }
}
function extent(car,direction){
  const axis=direction.clone().applyQuaternion(car.quaternion.clone().invert())
  let edge=-Infinity
  for(const p of vertices)edge=Math.max(edge,p.dot(axis))
  return edge
}
coaster.update(0,0,false,false)
for(let frame=0;frame<22*60;frame++){
  coaster.update(frame/60,1/60,true,false)
  for(let i=1;i<cars.length;i++){
    const front=cars[i-1],rear=cars[i],rod=couplers[i-1]
    const axis=rear.position.clone().sub(front.position)
    const distance=axis.length()
    axis.normalize()
    const gap=distance-extent(front,axis)-extent(rear,axis.clone().negate())
    assert(gap>.02,'过山车车厢之间净空不足，帧 '+frame)
    for(const [car,sign] of [[front,1],[rear,-1]]){
      const socket=car.localToWorld(V(0,.37,1.06*sign))
      assert(rod.localToWorld(V(0,-.5*sign,0)).distanceTo(socket)<1e-5,'车厢连杆脱节')
    }
  }
}
console.log('跳楼机自动与提前下落、过山车双俯冲与冲刺、整圈车厢净空与连杆通过')
