// The game verifies and caches binary pieces separately. Only handle its shell.
const ROOT=self.registration.scope
const prefix='nh1909-shell-'+new URL(ROOT).pathname+'-'
const revision='4821bb8f79000e4c'
const name=prefix+revision
const shell=["./","assets/wind.svg","assets/cover.jpg","assets/interface.css","assets/favicon.png","assets/nanhu-dc8dbe245a7a.js"].map(f=>new URL(f,ROOT).href)
const documents=new Set(['./','index.html','haoxue.html','haoxue'].map(f=>new URL(f,ROOT).href))
const entry=shell.find(url=>url.endsWith('.js'))
async function pageScript(response){
 if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))return null
 const html=await response.clone().text()
 const file=html.match(/<meta name="nanhu-web" content="(nanhu-[a-f0-9]{12}\.js)">/)?.[1]
 return file&&html.includes('<script src="assets/'+file+'"')&&html.includes('</html>')?new URL('assets/'+file,ROOT).href:null
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(name)
 // A unique document URL avoids a stale CDN response during publication.
 // Never activate a partial download or a mix of two builds.
 try{
  const page=await fetch(ROOT+'?nh='+revision,{cache:'no-cache'})
  if(!entry||await pageScript(page)!==entry)throw Error('Waiting for the new game page')
  await cache.addAll(shell.filter(url=>url!==ROOT).map(url=>
   new Request(url,{cache:url===entry?'default':'no-cache',credentials:'same-origin'})))
  await cache.put(ROOT,page)
 }catch(error){
  await caches.delete(name)
  throw error
 }
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==name)await caches.delete(k)
 await self.clients.claim()
})()))
async function launch(request){
 // Only a new navigation asks for fresh HTML. Do not reload active games.
 // The last complete build still works on a train or a poor connection.
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),3200)
 try{
  const page=await fetch(request,{cache:'no-cache',signal:controller.signal})
  if(await pageScript(page))return page
 }catch{}finally{clearTimeout(timer)}
 return await caches.match(ROOT,{cacheName:name})||fetch(request)
}
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET'||!request.url.startsWith(ROOT))return
 const u=new URL(request.url)
 u.search='';u.hash=''
 if(documents.has(u.href)&&request.mode==='navigate'){
  event.respondWith(launch(request))
 }else if(u.href!==ROOT&&shell.includes(u.href)){
  event.respondWith(caches.match(u.href,{cacheName:name}).then(hit=>hit||fetch(request)))
 }
})
