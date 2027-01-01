// Only handle this game's launch files. Asset pieces are validated by the game.
// Keep updates atomic: an interrupted install leaves the last shell usable.
const ROOT=self.registration.scope
const prefix='nh1909-shell-'+new URL(ROOT).pathname+'-'
const name=prefix+'b5c471e5f13a8434'
const shell=["./","assets/wind.svg","assets/cover.jpg","assets/interface.css","assets/favicon.png","assets/nanhu-668cd8e0617d.js"].map(f=>new URL(f,ROOT).href)
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(name)
 await c.addAll(shell.map(f=>new Request(f,{cache:'no-cache',credentials:'same-origin'})))
 // Don't switch a returning player to a stale entry page during CDN rollout.
 const page=await c.match(ROOT)
 const entry=shell.find(url=>url.endsWith('.js'))
 if(!page||!entry||!(await page.text()).includes(entry.slice(ROOT.length))){
  await caches.delete(name)
  throw Error('Waiting for the new game page')
 }
 // Let the next reload use the new map without interrupting an active walk.
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==name)await caches.delete(k)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(ROOT))return
 const u=new URL(req.url)
 u.search=''; u.hash=''
 const key=u.href===new URL('index.html',ROOT).href?ROOT:u.href
 if(!shell.includes(key))return
 event.respondWith((async()=>{
  const c=await caches.open(name)
  const r=await c.match(key)
  return r||fetch(req)
 })())
})
