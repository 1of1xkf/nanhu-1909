// Same-origin binary delivery for the public Nanhu build. Individual pieces
// are verified before caching. A reload on a poor network reuses good pieces.
const packs=__PACKS__,world=__WORLD__
globalThis.__nanhuFiles=world
const base=new URL('./',document.baseURI)
const local='nh1909-data-v1-'+base.pathname
const disk=(async()=>{try{return await caches.open(local)}catch{return null}})()
const stream={}, running=new Map(), queue=[]
const size=n=>(n/1e6).toFixed(1)
const label=document.getElementById('netStatus')
let total=0, active=0, reuse=0, when=0, done=false
function paint(force=false){
 if(!label||!total||done||!force&&performance.now()-when<90)return
 when=performance.now()
 const have=Math.min(total,Object.values(stream).reduce((a,b)=>a+b,0))
 label.textContent=have===total?'资源已就绪，正在绘制校园':(reuse>total*.99?'本地载入　':'校园资源　')+size(have)+' / '+size(total)+' MB'
 const bar=document.querySelector('#bar div')
 if(bar) bar.style.width=Math.max(parseFloat(bar.style.width)||0,have/total*83)+'%'
 const val=document.getElementById('loadingNum')
 if(val)val.textContent=Math.floor(parseFloat(bar.style.width))+'%'
}
async function validate(arr,rec){
 if(arr.byteLength!==rec[1])return false
 if(!globalThis.crypto?.subtle)return true
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',arr))
 return Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')===rec[2]
}
function useSlot(fn){return new Promise((ok,fail)=>{queue.push({fn,ok,fail});pump()})}
function pump(){
 while(active<5&&queue.length){
  const {fn,ok,fail}=queue.shift()
  active++
  fn().then(ok,fail).finally(()=>{active--;pump()})
 }
}
async function part(rec){
 const [key,len]=rec,url=new URL('assets/'+key,base).href
 const db=await disk
 if(db)try{
  const r=await db.match(url)
  if(r){
   const bytes=new Uint8Array(await r.arrayBuffer())
   if(await validate(bytes,rec)){stream[key]=len;reuse+=len;paint();return bytes}
   await db.delete(url)
  }
 }catch{}
 for(let k=0;k<4;k++){
  const controller=new AbortController()
  let timer
  const kick=()=>{clearTimeout(timer); timer=setTimeout(()=>controller.abort(),22000)}
  try{
   kick()
   const res=await fetch(url,{signal:controller.signal,cache:k?'reload':'default',credentials:'same-origin'})
   if(!res.ok)throw Error('HTTP '+res.status)
   let buf
   if(res.body?.getReader){
    const reader=res.body.getReader()
    let off=0;buf=new Uint8Array(len)
    for(;;){
     const {value,done}=await reader.read()
     if(done)break
     kick()
     if(off+value.byteLength>len){controller.abort();throw Error('资源长度不匹配')}
     buf.set(value,off);off+=value.byteLength
     stream[key]=off;paint()
    }
    if(off!==len)throw Error('资源传输中断')
   }else buf=new Uint8Array(await res.arrayBuffer())
   clearTimeout(timer)
   if(!await validate(buf,rec))throw Error('资源校验未通过')
   if(db)try{await db.put(url,new Response(buf,{headers:{'Content-Type':'application/octet-stream'}}))}catch{}
   stream[key]=len;paint();return buf
  }catch(e){
   if(k===3)throw Error('未能读取 '+key+'。请检查网络后重新载入，已保存的资源会继续使用。')
   stream[key]=0
   if(label)label.textContent='网络波动，正在重试…'
   await new Promise(r=>setTimeout(r,450*Math.pow(2,k)))
  }finally{clearTimeout(timer)}
 }
}
function start(id){
 if(running.has(id))return running.get(id)
 const ticket=Promise.all(packs[id].map(rec=>useSlot(()=>part(rec)))).then(items=>{
  if(items.length===1)return items[0]
  const out=new Uint8Array(items.reduce((a,v)=>a+v.length,0))
  let off=0
  for(const b of items){out.set(b,off);off+=b.length}
  return out
 })
 running.set(id,ticket)
 ticket.catch(()=>{})
 return ticket
}
export function prepare(small){
 const scene=world.filter(f=>!small||!(f.id==='radiance'||f.id.startsWith('finish_'))).map(o=>o.id)
 total=0
 for(const id of [...scene,'heroSkin','heroWear','heroHair','student','water','foley'])
  for(const [,n] of packs[id])total+=n
 paint(true)
}
export async function getPart(id){
 try{return await start(id)}finally{running.delete(id)}
}
export async function pack(id){
 const raw=await getPart(id)
 const end=4+new DataView(raw.buffer,raw.byteOffset,4).getUint32(0,true)
 return JSON.parse(new TextDecoder().decode(raw.subarray(4,end)),(k,v)=>
  v&&typeof v==='object'&&v.$bytes?raw.slice(end+v.$bytes[0],end+v.$bytes[1]):v)
}
export function ahead(files,index,small){
 for(const rec of files.slice(index,index+3)){
  if((rec.id==='radiance'||rec.id.startsWith('finish_'))&&small)continue
  start(rec.id)
 }
}
export function loaded(){
 paint(true);done=true
 if(label)label.textContent='资源就绪'
 // Never touch other apps, old versions in use by another tab, or saves.
 disk.then(async c=>{if(!c)return
  const keep=new Set(Object.values(packs).flat().map(([k])=>new URL('assets/'+k,base).href))
  for(const r of await c.keys())if(!keep.has(r.url))await c.delete(r)
 }).catch(()=>{})
}
