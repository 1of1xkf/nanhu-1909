/**
 * Offline Z-up campus walking, metre units throughout.
 * Inputs and results are eye positions, with absolute elevation.
 * Standard floors, solids and rails are terrain-relative. A five-item floor
 * record on an excavated bank defines the world plane [p,z,holes,dzdx,dzdy].
 * No renderer, timers, global state or browser APIs are required.
 */
const CELL = 12;
const NORMAL_EPS = 1e-10;
const TOE = .12;
const HEIGHT = 1.76;
const TOUCH = .00019;
const HEIGHT_EPS = .00023;
const SAMPLE = .075;
const EMPTY = Object.freeze({ surfaces: [], solids: [] });
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function region(rings) {
  let loX=Infinity, loY=Infinity, hiX=-Infinity, hiY=-Infinity, n=0;
  for (const r of rings) n+=r.length;
  // Consecutive directed edges: x, y, dx, dy, inverse squared length.
  const edges=new Float64Array(n*5);
  let k=0;
  for (const r of rings) {
    let j=r.length-1;
    for (let i=0; i<r.length; j=i++) {
      const x=r[j][0], y=r[j][1], dx=r[i][0]-x, dy=r[i][1]-y;
      if (dx===0 && dy===0) continue;
      edges[k++]=x; edges[k++]=y; edges[k++]=dx; edges[k++]=dy;
      edges[k++]=1/(dx*dx+dy*dy);
      if (x<loX) loX=x;
      if (x>hiX) hiX=x;
      if (y<loY) loY=y;
      if (y>hiY) hiY=y;
    }
  }
  return {loX,loY,hiX,hiY,edges:edges.subarray(0,k)};
}
function segment(x,y,bx,by,r) {
  const dx=bx-x, dy=by-y;
  return {loX:Math.min(x,bx)-r,loY:Math.min(y,by)-r,
          hiX:Math.max(x,bx)+r,hiY:Math.max(y,by)+r,
          x,y,dx,dy,inv:1/Math.max(NORMAL_EPS,dx*dx+dy*dy),r};
}
function covers(f,x,y) {
  if (x<f.loX-TOUCH || y<f.loY-TOUCH || x>f.hiX+TOUCH || y>f.hiY+TOUCH) return false;
  const e=f.edges;
  let inside=false;
  for (let i=0;i<e.length;i+=5) {
    const px=x-e[i], py=y-e[i+1], dx=e[i+2], dy=e[i+3];
    if ((py<0)!==(py<dy) && px<py*dx/dy) inside=!inside;
    // Adjacent stair treads are exported independently at millimetre precision.
    const t=clamp((px*dx+py*dy)*e[i+4],0,1);
    const ax=px-t*dx, ay=py-t*dy;
    if (ax*ax+ay*ay<=TOUCH*TOUCH) return true;
  }
  return inside;
}
function heightAt(nav,f,x,y) {
  if (f.kind==='floors') {
    if (!covers(f,x,y)) return NaN;
    return f.sx===undefined ? f.z : f.z+f.sx*x+f.sy*y-nav.ground(x,y);
  }
  const a=x-f.x,b=y-f.y,u=(a*f.dx+b*f.dy)*f.inv;
  if (u < -TOUCH || u>1+TOUCH) return NaN;
  const dx=a-u*f.dx,dy=b-u*f.dy;
  return dx*dx+dy*dy<=(f.r+TOUCH)**2 ? f.z+clamp(u,0,1)*f.dz : NaN;
}

export class Nav {
  constructor(data) {
    if (typeof data==='string') data=JSON.parse(data);
    if (!data?.terrain || data.version!==1) throw new Error('导航数据缺失或版本不匹配');
    this.data=data;this.eye=data.eye??1.68;this.radius=data.radius??.315;this.step=data.step??.26;
    const t=data.terrain;
    this.x0=t.origin[0]; this.y0=t.origin[1];this.nx=t.cols;this.ny=t.rows;
    this.spacing=t.step;this.cellInv=1/t.step;
    if (t.cols<2 || t.rows<2 || t.z.length!==t.cols*t.rows || !(t.step>0))
      throw new Error('导航地形尺寸异常');
    this.dem=Float64Array.from(t.z,h=>h*t.unit);
    const w=(t.cols-1)*t.step, h=(t.rows-1)*t.step;
    this.xmin=this.x0+this.radius;this.ymin=this.y0+this.radius;
    this.xmax=this.x0+w-this.radius;this.ymax=this.y0+h-this.radius;
    this.cols=Math.ceil(w/CELL)+1;this.rows=Math.ceil(h/CELL)+1;
    this.grid=new Array(this.cols*this.rows);
    const add=(f,key,pad)=>{
      const a=Math.max(0,Math.floor((f.loX-pad-this.x0)/CELL));
      const b=Math.min(this.cols-1,Math.floor((f.hiX+pad-this.x0)/CELL));
      const c=Math.max(0,Math.floor((f.loY-pad-this.y0)/CELL));
      const d=Math.min(this.rows-1,Math.floor((f.hiY+pad-this.y0)/CELL));
      for(let y=c;y<=d;y++)for(let x=a;x<=b;x++){
        const idx=y*this.cols+x;
        const cell=this.grid[idx]??(this.grid[idx]={surfaces:[],solids:[],water:[]});
        cell[key].push(f);
      }
    };
    data.water?.forEach(([x,y,z,b,h,l,c,k,m])=>{
      const ux=b-x,uy=h-y,vx=c-x,vy=k-y,det=ux*vy-uy*vx;
      if(Math.abs(det)<1e-9)return;
      add({loX:Math.min(x,b,c),hiX:Math.max(x,b,c),loY:Math.min(y,h,k),hiY:Math.max(y,h,k),
        x,y,z,ax:vy/det,ay:-vx/det,bx:-uy/det,by:ux/det,du:l-z,dv:m-z},'water',.001);
    });
    data.walls?.forEach(([x,y,u,v,w,lo,hi],index)=>{
      const f=segment(x,y,u,v,w*.5);
      f.lo=lo;f.hi=hi;f.index=index;f.kind='walls';add(f,'solids',this.radius);
    });
    data.blocks?.forEach(([r,lo,hi,holes],index)=>{
      const f=region([r,...(holes||[])]);
      f.lo=lo;f.hi=hi;f.index=index;f.kind='blocks';add(f,'solids',this.radius);
    });
    data.floors?.forEach(([r,z,holes,sx,sy],index)=>{
      const f=region([r,...(holes||[])]);
      f.z=z;f.sx=sx;f.sy=sy;f.index=index;f.kind='floors';add(f,'surfaces',TOUCH);
    });
    data.ramps?.forEach(([x,y,z,u,v,h,w],index)=>{
      const f=segment(x,y,u,v,w*.5);
      f.z=z;f.dz=h-z;f.index=index;f.kind='ramps';add(f,'surfaces',TOUCH);
    });
    this._hit=null; this._nx=0;this._ny=0;this._depth=0;this._reason='';
    this._dx=0;this._dy=0;this._dist2=0;
  }
  /** DEM elevation at this local coordinate, not the current storey. */
  ground(x,y) {
    const u=clamp((x-this.x0)*this.cellInv,0,this.nx-1);
    const v=clamp((y-this.y0)*this.cellInv,0,this.ny-1);
    const i=Math.min(u|0,this.nx-2),j=Math.min(v|0,this.ny-2),a=u-i,b=v-j;
    const n=j*this.nx+i,m=n+this.nx;
    const z=this.dem[n],e=this.dem[n+1],h=this.dem[m],d=this.dem[m+1];
    // Same SW to NE diagonal and linear interpolation as terrainfield.py.
    return a>=b ? z+(e-z)*a+(d-e)*b : z+(h-z)*b+(d-h)*a;
  }
  flightBase(x,y){
    const list=this._cell(x,y).water;
    if(list)for(const tri of list){
      const dx=x-tri.x,dy=y-tri.y;
      const a=tri.ax*dx+tri.ay*dy,b=tri.bx*dx+tri.by*dy;
      if(a>=-1.e-6&&b>=-1.e-6&&a+b<=1.000001)return tri.z+a*tri.du+b*tri.dv;
    }
    return this.ground(x,y);
  }
  _cell(x,y){
    return this.grid[Math.floor((y-this.y0)/CELL)*this.cols+Math.floor((x-this.x0)/CELL)]??EMPTY;
  }
  _support(cell,x,y,z,spawning) {
    let best=-Infinity,over=Infinity,negative=false,closest=Infinity;
    const max=z+this.step+HEIGHT_EPS;
    const surfaces=cell.surfaces;
    for(let i=0;i<surfaces.length;i++) {
      const f=surfaces[i],h=heightAt(this,f,x,y);
      if(h!==h)continue;
      if(h<0||f.sx!==undefined)negative=true;
      if(spawning){
        const d=Math.abs(h-z);
        if(d<closest || (d===closest && h>best)){best=h;closest=d;}
      } else if(h<=max){if(h>best)best=h;}
      else if(h<over)over=h;
    }
    // Below-grade lake-edge steps replace the usual terrain support.
    if(spawning) {
      if(!negative && (best===-Infinity || (best>=HEIGHT && Math.abs(z)<closest)))best=0;
      if(best===-Infinity)best=0;
      // A nested platform may cover a nearer, lower support with no standing
      // clearance. Resolve the top of that stack before returning the spawn.
      for(let pass=0;pass<surfaces.length;pass++){
        const previous=best;
        for(let i=0;i<surfaces.length;i++){
          const h=heightAt(this,surfaces[i],x,y);
          if(h>best && h<best+HEIGHT-HEIGHT_EPS)best=h;
        }
        if(best===previous)break;
      }
      return best;
    }
    if(!negative && max>=0 && best<0)best=0;
    if(best===-Infinity || z-best>this.step+HEIGHT_EPS || over<best+HEIGHT-HEIGHT_EPS){
      this._reason=best===-Infinity || z-best>this.step+HEIGHT_EPS?'drop':'riser';
      return NaN;
    }
    return best;
  }
  // Returns parity and caches the nearest boundary displacement; courtyards
  // and pier cut-outs are handled by the same even-odd rule as exterior rings.
  _nearest(f,x,y) {
    let d2=Infinity,ex=0,ey=0,inside=false;
    const e=f.edges;
    if(!e) {
      const px=x-f.x,py=y-f.y,t=clamp((px*f.dx+py*f.dy)*f.inv,0,1);
      ex=px-t*f.dx;ey=py-t*f.dy;d2=ex*ex+ey*ey;
    } else {
      for(let i=0;i<e.length;i+=5){
        const a=x-e[i],b=y-e[i+1],u=e[i+2],v=e[i+3];
        if((b<0)!==(b<v) && a<b*u/v)inside=!inside;
        const t=clamp((a*u+b*v)*e[i+4],0,1);
        const dx=a-t*u,dy=b-t*v,q=dx*dx+dy*dy;
        if(q<d2){d2=q;ex=dx;ey=dy;}
      }
    }
    this._dx=ex;this._dy=ey;this._dist2=d2;
    return inside;
  }
  _blocked(cell,x,y,z) {
    const r=this.radius,solids=cell.solids;
    for(let i=0;i<solids.length;i++){
      const f=solids[i];
      if (f.lo>=z+HEIGHT-HEIGHT_EPS || f.hi<=z+TOE+HEIGHT_EPS ||
        x<f.loX-r || x>f.hiX+r || y<f.loY-r || y>f.hiY+r)continue;
      const inside=this._nearest(f,x,y);
      const radius=f.kind==='walls'?r+f.r:r;
      if(!inside && this._dist2>=(radius-1.e-7)**2)continue;
      const d=Math.sqrt(this._dist2);
      let nx=this._dx,ny=this._dy;
      if (d>NORMAL_EPS){
        const factor=(inside?-1:1)/d;
        nx*=factor;ny*=factor;
      } else if (f.kind==='walls' && (f.dx!==0 || f.dy!==0)){
        nx=-f.dy*Math.sqrt(f.inv);ny=f.dx*Math.sqrt(f.inv);
      }else {nx=1;ny=0;}
      this._hit=f;this._reason=f.kind;this._depth=inside?radius+d:radius-d;
      this._nx=nx;this._ny=ny;
      return true;
    }
    return false;
  }
  _test(x,y,z,spawning=false){
    this._hit=null;this._nx=this._ny=this._depth=0;this._reason='';
    if(x<this.xmin || x>this.xmax || y<this.ymin || y>this.ymax){
      this._reason='bounds';
      if(x<this.xmin)this._nx=1;else if(x>this.xmax)this._nx=-1;
      else this._ny=y<this.ymin?1:-1;
      return NaN;
    }
    const cell=this._cell(x,y),h=this._support(cell,x,y,z,spawning);
    if(!Number.isFinite(h) || this._blocked(cell,x,y,h))return NaN;
    return h;
  }
  _absolute(x,y,h){return [x,y,this.ground(x,y)+h+this.eye];}
  /** Find a clear standing position near an absolute XYZ camera position. */
  spawn(pos){
    const x0=clamp(Number.isFinite(pos?.[0])?pos[0]:0,this.xmin,this.xmax);
    const y0=clamp(Number.isFinite(pos?.[1])?pos[1]:0,this.ymin,this.ymax);
    const requested=Number.isFinite(pos?.[2])?pos[2]-this.eye:this.ground(x0,y0);
    const test=(x,y)=>this._test(x,y,requested-this.ground(x,y),true);
    let x=x0,y=y0,z=test(x,y);
    if(Number.isFinite(z))return this._absolute(x,y,z);
    // Leave obstructed furniture, walls and large water parcels by projecting
    // out through the closest edge first. Then search for a shorter free move.
    let candidate=null,best=Infinity;
    const minDepth=this._depth;
    for(let i=0;i<12;i++){
      const d=this._depth+.001;
      x=clamp(x+d*this._nx,this.xmin,this.xmax);
      y=clamp(y+d*this._ny,this.ymin,this.ymax);
      z=test(x,y);
      if(Number.isFinite(z)){
        best=Math.hypot(x-x0,y-y0);candidate=this._absolute(x,y,z);break;
      }
    }
    if(best<=minDepth+.0012)return candidate;
    for(let d=Math.max(.05,Math.min(minDepth+.0005,3));d<Math.min(best,155);d+=d<1?.055:d<5?.16:d<22?.45:1.35) {
      const steps=clamp(Math.ceil(2*Math.PI*d/.18),12,104);
      let score=Infinity;
      for(let i=0;i<steps;i++) {
        const a=i*2*Math.PI/steps;
        x=x0+d*Math.cos(a);y=y0+d*Math.sin(a);z=test(x,y);
        if(!Number.isFinite(z))continue;
        const dz=Math.abs(this.ground(x,y)+z-requested);
        if(dz<score){candidate=this._absolute(x,y,z);score=dz;best=d;}
      }
    }
    if(candidate)return candidate;
    // An out-of-date flight bookmark may lie in an inaccessible module.
    for(const v of this.data.views??[]) {
      const [u,vv,p]=v.pos,dist=Math.hypot(u-x0,vv-y0);
      if(dist>=best)continue;
      z=this._test(u,vv,p-this.eye-this.ground(u,vv),true);
      if(Number.isFinite(z)){candidate=this._absolute(u,vv,z);best=dist;}
    }
    if(!candidate)throw new Error('当前区域没有可站立的位置');
    return candidate;
  }
  _edge(x,y,u,v){
    // Oblique ledges use a tangent of their actual boundary for sliding.
    let best=Infinity,nx=0,ny=0;
    const a=this._cell(x,y),b=this._cell(u,v);
    for(let pass=0;pass<(a===b?1:2);pass++){
      const fs=(pass===0?a:b).surfaces;
      for(let i=0;i<fs.length;i++){
        const f=fs[i];
        if(!f.edges || covers(f,x,y)===covers(f,u,v))continue;
        this._nearest(f,u,v);
        if(this._dist2>=best || this._dist2<1.e-15)continue;
        best=this._dist2;
        const k=(this._dx*(u-x)+this._dy*(v-y)>0?-1:1)/Math.sqrt(best);
        nx=this._dx*k;ny=this._dy*k;
      }
    }
    this._nx=nx;this._ny=ny;
  }
  /** dx and dy are the requested horizontal displacement, already in metres.
   * dt is accepted for the viewer's frame API. Rendering smooths eye height
   * separately from this exact stepped physical position. */
  move(pos,dx,dy,dt) {
    if(!Number.isFinite(dx+dy) || !Number.isFinite(pos?.[0]+pos?.[1]+pos?.[2]))return this.spawn(pos);
    let x=pos[0],y=pos[1],h=pos[2]-this.eye-this.ground(x,y);
    const len=Math.hypot(dx,dy);
    if(len<1.e-11)return [x,y,pos[2]];
    // Substeps are smaller than the stair treads and the capsule diameter.
    // A dropped frame can therefore neither skip a step nor cross a thin rail.
    const count=Math.max(1,Math.ceil(len/SAMPLE));
    const u=dx/count,v=dy/count;
    const budget=Math.min(count,Math.ceil(3*Math.max(this.xmax-this.xmin,this.ymax-this.ymin)/SAMPLE));
    for(let n=0;n<budget;n++) {
      let z=this._test(x+u,y+v,h);
      if(Number.isFinite(z)){x+=u;y+=v;h=z;continue;}
      const startX=x,startY=y;
      if(this._nx===0 && this._ny===0)this._edge(x,y,x+u,y+v);
      let nx=this._nx,ny=this._ny;
      // Find the last legal point, then slide the remaining displacement
      // along the contact tangent rather than cancelling both axes.
      let lo=0,hi=1,at=h;
      for(let i=0;i<8;i++){
        const m=(lo+hi)*.5;
        z=this._test(x+u*m,y+v*m,h);
        if(Number.isFinite(z)){lo=m;at=z;}
        else {hi=m;if(this._hit){nx=this._nx;ny=this._ny;}}
      }
      x+=u*lo;y+=v*lo;h=at;
      const dot=u*nx+v*ny,remain=1-lo;
      if(dot<0 && nx*nx+ny*ny>.5){
        const sx=(u-dot*nx)*remain,sy=(v-dot*ny)*remain;
        if(sx*sx+sy*sy>1.e-15){
          z=this._test(x+sx,y+sy,h);
          if(Number.isFinite(z)){x+=sx;y+=sy;h=z;}
        }
      } else if(Math.abs(u)>1.e-9 && Math.abs(v)>1.e-9) {
        const sx=u*remain,sy=v*remain;
        z=this._test(x+sx,y,h);
        if(Number.isFinite(z)){x+=sx;h=z;}
        else {z=this._test(x,y+sy,h);if(Number.isFinite(z)){y+=sy;h=z;}}
      }
      if(Math.abs(x-startX)+Math.abs(y-startY)<1.e-10)break;
    }
    return this._absolute(x,y,h);
  }
  /** Optional diagnostics. No geometry allocation occurs on normal walking. */
  probe(pos) {
    const [x,y,eyeZ]=pos,terrain=this.ground(x,y),rel=eyeZ-this.eye-terrain;
    const z=this._test(x,y,rel),f=this._hit;
    let source=null,local=null;
    if(f)for(const [module,ranges] of Object.entries(this.data.ranges??{})){
      const span=ranges[f.kind];
      if(span && span[0]<=f.index && span[1]>f.index){source=module;local=f.index-span[0];break;}
    }
    return {ok:Number.isFinite(z),terrain,relative:rel,support:z,reason:this._reason,source,local,
      index:f?.index??null,penetration:this._depth,normal:[this._nx,this._ny]};
  }
}

