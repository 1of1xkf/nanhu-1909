// Procedural yard birds. +X forward, +Y left, +Z up, lengths in metres.
// All subparts share one indexed draw. The bird material expects DoubleSide.
import * as T from '../campus/vendor/three.module.js';

const { sin, cos, PI, abs, min, max, sqrt } = Math;
const tau = PI * 2;
const soft = (a,b,v) => { const u=min(1,max(0,(v-a)/(b-a))); return u*u*(3-2*u); };
const plus = (a,b,k=1) => [a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm = a => { const l=Math.hypot(...a)||1; return a.map(x=>x/l); };
const shade = new Map();
function linear(hex) {
  if(!shade.has(hex)) shade.set(hex,new T.Color(hex).toArray());
  return shade.get(hex);
}
function randomFor(seed) {
  let n = (seed*7717 + 31733) >>> 0;
  return () => (n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296;
}

// The shader and deformation use the same continuous control weights for every LOD.
// Surface: 0 matte, 1 iridescent neck, 2 eye, 3 bill, 4 tarsus, 5 train,
// 6 covert, 7 barred flight feathers, 8 down, 9 ostrich plume, 10 crest, 11 body,
// 12 filaments, 14 ostrich neck, 15 eyelids, 16 breast. Negative turn weight stores train length.
export function yardBird({species='peacock',spread=false,lod=0,seed=0}={}) {
  const tall = species==='ostrich', near=lod===0, far=lod>=2;
  const choose=(a,b,c)=>near?a:far?c:b;
  const rng=randomFor(seed), filamentRandom=randomFor(seed+1909);
  // Reserve continuous per-attribute buffers. Returning views avoids re-copying
  // tens of thousands of boxed JS values when the nearest LOD is selected.
  let capacity=choose(tall?22528:spread?15360:8704,tall?4608:spread?6144:3200,tall?1280:spread?2304:1408);
  let pos=new Float32Array(3*capacity),rgb=new Float32Array(3*capacity);
  let uv=new Float32Array(2*capacity),detail=new Float32Array(4*capacity);
  let index=new Uint16Array(capacity*5),count=0,indices=0;
  const seams=[];
  const grow=a=>{ const next=new a.constructor(a.length*2); next.set(a); return next; };
  let neck=false, limb=0;
  function vertex(x,y,z,c,kind,u,v,brightness=1,flutter=0,length=0) {
    if(count===capacity) {
      pos=grow(pos); rgb=grow(rgb); uv=grow(uv); detail=grow(detail); capacity*=2;
      if(capacity>65535 && index.BYTES_PER_ELEMENT===2)index=new Uint32Array(index);
    }
    const i=count++, j=i*3;
    pos[j]=x; pos[j+1]=y; pos[j+2]=z>.018?z:max(0,z-.0019*(1-soft(.003,.018,z)));
    rgb[j]=c[0]*brightness; rgb[j+1]=c[1]*brightness; rgb[j+2]=c[2]*brightness;
    uv[2*i]=u; uv[2*i+1]=v;
    detail[4*i]=kind; detail[4*i+3]=tall?1:0;
    if(limb) {
      // In a leg detail.z selects the side. The continuous coordinate in y
      // blends toes, tarsometatarsus, shin, thigh and pelvis around each joint.
      const bone=tall?
        soft(.067,.146,z)+soft(.482,.592,z)+soft(.779,.922,z)+soft(.966,1.084,z):
        soft(.024,.051,z)+soft(.166,.214,z)+soft(.242,.287,z);
      detail[4*i+1]=1+bone; detail[4*i+2]=limb>0?-1:-2;
    } else {
      const turn=neck ? tall?soft(1.46,2.08,z):soft(.47,.76,z) : 0;
      detail[4*i+1]=length>0?-length:turn; detail[4*i+2]=flutter;
    }
  }
  function pair(a,b,c,d,e,f) {
    if(indices+6>index.length)index=grow(index);
    index[indices++]=a; index[indices++]=b; index[indices++]=c;
    index[indices++]=d; index[indices++]=e; index[indices++]=f;
  }
  function quad(a,b,c,d) { pair(a,b,d,b,c,d); }
  // Elliptical loft with a transported transverse basis, avoiding any twist at elbows.
  function form(rows,tint,kind=0,n=choose(12,8,6)) {
    rows=rows.map(p=>[...p.slice(0,4),p[4]??p[3]]);
    // Independent throat profile in the inside of a tight neck bend. A swept
    // tube alone would intersect the lower mandible at this radius.
    const throat=kind===1?[[.242,.717],[.245,.732],[.249,.745],[.256,.754],[.265,.759],
      [.274,.762],[.283,.767],[.296,.775],[.314,.788],[.333,.801]]:
      kind===14?[[.343,1.954],[.347,2.006],[.354,2.036],[.364,2.054],[.375,2.065],[.388,2.072],
        [.403,2.076],[.418,2.081],[.441,2.087],[.464,2.094],[.485,2.104],[.502,2.12]]:null;
    const cylindrical = kind===1 || kind===8 || kind===11 || kind===14;
    const stride=n+(cylindrical?1:0);
    const smooth=near && n>=8 && rows.length>2 && kind!==2 && kind!==4;
    const rings=smooth?rows.length*2-1:rows.length;
    let axis=[0,1,0], start=count,dist=0,prev=rows[0];
    const points=[];
    for(let i=0;i<rings;i++) {
      const k=smooth?i>>1:i;
      const b=rows[k];
      if(!smooth || i%2===0) { points.push(b); continue; }
      // Monotone cubic interpolation avoids folds at the hocks and beak.
      const a=rows[max(0,k-1)],c=rows[k+1],d=rows[min(k+2,rows.length-1)];
      const s0=(.5*Math.hypot(...plus(c,b,-1)))/(Math.hypot(...plus(c,a,-1))+.0000001);
      const s1=(.5*Math.hypot(...plus(c,b,-1)))/(Math.hypot(...plus(d,b,-1))+.0000001);
      const pt=b.map((v,j)=>{
        const m=.5*(v+c[j])+.25*(s0*(c[j]-a[j])-s1*(d[j]-v));
        return min(max(v,c[j]),max(min(v,c[j]),m));
      });
      points.push(pt);
    }
    for(let i=0;i<rings;i++) {
      const p=points[i], tangent=norm(plus(points[min(i+1,rings-1)],points[max(0,i-1)],-1));
      const side=norm(cross(tangent,axis));
      axis=norm(cross(side,tangent));
      dist+=Math.hypot(...plus(p,prev,-1)); prev=p;
      for(let j=0;j<stride;j++) {
        const a=j*tau/n;
        const point=plus(plus(p,axis,p[3]*cos(a)),side,(p[4]??p[3])*sin(a));
        if(throat && sin(a)<0) {
          const step=(smooth?i*.5:i)-(rows.length-throat.length);
          if(step>=0) {
            const k=Math.floor(step),f=step-k,r=throat[k],s=throat[min(throat.length-1,k+1)];
            const guideX=r[0]+f*(s[0]-r[0]),guideZ=r[1]+f*(s[1]-r[1]);
            const w=-sin(a);
            point[0]+=w*w*(p[0]+w*(guideX-p[0])-point[0]);
            point[2]+=w*w*(p[2]+w*(guideZ-p[2])-point[2]);
          }
        }
        const tone=typeof tint==='function'?tint(smooth?i*.5:i,cos(a),sin(a)):tint;
        const st=kind===2?
          (tall?[(point[0]-.437)/.024,(point[2]-2.19)/.024]:[(point[0]-.278)/.0104,(point[2]-.83)/.0104]):
          [j/n,dist];
        vertex(point[0],point[1],point[2],linear(tone),kind,st[0],st[1]);
        if(j===n) seams.push(start+i*stride,start+i*stride+n);
        if(i&&j<n) {
          const a0=start+(i-1)*stride+j,b0=start+(i-1)*stride+(j+1)%stride;
          quad(a0,b0,b0+stride,a0+stride);
        }
      }
    }
    const end=start+stride*(rings-1);
    for(let j=2;j<n;j++) pair(start,start+j,start+j-1,end,end+j-1,end+j);
  }
  function oval(x,y,z,w,d,h,tint,kind=0,n=choose(12,8,6)) {
    const r=[], nz=max(3,Math.floor(n*.55));
    for(let i=0;i<=nz;i++){
      const a=(i/nz-.5)*3.025;
      r.push([x+w*sin(a),y,z,d*cos(a),h*cos(a)]);
    }
    form(r,tint,kind,n);
  }
  // A single feather has a curved rachis and two cambered vanes. The band
  // directly above the quill stays dark. The tips vary in rhythm and length.
  function vane(root,mid,end,transverse,ridge,width,tint,kind,steps,cols,lift=.12,flutter=0) {
    const a=count, stride=cols+1, c=linear(tint);
    const fan=kind===5, tuft=kind===9 || kind===16;
    const rand=kind===12?filamentRandom:rng;
    const tone=.82+rand()*.29, twist=(rand()-.5)*(fan ? .124:.24);
    const length=fan?Math.hypot(...plus(end,root,-1)):0;
    for(let i=0;i<=steps;i++) {
      const f=i/steps,t=fan?1-(1-f)**1.46:f,q=1-t;
      const l=q*q,m=2*q*t,r=t*t;
      const x=root[0]*l+mid[0]*m+end[0]*r;
      const y=root[1]*l+mid[1]*m+end[1]*r;
      const z=root[2]*l+mid[2]*m+end[2]*r;
      const lum=tone*(.59+.41*soft(0,.6,t));
      const w=width*(fan ? (.07+.93*soft(0,.63,t))*(1-.96*soft(.875,1,t)) :
        (.08+.92*soft(0,.43,t))*(1-.976*soft(tuft ? .55:.72,1,t)));
      for(let j=0;j<=cols;j++) {
        const u=2*j/cols-1, wide=u*w, arch=w*(lift*(1-u*u)+u*twist*t);
        vertex(x+wide*transverse[0]+arch*ridge[0],y+wide*transverse[1]+arch*ridge[1],
          z+wide*transverse[2]+arch*ridge[2],c,kind,j/cols,t,lum,flutter*r,length);
        if(i&&j) {
          const d=a+i*stride+j;
          quad(d-stride-1,d-stride,d,d-1);
        }
      }
    }
    // Stray wisps on the silhouette are actual curled filaments in the close LOD.
    if(near && kind===9 && width>.052) {
      for(let k=0;k<3;k++) {
        const r=filamentRandom(), s=(k%2?1:-1)*(.16+.75*r);
        const bed=[0,1,2].map(i=>.203*root[i]+.495*mid[i]+.302*end[i]);
        const p=plus(plus(bed,transverse,s*width*.61),ridge,width*.21);
        const curve=plus(plus(end,transverse,s*width*.77),ridge,width*.34);
        const finish=plus(plus(end,transverse,s*width*.58),[-1,s*.44,-1.39],.009+.024*filamentRandom());
        vane(p,curve,finish,transverse,ridge,.00055+.00086*r,tint,12,3,1,.02,flutter);
      }
    }
  }
  const small=choose(9,5,4), body=choose(26,14,9);
  function foot(s) {
    const y=s*(tall ? .118:.068), x=tall?y:y*.37;
    if(tall) {
      const joint=-.119+y*.53, hue=0xa48070;
      form([[-.016,y,1.034,.091],[.086,y,.913,.078],[.123,y,.835,.057],[.098,y,.786,.048],
        [joint+.044,y,.599,.037],[joint+.014,y,.559,.04],[joint,y,.536,.044],[joint+.003,y,.493,.034],
        [.72*x+.28*joint,y,.214,.024],[.88*x+.12*joint,y,.139,.022],[x,y,.085,.026],[x+.012,y,.045,.033]],hue,4,choose(11,7,5));
      form([[-.026,y,1.118,.146],[.078,y,.981,.12],[.125,y,.882,.079],[.121,y,.835,.058]],0x51423b,8);
      for(const k of [-1,1]) {
        const reach=k===1 ? .115:.184, end=y+(k===1 ? .07:-.021)*s;
        form([[x,y,.046,.027],[x+reach*.31,(end+y)*.5,.031,.029,.024],[x+reach*.72,end,.021,.024,.018],
          [x+reach,end,.015,.015,.013]],0x947466,4,small);
        if(!far) form([[x+reach-.005,end,.019,.013],[x+reach+.018,end,.015,.011],
          [x+reach+.035,end,.003,.002]],0x463934,3,small);
      }
    } else {
      form([[.008,y,.302,.024],[-.042,y,.203,.011],[-.044,y,.19,.014],[x,y,.035,.008],[x,y,.017,.011]],0x846e59,4,small);
      for(const k of far?[-1,1]:[-1,0,1,2]) {
        const reach=k===2?-.038:k===0 ? .097:.071, end=y+(k===2?0:k*.043);
        form([[x,y,.017,.008],[x+reach*.5,(y+end)*.5,.012,.006],[x+reach,end,.005,.004]],0x846e59,4,5);
        if(near) form([[x+reach,end,.005,.0039],[x+reach*1.14,end,.002,.001]],0x3e3732,3,4);
      }
      if(near) {
        const heel=-.044+.419*(x+.044);
        form([[heel,y,.125,.004],[heel-.021,y,.136,.001]],0x504435,3,5);
      }
    }
  }
  for(const s of [-1,1]) { limb=s; foot(s); }
  limb=0;

  function train() {
    if(spread) {
      // Staggered tiers: tall open outer vanes and short, overlapping coverts.
      const tiers=[[32,1.233,.078],[28,1.065,.074],[23,.907,.071],[19,.746,.069],[15,.598,.065],[11,.465,.061]];
      for(let k=0;k<tiers.length;k++) {
        if(far&&(k%2)) continue;
        const [count,r,width]=tiers[k];
        const n=far?Math.ceil(count*.73):count;
        for(let j=0;j<n;j++) {
          const a=((j+.39+.22*(k%2))/n-.5)*3.062+(rng()-.5)*.018;
          const ca=cos(a), sa=sin(a);
          const l=r*(.967+rng()*.066);
          // Equal depth at equal radius keeps the tier above the shafts behind it.
          const slope=-.245+.167*sa*sa, base=-.253+.021*k;
          const end=[base+l*slope,l*sa,.319+l*ca];
          const mid=[base+(l*.53)*slope,sa*.52*l,.355+ca*.50*l];
          vane([base,.073*sa,.33],mid,end,[0,ca,-sa],[1,0,0],
            width*(far?1.52:1),[0x426f48,0x386852,0x526f38,0x476745][j%4],5,
            choose(12,8,6),choose(4,2,2),.118,1);
        }
      }
    } else {
      const ranks=choose(4,3,2);
      for(let k=0;k<ranks;k++) {
        const n=choose(10,8,5)-k;
        for(let j=0;j<n;j++) {
          const u=(2*j/(n-1)-1), e=abs(u);
          const length=1.45-.22*e-.19*k+.046*(rng()-.5);
          const end=[-length,u*(.211-.022*k),.051+.029*e+.052*k];
          vane([-.121,u*.074,.42],[-.61+.07*k,u*.182,.29+.063*k-.047*e],end,
            [0,1,-.65*u],[0,.39*u,1],choose(.05,.06,.075),j%2?0x26573e:0x446942,5,choose(10,7,5),choose(4,2,2),.12,.68);
        }
      }
    }
  }

  function peafowl() {
    train();
    form([[-.307,0,.427,.027,.03],[-.262,0,.41,.106,.097],[-.17,0,.393,.143,.135],[-.053,0,.381,.163,.151],
      [.068,0,.378,.158,.161],[.143,0,.378,.149,.151],[.204,0,.393,.113,.119],[.244,0,.407,.053,.078]],
      (k,u,v)=>v<-.45?0x172738:k>3.5?0x143e63:0x334939,11,body);
    for(const s of [-1,1]) {
      oval(-.079,s*.104,.392,.226,.069,.125,(i,u,v)=>v<-.6?0x704731:v>.4?0x366853:0x534d3b,11,choose(16,11,7));
      // Ochre primaries under barring and overlapping emerald shoulder coverts.
      for(let band=0;band<4;band++) {
        const n=choose(14,9,5);
        for(let j=0;j<n;j++) {
          const q=(j+rng()*.36)/n, a=(-.98+1.92*q);
          const z=[.337,.392,.414,.456][band]+[.045,.082,.076,.054][band]*a;
          const x=[.016,.043,.117,.098][band]-.051*a*a;
          const kind=band===0?6:band<=2?7:6;
          const hue=band===0?0x77442c:band<=2?0xa29573:j%2?0x3a6752:0x576644;
          const b=(z-.392)/.123;
          const y=.115+.073*sqrt(max(.01,1-b*b));
          const len=[.268,.231,.177,.123][band]+.027*rng();
          const end=[x-len,s*(y-.055+.015*band+.008*rng()),z-.054+.012*band];
          vane([x,s*(y-.05),z+.023],[(x+end[0])*.5,s*(y+.016+.006*band),z+.013],
            end,[0,-.45*s*b,1],[0,s,0],choose(.022,.032,.046),hue,kind,choose(5,4,3),2);
        }
      }
    }
    // Short, rounded bronze-green mantle feathers overlap the train roots.
    if(!far) {
      const rows=choose(5,3,0), cols=choose(11,8,0);
      for(let k=0;k<rows;k++) for(let j=0;j<cols;j++) {
        const q=(2*(j+.29*(k%2))/(cols-1)-1),d=k/(rows-1),h=q*q;
        const x=.091-.277*d-.025*h,y=.138*q;
        const z=.539-.012*d-.008*d*d-.066*h;
        const length=(near ? .119:.162)+.013*filamentRandom();
        const tint=[0x425f41,0x546943,0x35624b,0x49653e][(j+2*k)%4];
        vane([x,y,z-.018],[x-.54*length,y,z+.046-.012*d*d],
          [x-length,y*.95,z-.004-.071*d*d*d],[0,1,-.68*q],[0,.56*q,1],
          choose(.022,.032,.04),tint,6,choose(5,3,2),2,.21);
      }
    }
    neck=true;
    const lapis=0x15508c;
    form([[.11,0,.274,.088,.076],[.132,0,.322,.129,.112],[.142,0,.377,.15,.126],[.156,0,.435,.14,.119],[.172,0,.492,.103,.094],
      [.205,0,.56,.066,.066],[.213,0,.614,.054,.051],[.208,0,.677,.042,.044],
      [.204,0,.72,.039,.039],[.205,0,.747,.041,.04],[.211,0,.771,.043,.044],
      [.221,0,.792,.047,.049],[.238,0,.807,.051,.055],[.253,0,.817,.054,.058],
      [.274,0,.822,.052,.054],[.295,0,.822,.045,.043],[.317,0,.818,.035,.029],[.335,0,.818,.018,.018]],
      (i,u,v)=>i<1.5?0x192d43:i<2.5?0x143e63:v>.68?0x126464:abs(u)>.78?0x165074:lapis,1,body);
    form([[.301,0,.818,.026,.018],[.333,0,.819,.025,.018],[.363,0,.809,.013,.012],[.384,0,.799,.006,.006],
      [.386,0,.792,.002,.002]],0x9a8f7c,3,small+2);
    form([[.304,0,.805,.023,.009],[.335,0,.802,.023,.009],[.378,0,.795,.003,.003]],0x786955,3,small);
    for(const s of [-1,1]) {
      oval(.278,s*.047,.83,.012,.006,.012,0x423830,3,small+2);
      oval(.278,s*.051,.83,.0104,.006,.0104,0x251708,2,choose(14,9,5));
      if(!far) {
        oval(.34,s*.023,.822,.006,.002,.0026,0x473d30,3,5);
        form([[.312,s*.026,.81,.0013],[.346,s*.022,.806,.0011],[.38,s*.004,.796,.001]],0x2b2825,0,4);
      }
    }
    const n=choose(16,10,6);
    for(let j=0;j<n;j++) {
      const a=j/(n-1)*2-1;
      const x=.184+.013*a*a+.031*a+.019*(rng()-.5),y=.052*a,z=.947-.019*a*a+.012*rng();
      form([[.225,a*.009,.863,.0014],[(.225+x)*.5,y*.43,.919-.009*a*a,.00086],[x,y,z,.0016]],0x272b2b,0,4);
      vane([x,y,z-.006],[x-.006,y*1.07,z+.008],[x-.013,y*1.19,z+.026],[.46+.29*a,1,-a*.45],[1,0,0],
        near ? .008:.012,j%2?0x137382:0x265e83,10,choose(5,3,2),2,.16,.09);
    }
  }
  function ostrich() {
    const hen=seed>0 && seed%2===0;
    const skin=hen?0xac9681:0xb19787, light=hen?0xc1aca0:0xcebbab;
    const coat=hen?0x705e51:0x252627;
    const tip=hen?0xab9580:0xd9d0c2;
    const plume=hen?[0x756452,0x786657,0x836e5f,0x705d4c]:[0x242324,0x312f2e,0x333237,0x272828];
    form([[-.561,0,1.376,.071,.073],[-.472,0,1.298,.172,.162],[-.38,0,1.233,.237,.263],
      [-.244,0,1.183,.286,.332],[-.098,0,1.173,.31,.395],[.052,0,1.167,.315,.411],
      [.204,0,1.176,.291,.384],[.331,0,1.195,.227,.289],[.41,0,1.218,.152,.195],[.463,0,1.231,.088,.104],[.482,0,1.236,.018,.026]],coat,8,body);
    // Tail sprays, loose upturned cream plumes over shorter black feathers.
    const n=choose(34,19,9);
    for(let i=0;i<n;i++) {
      const a=i/n*tau, e=rng();
      const end=[-.573-.218*e-.03*cos(a),.195*sin(a),1.393+.161*cos(a)+rng()*.087];
      vane([-.265,.17*sin(a),1.308],[-.485,.24*sin(a),1.463+.253*cos(a)],end,
        [0,cos(a),-sin(a)],[-.42,sin(a),cos(a)],choose(.066,.087,.121),i%5===0?coat:tip,9,choose(7,5,3),2,.31,.49);
    }
    for(const s of [-1,1]){
      oval(-.074,.171*s,1.211,.457,.179,.291,coat,8,choose(14,10,7));
      // Layering along the wing bulge keeps the silhouettes soft from head-on.
      const ranks=choose(6,4,2), count=choose(17,10,6);
      for(let k=0;k<ranks;k++) {
        const v=k/(ranks-1);
        for(let j=0;j<count;j++) {
          const a=2*(j+.66*rng())/count-1;
          const x=.376-.651*v-.117*a*a+.033*(rng()-.5),z=1.229+.29*a+.033*v;
          const r=sqrt(max(.05,1-a*a));
          const out=sqrt(max(.07,1-((x+.055)/.583)**2));
          const y=.154+.208*r*out;
          const len=.194+.121*v+.077*rng();
          const w=choose(.061,.084,.114);
          vane([x,s*(y-.072),z+.026-.016*a*a],[x-len*.54,s*(y+.068-.053*v),z-.019+.031*v],
            [x-len,s*(y-.031-.069*v+rng()*.031),z-.141+.047*v+rng()*.079],
            [0,-s*a,r],[-.16,s*r,a],w,k===ranks-1||v>.72&&a<-.31?tip:plume[j%4],
            9,choose(7,4,3),2,.31,.35);
        }
      }
    }
    // On the breast, short down follows the convex chest rather than the
    // horizontal wing layering. The tips project only a few millimetres.
    if(!far) {
      const bands=choose(8,5,0), cols=choose(14,9,0);
      const surface=(a,b,h)=>{
        const x=cos(a)*cos(b),y=sin(a)*cos(b),z=sin(b);
        // Cubic fit to the radial distances of the loft rings. In particular,
        // the lower chest protrudes farther than a symmetric ellipsoid.
        const r=.956+z*(.042+.004*z-.004*z*z)+x*(.353-.373*z-.003*z*z+x*(-.956+.095*z+.652*x));
        return [.052+(.43*r+h)*x,(.315*r+h)*y,1.167+(.411*r+h)*z+.065*r*x];
      };
      for(let row=0;row<bands;row++)for(let col=0;col<cols;col++){
        const a=1.83*((col+.34*(row%2)+.38*filamentRandom())/(cols-1)-.534);
        const b=.811-1.589*row/(bands-1)+.143*(filamentRandom()-.5);
        const drift=.102*(filamentRandom()-.5)+a*.126;
        const x=cos(a)*cos(b),y=sin(a)*cos(b),z=sin(b);
        const l=(near ? .23:.309)*(.85+.28*filamentRandom());
        const start=surface(a-drift,b+l,-.016), control=surface(a,b,near ? .041:.058), end=surface(a+drift,b-l,.007);
        vane(start,control,end,[-sin(a),cos(a),0],[x,y,z],
          (near ? .046:.066)*(.83+.29*filamentRandom()),filamentRandom()>.64?(hen?0x756451:0x2b2928):coat,16,near?5:3,2,.206,.045);
      }
    }
    // Lift the short body feathers over the throat to soften the base of the neck.
    const collar=choose(69,32,0);
    for(let i=0;i<collar;i++){
      const a=tau*(i+.16*filamentRandom())/collar,c=cos(a),s=sin(a);
      const edge=1.474-.107*c-.065*filamentRandom();
      vane([.298+.065*c,.064*s,1.53],[.263+.161*c,.139*s,1.49-.033*c],
        [.201+.182*c,.185*s,edge],[-s,c,0],[c,s,.25],choose(.022,.038,.059),i%2===1?plume[i%4]:coat,
        9,choose(5,4,3),2,.26,.17);
    }
    // Sparse down follows the surface of the neck.
    neck=true;
    const neckPath=[[.188,0,1.323,.168],[.259,0,1.433,.122],[.318,0,1.54,.082],[.337,0,1.632,.067],
      [.335,0,1.749,.058],[.316,0,1.849,.054],[.291,0,1.954,.052],[.293,0,2.013,.054],
      [.301,0,2.054,.057],[.314,0,2.091,.062],[.333,0,2.122,.072],[.356,0,2.145,.082,.089],
      [.383,0,2.16,.086,.093],[.408,0,2.163,.085,.086],[.441,0,2.161,.078,.075],
      [.466,0,2.156,.068,.062],[.485,0,2.153,.052,.048],[.502,0,2.151,.037,.031]];
    form(neckPath,(i,u,v)=>i<1.52?coat:i<2.32?tip:i>13.5?(v<-.44?light:0xb19683):i>9.5?0xbcb1a0:i>8.5?0xb2a291:v<-.48?light:skin,14,body);
    const fuzz=choose(360,57,0);
    for(let j=0;j<fuzz;j++) {
      const a=tau*j*.618033989, s=sin(a),c=cos(a);
      const z=1.536+.552*rng(), k=neckPath.findIndex(row=>row[2]>z);
      const lo=neckPath[k-1],hi=neckPath[k],f=(z-lo[2])/(hi[2]-lo[2]);
      const x=lo[0]+(hi[0]-lo[0])*f,w=lo[3]+(hi[3]-lo[3])*f+.0025;
      vane([x+c*(w-.005),s*(w-.005),z+.014],[x+c*w,s*w,z+.007],[x+c*(w+.004),s*(w+.004),z-.007*rng()],
        [-s,c,0],[c,s,0],.00052+rng()*.00055,light,12,2,1);
    }
    form([[.446,0,2.144,.056,.031],[.476,0,2.145,.061,.031],[.512,0,2.139,.053,.025],
      [.553,0,2.13,.044,.017],[.576,0,2.125,.031,.012],[.593,0,2.117,.006,.004]],0xc2927a,3,choose(16,10,6));
    form([[.422,0,2.124,.048,.03],[.479,0,2.115,.057,.024],[.532,0,2.109,.043,.014],[.579,0,2.113,.019,.004]],0xb3816d,3);
    for(const s of [-1,1]) {
      oval(.432,s*.068,2.189,.034,.015,.032,0x9f8873,8,small+4);
      oval(.437,s*.077,2.19,.024,.015,.024,0x4d3827,2,choose(18,10,6));
      form([[.401,s*.068,2.187,.0013],[.41,s*.077,2.203,.004],[.421,s*.08,2.212,.0047],[.435,s*.078,2.215,.0047],
        [.452,s*.071,2.21,.004],[.461,s*.067,2.202,.0034],[.468,s*.056,2.185,.002]],0xa38e78,15,small);
      if(!far) {
        oval(.524,s*.044,2.145,.012,.004,.004,0x5b4034,3,small);
        form([[.448,s*.063,2.129,.002],[.488,s*.058,2.126,.0025],[.55,s*.041,2.117,.002],
          [.58,s*.021,2.116,.0015]],0x573730,3,5);
        if(near) for(let i=0;i<9;i++) {
          const a=(i-4)*.241;
          const x=.436+.027*sin(a), z=2.19+.025*cos(a);
          form([[x,s*(.079-.006*a),z-.003,.00074],[x+.005*sin(a),s*(.09-.006*a),z+.006*cos(a),.0002]],0x352c27,15,4);
        }
      }
    }
    const hair=choose(187,40,0);
    for(let i=0;i<hair;i++) {
      const a=i*tau*.618033989,q=.14+.92*rng(),x=.378+.083*cos(a)*q,y=.075*sin(a)*q,z=2.158+.094*sqrt(max(.08,1-q*q));
      vane([x,y,z-.015],[x-.004,y,z+.007],[x-.011-rng()*.011,y*1.04,z+.006+rng()*.009],
        [0,1,0],[0,0,1],.0016,rng()<.3?0xa99886:0xd0c3ac,12,2,1);
    }
  }
  if(tall) ostrich(); else peafowl();
  const g=new T.BufferGeometry();
  for(const [name,arr,size] of [['position',pos,3],['color',rgb,3],['uv',uv,2],['detail',detail,4]]) {
    g.setAttribute(name,new T.BufferAttribute(arr.subarray(0,count*size),size));
  }
  g.setIndex(new T.BufferAttribute(index.subarray(0,indices),1));
  g.computeVertexNormals();
  const normals=g.attributes.normal.array;
  for(let j=0;j<seams.length;j+=2) {
    const a=3*seams[j],b=3*seams[j+1];
    const unit=norm([0,1,2].map(k=>normals[a+k]+normals[b+k]));
    for(let k=0;k<3;k++) normals[a+k]=normals[b+k]=unit[k];
  }
  g.computeBoundingBox(); g.computeBoundingSphere();
  // Allow for head turns and the slight sway of the spread tail.
  g.boundingSphere.radius+=.115;
  return g;
}

// The RGBA channels contain oblique barb detail, fine edge breakup, grain and
// overlapping contour feathers. A single tiny mipmapped texture serves both species.
export function birdTexture() {
  const w=256,h=512, texels=new Uint8Array(w*h*4), rng=randomFor(1207);
  const rows=Array.from({length:2*h+2},rng);
  const waves=Array.from({length:w*32},rng);
  // Fast sine table for the high frequency terms; one texture is created
  // on the approach to the yard, without allocating any per-texel objects.
  const lut=new Float32Array(8192),scale=8192/tau;
  for(let i=0;i<8192;i++)lut[i]=sin(i/scale);
  const wave=x=>lut[(x*scale) & 8191];
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const u=(x+.5)/w,v=(y+.5)/h,i=(y*w+x)*4;
    const s=abs(u*2-1);
    const root=v-.078*s-.041*s*s+.0035*wave(33*v+s*6)+.0013*wave(118*v-7*s);
    const strand=root*h, row=Math.floor(strand)+h;
    const grain=rng(), group=rows[row>>2];
    const chaos=rows[row];
    texels[i]=min(255,max(0,Math.round(7+107*chaos+53*group+29*grain+36*(1+wave(strand*2.26)))));
    texels[i+1]=Math.floor(255*(.63*chaos+.29*group+.08*grain));
    const drift=x+Math.floor(3.3*wave(v*tau*4+u*7)+1.8*wave(v*tau*9+x*.11));
    const fiber=waves[(drift+w)%w+w*Math.floor(y/16)];
    texels[i+2]=Math.floor(255*(.44*fiber+.56*grain));
    const halfRow=Math.floor(32*v), f=32*v-halfRow;
    const scallop=.5+.5*wave(tau*(16*u+.5*(halfRow%2)+.25));
    const feather=.5+.5*wave(tau*(f+.236*scallop+.25));
    texels[i+3]=Math.round(255*(.18+.29*feather+.38*feather*feather*feather+.115*scallop+.035*grain));
  }
  const map=new T.DataTexture(texels,w,h,T.RGBAFormat);
  map.name='Yard · filament and contour feather atlas';
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter; map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true; map.anisotropy=4; map.needsUpdate=true;
  return map;
}

export const birdAnim=/* glsl */`
// Shortest-arc rigid rotation with a small axial stretch correction. This
// keeps a moving foot flat while allowing the hock to fold independently.
vec3 yardAvianBone(vec3 p, vec3 o, vec3 end0, vec3 q, vec3 end1) {
  vec3 a=end0-o, b=end1-q;
  float m=length(a), n=length(b);
  a/=m; b/=n;
  vec3 v=cross(a,b), r=p-o, w=cross(v,r);
  return q+r+w+cross(v,w)/max(.01,1.+dot(a,b))+b*(dot(r,a)*(n/m-1.));
}
vec3 yardAvianLeg(vec3 p,vec4 detail,vec3 torso) {
  bool left=detail.z> -1.5, tall=detail.w>.5;
  vec4 foot=left ? strideA:strideB;
  float y=(left?1.:-1.)*(tall ? .118:.068);
  float x=tall?y:y*.37, lift=foot.z/(tall ? .123:.051);
  vec3 ankle=vec3(x,y,tall ? .046:.017);
  vec3 hock=vec3(tall?-.119+y*.53:-.044,y,tall ? .536:.19);
  vec3 knee=vec3(tall ? .123:.008,y,tall ? .835:.302);
  vec3 hip=vec3(-.016,y,1.034);
  vec3 a=ankle+foot.xyz;
  float k=detail.y-1.;
  vec3 toe=p-ankle;
  float pitch=lift*mix(-.38,.106,smoothstep(-.121,.136,a.x));
  toe.xz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*toe.xz;
  toe.xy=mat2(cos(foot.w),sin(foot.w),-sin(foot.w),cos(foot.w))*toe.xy;
  toe+=a;
  if(k<.0001)return toe;
  // Solve the rear-facing hock from the fixed foot target and moving knee.
  vec3 b=knee+torso;
  b.x+=tall ? .281*(a.x-.035):.237*foot.x;
  b.y+=.21*foot.y;
  b.z+=tall ? .017*lift-.031*smoothstep(.112,.307,-foot.x):
                .005*lift-.009*smoothstep(.05,.136,abs(foot.x));
  float tibia=distance(knee,hock), shank=distance(hock,ankle);
  float d=distance(a,b);
  vec3 axis=(a-b)/d;
  vec3 rear=normalize(vec3(axis.z,0.,-axis.x));
  float along=(tibia*tibia-shank*shank+d*d)/max(.001,2.*d);
  float bend=sqrt(max(.00001,tibia*tibia-along*along));
  vec3 h=b+axis*along+rear*bend;
  vec3 low=yardAvianBone(p,ankle,hock,a,h);
  if(k<=1.)return mix(toe,low,k);
  vec3 mid=yardAvianBone(p,hock,knee,h,b);
  if(k<=2.)return mix(low,mid,k-1.);
  vec3 thigh=tall?yardAvianBone(p,knee,hip,b,hip+torso):p+torso;
  return k<=3.?mix(mid,thigh,k-2.):mix(thigh,p+torso,k-3.);
}
vec3 birdMove(vec3 p,vec4 detail,float t,float seed) {
  float unitLift=mix(.051,.123,detail.w);
  float lift=(strideA.z+strideB.z)/unitLift;
  float lean=(strideB.z-strideA.z)/unitLift;
  vec3 carry=vec3(lift*mix(-.004,-.013,detail.w),lean*mix(.009,.018,detail.w),
    lift*mix(.006,.015,detail.w));
  vec3 result=p;
  if(detail.z<-.5) {
    result=yardAvianLeg(p,detail,carry);
  } else {
    float k=seed*2.413, a=t*(1.0+.047*sin(k))+k, big=detail.w;
    if(detail.y>0.) {
      float feel=sin(a*.93)*.65+sin(a*2.24+.62)*.28;
      float seek=.5+.5*sin(a*1.49+.77*sin(a*1.72));
      float lockHead=max(.0,detail.y);
      if(detail.x==2. || detail.x==15.) {
        float eyeZ=mix(.83,2.19,big);
        float phase=abs(fract(.23*t+.47*seed+.017*sin(a*2.13))-.5);
        float blink=1.-smoothstep(.001,.021,phase);
        p.z=eyeZ+(p.z-eyeZ)*(1.-blink*.968);
        p.y*=1.-blink*(detail.x==2. ? .13:-.033);
      }
      float showSide=seed==9. ? .43+.19*sin(a*.61):0.;
      float look=smoothstep(.52,.97,sin(.804*a+.71*cos(a*.61)));
      float turn=lockHead*(.28*sin(a*.79)+.253*tanh(4.6*(seek-.53))+showSide);
      float pitch=lockHead*(.052*feel-.112*smoothstep(.72,.99,seek)-.172*look+.052*lift);
      vec3 pivot=mix(vec3(.211,0.,.752),vec3(.313,0.,2.06),big);
      vec3 d=p-pivot;
      d.xz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*d.xz;
      d.xy=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*d.xy;
      p=d+pivot;
      p.y+=lockHead*(.012+.022*big)*feel;
      p.x+=lockHead*((.008+.014*big)*sin(a*1.68)+(.033+.043*big)*look+lift*mix(.016,.035,big));
      p.z-=lockHead*look*mix(.027,.051,big);
    }
    if(seed==8. && detail.y<0.) {
      float shiver=smoothstep(.11,.84,sin(.94*t+1.91));
      p.x+=detail.z*shiver*.012*sin(27.3*t+31.*p.y+3.*p.z);
      p.z+=detail.z*shiver*.004*cos(26.8*t+13.*p.y);
    }
    float breath=sin(a*2.69)*mix(.0023,.0045,big);
    p.z+=breath*smoothstep(.28+.58*big,.50+big,p.z)*smoothstep(-.76,-.17,p.x);
    if(detail.z!=0.) {
      float sway=detail.z*(.68*sin(a*1.29)+.24*sin(a*4.79+p.y*6.)+.08*sin(a*14.+p.y*37.));
      p.y+=sway*.026;
      p.x+=sway*.017;
      p.z+=sway*mix(.008,.031,big);
    }
    // Let the long folded train trail slightly behind the body's vertical bounce.
    result=p+carry*mix(1.,.37,smoothstep(.61,1.47,-p.x));
  }
  return result;
}
`;

export const birdShade=/* glsl */`
uniform sampler2D yardBirdMap;
void birdMaterial(in vec4 detail,in vec2 uv,in vec3 local,in vec3 base,in vec3 N,in vec3 V,
                  inout vec3 albedo,inout float rough,inout float sheen) {
  int kind=int(detail.x+.5);
  float rim=1.-clamp(abs(dot(N,V)),0.,1.);
  vec4 grain=texture(yardBirdMap,uv*vec2(1.,2.22));
  albedo=base;
  rough=.72;
  sheen=.07;
  if(kind==1 || kind==11) {
    vec4 wisps=texture(yardBirdMap,uv*vec2(2.,1.03)+.012*grain.b);
    float scale=grain.a-.5;
    albedo*=1.+.38*scale+.26*(grain.b-.5)+.22*(wisps.r-.5);
    if(kind==1 && local.z>.753) {
      // Pigment on the head itself, with a black ear patch and two pale arcs.
      float x=(local.x-.266)*17.,z=(local.z-.830)*50.;
      float mask=smoothstep(.758,.812,local.z)*(1.-smoothstep(.842,.876,local.z));
      albedo=mix(albedo,vec3(.006,.018,.025)*(.81+.34*grain.b),mask);
      float upper=abs(z-.84+.81*(x+.034)*(x+.034));
      float lower=abs(z+.97-.31*cos(5.*x-1.7));
      float brow=upper+.54*abs(x-.095);
      float cheek=lower+.66*abs(x-.077);
      float mark=1.-smoothstep(.38,.54,min(brow,cheek)+.082*grain.b);
      albedo=mix(albedo,vec3(.785,.763,.674)*(.84+.24*grain.b),mark);
      rough=.61; sheen=.27;
    } else if(kind==1) {
      albedo*=mix(vec3(.91,.96,1.08),vec3(.76,1.36,.83),rim);
      rough=.42+.08*scale;
      sheen=.32;
    } else {
      rough=.62;
      sheen=.34;
    }
    float bib=smoothstep(.027,.123,local.x)*(1.-smoothstep(.366,.514,local.z));
    vec3 lapis=mix(vec3(.008,.019,.038),vec3(.006,.071,.215),smoothstep(.261,.415,local.z+.022*scale));
    albedo=mix(albedo,lapis*(.84+.31*grain.a+.102*(wisps.g-.5)),bib);
  } else if(kind==2) {
    float rad=length(uv);
    float aa=clamp(fwidth(rad),.01,.283);
    float arc=atan(uv.y,uv.x+.0001);
    vec3 iris=mix(vec3(.062,.024,.007),vec3(.137,.066,.019),detail.w);
    iris*=.86+.19*sin(43.*arc+rad*3.)+.14*cos(77.*arc-6.*rad);
    iris*=.71-.26*uv.y;
    iris=mix(vec3(.003,.0026,.0023),iris,smoothstep(.567-aa,.594+aa,rad));
    iris=mix(iris,vec3(.021,.012,.007),smoothstep(.816-aa,.984+aa,rad));
    vec3 ref=reflect(-V,N);
    float sky=smoothstep(.17,.68,ref.z)*(1.-smoothstep(.47,.961,rad));
    vec2 spot=(uv-vec2(.243-.147*ref.x,.277+.113*ref.z));
    float fleck=1.-smoothstep(.056,.147+aa*.34,length(spot));
    float pin=1.-smoothstep(.019,.066+aa*.24,length(spot+vec2(.182,.038)));
    albedo=iris+vec3(.046,.061,.082)*sky+vec3(.781,.823,.861)*(fleck+.34*pin);
    rough=.14;
    sheen=0.;
  } else if(kind==3 || kind==4) {
    float fold=sin(uv.y*mix(663.,345.,detail.w)+.89*grain.g+3.1*sin(uv.x*6.283));
    albedo*=.9+.2*grain.b+(kind==4 ? .089*fold:0.);
    rough=kind==4 ? .69:.44;
    sheen=.02;
  } else if(kind==8 || kind==14 || kind==12 || kind==15) {
    float fiber=grain.b;
    vec4 down=texture(yardBirdMap,uv*vec2(2.,.73)+.013*grain.r);
    albedo*=.67+.39*fiber+.18*down.b+.092*grain.r;
    rough=.84;
    sheen=.63;
    if(kind==14) {
      albedo*=.89+.18*grain.g+.1*grain.a;
      rough=.73;
      sheen=.39;
    }
    if(kind==12) { sheen=.21; albedo*=.84; }
    if(kind==15) { sheen=.095; rough=.69; }
  } else if(kind==5 || kind==6 || kind==7 || kind==9 || kind==10 || kind==16) {
    float s=uv.x*2.-1., w=abs(s), v=uv.y;
    vec4 texel=texture(yardBirdMap,uv);
    float barb=texel.r-.51;
    float phase=.5+.5*sin(5.73*local.y+4.74*local.z+rim*5.);
    float footprint=fwidth(s);
    float shaft=1.-smoothstep(.006,.023+min(.034,footprint),w);
    float edge=clamp(.88+(.53-texel.g)*.45,.33,.995);
    float fine=1.-smoothstep(.112,.48,footprint);
    if(kind==5) {
      // Eye spacing is measured in metres, so the outer train and short
      // inner coverts have the same pattern radius, even at different LODs.
      float len=max(-detail.y,.11);
      float inner=clamp(.86-len,.0,.53);
      float y=(v-1.)*len+.109-.07*inner;
      vec2 p=vec2(s*(1.83-.32*inner),y*(18.3+11.*inner));
      p.x*=1.+.138*p.y;
      float d=length(p)+.039*barb;
      float aa=max(.038,min(.19,.68*fwidth(d)));
      float plume=smoothstep(.83,1.54,d);
      float loose=clamp(.19+1.13*texel.g+.2*barb,.14,.993);
      edge=mix(.994,loose,plume);
      float glint=.127*sin(74.*d+6.*barb)+.17*barb;
      albedo*=mix(vec3(.74,1.04,.88),vec3(1.16,1.03,.68),phase);
      albedo*=(.68+.38*smoothstep(.18,.74,v))*(.75+.49*texel.g);
      albedo=mix(albedo,vec3(.408,.313,.167),shaft*.67*(1.-smoothstep(-.068,-.024,y)));
      vec3 gold=mix(vec3(.274,.146,.044),vec3(.424,.297,.096),phase)*(1.+glint);
      vec3 aqua=mix(vec3(.014,.179,.151),vec3(.026,.269,.351),phase)*(1.+glint);
      vec3 ring=mix(vec3(.039,.106,.047),gold,1.-smoothstep(.97-aa,.97+aa,d));
      ring=mix(ring,vec3(.077,.111,.045),1.-smoothstep(.80-aa,.80+aa,d));
      ring=mix(ring,aqua,1.-smoothstep(.72-aa,.72+aa,d));
      float iris=length(vec2(p.x*1.11,p.y-.016))+.054*cos(6.*p.x)*max(0.,-p.y);
      ring=mix(ring,vec3(.009,.032,.154),1.-smoothstep(.489-aa,.489+aa,iris));
      float heart=length(vec2(p.x*1.03,p.y-.036))+.228*exp(-27.*p.x*p.x)*smoothstep(.02,.22,-p.y);
      ring=mix(ring,vec3(.004,.009,.024),1.-smoothstep(.315-aa,.315+aa,heart));
      albedo=mix(albedo,ring,1.-smoothstep(1.055-aa,1.055+aa,d));
      if(!gl_FrontFacing) {
        albedo=mix(vec3(.097,.106,.048),albedo,.52);
        albedo=mix(albedo,vec3(.625,.516,.313),shaft*.69);
      }
      rough=.46+.08*barb;
      sheen=.29;
    } else if(kind==7) {
      float bars=sin(38.*v-1.53*w+barb*.94);
      albedo*=.138+.82*smoothstep(-.45,.28,bars);
      sheen=.23;
    } else if(kind==9 || kind==16) {
      rough=.84;
      sheen=.62;
      edge=clamp(.51+texel.g*.62+.44*barb-.26*smoothstep(.42,.97,v),.16,.997);
      albedo*=.79+.43*texel.g+.089*shaft;
      if(kind==16){
        edge=clamp(.12+.93*texel.g+.53*barb,.125,.994);
        albedo*=1.02+.26*texel.b;
        sheen=.72;
      }
    } else {
      albedo*=.79+.35*smoothstep(.59,.88,v)+.106*shaft;
      sheen=.31;
      rough=.57;
    }
    albedo*=1.+.72*barb;
    if(w>mix(.827,edge,fine)) discard;
  }
}
`;
