// East-wing history galleries. Drawn in display proportions and packed into
// square textures. No images, web fonts, network assets or external state.
export function historyLight(j,dim){
  const el=document.createElement('canvas')
  el.width=el.height=dim
  const c=el.getContext('2d',{alpha:false}),W=j===0?1526:1920,H=j===0?280:480
  c.scale(dim/W,dim/H)
  let seed=j===0?902177:674551
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const {sin,cos,PI,abs}=Math,tau=PI*2
  function rect(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function dot(x,y,w,h,col,angle=0){
    c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fillStyle=col;c.fill()
  }
  function path(pts){
    c.beginPath()
    for(let k=0;k<pts.length;k+=2)c.lineTo(pts[k],pts[k+1])
  }
  function poly(p,col){path(p);c.closePath();c.fillStyle=col;c.fill()}
  function line(p,col,w=1){path(p);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
  function grad(x,y,u,v,...stops){
    const g=c.createLinearGradient(x,y,u,v)
    stops.forEach((s,k)=>g.addColorStop(k/(stops.length-1),s))
    return g
  }
  function halo(x,y,r,col){
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
    rect(x-r,y-r,2*r,2*r,g)
  }
  function collection(){
    rect(0,0,W,H,'#070819')
    const tones=[
      ['#98a4bb','#c2d4e9','#647292','#e5f2ff','#48567b'],
      ['#b79588','#edc9aa','#9d6e63','#f9ecd5','#674953'],
      ['#91b4be','#bae5e5','#527b98','#edfcff','#3a5774'],
      ['#ac9fc5','#dbc7de','#766290','#f9f1ff','#5e547f'],
      ['#b5aba4','#e4dfcd','#847a79','#fff3dc','#575065'],
      ['#8c99c6','#b8c2de','#5d719a','#e4e7fc','#394575']
    ]
    function ore(x,y,rx,ry,p){
      const points=[],n=9+Math.floor(5*rand()),phase=rand()
      for(let k=0;k<n;k++){
        const a=k*tau/n+phase,r=.74+.34*rand()
        points.push(x+rx*r*cos(a),y+ry*r*sin(a))
      }
      poly(points,p[0]);const u=x-.16*rx,v=y-.34*ry
      for(let k=0;k<n;k++){
        const a=k*2,b=(a+2)%(2*n)
        const light=(points[a]-x)/rx+.85*(points[a+1]-y)/ry
        const l=light<-.75?1:light>.72?2:0
        poly([u,v,points[a],points[a+1],points[b],points[b+1]],p[rand()<.72?l:Math.floor(rand()*5)])
        if(k%2===0)line([points[a],points[a+1],u+(points[a]-u)*.31,v+(points[a+1]-v)*.31],p[3]+'9e',1.1)
      }
      line([u-.28*rx,v,u+.18*rx,v-.18*ry,u+.52*rx,v+.06*ry],p[3],1.28)
    }
    function crystals(p){
      ore(0,10,19,7,p)
      for(let i=-2;i<=2;i++){
        c.save();c.translate(i*5.3,10);c.rotate(i*.255)
        const l=(i===0?28:16+rand()*10),w=3.05+rand()*2.1
        poly([-w,2,-w,-l+4,0,-l,w,-l+4,w,1,.4,3],p[0])
        poly([-w,-l+4,0,-l+7,0,2,-w,1],p[1])
        poly([0,2,0,-l+7,w,-l+4,w,1],p[2])
        poly([-w,-l+4,0,-l,w,-l+4,0,-l+7],p[3])
        line([-w+.8,-l+4,-w+.8,-l*.27],p[3],1.06)
        c.restore()
      }
    }
    function geode(p){
      const a=[]
      for(let i=0;i<14;i++){
        const r=rand()*.19+.81
        a.push([r*18.7*cos(i*tau/14),r*14.2*sin(i*tau/14)])
      }
      for(let j=0;j<7;j++){
        const d=1-j*.11,t=[]
        for(const [x,y] of a)t.push(x*d+.48*j,y*d-.3*j)
        poly(t,p[[2,1,3,0,1,2,4][j]])
      }
      for(let k=0;k<9;k++)dot(rand()*8-1,rand()*6-4.8,1.4,.85,p[1+k%3],rand()*2)
    }
    function veins(p){
      poly([-16,-10,8,-15,19,-7,13,11,-11,15,-19,4],p[2])
      for(let k=0;k<8;k++){
        const y=-8+k*2.44
        line([-13,y+1,-6,y+2,-1,y+1,4,y-2.3,11,y-.7,15,y-2],p[[0,1,3,0,4][k%5]],1.17+rand()*1.23)
      }
    }
    function ammonite(p){
      dot(0,0,16,16,grad(-9,-10,11,14,p[3],p[0],p[4]))
      const r=[]
      for(let i=0;i<64;i++){
        const a=i*.218,d=.5+i*.227
        r.push(1+d*cos(a),-.3+d*sin(a))
      }
      line(r,p[4],1.54)
      for(let i=0;i<19;i++){
        const a=i*.33,k=8+i*.255
        line([k*cos(a),k*sin(a),15.8*cos(a+.18),15.8*sin(a+.18)],p[2],1.15)
      }
      dot(-6,-8,4.2,1.4,'#ffffffb3',-.38)
    }
    function slab(p){
      const a=[-17,-15,10,-19,18,-11,17,14,6,18,-16,15,-19,8]
      poly(a,p[1]);line([-17,-15,-19,8,-16,15,6,18,17,14],p[2],2)
      for(let i=0;i<26;i++)dot(rand()*30-15,rand()*25-12,rand()+.4,.6,p[i%3]+'bb')
      line([-7,15,6,-13],p[4],1.62)
      for(let j=0;j<8;j++){
        const x=-6+j*1.6,y=12-j*3.26
        for(let u of [-1,1]){
          const h=(1-Math.pow((j-4)/6,2))*10
          line([x,y,x+u*h*.7+1,y-3,x+u*h+1,y-6],p[4],1.65)
        }
      }
    }
    function tower(){
      for(const s of [-1,1])line([16*s,15,6*s,-11], '#c2dbf9',2.5)
      for(let i=0;i<3;i++)line([i*3-13,14-i*8,10-i*3,6-i*8,i*3-10,6-i*8,13-i*3,14-i*8],'#9fc7e0',1.43)
      rect(-12,-13,24,3.5,'#edc493');dot(0,-14,5,5,'#f9e1af');dot(0,-14,2.7,2.7,'#583e39')
      line([-2,-18,-22,4],'#e9edf4',1.14)
      rect(-19,14,38,2.5,'#c0d6eb')
    }
    function cart(){
      poly([-20,-9,16,-9,12,8,-15,8],grad(0,-9,0,7,'#e9c58f','#905646'))
      line([-20,-9,16,-9,12,8,-15,8,-20,-9],'#e6cfba',1.6)
      for(let x of [-13,-4,5])line([x,-9,x+2,7],'#786160',1.55)
      for(let x of [-12,8]){dot(x,12,4.9,4.9,'#99acc1');dot(x,12,2.7,2.7,'#273755')}
      for(let i=0;i<5;i++)ore(-14+i*6,-9,4.6,3.9,tones[5])
      rect(-23,16,46,1.6,'#cad8f4')
    }
    function drums(){
      rect(-19,-9,38,23,'#dbe3ea');rect(-16,-12,32,25,'#6fabc8')
      dot(0,-12,16,2.2,'#e9f7fe')
      for(let i=0;i<5;i++)rect(-15,-9+i*4,30,2.3,'#244874')
      for(let i=-4;i<=4;i++)rect(i*3.38,-12,.96,25,'#b4d5e4')
      rect(-21,-16,4.6,30,'#f0decb');rect(-3,9,7,6,'#f6fbff');rect(-21,14,42,2,'#83c098')
    }
    function lathe(){
      rect(-18,-8,10,23,'#71abac');rect(12,1,6,13,'#6e9297')
      rect(-18,0,36,5,'#8bb4b8');rect(-19,-12,13,12,'#a6d4cf')
      rect(-20,-10,11,6,'#4a808a');rect(-6,-10,4,7,'#e2d5b9')
      rect(-3,1,17,1.6,'#efe0c4');rect(10,-9,8,8,'#a0bbaf')
      rect(1,-5,6,12,'#dcbd8a');dot(4,4,3,3,'#1f4352');dot(4,4,1.6,1.6,'#d5d8d4')
      rect(-22,14,45,2,'#dadce3')
    }
    const nx=31,ny=7,dx=W/nx,dy=H/ny
    const occupied=new Set(),accent=new Set([8,27,67,138,201])
    for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
      const k=y*nx+x
      if(occupied.has(k))continue
      let cols=1,rows=1
      if(y<ny-1&&rand()<.155){
        rows=2
        if(x<nx-1&&!occupied.has(k+1)&&rand()<.25)cols=2
      }
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)occupied.add(k+j*nx+i)
      const w=dx*cols-1.66,h=dy*rows-1.66,u=x*dx+.83,v=y*dy+.83
      const p=tones[rand()<.44?0:Math.floor(rand()*tones.length)]
      const blues=['#10112b','#1f2545','#242955','#343878','#424c87','#536398']
      const k2=Math.floor(rand()*4.1+abs(x-15)/15)
      const hi=accent.has(k)
      if(hi)rect(u-.14,v-.15,w+.28,h+.28,'#fbb665')
      const a=hi?2.43:0
      rect(u+a,v+a,w-2*a,h-2*a,grad(u,v,u,v+h,blues[Math.min(k2+1,5)],blues[k2],blues[Math.max(0,k2-1)]))
      c.save();c.beginPath();c.rect(u+a,v+a,w-2*a,h-2*a);c.clip()
      c.translate(u+w/2,v+h/2)
      const sy=Math.min(w/49,h/41)*(hi ? .83 : 1)
      c.scale(sy,sy)
      let kind=[0,0,1,2,3,0,0,8,10,14,0,11,11,12,0,0,0,0,0,0][Math.floor(rand()*20)]
      if(rows===2&&cols===1)kind=rand()<.31?3:0
      if(rows===2&&cols===2)kind=[1,2,3,11,12][(x+y)%5]
      if(k%87===1)kind=7
      if(k%79===19)kind=4
      if(k%83===13)kind=6
      if(k%71===24)kind=5
      dot(0,13,17.4,3.2,'#060a23a6')
      if(kind===1){c.rotate(rand()*6);ammonite(p)}
      else if(kind===11){c.rotate((rand()-.5)*1.1);geode(p)}
      else if(kind===12){c.rotate((rand()-.5)*1.2);veins(p)}
      else if(kind===2||kind===8||kind===10){c.rotate((rand()-.5)*.78);crystals(p)}
      else if(kind===3){c.scale(.9,rows===2&&cols===1?1.77:.93);slab(p)}
      else if(kind===4)tower()
      else if(kind===5)cart()
      else if(kind===6)drums()
      else if(kind===7)lathe()
      else if(kind===9||kind===14){
        for(let i=0;i<3;i++)ore(-13+12*i,rand()*6,6.8,5.3,p)
      }else{
        const ht=rows===2&&cols===1?28:7.5+rand()*8.2
        c.rotate((rand()-.5)*.87);ore(0,-.5,11+rand()*8.2,ht,p)
        if(rand()<.49)ore(-7,4,7.5,6,p)
      }
      c.restore()
    }
    halo(245,54,473,'#a6c8ff28');halo(1301,262,439,'#8ca2ff25')
  }


  function panorama(){
    // The pictured campus before the large trees grew in: two rows of
    // teaching wings, the glazed library, gold shrubs and a mirrored quay.
    const sky=grad(0,0,0,219,'#61bce3','#a2dcef','#e4f2ef','#fff3d9')
    rect(0,0,W,H,sky)
    halo(646,55,452,'#ffffff4d')
    for(const [x,y,l]of [[121,52,119],[332,98,180],[1501,39,171],[1769,78,113],[929,29,98]]){
      for(let j=0;j<18;j++)dot(x+(rand()-.5)*l,y+rand()*7,l*(.05+rand()*.22),rand()*4,'#ffffff2c')
    }
    for(let k=0;k<2;k++){
      const profile=[]
      for(let x=0;x<=W;x+=6){
        const top=151-51*Math.exp(-(((x-580)/199)**2))-41*Math.exp(-(((x-1004)/184)**2))
        const y=top+7*sin(x/77+k)+4*sin(x/32)+2.5*sin(x/19+k)+rand()*1.8+k*14
        profile.push(x,y)
      }
      poly([...profile,W,210,0,210],k?grad(0,120,0,211,'#4d9cab','#6ba997','#c5d9b3'):'#84bfcc')
      if(k===1){
        for(let n=0;n<880;n++){
          const i=Math.floor(rand()*320)*2
          dot(profile[i],profile[i+1]+2+rand()*37,rand()*3.7+.85,rand()*2.5+.5,
             ['#4f9a8a91','#346f7a66','#b0cc9280','#89bd927e'][n%4])
        }
      }
    }
    rect(0,202,W,152,grad(0,202,0,349,'#a9ca85','#80bb80','#5ead78'))
    function trees(x,y,w,h,n){
      for(let i=0;i<n;i++){
        const u=x+w*(i+rand())/n,v=y-rand()*h*.42,r=h*(.31+.26*rand())
        dot(u,v,r,r*.89,'#387d70')
        dot(u-r*.26,v-.27*r,r*.78,r*.64,i%3?'#75af68':'#94c678')
      }
    }
    function tree(x,y,h,willow=false){
      c.save();c.translate(x,y);c.scale(h/30,h/30)
      dot(5,.4,12,2.2,'#24546a4f',-.16)
      line([0,0,.2,-13,-3,-20],'#635845',1.17)
      line([0,-10,4,-20],'#817663',.8)
      for(let i=0;i<8;i++){
        const u=(rand()-.5)*11,v=-18-rand()*8
        dot(u,v,4+rand()*2,willow?6.2:4.5,['#438a65','#35806a','#5b9b65','#78b168'][i%4])
        if(willow)line([u-3,v,u-5,v+7,u-4,v+12+rand()*3],'#659d55',.87)
      }
      for(let i=0;i<13;i++)dot(rand()*13-8,-20-rand()*9,1.7+rand()*1.8,1.6,['#8fc561','#9ecf75','#729e58'][i%3])
      if(h>29){
        line([-4,0,0,-10,4,-1],'#bc9863',.91)
        line([0,-10,1,1],'#ebe3be',.66)
      }
      c.restore()
    }
    function block(x,y,w,h,floors,cols,side=1,dark=false){
      c.save();c.translate(x,y);if(side<0){c.translate(w,0);c.scale(-1,1)}
      const d=w*.19,ry=h*.102,f=(h*.873)/floors,b=(w*.894)/cols
      poly([0,-h,-d,-h+ry,-d,-.5*ry,0,0],dark?'#3b647f':'#82acbc')
      rect(0,-h,w,h,dark?'#739db2':'#f2f0dd')
      rect(-1,-h-.9,w+2,2.2,'#fff9e6')
      rect(0,-h+.084*h,w,1.7,'#c1d4d0')
      for(let j=0;j<floors;j++){
        const ay=-h*.875+j*f
        rect(w*.056,ay,w*.887,.618*f,dark?'#345580':'#466f8c')
        for(let n=0;n<cols;n++){
          const ax=w*.052+n*b
          rect(ax,ay,b*.095,.64*f,dark?'#8fb2c0':'#e5ece5')
          rect(ax+b*.11,ay+.09*f,b*.87,.27*f,rand()<.4?'#91bfd4':'#7094b4')
        }
        poly([0,ay,-d,ay+ry*(1-1.37*j/floors),-d,ay+ry*(1-1.37*j/floors)+f*.54,0,ay+.58*f],'#3e6984')
      }
      if(h>63){
        rect(.51*w,-h+.05*h,.082*w,h*.948,'#e9efe7')
        rect(.51*w,-h+.065*h,.014*w,h*.929,'#afc9ce')
        rect(.34*w,-h-5,.22*w,5,dark?'#829fb1':'#f3f0e0')
      }
      c.restore()
    }
    // Distant residential strips along the foot of the hills.
    for(let x=-8;x<W;){
      const w=29+rand()*46
      block(x,199+rand()*10,w,25+rand()*23,4,6,x>798?1:-1,rand()<.23)
      x+=w+rand()*18
    }
    trees(0,212,1920,12,191)
    const west=[[4,202,69,48],[94,208,88,58],[202,217,101,65],
                [330,231,125,84],[486,216,94,70],[1079,215,82,62],[1175,212,78,63],[1274,209,61,57]]
    west.forEach(([x,y,w,h],j)=>block(x,y,w,h,5,9,j<5?-1:1,[2,4].includes(j)))
    trees(0,222,560,12,47);trees(1048,218,238,11,27)
    poly([0,224,152,225,522,248,613,244,554,280,318,267,105,233,0,233],'#ecdfbd')
    poly([9,234,260,249,298,264,179,257,48,261,0,249],'#d6d6b2')
    poly([37,235,177,240,266,255,119,251,45,257],'#83c36d')
    for(let n=0;n<24;n++)tree(11+21*n,235+.069*n*21,9+rand()*13)
    // Main library. The horizontal courses sag around the glazed cylinder.
    const L=615,R=987,B=R-L
    rect(L-47,190,520,75,'#d3ddd6')
    rect(L-23,81,448,160,'#d4d1bd')
    rect(R+23,116,65,119,'#f2ebda')
    for(let j=0;j<5;j++)for(let i=0;i<3;i++)rect(R+34+18*i,133+j*19,5.3,14,'#608295')
    rect(R+55,124,3,110,'#b7c4c0')
    rect(R-7,66,24,177,'#f9f1dc')
    rect(R+17,66,7,175,'#acc9ce')
    rect(L+191,49,58,30,'#faf1de')
    dot(L+220,49,29,4,'#fcf7e8')
    function face(u,v){
      const f=.5+.5*sin((2*u-1)*1.122)/sin(1.122)
      const arch=f*(1-f)
      return [L+B*f,(64+9*f-37*arch)*(1-v)+v*(226+6*f+59*arch)]
    }
    const skin=[]
    for(let i=0;i<=40;i++)skin.push(...face(i/40,0))
    for(let i=40;i>=0;i--)skin.push(...face(i/40,1))
    poly(skin,grad(L,64,R,73,'#244d76','#44759b','#a7d9e8','#5993b9','#284f78'))
    c.save();path(skin);c.clip()
    poly([L-2,92,L+55,120,L+151,122,L+206,150,L+254,131,L+319,124,R+4,118,R,250,L,250],
         grad(0,117,0,240,'#365f829b','#285573','#173e5c'))
    for(let i=0;i<36;i++){
      const u=i/36,t=(i+1)/36
      for(let j=0;j<11;j++){
        const v=j/11,b=(j+1)/11
        const col=rand()<.42?'#c5ebf733':'#0c326333'
        poly([...face(u,v),...face(t,v),...face(t,b),...face(u,b)],col)
        if(j>3&&j%2===1){
          poly([...face(u,v),...face(t,v),...face(t,v+.039),...face(u,v+.039)],'#a9bfd054')
        }
      }
    }
    halo(L+168,90,152,'#fbf8e89e')
    for(let j=0;j<=11;j++){
      const row=[],light=[]
      for(let k=0;k<=36;k++){
        const a=face(k/36,j/11);row.push(...a);light.push(a[0],a[1]+1.7)
      }
      line(row,'#244973bf',j%2===0?3:1.64)
      line(light,'#bedaeb9c',.89)
    }
    for(let i=0;i<=36;i++){
      const a=face(i/36,0),b=face(i/36,1)
      line([...a,...b],i%3===0?'#1a4267':'#29577a',i%3===0?3.1:1.7)
      line([a[0]+1.28,a[1],b[0]+1.28,b[1]],'#a7d0dc',.87)
    }
    c.restore()
    for(let i=0;i<=36;i++){
      const [x,y]=face(i/36,0)
      line([x,y-5,x,y+3],'#335b7a',2.2)
    }
    rect(565,38,37,193,'#fff1d8');rect(602,40,13,192,'#afc3c6')
    rect(594,52,3.9,162,'#7da0af')
    rect(562,74,42,3.9,'#d2cebd');rect(565,78,35,1.6,'#c8b89d')
    dot(582,60,11,11,'#d9d3b7')
    dot(582,60,9.1,9.1,'#fff9de')
    line([577,57,582,60,583,53],'#776b52',1.55)
    rect(817,225,48,22,'#f5ecdc');rect(823,229,36,19,'#31516c')
    for(let k=0;k<3;k++)rect(830+9*k,231,1.5,17,'#cae1df')
    rect(814,224,55,3,'#fffee8')
    poly([0,254,191,255,368,273,462,266,552,230,739,244,922,243,1014,231,1094,263,
          1136,291,1052,313,863,323,632,319,551,307,460,276,0,277],'#ecdfc6')
    for(let j=0;j<5;j++){
      const y=247+j*5.5
      line([550-j*4,y-12,704,y,919,y+3,1007,y-7],'#d2c7ae',1.12)
    }
    for(let n=0;n<16;n++)tree(590+29*n,245+4*sin(n*.22),11+rand()*10)
    // Planted letters, drawn as clipped strokes instead of an installed font.
    function planted(strokes,x,y,w,h,lift){
      for(const a of strokes){
        const p=[]
        for(let j=0;j<a.length;j+=2)p.push(x+a[j]*w+lift*(1.-a[j+1]),y+a[j+1]*h)
        line(p,'#e4d871',2.72)
      }
    }
    poly([674,257,1004,254,1039,282,652,285],'#62a75d')
    poly([486,275,534,252,596,256,550,281],'#599e54')
    c.lineJoin='round';c.lineCap='round'
    const words=[
      [[0,0,1,0],[.49,0,.39,.26],[.13,1,.13,.26,.87,.26,.87,1],[.13,.59,.87,.59],[.13,.96,.87,.96]],
      [[.19,0,0,.35],[.13,.14,.94,.14],[.2,.7,.2,.4,.89,.4],[0,.7,1,.7],[.59,.14,.59,1]],
      [[0,.089,.42,.089],[.19,.089,0,.53],[.13,.46,.36,.46,.36,.88,.13,.88,.13,.46],[.67,0,.75,.12],[.42,1,.55,.61,.55,.24,1,.24]],
      [[.04,.31,.96,.31],[.49,0,.46,.42,.3,.74,0,1],[.5,.34,.69,.76,1,1]]
    ]
    words.forEach((p,k)=>planted(p,707+k*80,262-k*.57,32,17,6-k*3.8))
    for(let i=0;i<4;i++){
      const x=511+i*14.35
      planted(i===0?[[.05,.18,.54,0,.54,1],[.14,1,.9,1]]:i===2?[[.16,0,.84,0,1,.18,1,.84,.86,1,.15,1,0,.84,0,.18,.16,0]]:[[0,0,1,0,1,.85,.82,1,.18,1],[1,.44,0,.44,0,0]],x,258.5+i*1.16,9.2,12.1,8.6)
    }
    for(let i=0;i<5;i++){
      const x=624+104*i,y=302-4*abs(i-2)
      poly([x-21,y+3,x-13,y-7,x+12,y-7,x+22,y+3],'#6da566')
      tree(x,y,18+rand()*7,true)
    }
    c.lineCap='butt'
    const bank=[0,252,66,250,118,253,214,253,318,260,441,264,472,282,544,300,
      655,316,802,320,952,317,1058,306,1113,294,1148,255,1267,251,1244,384,1154,480,0,480]
    poly(bank,grad(0,254,0,480,'#71b4c1','#78c8dd','#459dcb','#3381b3'))
    c.save();path(bank);c.clip()
    // Only the original vector landscape is reflected, never an external asset.
    const surface=document.createElement('canvas')
    surface.height=surface.width=dim
    surface.getContext('2d').drawImage(el,0,0)
    for(const [a,b,r] of [[0,475,253],[475,555,284],[555,1080,313],[1080,1267,263]]){
      for(let y=r;y<H;y+=3.3){
        const top=(r-12-(y-r)*1.095)
        if(top<1)break
        c.globalAlpha=.52-(y-r)*.00135
        const move=rand()*3.1-1.5
        c.drawImage(surface,a*dim/W,top*dim/H,(b-a)*dim/W,3.4*dim/H,a+move,y,b-a,3.55)
      }
    }
    c.globalAlpha=1
    for(let i=0;i<406;i++){
      const x=rand()*1230,y=252+rand()*228
      rect(x,y,rand()*24+2,.55+rand()*.74,i%5?'#b5edfa50':'#27669933')
    }
    c.restore()
    line(bank.slice(0,30),'#c2ddce',3.7)
    line(bank.slice(0,30).map((v,i)=>i%2?v+2.54:v),'#497e86',1.9)
    // Canal bridge, rails, small weeping willows.
    rect(1111,265,167,12,'#a8ac9c')
    for(let i=0;i<4;i++){
      const x=1113+42*i
      poly([x,274,x+9,274,x+5,289,x+2,289],'#a6b4a5')
      rect(x+7,272,35,4,'#618391')
    }
    line([1110,263,1279,263],'#fff9e2',3.6)
    for(let x=1110;x<1277;x+=10)rect(x,253,1.72,11,'#f7f2df')
    line([1110,254,1279,254],'#d7e3da',1.8)
    poly([1276,234,1920,235,1920,H,900,H,1020,431,1102,397,1190,363],'#83bf75')
    poly([1267,248,1284,245,1228,386,1920,328,1920,H,1055,H,1160,416],'#e2dcc5')
    poly([773,480,916,416,1022,419,971,480],'#cf876e')
    for(let i=0;i<9;i++){
      const x=783+i*16,y=477-i*7
      line([x,y,x,y-9],'#ffe3b9',1.66)
    }
    line([779,467,912,409,1024,415],'#ffd7bd',1.04)
    for(let i=0;i<11;i++){
      const u=i/11
      line([791+162*u,480,924+101*u,416],'#99564b81',1.18)
    }
    for(let i=0;i<6;i++)line([781+i*19,480-i*10,960+i*9,480-i*10],'#ffd4ac8b',1.2)
    for(let i=0;i<13;i++){
      const u=(i+rand()*.53)/13
      tree(1011+222*u,433-120*u+rand()*15,43-16*u+rand()*9,i%2===0)
    }

    function lamp(x,y,h){
      line([x,y,x,y-h], '#586a6e',1.42)
      line([x-.13*h,y-h+3,x,y-h,x+.13*h,y-h+3],'#637d87',1.65)
      dot(x-.13*h,y-h+3,2.65,1.66,'#f5eacb')
      dot(x+.13*h,y-h+3,2.65,1.66,'#f5eacb')
      line([x,y,x+h*.59,y+7],'#58777570',1.47)
    }
    for(let i=0;i<4;i++)lamp(1076+i*55,438-40*i,37-i*4)
    // Closer teaching block, rising glazed stair and deeply recessed lobby.
    for(let i=3;i>=0;i--){
      const k=1-i*.16
      block(1592+i*84,382-36*i,115*k,197*k,5,8,1,i%2===0)
      for(let j=0;j<4;j++)tree(1624+i*84+j*19,388-34*i,43-i*5)
    }
    rect(1281,157,270,210,'#b1cbd1')
    rect(1349,150,223,195,'#37617d')
    rect(1372,130,74,19,'#a5c2c9')
    rect(1409,138,160,27,'#d6ded5')
    rect(1473,120,49,38,'#fcf2dc')
    rect(1476,128,43,15,'#577d93')
    for(let k=0;k<3;k++)rect(1480+k*18,107,1.5,13,'#a0bdc7')
    rect(1538,139,54,209,'#eff0e5')
    for(let i=0;i<8;i++)rect(1543,147+i*4,44,2.45,'#56768b')
    rect(1544,185,43,139,grad(1542,155,1590,166,'#5d8ba4','#335571','#7199b5'))
    for(let i=0;i<6;i++)rect(1543,194+22*i,44,1.4,'#abbfc9')
    rect(1283,164,246,19,'#f6ead7')
    rect(1255,145,50,226,'#fff4da')
    rect(1305,144,12,227,'#a7c2c9')
    rect(1310,111,43,260,'#bae2e9')
    rect(1313,150,38,219,'#5c8ba5')
    for(let i=0;i<8;i++){
      const y=146+i*29
      poly([1313,y+3,1349,y+17,1349,y+21,1313,y+6],'#bad2d6')
      rect(1310,y,43,4,'#d1e3e4')
    }
    for(let x of [1311,1318,1330,1342,1351])rect(x,111,2.07,258,'#537a90')
    rect(1310,110,44,2.53,'#446c80')
    rect(1311,118,42,1.34,'#9bb0bd')
    rect(1351,183,44,165,'#325a70')
    for(let i=0;i<7;i++){
      const y=194+i*22
      rect(1355,y,39,14,'#6e95ad')
      rect(1368,y,1.7,14,'#bbe4e9')
      rect(1380,y,1.7,14,'#b1d9df')
    }
    rect(1394,159,141,140,'#fef2db')
    rect(1395,299,190,9,'#4c6976')
    for(let k=0;k<7;k++){
      const x=1415+k*14+(k>3?20:0)
      for(let j=0;j<3;j++){
        const y=179+j*39
        rect(x,y,11,30,'#385c74')
        rect(x+1.3,y+.8,8.5,15.7,'#779eb6')
        rect(x+4.25,y,1.37,30,'#adbdc2')
      }
    }
    rect(1395,308,139,39,'#527280')
    for(let i=0;i<6;i++)rect(1403+i*19,312,14,35,'#749db1')
    rect(1449,312,64,35,'#35536a')
    rect(1444,309,78,4,'#eae8d9')
    rect(1453,317,2.5,38,'#e9ebdc')
    rect(1508,317,2.5,38,'#e9ebdc')
    for(let n=0;n<3;n++)rect(1442-n*5,350+n*4,84+n*10,3,'#b5bdb9')
    poly([1267,377,1397,361,1538,361,1589,386,1920,258,1920,480,1116,480],'#c5d6bd')
    poly([1147,444,1282,366,1483,363,1531,383,1919,282,1919,303,1516,409,1283,399,1167,460],'#f1e5ce')
    for(let i=0;i<12;i++){
      const x=1275+i*30,y=392+7*sin(i*.7)
      if(i!==6&&i!==7)tree(x,y,34+rand()*23)
    }
    for(let j=0;j<14;j++){
      const t=j/14
      tree(1550+365*t,416-112*t,60-39*t)
    }
    for(let j=0;j<36;j++){
      const x=939+29*j
      line([x,H,x+76,406],'#93a9907e',1.18)
    }
    for(let p=0;p<4;p++){
      const x=1240+p*123,y=443-p*7
      poly([x,y,x+82,y,x+64,y+17,x-20,y+17],'#49956a')
      rect(x,y,81,3.4,'#a4c86b')
      rect(x+12,y+3,37,3.8,'#b57a54')
      tree(x+42,y+14,39+rand()*11)
    }
    poly([1541,480,1920,328,1920,375,1713,480],'#aababb')
    line([1665,477,1920,361],'#ecf0d7',2.6)
    for(let j=0;j<6;j++){
      const u=j/6
      line([1620+320*u,479-138*u,1645+317*u,468-138*u],'#eff3df',2.5)
      lamp(1580+338*u,451-134*u,51-27*u)
    }
    trees(1193,479,345,15,41)
    trees(1670,480,255,29,30)
    for(let u of [1045,1093,1156,1750,1821,1884])tree(u,473,43+rand()*22)
    // A quiet blue cast ties the warm limestone to the backlit glass.
    rect(0,0,W,H,'#95e0f315')
  }
  if(j===0)collection()
  else panorama()
  return el
}
