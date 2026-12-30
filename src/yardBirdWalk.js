// The two ostriches and the rear peafowl walk within the V59 pens. All
// timing is a pure function of phase, including pauses and lift-off. Seeking
// in a trailer or returning after LOD culling never resets a planted foot.
const TAU=Math.PI*2, yardYaw=-38*Math.PI/180;
const cx=Math.cos(yardYaw), sy=Math.sin(yardYaw);
const routes={
  // Local centre, radius in metres, start angle, circulation, stride period,
  // then alternating counts of complete strides and durations at double support.
  10:{u:-24.20,v:18.40,r:1.86,angle:1.38,dir:-1,period:.89,legs:[8,2.07,11,3.73,7,1.92,9,3.13,7,2.56]},
  11:{u:16.90,v:6.30,r:2.20,angle:.08,dir:1,period:1.13,legs:[5,2.63,6,1.91,7,3.05]},
  12:{u:17.20,v:11.95,r:2.15,angle:-.948,dir:1,period:1.19,legs:[6,3.12,4,1.87,5,2.21,5,3.68]}
};
const ease=f=>f*f*f*(10+f*(6*f-15));
// Integral of smoothstep gives continuous body velocity and acceleration.
const ramp=.68;
const runUp=t=>t*t*t/(ramp*ramp)*(1-.5*t/ramp);
for(const r of Object.values(routes)) {
  r.duration=0;r.count=0;
  for(let i=0;i<r.legs.length;i+=2) {
    r.count+=r.legs[i]; r.duration+=(r.legs[i]+ramp)*r.period+r.legs[i+1];
  }
  r.arc=TAU*r.dir/r.count;
}
function strides(route,time) {
  const loop=Math.floor(time/route.duration);
  let elapsed=time-loop*route.duration, q=loop*route.count;
  for(let j=0;j<route.legs.length;j+=2) {
    const n=route.legs[j], duration=(n+ramp)*route.period;
    if(elapsed<duration) {
      const u=elapsed/route.period, left=n+ramp-u;
      return q+(u<ramp?runUp(u):left<ramp?n-runUp(left):u-ramp*.5);
    }
    elapsed-=duration+route.legs[j+1]; q+=n;
    if(elapsed<=0)return q;
  }
  return q;
}
// Each vec4 stores the change in ankle position in bird space and planted yaw.
// The support location is evaluated at the middle of that foot's stance and
// held fixed in world space for 62% of each stride, including all turning.
function contact(side,tall,radius,arc,q,stationaryYaw) {
  const y=side*(tall ? .118:.068),x=tall?y:y*.37;
  const phase=q+(side===1 ? .06:.56), f=phase-Math.floor(phase);
  const swing=Math.max(0,(f-.62)/.38);
  const turn=arc*(.31-f+ease(swing))-stationaryYaw;
  const h=(tall ? .123:.051)*16*swing*swing*(1-swing)*(1-swing);
  const lateral=radius-y, front=arc?(tall ? .035:.006):x;
  const c=Math.cos(turn),s=Math.sin(turn);
  return [s*lateral+c*front-x,(1-c)*lateral+s*front,h,turn];
}
export function birdPose(s,id,t) {
  const route=routes[id];
  if(!route) {
    const angle=id===8 ? .071*Math.sin(.84*t)+.036*Math.sin(1.37*t) : .038*Math.sin(.82*t+.7);
    return {dx:0,dy:0,angle,step:contact(1,false,0,0,0,angle),sway:contact(-1,false,0,0,0,angle)};
  }
  const q=strides(route,t+(id===10?1.42:id===11?2.87:5.83));
  const phi=route.angle+route.arc*q;
  const u=route.u+route.r*Math.cos(phi),v=route.v+route.r*Math.sin(phi);
  const dx=40+cx*u-sy*v-s.x,dy=-474+sy*u+cx*v-s.y;
  const angle=phi+route.dir*Math.PI*.5+yardYaw-s.yaw;
  const radius=route.dir*route.r/s.size, tall=s.species==='ostrich';
  return {dx,dy,angle,step:contact(1,tall,radius,route.arc,q,0),sway:contact(-1,tall,radius,route.arc,q,0)};
}
