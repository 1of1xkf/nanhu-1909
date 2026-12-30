import {GameView} from '../src/dynamic.js'
import {Cast} from '../src/cast.js'
import {loadPeople} from '../src/people.js'
import {loadWorld} from '../campus/data.js'
import {CampusGame,spots,keysOff} from '../src/simulation.js'
import {Life} from '../src/life.js'
import {Weather} from '../src/weather.js'
import {Soundscape,landscape} from '../src/audio.js'
async function main(){
 const e=new GameView(document.querySelector('canvas'),false)
 const [data,actors]=await Promise.all([loadWorld(()=>{},false),loadPeople(),e.prime()])
 const s=new CampusGame(data,{timeRate:0},Life)
 e.connect(data);e.addActors(actors);e.setClock(s.hour)
 const cast=new Cast(e),w=new Weather(e,(await landscape()).map)
 const sound=new Soundscape(s);s.event=(...p)=>sound.play(...p)
 await sound.enable();window.sound=sound;window.w=w
 window.play=(a={})=>{
  if(a.start!=null)s.start(a.start,a.custom)
  if(a.style){Object.assign(s.options,a.style);s.style()}
  if(a.key)s.key(a.key)
  if(a.hour)s.timeOfDay(a.hour)
  if(s.hour!==e.clockHour)e.setClock(s.hour)
  if(a.yaw!=null){s.cam.yaw=a.yaw;s.cam.free=22}
  if(a.pitch!=null)s.cam.pitch=a.pitch
  if(a.zoom)s.cam.zoom=a.zoom
  const input={...keysOff,...a.input}
  for(let i=0;i<Math.max(1,Math.round((a.t??.21)*60));i++)s.tick(1/60,input)
  const c=s.cam.frame
  if(a.weather)s.weather=a.weather
  w.sync(s,c,true);sound.update(c);cast.draw(s,c);e.draw(c,s.time)
  return [s.mode,s.nearest?.text,cast.count,cast.fleet,e.r.info.render.calls,c.pos.map(x=>+x.toFixed(2)),+c.yaw.toFixed(2),s.vehicle?.speed.toFixed(2)]
 }
 Object.assign(window,{s,e,cast,spots})
 play()
 window.ready=true
}
main().catch(err=>{window.failed=String(err);console.error(err.stack)})
