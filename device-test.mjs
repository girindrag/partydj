import { chromium } from 'playwright'
const exe='/Users/girindramohan/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'
const BASE='http://127.0.0.1:4173/'
const b=await chromium.launch({executablePath:exe,args:['--no-sandbox']})
const fake=()=>{class P{constructor(e,o){this.o=o;setTimeout(()=>o.events.onReady&&o.events.onReady({}),50)}loadVideoById(){this.o.events.onStateChange&&this.o.events.onStateChange({data:1})}cueVideoById(){}playVideo(){this.o.events.onStateChange&&this.o.events.onStateChange({data:1})}pauseVideo(){}seekTo(){}getCurrentTime(){return 30}getDuration(){return 300}getPlayerState(){return 1}setVolume(){}destroy(){}}window.YT={Player:P}}
async function newPage(vp, url='', tv=false){
  const c=await b.newContext({viewport:vp,isMobile:vp.width<800,hasTouch:vp.width<800})
  await c.addInitScript(fake)
  const p=await c.newPage()
  if(tv) await c.addInitScript(()=>{})
  await p.goto(BASE+url,{waitUntil:'networkidle'}); await p.waitForTimeout(500)
  return {c,p}
}
async function player(p){
  await p.getByRole('button',{name:/Build the set/i}).first().click()
  for(let i=0;i<3;i++) await p.getByRole('button',{name:/^Next/}).click()
  await p.getByRole('button',{name:/Build the set/i}).last().click()
  await p.waitForTimeout(2800)
  await p.getByRole('button',{name:/Start the party/i}).click()
  await p.waitForTimeout(1200)
}
for (const vp of [{width:360,height:640},{width:1024,height:768},{width:1280,height:720}]) {
  const name=vp.width+'x'+vp.height
  const {c,p}=await newPage(vp)
  await p.screenshot({path:`shots/d-${name}-splash.png`,animations:'disabled'})
  await player(p)
  await p.screenshot({path:`shots/d-${name}-player.png`,animations:'disabled'})
  console.log(name,'overflow', await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight))
  await c.close()
}
// TV mode at 720p
{
  const {c,p}=await newPage({width:1280,height:720},'?tv=1')
  console.log('tv1280 class', await p.evaluate(()=>document.documentElement.classList.contains('tv')))
  console.log('hint visible', await p.locator('.tv-hint').isVisible(), 'marquee hidden', !(await p.locator('.marquee').isVisible()))
  await p.screenshot({path:'shots/d-tv-1280-splash.png',animations:'disabled'})
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(200)
  console.log('tv focus1', await p.evaluate(()=>document.activeElement?.textContent?.trim().slice(0,30)))
  await p.keyboard.press('Enter'); await p.waitForTimeout(600)
  for(let i=0;i<4;i++){ await p.keyboard.press('ArrowDown'); await p.waitForTimeout(120) }
  console.log('tv focus builder', await p.evaluate(()=>document.activeElement?.textContent?.trim().slice(0,30)))
  await p.screenshot({path:'shots/d-tv-1280-builder.png',animations:'disabled'})
  await c.close()
}
await b.close()
