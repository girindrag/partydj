import { chromium } from 'playwright'
const exe='/Users/girindramohan/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell'
const BASE='http://127.0.0.1:4173/'
const browser=await chromium.launch({executablePath:exe,args:['--no-sandbox']})
const logs=[]

async function ctx(vp, opts={}) {
  const c=await browser.newContext({viewport:vp,deviceScaleFactor:1,isMobile:!!opts.mobile,hasTouch:!!opts.mobile})
  await c.addInitScript(()=>{ class P{constructor(e,o){this.o=o;setTimeout(()=>o.events.onReady&&o.events.onReady({}),60)}loadVideoById(o){this.o.events.onStateChange&&this.o.events.onStateChange({data:1})}cueVideoById(){}playVideo(){this.o.events.onStateChange&&this.o.events.onStateChange({data:1})}pauseVideo(){this.o.events.onStateChange&&this.o.events.onStateChange({data:2})}seekTo(){}getCurrentTime(){return 24}getDuration(){return 300}getPlayerState(){return 1}setVolume(){}destroy(){}} window.YT={Player:P} })
  return c
}

async function splash(name, vp, mobile=false) {
  const c=await ctx(vp,{mobile}); const p=await c.newPage()
  p.on('pageerror',e=>logs.push(name+': '+e.message))
  await p.goto(BASE,{waitUntil:'networkidle'}); await p.waitForTimeout(500)
  await p.screenshot({path:`shots/u-${name}-splash.png`,animations:'disabled'})
  const dims=await p.evaluate(()=>({scroll:document.documentElement.scrollHeight,h:innerHeight,w:innerWidth}))
  console.log(name,'splash',JSON.stringify(dims))
  return {c,p}
}

async function toPlayer(p) {
  await p.getByRole('button',{name:/Build the set/i}).first().click()
  for(let i=0;i<3;i++) await p.getByRole('button',{name:/^Next/}).click()
  await p.getByRole('button',{name:/Build the set/i}).last().click()
  await p.waitForTimeout(3000)
  await p.getByRole('button',{name:/Start the party/i}).click()
  await p.waitForTimeout(1500)
}

// portrait phone
{
  const {c,p}=await splash('320',{width:320,height:568},true)
  await toPlayer(p)
  await p.screenshot({path:'shots/u-320-player.png',animations:'disabled'})
  console.log('320 player overflow', await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight))
  await c.close()
}
// landscape phone
{
  const {c,p}=await splash('844x390',{width:844,height:390},true)
  await toPlayer(p)
  await p.screenshot({path:'shots/u-844x390-player.png',animations:'disabled'})
  console.log('844x390 player overflow', await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight))
  await c.close()
}
// tablet
{
  const {c,p}=await splash('768',{width:768,height:1024})
  await toPlayer(p)
  await p.screenshot({path:'shots/u-768-player.png',animations:'disabled'})
  console.log('768 player overflow', await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight))
  await c.close()
}
// desktop / TV
for (const vp of [{width:1440,height:900},{width:1920,height:1080}]) {
  const name=String(vp.width)
  const {c,p}=await splash(name,vp)
  await toPlayer(p)
  await p.screenshot({path:`shots/u-${name}-player.png`,animations:'disabled'})
  console.log(name,'player overflow', await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight))
  await c.close()
}
// 4K
{
  const c=await ctx({width:3840,height:2160}); const p=await c.newPage()
  await p.goto(BASE,{waitUntil:'networkidle'}); await p.waitForTimeout(500)
  await p.screenshot({path:'shots/u-4k-splash.png',animations:'disabled'})
  console.log('4k', await p.evaluate(()=>({scroll:document.documentElement.scrollHeight,h:innerHeight})))
  await c.close()
}
// TV remote mode test
{
  const c=await ctx({width:1920,height:1080}); const p=await c.newPage()
  await p.goto(BASE+'?tv=1',{waitUntil:'networkidle'}); await p.waitForTimeout(600)
  console.log('tv class:', await p.evaluate(()=>document.documentElement.classList.contains('tv')))
  console.log('tv hint:', await p.locator('.tv-hint').isVisible())
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(200)
  console.log('focus after ArrowDown:', await p.evaluate(()=>document.activeElement?.textContent?.trim().slice(0,40)))
  await p.keyboard.press('Enter'); await p.waitForTimeout(600)
  console.log('builder after OK:', (await p.locator('body').innerText()).includes('STEP 01'))
  await p.screenshot({path:'shots/u-tv-builder.png',animations:'disabled'})
  await c.close()
}
console.log('errors:', logs)
await browser.close()
