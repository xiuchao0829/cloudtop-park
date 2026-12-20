import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {planWalk} from '../src/walk.js'
import {bridges,floorAt,rides,islands,V} from '../src/park.js'
mkdirSync('preview',{recursive:true})
for(const {path,i,j} of bridges){
  const plan=planWalk(V(-2.3,0,28.6),path.getPoint(1))
  assert(plan.length&&plan.at(-1).distanceTo(path.getPoint(1))<.2)
  for(const reversed of [false,true]){
    let y=islands[reversed?j:i][1]
    for(let t=0;t<=110;t++){
      const p=path.getPoint(reversed?1-t/110:t/110)
      y=floorAt(p.x,p.z,y)
      assert(y!==null && Math.abs(p.y-y)<.12,'断开的桥面 '+i+' → '+j)
    }
  }
}
console.log('已验证 10 座桥的双向通行')
const opts=process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}
const browser=await chromium.launch({...opts,headless:true,args:['--enable-webgl','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
const errors=[]
const open=async (width,height,mobile=false)=>{
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1})
  page.setDefaultTimeout(16000)
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.goto(new URL('../index.html',import.meta.url).href)
  await page.waitForSelector('body.ready')
  return page
}
const checkState=async(p,mode,id='')=>{
  await p.waitForSelector('body[data-mode="'+mode+'"][data-ride="'+id+'"]')
  await p.waitForSelector('#mist.show',{state:'detached'})
}
async function shot(p,name){
  await p.waitForTimeout(420)
  await p.screenshot({path:'preview/'+name+'.jpg',quality:93})
}
try{
  const p=await open(1440,900)
  await shot(p,'desktop')
  const timing=await p.evaluate(async()=>{
    const start=performance.now()
    for(let i=0;i<20;i++)await new Promise(requestAnimationFrame)
    return Math.round(20000/(performance.now()-start))
  })
  console.log('全景无头浏览器参考 FPS',timing)
  await p.mouse.click(752,241)
  await checkState(p,'ride','castle')
  await p.keyboard.press('Space')
  await p.waitForTimeout(525);await shot(p,'fireworks')
  await p.click('#back');await checkState(p,'orbit')
  await p.mouse.click(463,239);await checkState(p,'ride','wheel')
  await p.keyboard.press('Escape');await checkState(p,'orbit')
  // The top star now rises above the original tower's hit volume.
  await p.mouse.click(1016,143);await checkState(p,'ride','tower')
  await p.keyboard.press('Escape');await checkState(p,'orbit')
  await p.click('#sound')
  assert.equal(await p.getAttribute('#sound','aria-pressed'),'true')
  await p.keyboard.press('m')
  assert.equal(await p.getAttribute('#sound','aria-pressed'),'false')
  await p.click('#light');await p.waitForTimeout(1800);await shot(p,'sunset')
  await p.keyboard.press('n');await p.waitForTimeout(1800);await shot(p,'night')
  await p.click('#light')
  await p.click('#help');await p.waitForSelector('#manual[open]')
  await p.keyboard.press('Escape');await p.waitForSelector('#manual[open]',{state:'detached'})
  const downloading=p.waitForEvent('download')
  await p.click('#photo')
  const image=await downloading
  assert(image.suggestedFilename().endsWith('.png'))
  await image.delete()
  await p.waitForSelector('#toast.show',{state:'detached'})
  await p.click('#walk');await checkState(p,'walk')
  await shot(p,'walk')
  await p.keyboard.down('w')
  await p.waitForSelector('#play:not([hidden])')
  await p.keyboard.up('w')
  assert.match(await p.textContent('#play'),/体验/)
  await p.keyboard.press('e');await checkState(p,'ride','chairs')
  await p.click('#walk');await checkState(p,'walk')
  await p.click('#back');await checkState(p,'orbit')
  console.log('场景点选、昼夜、音乐、拍照、漫游与就近乘坐通过')
  for(const ride of rides){
    await p.click('#dock [data-id="'+ride.id+'"]')
    await checkState(p,'ride',ride.id)
    assert.equal(await p.textContent('#play span'),ride.action)
    await p.keyboard.down('Space');await p.waitForSelector('#play.held')
    await shot(p,ride.id)
    await p.keyboard.up('Space')
    await p.click('#walk');await checkState(p,'walk')
    await p.waitForSelector('#play:not([hidden])')
    assert.equal(await p.textContent('#play span'),'体验'+ride.short)
    await p.keyboard.press('Escape');await checkState(p,'orbit')
    console.log(ride.name,'乘坐、互动、落地通过')
  }
  await p.mouse.move(764,379);await p.mouse.down()
  await p.mouse.move(929,413,{steps:6});await p.mouse.up()
  await p.mouse.wheel(0,-360)
  await shot(p,'orbit')
  await p.reload()
  await p.waitForSelector('body.ready')
  await p.click('#walk');await checkState(p,'walk')
  await p.mouse.click(674,559)
  await p.waitForFunction(()=>document.querySelector('#play span').textContent==='体验过山车')
  await p.waitForTimeout(1110)
  await shot(p,'steps')
  await p.keyboard.press('e');await checkState(p,'ride','coaster')
  console.log('点选中央阶梯自动通行到站通过')
  await p.close()
  const m=await open(390,844,true)
  await shot(m,'mobile')
  await m.tap('#walk');await checkState(m,'walk')
  await shot(m,'mobile-walk')
  const cdp=await m.context().newCDPSession(m)
  const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))})
  const j=await m.locator('#stick').boundingBox()
  await touch('touchStart',[[j.x+45,j.y+46]])
  await touch('touchMove',[[j.x+45,j.y+6],[270,411]])
  await touch('touchMove',[[j.x+45,j.y+6],[274,414]])
  await m.waitForSelector('#play:not([hidden])')
  await touch('touchEnd',[])
  await m.tap('#list');await m.waitForSelector('#picker[open]')
  await shot(m,'mobile-menu')
  await m.tap('#grid [data-id="coaster"]');await checkState(m,'ride','coaster')
  const b=await m.locator('#play').boundingBox()
  await touch('touchStart',[[b.x+b.width/2,b.y+21]])
  await m.waitForSelector('#play.held')
  await shot(m,'mobile-coaster')
  await touch('touchEnd',[])
  await m.tap('#back');await checkState(m,'orbit')
  await touch('touchStart',[[140,408],[245,408]])
  await touch('touchMove',[[81,379],[304,413]])
  await touch('touchEnd',[])
  await shot(m,'pinch')
  await m.setViewportSize({width:844,height:390})
  await m.keyboard.press('Escape')
  await m.waitForTimeout(500)
  await shot(m,'landscape')
  await m.close()
  console.log('触屏漫游、多指操作、项目切换、长按和横屏通过')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
