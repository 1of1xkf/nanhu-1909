// Original on-stage projection and guidance graphics, drawn at load time.
// No school logos, private data, actual event text or images from the reference photographs.
export function hallArt(j,g,h,rect,dot,line,label){
 const w=960
 function linework(x,y,k,ink){
   g.save();g.translate(x,y);g.scale(k,k)
   const outline=(points,l=2)=>line(points,ink,l)
   function wire(x,y,a,b,l=2){outline([[x,y],[a,y],[a,b],[x,b],[x,y]],l)}
   function windowBank(x,y,cols,rows,dx,dy){
     for(let a=0;a<cols;a++)for(let b=0;b<rows;b++)wire(x+dx*a,y+dy*b,x+dx*a+dx*.52,y+dy*b+dy*.49,1.4)
   }
   // Library colonnade, portico and the low arc of the bridge over the lake.
   outline([[-433,0],[-375,-3],[-348,-13],[-267,-13],[-238,-6],[-199,-6],[-171,-13],[-112,-13],[-82,-8],[-28,-8]])
   outline([[13,-8],[62,-8],[90,-15],[175,-15],[203,-7],[244,-7],[269,-14],[367,-14],[395,-4],[434,-4]])
   for(let a=-1;a<=1;a+=2){
      g.save();g.scale(a,1)
      outline([[21,-12],[21,-117],[116,-117],[116,-99],[155,-99],[155,-21],[183,-21]])
      outline([[27,-113],[113,-113],[113,-95],[151,-95]])
      for(let i=0;i<9;i++){
        const u=31+i*9
        outline([[u,-25],[u,-105],[u+3,-105],[u+3,-24]],1.6)
      }
      windowBank(119,-90,3,5,10,12)
      outline([[160,-31],[160,-54],[180,-54],[180,-62],[254,-62],[254,-27]])
      windowBank(186,-56,7,3,9,10)
      outline([[270,-21],[270,-60],[289,-61],[289,-79],[348,-79],[348,-65],[381,-64],[381,-26]])
      outline([[278,-57],[296,-57],[296,-75],[343,-75],[343,-54],[374,-54]],2)
      windowBank(303,-69,4,4,9,10)
      windowBank(351,-49,3,2,8,10)
      for(let n=0;n<7;n++){
         const x=388+n*7,top=-26-(n%3)*7
         outline([[x,-18],[x+4,top],[x+8,-18]],1.6)
      }
      g.restore()
   }
   wire(-154,-24,154,-20);wire(-25,-119,25,-113)
   for(let a=-2;a<3;a++)outline([[a*8,-111],[a*8,-26]],1.4)
   for(let n=0;n<3;n++){
     const points=[]
     for(let t=-15;t<=15;t++)points.push([t*14,15+n*6-20*Math.cos(t/9)])
     outline(points,2)
   }
   for(let n=0;n<5;n++){
     const yy=33+n*6
     for(let s=0;s<3;s++){
       let from=-345+s*243+11*(n%3)
       outline([[from,yy],[from+178-12*n,yy]],1.37)
     }
   }
   g.restore()
 }
 function background(red,gold){
   const grad=g.createRadialGradient(550,230,40,462,216,796)
   grad.addColorStop(0,red);grad.addColorStop(.8,gold);grad.addColorStop(1,'#8c121d')
   rect(0,0,w,h,grad)
   for(let n=0;n<16;n++){
     const p=[]
     for(let i=-4;i<48;i++){
       const x=24*i
       p.push([x,h-63+63*Math.sin((x+n*6)*.0057-.89)+n*4])
     }
     line(p,'#ffb03b2a',1.6)
   }
 }
 if(j===0){
    background('#ed3c30','#bd101f')
    const gold='#ffe7ae'
    label('中 国 矿 业 大 学',480,119,36,gold,'center',610)
    const glow=g.createLinearGradient(0,197,0,294)
    glow.addColorStop(0,'#fff5cf');glow.addColorStop(1,'#ffc777')
    label('镜 湖 大 讲 堂',480,245,84,glow,'center',760)
    for(let x of [288,598])rect(x,351,74,2,'#ffd99d')
    label('南 湖 校 区',480,352,30,gold,'center',540)
    linework(480,h-74,1.023,'#ffdda2')
 }else if(j===1){
    const dark='#163f46',orange='#ac5230'
    rect(0,0,w,h,'#fff9ed');rect(0,0,327,h,dark)
    label('镜湖大讲堂',32,80,46,'#fff4cf','left')
    label('首层平面示意',36,144,30,'#fff4cf','left',460)
    rect(35,189,251,2,'#c2c5a2')
    for(const [i,name]of ['弧窗门廊','报告厅入口','阶梯观众席','木舞台'].entries()){
       const y=244+i*52
       label(String(i+1).padStart(2,'0'),37,y,25,'#e7b973','left',650)
       label(name,93,y,27,'#f3f7f3','left',510)
    }
    label('依据漫游模型绘制',34,h-52,24,'#d8e1d6','left',440)
    // Plan in the same local frame as the geometry. Stage up, lobby right.
    line([[370,549],[370,126],[422,49],[688,49],[740,126],[740,139]],dark,6)
    line([[740,191],[740,549],[370,549]],dark,6)
    line([[740,78],[798,78],[820,168],[825,268]],dark,4)
    line([[825,313],[815,377],[741,377]],dark,4)
    line([[381,126],[430,59],[680,59],[728,126],[728,136],[381,136]],'#dfc5a2',2,true)
    rect(492,62,136,7,orange)
    for(let x=0;x<3;x++){
      const l=[391,476,667][x],k=[5,14,5][x]
      rect(l,186,k*11,13,orange)
      for(let row=0;row<13;row++)
        for(let i=0;i<k;i++)rect(l+i*11,223+row*22,8,15,'#7b9e98')
    }
    line([[891,290],[779,290],[779,162],[652,162]],orange,5)
    line([[662,150],[643,162],[662,174]],orange,4,true)
    label('入口',877,335,22,orange)
    for(const [i,[x,y]]of [[780,237],[741,163],[555,346],[555,106]].entries()){
      dot(x,y,23,23,dark);label('0'+(i+1),x,y+1,21,'#fff8dc')
    }
    label('南湖校区',844,566,25,dark,'center',590)
 }else if(j===2){
    const grad=g.createLinearGradient(0,0,0,h)
    grad.addColorStop(0,'#fff7e4');grad.addColorStop(.43,'#ffd98b');grad.addColorStop(.85,'#dc3421');grad.addColorStop(1,'#a60e19')
    rect(0,0,w,h,grad);linework(480,h-186,1.075,'#ffdeb2')
    label('中国矿业大学',480,334,73,'#882c22','center',650)
    rect(274,448,412,4,'#b34829')
    label('镜 湖 大 讲 堂',480,586,89,'#92181c','center',730)
    label('南 湖 校 区',480,748,49,'#b42319','center',520)
 }else{
    rect(0,0,w,h,'#fff5e1')
    label('中 国 矿 业 大 学',104,95,38,'#882020','left')
    rect(95,147,770,4,'#c64129')
    label('镜湖大讲堂',480,248,72,'#1d2b39')
    label('南湖校园漫游',480,332,37,'#38475b','center',500)
    for(let i=0;i<3;i++){
       label(['镜湖与映月台','教学与科研','学生生活'][i],101,430+240*i,42,'#6b3229','left',600)
       for(let k=0;k<3;k++){
         for(let t=0;t<(k===2?12:21);t++){
           const a=t*36+102,b=467+i*240+k*43
           rect(a,b,26,7,'#646769');rect(a,b+11,17+(t%4)*3,6,'#63666b')
         }
       }
    }
    rect(95,h-126,770,3,'#c64129');label('NANHU   /   CUMT',95,h-76,28,'#6a3639','left',600)
    label('01',858,h-76,29,'#6a3639','right',620)
 }
}


export function lesson(j,g,rect,dot,line,label){
 const c=j===1?['#104960','#086675','#d26938','#345da7']:['#8a2431','#ad3933','#b77c28','#367577']
 const ink='#233743',bg='#fffefa'
 rect(0,0,960,540,bg)
 rect(0,0,960,89,c[0]);rect(0,530,960,10,c[0])
 label(j===1?'对称三相交流电压':'等高线与地形剖面',43,44,42,bg,'left',720)
 label(j===1?'电 路':'地 形 学',921,44,24,bg,'right',510)
 const w=Math.PI*2
 if(j===1){
   line([[59,290],[610,290]],'#83929a',3)
   line([[65,154],[65,427]],'#83929a',3)
   for(let n=0;n<=6;n++)rect(64+89*n,290,2,7,ink)
   for(let i=0;i<3;i++){
     const pts=[]
     for(let n=0;n<=96;n++)pts.push([65+n*534/96,290-113*Math.sin(w*(n/96-i/3))])
     line(pts,c[i+1],5)
     rect(95+147*i,128,39,6,c[i+1])
     label('u'+['A','B','C'][i],165+147*i,129,25,c[i+1])
   }
   label('0',46,311,23,ink)
   label('π',327,315,24,ink);label('2π',604,315,23,ink)
   for(let i=0;i<3;i++){
     const angle=w*i/3
     const x=791+104*Math.cos(angle),y=275+104*Math.sin(angle)
     const a=t=>[x-23*Math.cos(angle+t),y-23*Math.sin(angle+t)]
     line([[791,275],[x,y]],c[i+1],6)
     line([a(-.49),[x,y],a(.49)],c[i+1],0,true)
     label('ABC'[i],791+131*Math.cos(angle),275+131*Math.sin(angle),30,c[i+1])
   }
   label('相位依次相差 120°',480,479,32,c[0])
 }else{
   const from=238,to=711
   for(let i=0;i<6;i++){
     const pts=[],d=168-i*24
     for(let n=0;n<=72;n++){
       const a=n*w/72,r=d*(1+.08*Math.sin(a*3)+.052*Math.sin(a*5))
       pts.push([from+1.13*r*Math.cos(a),278+r*.85*Math.sin(a)])
     }
     line(pts,['#f0e4c9','#ead296','#e7b674','#d59456','#c86c4d','#c34f31'][i],2,true)
     line(pts,c[1],3)
   }
   line([[40,278],[430,278]],ink,4)
   label('A',43,255,28,ink);label('B',433,255,28,ink)
   for(let i=0;i<6;i++){
     const y=396-i*45
     rect(522,y,392,2,'#d9cdbb')
     label(''+(10+i*10),501,y,22,ink,'right',500)
   }
   let positions=[]
   for(let i=-7;i<=7;i++)positions.push([to+i*27,155+Math.max(0,Math.abs(i)-1.45)*44])
   line(positions,c[1],6)
   label('A',525,427,27,ink);label('B',898,427,27,ink)
   label('等高线',235,477,31,c[0]);label('A – B 剖面示意',710,477,31,c[0])
 }
}

