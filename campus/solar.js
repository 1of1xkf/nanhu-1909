// Xuzhou Nanhu day model. East, north, up; civil time is UTC+8.
// Fractional-year equation of time and declination from NOAA GML.
// https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF
const tau=Math.PI*2,rad=Math.PI/180,deg=180/Math.PI
const lat=34.2148647*rad,longitude=117.1401253,zone=8
const {sin,cos,asin,atan2}=Math
const mix=(a,b,k)=>a+(b-a)*k
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const blend=(a,b,s)=>a.map((v,i)=>mix(v,b[i],s))
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
const unit=a=>{const s=1/Math.hypot(...a);return a.map(x=>x*s)}
// The same illustrative calendar year for both seasons, independent of the
// computer's date. 24 September and 10 November in a non-leap year.
export function solar(hour,season=0){
 const d=mix(267,314,season)
 const y=tau*(d-1+(hour-12)/24)/365
 const eq=229.18*(.000075+.001868*cos(y)-.032077*sin(y)-.014615*cos(2*y)-.040849*sin(2*y))
 const dec=.006918-.399912*cos(y)+.070257*sin(y)-.006758*cos(2*y)+.000907*sin(2*y)-.002697*cos(3*y)+.00148*sin(3*y)
 const offset=eq+longitude*4-zone*60
 const h=(hour*15+offset/4-180)*rad
 const east=-sin(h)*cos(dec)
 const north=sin(dec)*cos(lat)-cos(dec)*cos(h)*sin(lat)
 const up=sin(dec)*sin(lat)+cos(dec)*cos(h)*cos(lat)
 return {hour,offset,declination:dec*deg,dir:[east,north,up],alt:asin(up)*deg,az:(atan2(east,north)*deg+360)%360}
}
export function atHeight(elevation,after,season){
 let a=after?12:0,b=after?24:12
 for(let i=0;i<18;i++){
    const t=(a+b)*.5
    if((solar(t,season).alt<elevation)!==after)a=t
    else b=t
 }
 return (a+b)/2
}
export function textTime(h){
 let t=Math.max(0,Math.min(1440,Math.round(h*60)))
 return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
}
export function moments(season){
 const event=(e,pm)=>atHeight(e,pm,season)
 const noon=12-solar(12,season).offset/60
 return [event(-.45,false),9.25,noon,14.55,event(8.8,true),event(.17,true),event(-4.3,true),20].map(h=>Math.round(h*60)/60)
}
export const seasons=['常季','深秋']
export const phases=['日出','上午','正午','下午','斜阳','日落','蓝调','夜晚']
export function period(hour,s){
 const e=s.alt
 if(e< -8)return '夜晚'
 if(e< -2.1)return hour<12?'黎明':'蓝调'
 if(e<2.25)return hour<12?'日出':'日落'
 if(e<10.4)return hour<12?'晨光':'斜阳'
 return Math.abs(hour+s.offset/60-12)<.97?'正午':hour<12?'上午':'下午'
}
const anchors=[[.742,-.557,.806],[-.956,-.22,.309],[.685,.49,.609]]
export function anchor(idx){
 // V44 preset bearings are retained for bookmarks and matched comparisons.
 const dir=unit(anchors[idx])
 return {dir,alt:idx===2?-19:asin(dir[2])*deg,az:(atan2(dir[0],dir[1])*deg+360)%360}
}
export function coefficients(atmosphere,s){
 const a=s.alt
 const page=clamp(a<=10?(a+10)*1.6:32+(a-10)/2,0,62.9999)
 const j=Math.floor(page)
 const data=key=>blend(atmosphere[j][key],atmosphere[j+1][key],page-j)
 const on=1-smooth(-4.5,6.7,a)
 const evening=1-smooth(5.4,37.5,a)
 const tint=1-smooth(4.1,24.4,a)
 const twilight=smooth(-12.4,-2.5,a)*(1-smooth(-1.,5.,a))
 const night=1-smooth(-10.8,-1.81,a)
 // The low sun does not remain above the horizon all night. The moon is
 // an illustrative, fixed-direction light, not a lunar ephemeris.
 const moon=unit(anchors[2])
 const sun=s.dir.slice()
 let direction=unit([sun[0],sun[1],Math.max(sun[2],.013)])
 if(a< -1.65)direction=moon.slice()
 let light=data('direct').map((v,i)=>v*[1.434,1.388,1.318][i])
 // A mild warm white point at lower solar elevations.
 const direct=light.map((v,i)=>v*[1.+.234*evening,.997-.101*evening,.997-.279*evening][i])
 const sky=data('hemispheric').map((v,i)=>v*19*[.761,.677,.512][i]+[.204,.204,.186][i]*smooth(-4,21,a))
 const horizon=data('horizon').map((v,i)=>v*19*[.697,.676,.842][i])
 const nightFill=[.042,.065,.137],nightHaze=[.027,.052,.111]
 const diffuseSky=blend(sky.map((v,i)=>v+[.069,.077,.101][i]+[.032,.048,.081][i]*twilight),nightFill,night)
 const aerosol=evening*smooth(-1.8,4.4,a)
 const airlight=horizon.map((v,i)=>v+[.224,.207,.232][i]*twilight+[.071,.078,.098][i])
 const haze=blend(airlight.map((v,i)=>Math.min(v*(1-[0,.165,.086][i]*aerosol),[.836,.787,.878][i]-[0,.248,.384][i]*aerosol)),nightHaze,night)
 const sunColor=blend(direct,[.044,.065,.135],night)
 const ambient=diffuseSky.map((v,i)=>v*[1.+.041*evening,1.-.095*evening,1.-.103*evening][i])
 const lux=1-smooth(-5.3,7.4,a)
 const mode=night+(1-smooth(8.5,39,a))
 return {index:night>.36?2:mode>.5?1:0,mode,dir:direction,solar:sun,page,alt:a,night,twilight,evening,tint,moon,
    // Dimmed at dusk, brightest at night. A small residual for hall lights
    // is independent of the exterior switch-on.
    lamp:.18*evening+.82*(.67*on+.33*lux),sun:sunColor,ambient,haze,
    fog:.000288+.000117*evening+.000102*twilight+.000027*night}
}

