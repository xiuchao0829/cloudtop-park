// Adapt cloud-garden's self-shadowed ray integration to a single 2x2 atlas.
// Lighting, mean scattering depth and opacity are sampled once, offline.
import {writeFileSync} from 'node:fs'
import {deflateSync,crc32} from 'node:zlib'

const N=224, D=144, stride=N*N, width=2*N, rowBytes=1+4*width
const pixels=Buffer.alloc(rowBytes*width)
let seed=37246
const noiseTable=Float32Array.from({length:64**3},()=> (seed=seed*16807%2147483647)/2147483647)
const mix=(a,b,t)=>a+t*(b-a), smooth=x=>x*x*(3-2*x)
const clamp=x=>Math.min(1,Math.max(0,x))
function noise(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z)
  const a=i&63,b=(i+1)&63,c=(j&63)*64,d=((j+1)&63)*64,e=(k&63)*4096,f=((k+1)&63)*4096
  const u=smooth(x-i),v=smooth(y-j),w=smooth(z-k)
  const line=o=>mix(noiseTable[o+a],noiseTable[o+b],u)
  return mix(mix(line(c+e),line(d+e),v),mix(line(c+f),line(d+f),v),w)
}
function tile(id){
  const density=new Float32Array(stride*D)
  for(let z=0;z<D;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const u=x/N*2-1,v=y/N*2-1,w=z/D*2-1
    const r=Math.sqrt(u*u+v*v+w*w)
    if(r>=.985)continue
    let cloud=.66-r
    for(let f=1.85,gain=.68;f<80;f*=2.06,gain*=.56)
      cloud+=gain*(noise(u*f+12*id,v*f+13,w*f+3*id)-.5)
    density[x+y*N+z*stride]=clamp(4.15*cloud)*smooth(clamp((.985-r)*5))
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    let trans=1, light=0, depth=0
    for(let z=0;z<D && trans>.001;z++){
      const d=density[x+y*N+z*stride]
      if(!d)continue
      // Optical thickness towards the warm key light at upper left.
      let tau=0
      for(let s=1;s<79;s+=2){
        const i=x-Math.round(.61*s),j=y-s,k=z-Math.round(.34*s)
        if(i<0||j<0||k<0)break
        tau+=density[i+j*N+k*stride]
      }
      const scatter=trans*(1-Math.exp(-.145*d))
      light+=scatter*(.43*Math.exp(-tau*.063)+.42*Math.exp(-tau*.27)+.15*(1-y/N))
      depth+=scatter*(1-z/D)
      trans-=scatter
    }
    if(trans>=.999)continue
    const i=(y+((id-1)>>1)*N)*rowBytes+4*(x+((id-1)%2)*N)+1
    pixels[i]=Math.round(light*255/(1-trans))
    pixels[i+1]=Math.round(depth*255/(1-trans))
    pixels[i+3]=Math.round(255*(1-trans))
  }
}
for(let i=1;i<=4;i++)tile(i)
function int(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(name,bytes){
  const data=Buffer.concat([Buffer.from(name),bytes])
  return Buffer.concat([int(bytes.length),data,int(crc32(data))])
}
writeFileSync(new URL('./assets/vapor.png',import.meta.url),Buffer.concat([
  Buffer.from('89504e470d0a1a0a','hex'),
  chunk('IHDR',Buffer.concat([int(width),int(width),Buffer.from([8,6,0,0,0])])),
  chunk('IDAT',deflateSync(pixels,{level:9})),chunk('IEND',Buffer.alloc(0))
]))
