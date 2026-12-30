// Sika deer heads. Anatomical measurements below are in mm, with the poll
// pivot at the atlas. Convert to scene units once, when emitting a vertex.
import * as T from '../campus/vendor/three.module.js';

const PI=Math.PI, TAU=PI*2, {sin,cos,sqrt,abs,max,min,exp,pow}=Math;
const lerp=(a,b,t)=>a+(b-a)*t, clamp=t=>max(0,min(t,1));
function smooth(a,b,x){let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const bell=x=>exp(-x*x);
const spot=(x,z,ux,uz)=>exp(-x*x/(ux*ux)-z*z/(uz*uz));
const plus=(p,q,k=1)=>[p[0]+q[0]*k,p[1]+q[1]*k,p[2]+q[2]*k];
const neg=(p,q)=>plus(p,q,-1);
const scale=(p,k)=>[p[0]*k,p[1]*k,p[2]*k];
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
const norm=p=>scale(p,1/max(1e-7,Math.hypot(...p)));
const mix=(p,q,t)=>[lerp(p[0],q[0],t),lerp(p[1],q[1],t),lerp(p[2],q[2],t)];
const tint=new Map();
function dye(c){
  if(typeof c!=='number')return c;
  if(!tint.has(c))tint.set(c,new T.Color(c).toArray());
  return tint.get(c);
}
const blend=(a,b,t)=>mix(dye(a),dye(b),clamp(t));

// A smooth contour through nonuniform longitudinal stations. The four
// ordinates capture the crown, half breadth, cheek height and mandible.
const skull=[
 [-119, 45,  1,40, 35],[-115, 71,27,37,   1],[-106, 96,47,33,-33],
 [-84,125,72,24,-66],[-60,139,84,18,-83],[-29,147,91,14,-101],
 [  1,148,91,15,-104],[ 29,142,87,15,-100],[ 47,132,83,16,-95],
 [ 67,113,77,14,-91],[ 83, 97,70,12, -89],[102, 75,62, 5,-88],
 [124, 54,55,-6,-91],[153, 30,48,-19,-96],[183,  6,44,-36,-100],
 [206,-10,44,-49,-105],[224,-23,44,-59,-109],[238,-31,42,-64,-106],
 [248,-37,39,-66,-101],[255,-41,36,-65,-96],[260,-44,34,-64,-89],
 [267,-47,30,-64,-85],[272,-50,26,-65,-83],[277,-55,19,-65,-79],
 [280,-59,12,-66,-75],[282,-64,1,-66,-68]
];
function interp(table,x,j){
  let i=0;
  while(i<table.length-2 && table[i+1][0]<x)i++;
  let a=table[i],b=table[i+1],p=table[max(0,i-1)],q=table[min(table.length-1,i+2)];
  let dx=b[0]-a[0],t=clamp((x-a[0])/dx),k=t*(1-t);
  return lerp(a[j],b[j],t*t*(3-2*t))+k*dx*((1-t)*(b[j]-p[j])/(b[0]-p[0])-t*(q[j]-a[j])/(q[0]-a[0]));
}

export function sikaHead({kind='doe',lod=0,seed=1}={}){
  let stag=kind==='stag',kid=kind==='fawn',level=(a,b,c)=>lod===0?a:lod===1?b:c;
  const sequence=(n)=>(seed*298273+10347+Math.imul(n,2246822519))>>>0;
  let state=sequence(0);
  const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  let pos=[],uv=[],color=[],detail=[],idx=[],seams=[],blendNormals=[];
  // Preserve eye, nose and ear fit across morphologies by operating on the
  // assembled head rather than scaling each organ separately.
  const morph=([x,y,z])=>{
    let front=smooth(63,251,x),cheek=spot(x-60,z-20,93,87);
    if(kid)return [x-.215*front*(x-64),y*(1+.045*cheek-.04*front),z+front*9+12*bell(x/66)*smooth(52,142,z)];
    if(stag)return [x+4*front,y*(1+.064*cheek+.048*front),z-5*front];
    return [x,y,z];
  };
  function point(p,c,st,k,b=0,d=0,e=0){
    let no=pos.length/3, [x,y,z]=morph(p);
    pos.push(x*.001,y*.001,z*.001);uv.push(...st);color.push(...dye(c));detail.push(k,b,d,e);
    return no;
  }
  function grid(n,m,f,reverse=false,wrap=false){
    let prev=[];
    for(let j=0;j<=m;++j){
      let row=[];
      for(let i=0;i<=n;++i){
        let b=f(i/n,j/m,i,j);row.push(b);
        if(i&&j){
          let a=prev[i-1],c=prev[i],d=row[i-1];
          if(reverse)idx.push(a,b,c,a,d,b);
          else idx.push(a,c,b,a,b,d);
        }
      }
      if(wrap)seams.push([row[0],row[n]]);
      prev=row;
    }
  }
  function spike(p,d,b,w,c,k,y=0,z=0,u=0){
    let tip=plus(p,d),base=scale(b,w),v=point(neg(p,base),c,[0,0],k,y,z,u);
    point(plus(p,base),c,[0,1],k,y,z,u);
    point(tip,scale(dye(c),1.12),[1,.5],k,y,z,u);
    idx.push(v,v+1,v+2);
  }
  function pipe(path,sides,paint,code,relief=null,anim=null){
    let axis=[0,1,0],frames=[],arc=0;
    for(let j=0;j<path.length;j++){
      let d=norm(neg(path[min(j+1,path.length-1)],path[max(j-1,0)]));
      if(abs(d[1])>.98 && j===0)axis=[1,0,0];
      let v=norm(cross(d,axis));axis=norm(cross(v,d));
      if(j)arc+=Math.hypot(...neg(path[j],path[j-1]));
      frames.push([axis,v,arc]);
    }
    grid(sides,path.length-1,(u,t,i,j)=>{
      let [a,b,l]=frames[j], angle=TAU*u, [x,y,z,r]=path[j];
      let R=r*(relief?relief(angle,t,l):1);
      let p=plus(plus([x,y,z],a,R*cos(angle)),b,R*sin(angle));
      let c=typeof paint==='function'?paint(t,u,j,p):paint;
      return point(p,c,[u,l*.01],code,...(anim?anim(j):[]));
    },false,true);
  }

  const base=stag?0x995a32:kid?0xbd7645:0xab683c;
  const cheek=stag?0x815032:kid?0xc68855:0xad734a;
  const chalk=kid?0xf1d7ae:0xe5caa1;
  const ex=67, ez=42, eyeSize=kid?1.095:stag?.94:.967;
  // Cross sections share an analytic surface with the lids, whisker
  // follicles, and tear duct. There is no floating sphere behind the lids.
  function section(x){
    let a=interp(skull,x,1),b=interp(skull,x,2),c=interp(skull,x,3),d=interp(skull,x,4);
    a+=5*bell((x-81)/17)-3*bell((x-132)/18)-5*bell((x-10)/34)+3*bell((x-248)/12);
    b*=1-.14*smooth(148,227,x)+.024*bell((x-58)/21);
    d+=1.4*bell((x-193)/43);
    d-=4.5*bell((x-241)/11);
    return [a,b,c,d];
  }
  function lip(x){return -89.8+1.15*sin((x-191)*.055)-1.4*bell((x-229)/17)+2.2*bell((x-259)/10)}
  function sidePoint(x,z,s,S=section(x)){
    let [a,b,c,d]=S,t=(z-c)/max(1e-3,z>c?a-c:c-d),e=clamp(1-t*t);
    let y=b*pow(e,.49);
    let f=pow(e,.64), q=x-ex, h=z-ez+.18*q;
    // Temporal hollow, brow, cheekbone, preorbital depression, masseter.
    y+=f*(5*spot(q+10,h,41,36)+10*spot(q+6,h-21,32,13)-5*spot(q-37,h+12,16,21)
       -5*spot(q+45,h-31,27,23)+6.5*spot(x-20,z+32,54,29)-4.5*spot(x-142,z+8,35,17)
       +3.1*spot(q+1,h+20,33,14)-5.7*spot(q-16,h+3,22,19)
       +2.6*spot(q+1,h-31,47,23)+4*spot(x+20,z-100,55,32)
       -2.5*spot(x-173,z+43,36,16)-2.1*spot(x-79,z+21,21,18)
       +1.5*spot(x+7,z-19+.34*x,57,9)+2.4*spot(x-36,z+59-.21*x,47,23)
       +3*spot(x-216,z+64,34,15)-3*bell((z-lip(x))/3.35)*smooth(168,204,x)*smooth(267,253,x));
    let gland=clamp((39-z)/28);
    let path=x-(88.2+20.8*gland-1.6*sin(gland*TAU));
    y+=f*(1.6*bell((path+6)/5)-1.9*bell(path/3.7))*smooth(7,14,z)*smooth(37,29,z);
    let cut=(x-257)*.061,slot=(z+61+4.5*cut-3.3*cut*cut)/5.1;
    let r=sqrt(cut*cut+slot*slot);
    let nostril=(-9.1*smooth(1.05,.49,r)+2.3*bell((r-1.18)/.43))*f;
    let groove=1.9*bell(y/3.3)*smooth(262,279,x)*smooth(-63,-80,z);
    return [x+.43*nostril-groove,s*(y+nostril),z];
  }
  function coat(x,z,y){
    let rear=smooth(54,-56,x);
    let c=blend(cheek,base,rear);
    let brow=spot(x-72,z-73,67,45);
    c=blend(c,stag?0x60412d:0x805537,brow*.86);
    c=blend(c,stag?0x533628:0x795136,smooth(48,113,x)*smooth(255,194,x)*smooth(42,9,y)*smooth(-31,28,z+max(0,x-155)*.49));
    c=blend(c,0xc7925b,.68*spot(x-127,z-8,47,22));
    c=blend(c,0x835738,.51*spot(x-20,z+42,95,41));
    c=blend(c,0x643d25,.46*spot(x+33,z-89,43,25));
    c=blend(c,chalk,smooth(94,178,x)*smooth(-37,-92,z)*smooth(242,195,x)*.7);
    c=blend(c,0xc09569,.46*smooth(105,196,x)*smooth(-11,-49,z));
    c=blend(c,0xe9d8ba,smooth(122,211,x)*smooth(-79,-96,z));
    c=blend(c,0x58392b,.75*smooth(184,212,x)*smooth(-51,-77,z)*smooth(-92,-85,z));
    c=blend(c,0x4c3527,.58*spot(x-94,z-58+.47*(x-94),52,7));
    c=blend(c,0x684431,.43*spot(x-132,z-3+.44*(x-132),63,10));
    c=blend(c,0x75492d,.56*spot(x-45,z-117,70,27));
    c=blend(c,0x704333,.48*spot(x+13,z-63,39,25));
    c=blend(c,0xbf8450,.55*spot(x-23,z-66,25,24));
    c=blend(c,0x785139,.63*spot(x-19,z-8-.34*(x-19),49,22));
    c=blend(c,0x724c32,.54*spot(x-159,z+46,32,19));
    c=blend(c,0x755138,.47*spot(x-138,z+16+.49*(x-138),45,17));
    c=blend(c,0x66351c,.69*spot(x-25,z-129+.08*x,43,27));
    c=blend(c,0x754328,.49*spot(x+17,z-108,41,45));
    c=blend(c,0x40271e,.81*spot(x+48,z-88,33,34));
    c=blend(c,0x99562b,.66*spot(x-69,z-88+.17*x,41,23));
    c=blend(c,0x644132,.52*spot(x-64,z-132,29,14));
    c=blend(c,kid?0xc88a5d:0xb98250,.58*spot(x-73,z+37,81,54));
    c=blend(c,0xe2c39a,.62*spot(x-148,z+68+.24*(x-155),81,23));
    c=blend(c,0xcca06d,.68*spot(x-109,z+33+.31*(x-100),81,28));
    c=blend(c,0xb29677,.58*spot(x-157,z+2+.71*(x-158),68,27));
    c=blend(c,0x966e4f,.56*smooth(40,10,y)*smooth(53,121,x)*smooth(243,187,x));
    c=blend(c,0xf1dcbd,.79*spot(x-211,z+96,45,12));
    c=blend(c,0xedc896,.6*spot(x-211,z+74,26,11));
    return c;
  }
  function hairUV(x,v,s){
    let angle=v+(.048*sin((x-20)*.026)*sin(v*PI)+.032*bell((x-63)/39)*sin(v*TAU));
    return [(x+16*sin(v*6)+s*18)*.0115,angle*5.6];
  }
  let steps=level(4,2,1),slices=level(59,26,11),layers=(skull.length-1)*steps;
  let edgeRows=[[],[]];
  for(let s of [-1,1]){
    let edges=edgeRows[s<0?0:1];
    grid(slices,layers,(v,t,i,j)=>{
      let k=min(Math.floor(j/steps),skull.length-2);
      let x=lerp(skull[k][0],skull[k+1][0],j/steps-k),S=section(x),[a,b,c,d]=S;
      let h=cos(v*PI),z=c+h*(h>=0?a-c:c-d),p=sidePoint(x,z,s,S);
      let y=abs(p[1]);
      let C=coat(x,z,y);
      let no=point(p,C,hairUV(x,v,s),11,x,z,s);
      if(i===0||i===slices)edges.push(no);
      return no;
    },s>0);
  }
  edgeRows[0].forEach((p,i)=>seams.push([p,edgeRows[1][i]]));
  // Close the small terminal rings without changing the profile.
  for(let j of [0,layers]){
    let a=j*(slices+1),b=(layers+1)*(slices+1)+a;
    for(let i=1;i<=slices;i++){
      if(i>1)idx.push(a+i-1,j?a+i:b+i-1,j?b+i-1:a+i);
      if(i<slices)idx.push(b+i-1,j?a+i:b+i,j?b+i:a+i);
    }
  }

  // The aperture and leading edge of the lids share a contour and blink
  // delta. A narrow ring of wet skin sits over the margin of the cornea.
  for(let s of [-1,1]){
    state=sequence(14+s);
    let n=level(56,28,16);
    function optical(u,v,orbit=0){
      let a=u*TAU,w=cos(a),q=sin(a),k=q>=0?1:-1;
      let h=pow(abs(q),1.11)*(q>=0?13.18:12.06)*(1-.07*w);
      let x=ex+(w*(20.1+1.1*w)+1.9)*v*eyeSize+w*14.5*orbit;
      let closed=ez-.114*(x-ex)-3.1*bell((x-ex)/17);
      let z=ez-.114*(x-ex)+k*h*v*eyeSize+q*12*orbit;
      let p=sidePoint(x,z,s),bulge=2.4+5.55*(1-v*v);
      let bump=2.44+1.35*bell((orbit-.105)/.12)-1.14*bell((orbit-.27)/.109)+1.2*bell((orbit-.48)/.22);
      p[1]+=s*(orbit?bump*smooth(.88,.32,orbit)-smooth(.68,1,orbit)*1.35:bulge);
      let drop=(closed-z)*smooth(.93,.1,orbit);
      return {p,drop,push:s*(orbit?5.1*smooth(.96,.05,orbit):5.1*v*v)*q*q,
        st:[(x-ex-1.7)/eyeSize/15.55,(z-ez)/eyeSize/15.55]};
    }
    grid(n,level(11,5,3),(u,t)=>{
      let a=optical(u,max(.0004,t));
      return point(a.p,0x37231c,a.st,12,a.drop*.001,a.push*.001,t);
    },s<0,true);
    grid(n,level(13,7,4),(u,t)=>{
      let a=optical(u,1,t),[x,y,z]=a.p,[top,width,middle,bottom]=section(x);
      let v=Math.acos(max(-1,min(1,(z-middle)/(z>=middle?top-middle:middle-bottom))))/PI;
      let id=point(a.p,coat(x,z,abs(y)),hairUV(x,v,s),13,a.drop*.001,a.push*.001,t);
      let weight=smooth(.35,.69,t);
      if(weight>0){
        let tx=neg(sidePoint(x+.5,z,s),sidePoint(x-.5,z,s));
        let tz=neg(sidePoint(x,z+.5,s),sidePoint(x,z-.5,s));
        blendNormals.push([id,scale(norm(cross(tz,tx)),s),weight]);
      }
      return id;
    },s<0,true);
    let hairs=level(67,27,0);
    for(let i=0;i<hairs;i++){
      let u=.03+.429*(i+random()*.56)/hairs, a=optical(u,1,.076);
      let len=(5.6+random()*7.4)*(.54+.58*sin(u*TAU));
      let root=a.p,shift=.39*cos(u*TAU)-.49+random()*.31;
      let d=[shift*len,s*.85*len,(random()*.43-.025)*len];
      let tip=plus(plus(root,d),[-.5,s*.3,1.5]);
      let mid=plus(plus(root,d,.61),[0,0,-.24]);
      let rad=.13+random()*.21;
      let off=[a.drop*.001,a.push*.001,s];
      if(!lod)pipe([[...root,rad],[...mid,rad*.64],[...tip,.013]],3,i%3?0x291c16:0x462f21,14,null,()=>off);
      else spike(root,d,[1,0,0],rad,0x281e18,14,...off);
    }
    // Slender mystacial vibrissae break up the profile of the chin.
    for(let j=0,n=level(32,9,0);j<n;j++){
      let chin=j<n*.25,x=202+random()*(chin?38:40),z=chin?-98-random()*6:-72-random()*12;
      let p=sidePoint(x,z,s);
      let len=8+random()**2*24;
      let d=[len*(.09+random()*.34),s*len*(.3+random()*.38),-len*(chin?.86:.3+random()*.46)];
      let c=random()>.61?0xb2926d:0x59432f;
      let rad=.082+random()*.079;
      if(lod)spike(p,d,[1,0,0],rad,c,17);
      else pipe([[...p,rad],[...plus(plus(p,d,.52),[.3,s*.98,1.3]),rad*.62],[...plus(p,d),.012]],3,c,17);
    }
  }
  // A few millimetres of guard hair catch the rim light. Each fibre is
  // combed tangent to the local cross-section, leaving the eye bare.
  state=sequence(29);
  for(let s of [-1,1]){
    function grow(x,v){
      let S=section(x),[a,b,c,d]=S;
      let h=cos(v*PI),z=c+h*(h>=0?a-c:c-d);
      return sidePoint(x,z,s,S);
    }
    const count=level(3460,420,0);
    for(let j=0;j<count;j++){
      let zone=random(),x,v;
      if(zone<.31){x=random()*187-93;v=random()**1.4*.26}
      else if(zone<.55){x=random()*247-71;v=1-random()**1.4*.22}
      else if(zone<.86){x=random()*188-111;v=.15+random()*.69}
      else if(zone<.96){x=random()*113-4;v=.075+random()*.26}
      else{x=random()*77+122;v=.14*random()}
      let root=grow(x,v),z=root[2];
      if(spot(x-ex,z-ez+.118*(x-ex),31,20)>.35)continue;
      let dx=norm(neg(grow(x+.4,v),grow(x-.4,v)));
      let dv=norm(neg(grow(x,v+.0011),grow(x,v-.0011)));
      let N=scale(norm(cross(dx,dv)),s);
      let fuzz=.4+random()**1.89*1.7,guard=random()<.099;
      let len=(guard?6.7:3.3)+random()*(guard?4.1:3.3);
      let fall=lerp(.09,1.12,smooth(.04,.69,v))-.64*smooth(.57,.93,v)+(random()-.5)*.81;
      let D=norm(plus(scale(dx,-1),dv,fall));
      let broad=norm(cross(D,N));
      let body=plus(scale(D,len),N,fuzz*(guard?1.54:1)+.13);
      let start=plus(root,N,-.51),tip=plus(start,body);
      let w=.097+random()*.23;
      let col=scale(coat(x,z,abs(root[1])),.66+.72*random());
      let u=hairUV(x,v,s),t=[u[0]-.011*len,u[1]+.017*fall*len];
      let id=point(neg(start,scale(broad,w)),col,u,18,x,z,s);
      point(plus(start,broad,w),col,[u[0],u[1]+.008],18,x,z,s);
      point(tip,scale(col,1.13),t,18,tip[0],tip[2],s);
      idx.push(id,id+1,id+2);
      for(let i=id;i<=id+2;i++)blendNormals.push([i,N,1]);
    }
  }
  // Transfer colour and the scalp normal into the first centimetre at the
  // pedicles and ear bases. The actual seam is buried inside the coat.
  function rootBlend(id,p){
    let [x,y,z]=p,[a,b,c]=section(x);
    let k=Math.hypot(y/b,(z-c)/(a-c));
    let f=smooth(1.18,1.01,k);
    if(f<=0)return;
    let q=coat(x,z,abs(y)),target=norm([.45*(x+15)/85,y/(b*.95),.73*(z-c)/(a-c)]);
    for(let i=0;i<3;i++)color[3*id+i]=lerp(color[3*id+i],q[i],.89*f);
    blendNormals.push([id,target,.72*f]);
  }
  // Ear axes follow the concha. The pale lining curls back over a darker,
  // convex shell. Independent left and right muscles rotate at the pedicle.
  const earWidth=[[0,15],[.11,24],[.23,33],[.39,44],[.54,46],[.68,43],[.83,33],[.93,21],[.98,11],[1,1.2]];
  for(let s of [-1,1]){
    state=sequence(38+s);
    let start=[-40,54*s,82],tip=[-92-random()*28,s*(207+random()*12),220+(kid?19:0)+(stag?-24:0)+random()*23];
    let along=norm(neg(tip,start));
    let width=norm(cross(along,[.995,s*.22,-.08]));
    width=scale(width,-s);
    let face=scale(norm(cross(along,width)),s);
    function shell(w,t,back){
      let spread=interp(earWidth,t,1)*(kid?1.07:1),a=1-w*w;
      let p=mix(start,tip,t);
      p=plus(p,width,(w+.09*a*sin(PI*t))*spread+10*sin(PI*t));
      let deep=(19+9*bell((t-.33)/.28))*smooth(1.01,.72,t);
      let depth=-deep*pow(a,.72)+7.3*bell((w+.6)/.22)*sin(t*PI)-3*bell((t-.31)/.17)*a
             +4.4*bell((w-.52)/.14)*bell((t-.39)/.2)
             -3.2*bell((w-.43)/.18)*bell((t-.34)/.16)+2.3*bell((t-.28)/.069)*w;
      if(back)depth-=pow(a,.39)*(6.5+11*smooth(.77,.21,t))*smooth(1,.912,t);
      p=plus(p,face,depth+8*sin(PI*t));
      return p;
    }
    const earTone=(w,t,back)=>{
      let dark=0x2d1b18,light=0xf1ddc7;
      let c=back?blend(0x95613c,0xc38d58,.74*bell((t-.51)/.38)):
        blend(0x63312b,0xdba99a,smooth(.11,.63,t)*.96);
      if(!back){
        c=blend(c,0x6d4030,.67*bell((w+.31)/.31)*bell((t-.37)/.2));
        c=blend(c,light,smooth(.42,.89,abs(w))*.91+smooth(.42,.23,t)*.26);
        c=blend(c,0xf9dfca,.61*bell((w-.35)/.35)*bell((t-.66)/.34));
        c=blend(c,0x452b24,.86*bell((w+.73)/.21)*bell((t-.44)/.21));
        c=blend(c,0x563326,.72*bell((w-.72)/.24)*bell((t-.41)/.27));
        c=blend(c,0xefd5b7,.69*bell((w-.48)/.25)*bell((t-.51)/.22));
        c=blend(c,0x382218,.67*smooth(.36,.16,t));
      }
      if(back)c=blend(c,0xdebd90,smooth(-.35,-1,w)*.83);
      c=blend(c,dark,smooth(.856,.982,t)*.98+smooth(.758,.982,abs(w))*.98);
      return c;
    };
    let seg=level(26,13,7),rings=level(32,15,7);
    for(let back of [false,true]){
      grid(seg,rings,(u,t)=>{
        t=1-pow(1-t,1.26);
        let w=u*2-1,p=shell(w,t,back);
        let id=point(p,earTone(w,t,back),[t*2.61,1.43*w],20,t,w,s);
        if(t<.34)rootBlend(id,p);
        return id;
      },(s>0)!==back);
    }
    for(let j=0,n=level(1080,139,0);j<n;j++){
      let t=.071+.896*random(),edge=j<n*.49,sign=random()<.5?-1:1;
      let w=sign*(edge?.8+random()*.19:.94*random());
      let p=shell(w,t,false),len=(3.3+random()**2*12.4)*(1.19-.57*t);
      let d=plus(plus(scale(along,len),width,len*(edge?sign*.4:-w*.8)),face,len*(.39+.48*random()));
      let c=blend(0xb18d6b,0xf4e6cc,random()*.73+(edge?.36:.06));
      if(!edge && abs(w)<.63)c=blend(c,0x9f7263,.48);
      c=blend(c,earTone(w,t,false),.3);
      if(t>.8)c=blend(c,0x63482f,.91*smooth(.82,.94,t));
      if(t<.31)c=blend(c,0x8c6141,.86*smooth(.32,.13,t));
      let no=pos.length/3;
      spike(p,d,width,.092+random()*.231,c,21,t,w,s);
      let sheet=norm(plus(face,width,-.74*w));
      for(let i=no;i<=no+2;i++)blendNormals.push([i,sheet,.89]);
    }
  }

  if(stag)for(let s of [-1,1]){
    // Four points on each antler. The brow tine grows from the anterior
    // face of the burr. Smaller tines turn upward out of the curved beam.
    let paths=[
      [[-5,42,121,24],[-12,53,173,24],[-23,63,209,21],[-42,82,253,20],[-83,114,304,17],
       [-123,138,335,16],[-163,162,377,14],[-192,176,414,13],[-220,185,468,10],[-231,181,514,7],[-222,175,552,1.3]],
      [[-26,65,204,17],[1,79,219,15],[36,88,247,12],[57,90,279,8],[66,88,312,1.5]],
      [[-104,127,319,15],[-105,130,353,13],[-92,137,401,11],[-67,147,451,8],[-55,149,483,1.4]],
      [[-187,173,410,12],[-177,184,438,10],[-157,198,465,7],[-134,203,488,1.2]]];
    state=sequence(42+s);
    let stretch=.94+.09*random(),open=.94+.17*random(),skew=random()*13-6.5;
    let hornPt=([x,y,z,r])=>[x+skew*smooth(185,490,z),s*(42+(y-42)*open),121+(z-121)*stretch,r];
    let tangentMask=[],joints=[],models=[];
    for(let k=0;k<paths.length;k++){
      let a=paths[k].map((v,j)=>[j,...hornPt(v)]);
      let n=(a.length-1)*level(5,2,1);
      let lines=[];
      for(let j=0;j<=n;j++){
        let t=j/n*(a.length-1);
        lines.push([1,2,3,4].map(i=>interp(a,t,i)));
      }
      let last=lines[n];
      lines.push([...plus(last,norm(neg(last,lines[n-1])),.94),.12]);
      models.push(lines);
      if(k>0)joints.push(lines[0]);
      let begin=pos.length/3;
      pipe(lines,level(21,11,6),(t,u,j,p)=>{
        let high=smooth(151,541,p[2]);
        let cool=blend(0x63422c,0xac8357,.71*high+.036*sin(31*u+t));
        return blend(cool,0xe0be8d,.79*smooth(k?.49:.76,.97,t)+.137*bell((t-.931)/.093));
      },25,(a,t,l)=>1+(.047*sin(6*a+.033*l)+.029*sin(10*a-.038*l)
                         +.017*cos(13*a+.008*l)+.024*sin(2*a+.072*l))*(1-.72*t));
      tangentMask.push([begin,pos.length/3]);
    }
    // Blend tangent frames where the crown tines turn out of the beam.
    // A small swelling rounds each crotch instead of leaving a cut edge.
    if(lod<2)for(let k=0;k<models.length;k++){
      for(let id=tangentMask[k][0];id<tangentMask[k][1];id++){
        let p=[pos[3*id]*1e3,pos[3*id+1]*1e3,pos[3*id+2]*1e3];
        let best=1e4,direction=null;
        for(let j=0;j<joints.length;j++){
          if(k>0&&k!==j+1)continue;
          if(Math.hypot(...neg(p,joints[j]))>56)continue;
          let target=models[k===0?j+1:0];
          for(let i=1;i<target.length;i++){
            let a=target[i-1],b=target[i];
            if(abs(p[2]-a[2])>58)continue;
            let ab=neg(b,a),ap=neg(p,a);
            let dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
            let t=clamp(dot(ap,ab)/max(1e-6,dot(ab,ab)));
            let v=plus(ap,ab,-t),dist=sqrt(dot(v,v))-lerp(a[3],b[3],t);
            if(dist<best){best=dist;direction=v}
          }
        }
        if(direction&&best<16){
          let f=smooth(15,-3,best),axis=norm(direction);
          blendNormals.push([id,axis,.57*f]);
          let shift=2.85*bell((best-2.8)/7.8);
          for(let sub=0;sub<3;sub++)pos[3*id+sub]+=axis[sub]*shift*.001;
        }
      }
    }
    let collar=[[1,44,104,34],[-2,44,131,29],[-6,47,151,24],[-10,50,161,24]].map(hornPt);
    let pedicleStart=pos.length/3;
    pipe(collar,level(23,13,7),t=>blend(0x865130,0x4b2e1e,t),26);
    for(let j=pedicleStart;j<pos.length/3;j++){
      let p=pos.slice(j*3,j*3+3).map(x=>x*1000);
      rootBlend(j,p);
    }
    let burr=[[-7,48,150,24],[-9,48,154,28],[-10,49,158,29],[-11,51,162,28],[-12,52,166,23]].map(hornPt);
    let burrStart=pos.length/3;
    pipe(burr,level(44,20,9),(t,u)=>blend(0x553820,0x987049,.53+.28*sin(u*61)+.14*sin(u*128)),25,
      (a,t,l)=>1+.056*sin(a*12+1.8*t)+.042*cos(a*21-t*.8));
    // Short, irregular pearls around the coronet and along the base.
    for(let j=0,n=level(37,11,0);j<n;j++){
      let brow=j<n*.58, sides=brow?level(44,20,9):level(21,11,6);
      let at=brow?burrStart:tangentMask[0][0];
      let row=brow?1+Math.floor(3*random()):Math.floor((1+1.2*random())*level(5,2,1));
      let column=Math.floor((j*.618+random()*.042)*sides)%sides;
      let id=(at+row*(sides+1)+column)*3;
      let radial=[(pos[id]+.01)*1e3,pos[id+1]*1e3-51*s,0];
      let size=(brow?1.8:1.13)+random()*1.42;
      let centre=plus([pos[id]*1e3,pos[id+1]*1e3,pos[id+2]*1e3],norm(radial),-.52);
      let axis=[-.25,.31*s,1],length=size*(brow?1.28:2.55);
      let rings=[-1,-.42,.37,1].map(v=>[...plus(centre,axis,v*length),max(.062,size*sqrt(1-v*v))]);
      pipe(rings,level(5,4,3),blend(0x634526,0x9c714b,.74*random()),25);
    }
  }
  let g=new T.BufferGeometry();
  for(let [name,data,size] of [['position',pos,3],['uv',uv,2],['color',color,3],['detail',detail,4]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,size));
  g.setIndex(idx);g.computeVertexNormals();
  let normal=g.getAttribute('normal');
  for(let [a,b] of seams){
    let v=norm([normal.getX(a)+normal.getX(b),normal.getY(a)+normal.getY(b),normal.getZ(a)+normal.getZ(b)]);
    normal.setXYZ(a,...v);normal.setXYZ(b,...v);
  }
  for(let [id,vec,t] of blendNormals){
    let v=norm(mix([normal.getX(id),normal.getY(id),normal.getZ(id)],vec,t));
    normal.setXYZ(id,...v);
  }
  g.computeBoundingSphere();
  return g;
}

// A small, tileable data map shared by all three head types and distances.
// R and G store fibre density at two scales, B a fine grain and A pebbling
// for the wet rhinarium. Mips prevent shimmering in the promo's long lens.
export function headTexture(){
  const size=256,A=new Uint8Array(size*size*4);
  let s=33547;
  const rnd=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
  let src=Float32Array.from({length:size*size},rnd);
  const val=(i,j)=>src[(i&255)+((j&255)<<8)];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let j=(x+y*size)*4,q=x>>4,w=x>>3,t=(x&15)*.0625;
    let hair=lerp(val(q,y),val((q+1)&15,y),smooth(0,1,t));
    let streak=lerp(val(w+48,y),val(((w+1)&31)+48,y),(x&7)*.125);
    let i=x>>3,k=y>>3,d=3,f=3;
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
      let a=i+u,b=k+v,dx=a+.13+.74*val(83+(a&31),b&31)-x*.125;
      let dy=b+.1+.8*val(127+(a&31),b&31)-y*.125;
      let r=dx*dx+dy*dy;
      if(r<d){f=d;d=r}else if(r<f)f=r;
    }
    A[j]=255*hair;A[j+1]=255*streak;A[j+2]=255*val(x,y);A[j+3]=255*smooth(.01,.32,sqrt(f)-sqrt(d));
  }
  // Overlapping tapered strands at a range of angles break up the long
  // bands of the undercoat. Wrap on both axes so every mip level tiles.
  for(let j=0;j<33720;j++){
    let channel=j&1,x=rnd()*256,y=rnd()*256;
    let length=5+rnd()*(channel?9:19);
    let slope=(rnd()-.5)*(channel?.58:.38),curl=(rnd()-.5)*.87;
    let value=15+224*rnd(),contrast=.39+.42*rnd();
    for(let k=0;k<=length;k++){
      let t=k/length,fy=y+slope*k+curl*sin(PI*t);
      let left=(x+k)&255,top=Math.floor(fy);
      let a=4*(left+((top&255)<<8))+channel,b=4*(left+(((top+1)&255)<<8))+channel;
      let opacity=contrast*(.49+.51*sin(PI*t)),g=fy-top;
      A[a]=lerp(A[a],value,opacity*(1-g));
      A[b]=lerp(A[b],value,opacity*g);
    }
  }
  for(let j=0;j<A.length;j+=4){
    A[j]=255*clamp((A[j]-127.5)/155+.5);
    A[j+1]=255*clamp((A[j+1]-127.5)/162+.5);
  }
  let tex=new T.DataTexture(A,size,size,T.RGBAFormat);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

export const headAnim=`
// A blink changes the lid opening, never the iris shape. Pass the change of
// height to the optical surface in mm, along with an independent gaze shift.
out vec3 yardOcular;
vec3 headMove(vec3 p,vec4 detail,float t,float seed){
  int k=int(detail.x+.5);
  yardOcular=vec3(0.);
  if(k==20||k==21){
    float s=detail.w;
    vec3 c=vec3(-.04,.054*s,.085);
    float q=t+seed*2.97+s*1.46;
    float f=sin(1.24*q+sin(q*.77)*1.39);
    float flick=smoothstep(.63,.985,sin(q*.972))*sin(q*12.75+.72*sin(q*5.));
    float yaw=(.13*f+.14*flick+.079*sin(2.47*q)+.103*cos(seed*4.77+s))*s*smoothstep(.02,.58,detail.y);
    float pitch=(.066*cos(q*1.71)-.076*flick)*s*smoothstep(.012,.63,detail.y);
    p-=c;
    p.xy=mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*p.xy;
    p.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*p.yz;
    p+=c;
  }else if(k>=12&&k<=14){
    float q=mod(t+seed*1.279,4.118+.69*sin(seed*9.77));
    float b=smoothstep(.0,.087,q)*(1.-smoothstep(.102,.243,q));
    p.z+=detail.y*b;
    p.y+=detail.z*b;
    yardOcular.x=1000.*detail.y*b;
    if(k==12){
      float at=.91*t+seed*3.247;
      yardOcular.y=.082*tanh(4.4*sin(at+.51*sin(at*2.21)))+.024*sin(at*3.07);
      yardOcular.z=.033*tanh(4.1*cos(at*.79+.39*sin(at*2.69)));
      yardOcular.y*=sign(p.y);
    }
  }else if((k==11||k==17||k==18)&&p.x>.013&&p.z<.015){
    // Closed-mouth rumination moves the chin down, across and back under
    // the upper lip. The masseter moves less than the tip of the jaw.
    // Indices 3, 4, 7 are the three grazing hinds in yardPlaces.
    float feeding=(abs(seed-3.5)<.7||abs(seed-7.)<.2)?1.:0.;
    float q=t*(1.+.049*sin(4.3*seed))+seed*3.772;
    float bite=q*6.57+.277*sin(q*1.92)+.11*sin(q*3.7);
    float pause=.5+.5*sin(.711*q+1.21*sin(q*.37));
    float chewing=mix(.52*smoothstep(.772,.967,pause),
                       .25+.75*smoothstep(.048,.261,pause),feeding);
    float drop=.5-.5*cos(bite+.18*sin(bite));
    float swing=sin(bite+.38)*(.67+.33*drop);
    float side=sin(3.51*seed)<0.?-1.:1.;
    float hinge=smoothstep(.031,.233,p.x);
    float mandible=1.-smoothstep(-.099,-.069,p.z+.008*(1.-hinge));
    float pressure=chewing*hinge*mandible;
    float jawY=.00285*swing*side*pressure;
    p.y+=jawY;
    p.x-=.00172*(drop+.3*swing)*pressure;
    p.z-=.0055*drop*pressure;
    float cheek=smoothstep(.016,.059,p.x)*(1.-smoothstep(.071,.168,p.x))
                  *smoothstep(-.091,-.05,p.z)*(1.-smoothstep(-.04,.015,p.z));
    p.y+=.00154*cheek*chewing*sign(p.y)*(1.-drop+.24*swing*side);
    yardOcular.y=chewing*drop*hinge;
    if(p.x>.148){
      float sniff=.5+.5*sin(2.11*q+.173*sin(.66*q));
      float gust=.5+.5*sin(10.5*q+.51*sin(2.78*q));
      float nose=sniff+.65*gust*smoothstep(.62,.97,sin(.96*q+.19));
      float flare=smoothstep(.155,.245,p.x)*(1.-smoothstep(-.069,-.025,p.z))*
                    smoothstep(-.096,-.063,p.z);
      p.y*=1.+.026*nose*flare;
      p.z+=.00067*nose*flare;
      p.x+=.00068*gust*flare;
      yardOcular.z=nose;
    }
  }
  return p;
}
`;

export const headShade=`
uniform sampler2D yardHeadMap;
in vec3 yardOcular;
float cervBell(float a){return exp(-a*a);}
float cervSpot(vec2 a){return exp(-dot(a,a));}
void headMaterial(vec4 detail,vec2 uv,vec3 local,vec3 base,vec3 N,vec3 V,
                  inout vec3 albedo,inout float rough,inout float sheen){
  int k=int(detail.x+.5);
  albedo=base;rough=.78;sheen=.58;
  if(k==11||k==13||k==18){
    vec2 pos=k==13?local.xz*1000.:detail.yz;
    if(k==13){
      // Reproject most of the lid fibres as the margin falls across the eye.
      float shift=yardOcular.x*(1.-smoothstep(.55,.84,detail.w));
      uv+=vec2(.0012,-.0149)*shift;
      pos.y+=.79*shift;
    }
    float x=pos.x,z=pos.y;
    vec4 noise=texture(yardHeadMap,uv*vec2(.083,.067));
    vec4 grain=texture(yardHeadMap,uv*vec2(.31,.37)+.057);
    vec2 fibresUV=uv+.0048*(noise.gb-.5)+.002*(grain.bg-.5);
    vec4 a=texture(yardHeadMap,fibresUV*vec2(1.38,.84));
    vec4 b=texture(yardHeadMap,fibresUV*vec2(.55,.54)+.457);
    vec4 c=texture(yardHeadMap,fibresUV*vec2(1.71,1.27)+.078);
    float fibre=.89*(a.r-.5)+.61*(b.g-.5)+.39*(c.g-.5)+.44*(a.b-.5);
    float flow=.34*(noise.g-.5)+.23*(noise.b-.5)+.34*(grain.g-.5);
    // A second projection eases the longitudinal comb around the poll.
    // It also carries fibres across the dorsal and under-jaw UV seams.
    if(x< -49.||abs(local.y)<.03){
      float poll=1.-smoothstep(-101.,-51.,x);
      float spine=1.-smoothstep(.004,.029,abs(local.y));
      vec2 patchCoord=vec2(mix(local.x,-local.z,poll),local.y);
      patchCoord.y+=.0042*sin(41.*patchCoord.x+7.*patchCoord.y);
      vec4 patchA=texture(yardHeadMap,patchCoord*vec2(13.7,12.8))-.5;
      vec4 patchB=texture(yardHeadMap,patchCoord*vec2(6.8,7.3)+.55)-.5;
      float cover=max(spine,poll);
      fibre=mix(fibre,.91*patchA.r+.68*patchB.g+.36*patchA.b,cover);
      flow=mix(flow,.31*patchB.r+.22*patchB.b,cover);
    }
    float jitter=3.2*fibre+3.1*flow;
    vec2 v=pos-vec2(67.,42.);
    v.y+=v.x*.114;
    float rr=length(v/vec2(34.,23.))+.061*jitter;
    float ring=cervBell((rr-.94)/.429);
    float fade=smoothstep(-46.,-8.,v.x)*(1.-smoothstep(33.,56.,v.x));
    albedo=mix(albedo,vec3(.61,.418,.244),ring*fade*.59);
    albedo*=1.-.32*cervSpot((v+vec2(16.,-4.))/vec2(32.,13.));
    float trail=clamp((39.-z)/28.,0.,1.);
    float path=x-(88.2+20.8*trail-1.6*sin(trail*6.283));
    float tail=smoothstep(8.,17.,z)*(1.-smoothstep(36.,43.,z));
    albedo=mix(albedo,vec3(.645,.44,.246),tail*cervBell((path-3.+jitter)/12.)*.68);
    albedo=mix(albedo,vec3(.029,.014,.009),tail*cervBell((path+.54*jitter)/(5.64-2.1*trail)));
    albedo=mix(albedo,vec3(.014,.008,.007),.82*tail*cervBell((path+.31*jitter)/(2.9-1.3*trail)));
    if(k==13){
      float t=detail.w+.027*jitter;
      vec3 rim=mix(vec3(.016,.009,.008),vec3(.039,.021,.017),smoothstep(.15,.3,t));
      rim=mix(rim,vec3(.012,.008,.008),cervBell((t-.265)/.079)*.61);
      float stain=1.-smoothstep(.25,.57,t);
      albedo=mix(albedo,rim,stain);
      sheen=.51-.366*stain;rough=.74-.23*(1.-smoothstep(.04,.34,t));
      fibre*=1.-.86*stain;
    }
    float lip=-89.8+1.15*sin((x-191.)*.055)-1.4*cervBell((x-229.)/17.)+2.2*cervBell((x-259.)/10.);
    float snout=smoothstep(178.,208.,x);
    float opening=k==11?yardOcular.y:0.;
    albedo=mix(albedo,vec3(.82,.683,.492),snout*(1.-smoothstep(lip-8.,lip-1.4,z+jitter))*.93);
    albedo=mix(albedo,vec3(.038,.021,.012),snout*cervBell((z-lip+1.4+.52*jitter)/3.91));
    albedo=mix(albedo,vec3(.011,.006,.005),smoothstep(176.,194.,x)*cervBell((z-lip+.142*jitter)/(.74*opening+1.42)));
    albedo=mix(albedo,vec3(.079,.04,.029),.66*cervSpot(vec2((x-192.)/6.,(z-lip+2.)/4.)));
    albedo*=1.-.49*cervSpot(vec2((x-193.)/38.,(z+53.+.36*(x-193.))/12.));
    albedo=mix(albedo,vec3(.16,.081,.044),.33*cervSpot(vec2((x-53.)/53.,(z+47.+.33*(x-53.))/16.)));
    albedo*=max(.17,1.+fibre+flow);
    albedo+=vec3(.096,.082,.057)*smoothstep(.27,.68,fibre+.17*flow);
    rough=clamp(rough+.072*fibre,.17,.92);if(k==18)sheen=.82;
    // The lip of each nostril curls around the dark recessed lumen.
    float u=(x-257.)*.061;
    float w=(z+61.+4.5*u-3.3*u*u)/(5.1+.21*yardOcular.z);
    float r=length(vec2(u,w));
    float edge=242.7+7.5*cervBell((z+84.)/12.)+.012*(z+60.)*(z+60.);
    float mask=smoothstep(-1.,2.,x-edge+.57*jitter)*smoothstep(-91.,-87.,z+.7*jitter)
               *(1.-smoothstep(-46.,-41.,z-.08*(x-250.)+.7*jitter));
    mask=max(mask,1.-smoothstep(1.21,1.72,r+.04*jitter));
    if(mask>.001){
      vec2 noseUV=vec2(atan(1000.*abs(local.y),x-236.)*42.,z+.2*x)*.016;
      vec4 pebbles=texture(yardHeadMap,noseUV);
      float skin=.43+.56*pebbles.a+.49*pebbles.b;
      vec3 pad=vec3(.026,.019,.018)*skin;
      pad+=vec3(.028,.029,.031)*cervBell((r-1.06)/.31)*skin;
      float gloss=pow(max(0.,dot(normalize(vec3(.26,.01,.98)),reflect(-V,N))),9.);
      pad+=vec3(.047,.055,.066)*gloss*pow(max(0.,skin),2.12);
      pad*=1.-.66*cervBell(local.y*318.)*(1.-smoothstep(-82.,-60.,z));
      pad*=.062+.938*smoothstep(.57,1.14,r);
      albedo=mix(albedo,pad,mask);sheen*=1.-mask;
      rough=mix(rough,.232+.14*(1.-pebbles.a)+.098*pebbles.b+.37*(1.-smoothstep(.68,.98,r)),mask);
    }
  }else if(k==12){
    vec2 aperture=uv+vec2(0.,yardOcular.x*.06431);
    vec2 p=aperture+yardOcular.yz;
    float radius=length(p),ang=atan(p.y,p.x+.0001);
    float aa=clamp(fwidth(radius),.009,.35);
    float filaments=.15*sin(61.*ang+radius*6.)+.13*cos(103.*ang-11.*radius)+.11*cos(31.*ang+3.1*sin(7.*ang));
    vec3 iris=mix(vec3(.032,.014,.008),vec3(.114,.045,.014),smoothstep(.16,.7,radius));
    iris*=1.+filaments*(1.-smoothstep(.017,.13,aa));
    iris*=1.-.71*smoothstep(-.37,.47,p.y);
    float pupil=length(vec2(p.x/.837,p.y/.294));
    iris=mix(vec3(.003,.0021,.002),iris,smoothstep(.77-aa,1.05+aa,pupil));
    iris=mix(iris,vec3(.015,.009,.007),smoothstep(.794-aa,1.018+aa,radius));
    iris=mix(iris,vec3(.065,.035,.022),smoothstep(1.05,1.32,radius));
    vec3 ref=reflect(-V,N);
    float arch=cervBell((ref.z-.23-.07*ref.x)/.175);
    float sky=smoothstep(.16,.49,ref.z)*(1.-smoothstep(.32,.79,p.y));
    float clouds=.62+.21*sin(13.*ref.x+2.*sin(18.*ref.z))+.09*sin(ref.y*27.+31.*ref.z);
    sky*=clouds;
    vec2 light=aperture-vec2(.267,.255);
    light+=vec2(ref.x*.19,(ref.z-.29)*.175);
    float key=cervSpot(light/vec2(.118+aa*.27,.092+aa*.23));
    float sparkle=cervSpot((light+vec2(.166,.015))/vec2(.043+aa*.17,.036+aa*.16));
    albedo=iris+vec3(.053,.069,.09)*sky+vec3(.026,.035,.04)*arch+
      vec3(.79,.84,.95)*(key+.41*sparkle);
    float shadow=1.-.61*smoothstep(.48,.74,p.y);
    float wet=cervBell((detail.w-.958)/.028)*smoothstep(.12,.54,-aperture.y);
    albedo=albedo*shadow+vec3(.069,.082,.084)*wet;
    albedo+=vec3(.112,.123,.132)*cervBell((aperture.y-.182+.083*aperture.x*aperture.x-.031*sin(17.*aperture.x+ref.z*5.))/.037)*cervBell((aperture.x+.13)/.39);
    rough=.158+.331*smoothstep(.765,.98,detail.w);sheen=0.;
  }else if(k==20||k==26){
    vec4 a=texture(yardHeadMap,uv);
    vec4 b=texture(yardHeadMap,uv*.27);
    if(k==20){
      float t=detail.y,q=detail.z;
      float pink=smoothstep(.33,.63,t)*(1.-smoothstep(.77,.95,t))
                  *(1.-smoothstep(.22,.79,abs(q)));
      float cap=t*4.37+.68*q+.3*sin(5.*q);
      float stem=cervBell((q-.1-.12*sin(cap*1.86))/.051);
      float branch=cervBell((q+.34-.22*sin(4.13*t+.85*q))/.038)
                  *cervBell((t-.613)/.124);
      albedo*=1.+vec3(.017,-.14,-.122)*pink*(stem+.59*branch);
    }
    albedo*=max(.4,1.+.59*(a.r-.5)+.32*(b.g-.5)+.13*(a.b-.5));
    rough=.8;sheen=.74;
  }else if(k==25){
    vec4 a=texture(yardHeadMap,uv.yx*vec2(.71,1.36));
    vec4 b=texture(yardHeadMap,uv.yx*vec2(.21,.43));
    vec4 grain=texture(yardHeadMap,uv.yx*vec2(.028,.046)+.213);
    float groove=sin(uv.x*69.115+1.34*sin(uv.y*4.1)+grain.g*1.67);
    float fluting=.104*groove+.32*(b.r-.5)+.23*(grain.g-.5)+.41*(a.b-.5);
    float chalk=smoothstep(.394,.92,grain.r)*smoothstep(.24,.47,local.z);
    albedo=mix(albedo,vec3(.62,.411,.205),.139*chalk);
    albedo*=max(.38,1.+fluting+.41*(a.r-.5));
    rough=.59+.11*fluting;sheen=.055;
  }else if(k==14||k==17){
    rough=.56;sheen=.1;
  }
}
`;

