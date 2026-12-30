// Keep a rotating view responsive on high-refresh screens. WebGL can
// otherwise accumulate several full rooms before the compositor gets to
// display any of them. A zero-timeout fence is a poll, never a GPU wait.
export class FramePacing{
 constructor(view){
  this.e=view
  this.waiting=[]
  this.saved=0;this.busy=false
  this.enabled=true
 }
 crowded(){
  const e=this.e
  return this.enabled&&e.q===1&&!e.lite&&(this.busy||e.actors?.crowded)
 }
 defer(dt){
  if(!this.waiting.length)return false
  const gl=this.e.r.getContext(),keep=this.crowded()
  while(this.waiting.length){
   const fence=this.waiting[0]
   if(keep&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)break
   gl.deleteSync(fence);this.waiting.shift()
  }
  // Never skip a 60/75 Hz refresh. At higher rates, coalesce inputs into
  // the next submitted frame. Its dt retains the entire elapsed interval.
  if(this.waiting.length>=2&&dt<.0119){this.saved++;return true}
  return false
 }
 submit(people=0){
  // A crowd made up of medium-detail seated figures may stay under the
  // mesh threshold. Its draw cost still rises when the room is in view.
  this.busy=people>=(this.busy?78:90)
  if(!this.crowded())return
  const gl=this.e.r.getContext()
  if(this.waiting.length>=2)gl.deleteSync(this.waiting.shift())
  const marker=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(marker)this.waiting.push(marker)
 }
}
