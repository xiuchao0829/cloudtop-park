import * as T from 'three'
import {V,bridges,floorAt,hypot,abs} from './park.js'

// A picking surface that exactly follows each curved set of steps.
export function stepSurfaces(){
  return bridges.map(({path,w})=>{
    const vertices=[],indices=[]
    for(let i=0;i<=32;i++){
      const p=path.getPoint(i/32),d=path.getTangent(i/32),r=V(-d.z,0,d.x).normalize()
      for(const dir of [-1,1])vertices.push(...p.clone().addScaledVector(r,w*dir).toArray())
      const j=i*2
      if(i)indices.push(j-2,j-1,j,j,j-1,j+1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setIndex(indices)
    const m=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
    m.userData.bridge=path
    return m
  })
}

// Check a line in short strides to keep pathfinding and manual collision in agreement.
function clear(a,b){
  const n=Math.ceil(a.distanceTo(b)/.10)
  let y=a.y
  for(let i=1;i<=n;i++){
    const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n
    const level=floorAt(x,z,y)
    if(level===null||abs(level-y)>.22)return false
    y=level
  }
  return abs(y-b.y)<.23
}

// Find a route on demand. Paths are short, so an ordered queue is sufficient.
export function planWalk(origin,goal){
  if(clear(origin,goal))return [goal.clone()]
  const step=.38,frontier=[],seen=new Map()
  const cost=p=>hypot(goal.x-p.x,goal.z-p.z,goal.y-p.y)
  const first={p:origin.clone(),cost:0,f:cost(origin),i:0,j:0}
  let best=first,loops=0
  frontier.push(first)
  while(frontier.length&&loops++<18600){
    const current=frontier.pop()
    if(cost(current.p)<cost(best.p))best=current
    if(cost(best.p)<.54&&clear(best.p,goal)){best={p:goal.clone(),prev:best};break}
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      if(!a&&!b)continue
      const i=current.i+a,j=current.j+b,key=i*1000+j
      const distance=current.cost+step*(a*b?1.414:1)
      if(seen.has(key)&&seen.get(key)<=distance+.001)continue
      const x=origin.x+step*i,z=origin.z+step*j
      const y=floorAt(x,z,current.p.y)
      if(y===null||abs(y-current.p.y)>.61)continue
      const p=V(x,y,z)
      if(!clear(current.p,p))continue
      const next={p,prev:current,i,j,cost:distance,f:distance+cost(p)*1.18}
      seen.set(key,distance)
      let lo=0,hi=frontier.length
      while(lo<hi){
        const m=(lo+hi)>>>1
        if(frontier[m].f<next.f)hi=m
        else lo=m+1
      }
      frontier.splice(lo,0,next)
    }
  }
  if(cost(best.p)>1.18)return []
  const reversed=[]
  for(let node=best;node;node=node.prev)reversed.push(node.p)
  const route=[]
  for(let i=reversed.length-1;i>0;){
    let j=0
    while(j<i-1&&!clear(reversed[i],reversed[j]))j++
    route.push(reversed[j]);i=j
  }
  return route
}
