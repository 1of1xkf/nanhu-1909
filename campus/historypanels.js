// Additional small exhibits. Physical panel 1.65 : 1; atlas slice 1 : 1.
// All vignettes, scenery and figures are drawn in place. No photo textures.
export function historyPanels(j,dim){
 const el=document.createElement('canvas')
 el.width=el.height=dim
 const c=el.getContext('2d'), W=1320,H=800,n=Math.max(0,Math.min(5,j|0)),pi=Math.PI
 c.scale(dim/W,dim/H)
 let state=(30271+n*3951)>>>0
 const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 const many=(k,f)=>{for(let i=0;i<k;i++)f(i)}
 const group=f=>{c.save();f();c.restore()}
 const place=(x,y,w,h,f)=>group(()=>{c.translate(x,y);c.scale(w,h);f()})
 const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 const edge=(x,y,w,h,col,l=2)=>{c.lineWidth=l;c.strokeStyle=col;c.strokeRect(x,y,w,h)}
 const dot=(x,y,rx,ry,col,a=0)=>{c.beginPath();c.ellipse(x,y,rx,ry,a,0,2*pi);c.fillStyle=col;c.fill()}
 const ring=(x,y,r,col,l=2)=>{c.beginPath();c.arc(x,y,r,0,2*pi);c.strokeStyle=col;c.lineWidth=l;c.stroke()}
 function paint(col,line,w){
   if(col){c.fillStyle=col;c.fill()}
   if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke()}
 }
 function poly(a,fill,line,w=1.5){
   c.beginPath();c.moveTo(a[0],a[1])
   for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1])
   if(fill)c.closePath()
   paint(fill,line,w)
 }
 const stroke=(a,col,w=1.5)=>poly(a,null,col,w)
 const seg=(x,y,u,v,col,w=1.5)=>stroke([x,y,u,v],col,w)
 function path(d,fill,line,w=1.5){
   const p=new Path2D(d)
   if(fill){c.fillStyle=fill;c.fill(p)}
   if(line){c.strokeStyle=line;c.lineWidth=w;c.stroke(p)}
 }
 function wash(x,y,x2,y2,...colors){
    const g=c.createLinearGradient(x,y,x2,y2)
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
    return g
 }
 const grad=(y,yy,...cols)=>wash(0,y,0,yy,...cols)
 const shade=(x,xx,...cols)=>wash(x,0,xx,0,...cols)
 const serif='"Songti SC","SimSun","Noto Serif CJK SC",serif'
 const sans='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif'
 const roman='Georgia,"Times New Roman",serif'
 function text(s,x,y,z,color,weight=500,face=sans,align='left',limit=1250){
   c.font=weight+' '+z+'px '+face;c.textAlign=align;c.textBaseline='alphabetic';c.fillStyle=color;c.fillText(s,x,y,limit)
 }
 const title=(s,x,y,sz,ink,max=820)=>text(s,x,y,sz,ink,700,serif,'left',max)
 const mid=(s,x,y,sz,ink,face=sans,w=500,lim=510)=>text(s,x,y,sz,ink,w,face,'center',lim)
 function clip(x,y,w,h,f){
   group(()=>{c.beginPath();c.rect(x,y,w,h);c.clip();f()})
 }
 function speck(w,h,count,a=.18){
   group(()=>{
    c.globalAlpha=a
    many(count,()=>box(rnd()*w,rnd()*h,.8+1.8*rnd(),.4+rnd()*1.6,rnd()<.5?'#160f09':'#fff7e4'))
   })
 }
 // Analog print shapes use the same nominal camera, then a matte and edge exposure.
 function photo(x,y,w,h,f,paper,dt=0,mono=false){
   if(paper){
    box(x+1,y+4,w+7,h+5,'#1f171437');box(x-4,y-4,w+8,h+8,paper)
   }
   group(()=>{
    c.translate(x+w/2,y+h/2);c.rotate(dt);c.translate(-w/2,-h/2)
    clip(0,0,w,h,()=>{
      place(0,0,w/400,h/230,()=>{
       f()
       const v=c.createRadialGradient(207,95,45,194,117,247)
       v.addColorStop(0,'#fffde900');v.addColorStop(.72,'#10141902');v.addColorStop(1,'#15121165')
       box(0,0,400,230,v)
       if(mono){
          many(16,()=>box(rnd()*400,rnd()*230,.3,20+rnd()*135,'#ffefdc2a'))
          speck(400,230,3700,.18)
       }else speck(400,230,1050,.11)
      })
    })
    edge(0,0,w,h,mono?'#46362370':'#38281866',1.3)
   })
 }
 const soot='#342e27',plumb='#4a4338',ch='#cfbc96',ivory='#f6ecd6'
 function bush(x,y,w,h,lo,hi,n=31){
   dot(x,y,w*.72,h*.68,lo)
   many(n,i=>{
     const t=rnd()*2*pi,r=.4+.61*rnd(),q=w*(.086+.14*rnd())
     dot(x+w*r*Math.cos(t),y+h*r*Math.sin(t),q,q*(.65+rnd()),i>n*.64&&Math.sin(t)<.19?hi:lo,t)
   })
 }
 function tree(x,y,h,lo=soot,hi=plumb,w=.235){
    seg(x,y,x-1.3,y-h*.76,lo,h*.025)
    for(let s of [-1,1])seg(x,y-h*.23,x+s*w*h*.62,y-h*.65,lo,h*.011)
    bush(x,y-h*.63,w*h,h*.33,lo,hi)
 }
 function leafy(x,y,h,w=h*.22){
    tree(x,y,h,'#273323','#516337',w/h)
    bush(x-w*.24,y-h*.75,w*.74,h*.24,'#556534','#859340',25)
 }
 function pane(x,y,w,h,frame,glass,n=2,m=2){
   box(x-1,y-1,w+2,h+2,frame);box(x,y,w,h,glass)
   for(let i=1;i<n;i++)box(x+w*i/n-.5,y,.95,h,frame)
   for(let i=1;i<m;i++)box(x,y+h*i/m-.5,w,.8,frame)
 }
 function vintage(){
   box(0,0,400,230,grad(0,170,'#b5ac99','#f4e8ce','#e1cba8'))
   many(42,()=>box(rnd()*400,rnd()*78,rnd()*54,.6,'#fffabc50'))
   box(0,162,400,68,grad(165,230,'#b69d74','#d4c49f'))
   many(220,()=>box(rnd()*400,162+rnd()*68,rnd()*23,.9,'#2f231338'))
   many(13,i=>tree(i*33,165,38+rnd()*42,'#7e735b','#978769'))
 }
 function eaves(x,y,w,h,roof,shine){
   place(x,y,w/300,h/44,()=>{
    path('M-5 0 Q150 11 305 0 L346 37 Q306 47 150 47 Q-32 45 -46 37Z',roof)
    many(50,i=>{
      const t=i/49,u=2*(t-.5)
      seg(t*300,3+(1-u*u)*3,-41+t*382,39+6*(1-u*u),shine,1.55)
    })
    path('M-7 -3 Q150 6 307 -3 M-44 37 Q150 52 344 37',null,roof,4)
    path('M-6 -5 Q150 4 306 -5 M-44 38 Q150 52 344 38',null,shine,1.5)
    for(let x of [-4,304])dot(x,-5,2.7,5,roof)
   })
 }
 function sixSites(k){
   vintage()
   if(k===0){
     box(4,104,392,81,'#7a6956');box(2,100,396,10,'#4f4238')
     many(8,i=>pane(20+48*i,123,25,43,ch,soot,3,5))
     box(115,42,168,151,'#75624f');box(106,40,183,12,'#554335')
     path('M166 42 A33 30 0 0 1 232 42 Z','#a79170',soot,1.5)
     path('M154 191 L154 124 A44 44 0 0 1 242 124 L242 191Z','#26231f','#baa27f',9)
     many(12,i=>seg(158+i*7.3,114-Math.sin(i/11*pi)*20,158+i*7.3,191,'#5f5542',1.2))
     for(let x of [113,248]){
       box(x,65,34,128,'#695643');many(8,i=>box(x,70+i*15,33,2,'#a38b6e'))
       box(x-4,53,43,10,ch);box(x-3,177,41,14,'#5e4839')
     }
     many(3,i=>box(151-i*6,191+i*4,95+i*12,3,'#896e50'))
     box(156,56,82,14,'#453829')
     for(let x of [12,45,87,298,360,386])tree(x,206,180+rnd()*64,soot,plumb,.30)
     many(14,i=>bush(i<7?i*21:264+(i-7)*22,212,26,14,soot,'#63593e'))
   }else if(k===1){
     box(16,68,368,122,'#756b58');box(13,61,373,9,'#4a4336')
     for(let side of [0,1]){
       let x=28+side*242
       box(x,91,101,11,plumb);box(x,78,101,7,ch)
       many(3,i=>pane(x+i*33,114,28,50,'#a89679','#2d2a26',3,4))
       for(let q of [0,92])box(x+q-2,87,10,96,'#ab9672')
     }
     box(129,39,142,151,ch)
     path('M128 42 L145 42 L160 28 L172 25 Q200 -1 228 25 L240 28 L255 42 L272 42 L272 51 L128 51Z',ch,plumb,3)
     ring(200,40,10,plumb,3)
     many(2,i=>{
       const x=131+i*115
       box(x,46,23,135,'#b49b79');many(10,m=>box(x-1,53+12*m,25,4,'#e3cca2'))
       box(x-4,53,31,9,plumb);box(x-5,166,32,19,'#867254')
     })
     path('M169 189 L169 113 A31 33 0 0 1 231 113 L231 189Z','#2d271f',ivory,7)
     box(156,63,88,6,'#54452e');box(158,68,85,3,ivory)
     tree(37,209,190);tree(355,199,230,soot,plumb,.33)
     for(let x=66;x<=334;x+=38)bush(x,202,27,12,plumb,'#837554')
   }else if(k===2){
     box(0,86,400,93,'#746757');box(0,91,400,5,ch)
     many(11,i=>pane(3+36*i,106,30,55,'#9c876f',soot,5,4))
     box(102,65,196,121,'#695844');box(102,70,196,6,'#d4c4a3')
     path('M141 74 Q200 -1 259 74 L259 84 L141 84Z','#978661',plumb,2)
     ring(200,56,10,soot,4)
     box(162,96,76,90,soot);box(172,103,56,83,'#423b30')
     for(let x of [102,272]){
       box(x,32,26,158,'#4a433b');box(x+3,34,6,152,'#7d6f59')
       for(let y of [33,46,66,102,165,182])box(x-5,y,36,6,'#594b3a')
       poly([x-3,34,x+12,14,x+28,34],plumb)
       seg(x+12,9,x+12,17,'#514134',3)
     }
     for(let x of [15,379])place(x,195,x<80?1:-1,1,()=>{
       path('M0 0 Q8 -107 -30 -178 M0 -41 Q25 -150 98 -156 M21 -105 Q31 -132 14 -182',null,soot,4)
       many(19,i=>seg(17+i*3,-98-i*2,6+i*(1+rnd()*5),-120-i*2-rnd()*60,soot,.8))
     })
     many(4,i=>box(148-i*6,183+i*5,105+12*i,4,plumb))
   }else if(k===3){
     box(34,80,332,111,'#453528')
     many(7,i=>pane(48+i*45,104,32,70,'#69543c','#2b271f',5,8))
     box(31,77,335,28,'#2d231b')
     for(let x of [45,137,254,346])box(x,95,9,94,'#594632')
     eaves(51,33,295,57,'#4b3f32','#a49370')
     many(4,i=>box(138-11*i,185+5*i,117+22*i,4,'#7d674f'))
     tree(-8,205,204,soot,plumb,.33);tree(419,208,242,soot,plumb,.34)
     many(7,i=>bush(i<4?i*32:328+(i-4)*34,210,30,16,plumb,'#877555'))
   }else if(k===4){
     // Remaining masonry arch in the hillside at Chenggu.
     many(29,i=>tree(i*14,142,72+rnd()*83,plumb,'#716347',.37))
     poly([0,194,0,100,135,109,290,86,400,101,400,217],'#78634a')
     poly([111,205,111,87,304,61,304,202],'#a18c6a')
     clip(113,87,189,113,()=>many(14,i=>many(12,k=>{
        const x=92+k*22+(i%2)*11,y=94+9*i-.10*(x-110)
        stroke([x,y,x+21,y-2.3,x+21,y+7],'#674f394b',.85)
     })))
     path('M166 214 L166 143 Q169 118 201 117 Q233 114 235 145 L235 214Z','#352921','#dbc29a',4)
     many(9,i=>seg(170+i*7.4,139-14*Math.sin(i/8*pi),170+i*7.4,212,'#635039',1.5))
     for(let x of [124,287]){box(x,x<200?40:26,12,61,'#917554');box(x,x<200?46:31,3,43,'#dbc9a8')}
     seg(111,87,304,61,plumb,6)
     seg(174,107,236,99,plumb,11)
     for(let x of [30,89,353,383])tree(x,225,118+rnd()*61,soot,plumb,.29)
   }else{
     box(28,70,340,107,ivory);box(16,68,368,14,plumb)
     many(7,i=>pane(41+49*i,98,28,42,'#93836a',soot,4,5))
     box(176,102,48,76,plumb)
     many(4,i=>box(2+i*95,62,89,4,soot))
     for(let s of [-1,1]){
        poly([200+s*51,157,200+s*300,220,200+s*300,300,200+s*54,174],soot)
        tree(200+s*168,200,196)
        many(5,i=>{
           let x=200+s*(47+i*i*5.7),y=156+4.1*i*i
           box(x-5,y-44-i*4,10+2*i,57+i*4,soot);box(x-7,y-46-i*4,14+2*i,7,ch)
        })
        for(let d of [0,21])seg(200+s*51,120+d,200+s*165,164+d,soot,4)
     }
     poly([158,164,242,164,309,230,90,230],'#ac9679')
     many(8,i=>seg(153-i*9,166+i*9,247+i*9,166+i*9,'#55483655'))
   }
 }
 function early(){
   box(0,0,W,H,grad(0,H,'#eee6d2','#f7efdd','#dfd1b4'))
   title('西迁前后',56,82,49,'#603e2b')
   text('办学旧址',304,80,29,'#6a4b32')
   text('风雨沧桑',1258,78,29,'#68412a',600,serif,'right')
   seg(57,107,1263,107,'#83502e',2)
   const refs=[['1909','河南焦作　路矿学堂'],['1921','河南焦作　福中矿务大学'],['1937','陕西西安　东厅门'],['1938','甘肃天水　水月寺'],['1938','陕西城固　古路坝'],['1948','江苏苏州　平江路']]
   refs.forEach(([date,where],i)=>{
     const x=59+(i%3)*409,y=137+318*Math.floor(i/3)
     photo(x,y,381,235,()=>sixSites(i),ivory,(rnd()-.5)*.011,true)
     text(date,x+6,y+278,29,'#7d3d26',500,roman)
     seg(x+79,y+256,x+79,y+280,'#9f805c')
     text(where,x+96,y+277,23,'#533925',500,serif,'left',281)
   })
   seg(58,764,1261,764,'#9c815b')
 }
 function crossed(ink){
   for(let f of [-1,1])place(0,0,f,1,()=>{
     c.rotate(-.7854)
     path('M-5 -61 L5 -61 L4 45 L6 82 Q0 87 -6 82 L-4 45Z',ink)
     if(f<0)poly([-26,-74,26,-74,26,-57,-26,-57],ink)
     else path('M-35 -51 Q-26 -72 -5 -73 L24 -73 L27 -56 L3 -56 Q-10 -62 -35 -51 Z',ink)
   })
 }
 function rail(col){
   path('M-24 -75 Q-22 -79 0 -79 Q22 -79 24 -75 L24 -52 Q24 -48 13 -44 Q8 -41 8 -34 L8 32 Q8 43 16 46 L60 60 L60 68 L-60 68 L-60 60 L-16 46 Q-8 43 -8 32 L-8 -34 Q-8 -41 -15 -44 Q-24 -48 -24 -52Z',col)
 }
 function star(x,y,r,col){
   const a=[]
   many(10,i=>{let t=i*pi/5,q=i%2?r*.5:r;a.push(x+q*Math.sin(t),y-q*Math.cos(t))})
   poly(a,col)
 }
 function badge(x,y,r,k){
   place(x,y,r/150,r/150,()=>{
     c.rotate(k===0?-.1:.083)
     const col=k===0?'#494136':'#8b3722'
     dot(4,5,151,151,'#56381923')
     dot(0,0,149,149,'#f4e4c7')
     ring(0,0,148,col,3)
     ring(0,0,140,col,1)
     dot(0,0,134,134,k===0?'#b5c1c0':'#223c5f')
     ring(0,0,134,col,1)
     dot(0,0,114,114,k===0?'#f9ebca':'#ba5936')
     ring(0,0,114,ivory,3.5)
     many(96,i=>group(()=>{
        c.rotate(i*pi/48)
        box(-.65,-130,1.3,i%8?4.5:10,k===0?'#3a485b':'#f4c58b')
     }))
     if(k===0){
       star(0,-80,20,'#8f2d1e')
       const shield='M0 -43 Q38 -37 56 -53 L78 -29 Q60 -10 66 35 Q70 59 39 62 Q12 65 0 81 Q-12 65 -39 62 Q-70 59 -66 35 Q-60 -10 -78 -29 L-56 -53 Q-38 -37 0 -43Z'
       path(shield,'#ebe0c1',col,3)
       group(()=>{
         c.clip(new Path2D(shield))
         many(64,i=>{
            let x=i*2.4-76
            if(Math.abs(x)>42||Math.abs(x)<9)seg(x,-62,x,84,col,.8)
            if(x<0)seg(-22,i*4-37,22,i*4-37,col,.7)
         })
       })
       place(0,12,.75,.75,()=>crossed('#262421'))
     }else{
       place(0,-5,1.13,1.13,()=>{
         rail('#3b322a')
         crossed('#352e26')
       })
       star(0,124,10,ivory)
     }
     group(()=>{
       c.beginPath();c.arc(0,0,148,0,2*pi);c.clip()
       many(1130,()=>box(-150+rnd()*300,-150+rnd()*300,1+rnd()*2,rnd()*2,'#fff4d259'))
     })
   })
 }
 function railPrint(){
    // Two vanishing rails passing a distant headframe, cut in woodcut tones.
    box(0,0,400,230,grad(0,162,'#d3bd98','#edd9b2'))
    dot(256,71,39,39,'#b7623b')
    many(70,i=>{
      let y=i*2
      seg(rnd()*83,y,221+rnd()*153,y,'#f4e1bb50',.68)
    })
    for(let n=0;n<2;n++){
       const a=[0,182]
       for(let t=0;t<406;t+=5)a.push(t,103+n*28+Math.sin(.024*t+3*n)*14+Math.sin(t*.07)*4+rnd()*5)
       poly(a.concat([400,183]),n?'#85624a':'#b59970')
    }
    box(0,157,400,73,'#5d4432')
    many(8,i=>{
       let x=i*54-7,y=115+rnd()*37
       poly([x,y,x+23,y-9,x+49,y,x+49,160,x,160],i%2?'#483725':'#58432e')
       many(5,j=>box(x+j*8+3,y+2,4,5,'#cfac7f'))
    })
    for(let x of [94,244,337]){box(x,90,7,61,'#423125');box(x-1,88,9,3,'#3a2d24')}
    place(116,28,1,1,()=>{
       poly([-22,7,-23,0,23,0,22,7],soot)
       for(let i of [-1,1]){
         ring(i*10,16,9,soot,2)
         seg(i*10,7,i*10,25,soot)
         seg(i*16,23,i*38,128,soot,4)
         seg(i*16,17,i*21,130,'#514132',2)
       }
       box(-24,24,48,6,soot)
       many(8,i=>{
          let w=17+2.7*i,y=30+i*12
          seg(-w,y,w,y,soot,1.3)
          seg(-w,y,w+2,y+11,soot,1.6)
          seg(w,y,-w-2,y+11,soot,1.2)
       })
       seg(15,12,144,91,soot,1.1)
       seg(13,10,153,91,soot,1.1)
    })
    many(610,()=>box(400*rnd(),161+68*rnd(),1+12*rnd(),.75,'#efd9ad4f'))
    for(let s of [-1,1]){
      poly([199+s*2,153,199+s*152,230,199+s*143,230,199+s,153],'#e7c999')
      poly([199+s,154,199+s*143,230,199+s*131,230,199+s,154],'#291f1a')
    }
    many(13,i=>{
      const y=155+i*i*.51,w=2.44*(y-155)
      seg(200-w,y,200+w,y,soot,1+i*.33)
    })
    for(let x of [25,380,349,315])tree(x,169,65+26*rnd(),soot,plumb,.18)
 }
 function emblems(){
   box(0,0,W,H,shade(0,W,'#e7d3b2','#f5ebd6','#e6ceaa'))
   box(0,0,481,H,grad(0,H,'#6a3624','#79331c','#362622'))
   for(let x=21;x<476;x+=5)seg(x,0,x,H,'#d2ae8720',.7)
   text('风雨沧桑',54,70,28,'#ffd991',700,serif)
   seg(54,93,432,93,'#ca9358',2)
   title('校徽里的矿山',51,172,56,ivory,396)
   photo(50,221,379,278,railPrint,'#d0b081',0,true)
   mid('矿井与铁路',241,551,25,'#f6dec1',serif)
   // Engraved rail section and worn cross-hammer motif, not an official seal.
   place(141,654,.75,.75,()=>{c.rotate(-.17);crossed('#ddb06a')})
   place(338,656,.75,.75,()=>rail('#ddb06a'))
   mid('矿斧与铁锤',141,757,23,'#ead4ae')
   mid('钢轨断面',338,757,23,'#ead4ae')
   const ink='#4f3523',red='#962f21'
   for(let i=0;i<2;i++){
     let u=699+i*387
     mid(i?'1934':'1924',u,104,54,red,roman)
     seg(u-150,134,u+150,134,'#ac8b5d')
     badge(u,342,159,i)
     mid(i?'私立焦作工学院':'福中矿务大学',u,568,37,ink,serif,700)
     mid(i?'钢轨贯穿交叉的矿具':'盾中交叉的矿斧与铁锤',u,626,26,ink)
     mid(i?'采矿冶金与土木工程':'学校的第一枚校徽',u,672,25,ink)
   }
   seg(539,711,1264,711,'#ac8b5d')
   text('历代校徽纹样示意',1260,755,24,ink,500,serif,'right')
 }
 function profile(x,y,r,k){
   const light='#e5dac4',med='#67655d',dark='#2d2c29',coal='#181916',midGray='#4c4b46'
   const hair=[
     'M-24 4 C-38 -12 -21 -40 3 -39 Q26 -40 33 -20 Q30 -17 23 -20 Q21 -24 13 -24 C7 -16 5 -9 1 -5 L0 7 L-6 5 Q-6 -5 -11 -2 L-15 17 L-26 16Z',
     'M-28 -1 C-33 -33 -5 -51 17 -36 Q40 -24 21 -17 Q12 -27 -3 -18 L-8 -5 L-10 10 Q-18 0 -19 8 L-16 24 L-26 27 Q-30 13 -28 -1Z',
     'M-28 2 C-28 -26 -20 -40 7 -39 Q23 -39 28 -23 L24 -19 Q8 -30 4 -17 L-8 -13 L-10 -2 Q-24 -5 -20 14 L-28 14Z',
     'M-26 13 C-44 -10 -26 -38 -5 -39 C17 -45 28 -34 28 -20 Q17 -16 10 -18 Q-4 -15 -5 -1 L-8 24 L-24 21Z'
   ]
   place(x,y,r/87,r/87,()=>{
     dot(2,3,90,111,'#110e0a49')
     dot(0,0,90,111,'#fff7e8')
     c.beginPath();c.ellipse(0,0,86,107,0,0,2*pi);c.clip()
     box(-87,-108,174,217,grad(-90,100,k%2?'#ada89d':'#bdb09b','#e0dbcd','#777265'))
     place(k===0?2:0,-16,k%2?-1.73:1.73,1.73,()=>{
       path('M-18 0 Q-15 31 -33 35 L-48 44 L-60 93 L62 89 L48 50 L15 37 L10 10Z',dark)
       path('M-18 1 L6 3 L11 39 L4 47 L-19 30Z',midGray)
       let d=k%2?'M-22 11 C-30 -12 -17 -34 6 -33 Q25 -31 25 -11 L21 -7 L27 3 L24 6 L21 6 L22 10 L20 12 L21 16 L17 23 Q3 24 -4 19 L-11 19Z':'M-21 9 C-29 -14 -16 -37 5 -36 Q26 -37 23 -13 L21 -8 L29 4 L25 6 L21 6 L23 11 L21 14 L21 19 Q19 25 10 24 L-8 20 L-18 16Z'
       path(d,shade(-15,27,'#494941','#3a3932','#605b50','#98917e'))
       path('M-13 -8 Q9 -12 18 -21 L19 -9 L13 0 L0 4 L7 10 L14 15 L8 23 L-12 19Z',midGray)
       path('M16 -9 Q22 -10 24 -8 L22 -6 L15 -5Z',coal)
       path('M19 -4 L25 3 L19 4Z M18 11 L23 11',null,'#25251f',1.15)
       path(hair[k],coal)
       if(k===1)dot(-26,9,11,12,coal,.6)
       if(k===3)path('M-32 0 Q-41 12 -35 32 L-10 35 L-5 1 Z',coal)
       dot(-10,3,4.7,7,'#6a665a',-.33)
       path('M-12 1 Q-9 -4 -8 2 L-9 6',null,dark,1.2)
       if(k===0||k===2){
         ring(20,-4,6,'#211f1b',1.2)
         seg(-11,-5,15,-4,coal,1.45)
         seg(18,-7,21,-9,light,.79)
       }
       if(k===2){
         path('M-32 -14 L-34 -27 L-19 -36 L18 -35 L32 -29 L24 -19 L38 -16 L37 -14 L26 -13 L3 -14 L-23 -10Z',midGray)
         path('M-33 -13 Q-1 -22 24 -19 L39 -16 Q23 -11 14 -15 L-27 -9Z',coal)
         path('M-33 -23 Q-10 -32 26 -26',null,med,1)
       }
       if(k===0||k===3){
         poly([-18,23,12,33,17,53,-17,36],light)
         poly([-18,27,12,35,20,65,2,64,-10,59],midGray)
         poly([-36,35,-22,25,11,73,-26,54,-19,47],coal)
         seg(-31,36,-16,36,'#77756c')
       }else {
         path('M-21 28 Q-5 36 12 30 L18 40 Q1 49 -25 36Z',coal,'#7b7766',.8)
         seg(11,39,16,73,'#55534d',1)
         many(3,i=>dot(12+i,45+i*11,1,1.2,'#a49a86'))
       }
       path('M-44 47 Q-28 49 -25 76 M27 45 Q44 56 42 70',null,'#5a574b',.85)
     })
     place(-87,-108,1,1,()=>speck(174,216,3100,.18))
   })
 }
 function teacherGroup(){
   box(0,0,W,H,grad(0,H,'#f2ede1','#dedcd0','#a9a38f'))
   text('风雨沧桑',59,73,30,'#494339',700,serif)
   text('二十世纪四十年代',1263,73,25,'#5d5541',500,serif,'right')
   seg(57,96,1263,96,'#796b4e',2)
   title('师生剪影',58,169,53,'#282b26')
   text('国立西北工学院　　焦作工学院',1264,165,28,'#4c493c',500,sans,'right')
   for(let i=0;i<4;i++)profile(198+i*307,359,130,i)
   seg(59,555,1261,555,'#695b48')
   many(4,i=>{
      const x=61+305*i
      text(['城固求学','洛阳复校','辗转苏州','重回焦作'][i],x,617,31,'#34352e',600,serif)
      text(['1938 — 1946','1946','1948','1949'][i],x,665,30,'#5a4737',400,roman)
   })
   // Recessive valley skyline along the lower margin.
   for(let i=0;i<2;i++){
     const a=[-2,H]
     for(let x=-2;x<=1325;x+=7)a.push(x,701+46*i+22*Math.sin(x/81+i)+Math.sin(x/14+i)*5+8*rnd())
     poly(a.concat([1325,H]),i?'#56584d':'#898779')
   }
   for(let x=0;x<=1330;x+=16)tree(x,805,15+rnd()*48,'#393d34','#47493d',.26)
   many(5,i=>{
      let x=474+91*i,y=763+5*Math.sin(i*3)
      box(x,y,85,28,'#878475')
      eaves(x+11,y-14,63,14,'#3a392e','#686656')
      many(7,k=>box(x+3+11.3*k,y+5,7,12,'#34332d'))
   })
   box(0,789,W,11,'#303126')
 }
 const white='#e5e6dc',bw='#202827',slate='#535b59'
 function archivalAir(){
    box(0,0,400,230,grad(0,165,'#b4c0c2','#f1f1e5'))
    many(53,i=>box(rnd()*395,i*2,rnd()*43,.8,'#ffffff61'))
 }
 function college(){
   archivalAir()
   box(14,118,124,92,'#a9aeaa')
   eaves(29,95,94,24,bw,'#68706e')
   many(5,i=>many(4,l=>pane(20+i*24,128+l*21,17,14,white,bw,2,2)))
   // Close framing on the projecting entrance in the Academy Road photograph.
   box(155,57,277,154,'#c3c3b7')
   box(136,52,20,156,'#999d94')
   eaves(175,17,242,40,bw,'#727d7a')
   box(143,61,257,10,'#707773')
   many(8,i=>box(152+i*34,61,3.5,11,bw))
   many(7,i=>many(4,k=>{
     pane(161+i*36,80+k*34,23,23,white,bw,3,3)
     box(158+i*36,103+k*34,28,3,'#93978e')
   }))
   many(4,k=>box(135,106+k*34,265,5,'#f0eee2'))
   path('M195 212 V163 C195 91 306 91 306 163 V212 L289 212 V166 C289 112 212 112 212 166 V212 Z',white,slate,1.2)
   path('M212 210 V164 C212 112 289 112 289 164 V210Z','#394544')
   many(5,k=>seg(220+15*k,143-13*Math.sin(k*pi/4),220+15*k,208,'#b3b9b5',1.1))
   box(246,124,8,86,white);box(211,165,77,7,white)
   many(5,i=>box(190-i*4,209+i*5,120+i*8,3,'#717776'))
   for(let x of [23,82,122,362,393])tree(x,224,92+rnd()*42,bw,slate,.33)
   for(let x of [4,40,72,113,163,355,380])bush(x,227,31,12,bw,'#46504c')
 }
 function gallery(){
   archivalAir()
   // Foreshortened open balconies of the former Sichuan campus.
   const pt=(u,v)=>[11+410*Math.pow(u,1.42),138+(v-138)*(.34+.92*Math.pow(u,1.42))]
   const patch=(x,y,xx,yy,col)=>poly([...pt(x,y),...pt(xx,y),...pt(xx,yy),...pt(x,yy)],col)
   patch(0,9,1,230,'#575d56')
   for(let y of [11,62,113,164]){
     patch(0,y+9,1,y+51,'#454944')
     patch(0,y+4,1,y+15,bw)
     patch(0,y+36,1,y+49,'#aaa99a')
     patch(0,y+33,1,y+36,white)
     patch(0,y+50,1,y+53,'#181e1e')
     many(19,i=>{
       let x=i/19
       patch(x,y+19,x+.034,y+34,'#70736b')
       patch(x+.012,y+19,x+.015,y+35,bw)
       patch(x,y+24,x+.032,y+26,bw)
       patch(x-.004,y+38,x+.001,y+51,'#696c65')
     })
   }
   many(11,i=>{
      let x=i*.1
      patch(x,6,x+.012,218,'#bec0b3')
      patch(x+.012,7,x+.018,218,'#707962')
   })
   patch(0,0,1,12,white)
   patch(0,14,1,17,bw)
   for(let i=0;i<12;i++)tree(i*33,235,30+93*rnd(),bw,slate,.25)
   tree(46,243,183,bw,slate,.35)
   tree(383,235,246,bw,slate,.26)
 }
 function room(){
   box(0,0,400,230,grad(0,220,'#969e9b','#cfcec1','#979d94'))
   box(0,172,400,58,'#707775')
   many(5,i=>{pane(i*92-27,-20,75,117,'#515952','#dddcd3',3,4);box(i*92-29,99,79,5,'#aeb4aa')})
   box(0,178,400,52,grad(178,230,'#414745','#5d655e'))
   seg(0,177,400,177,white,2.4)
   dot(199,204,178,17,'#141817c5',.014)
 }
 function flywheel(){
   room()
   box(33,184,331,17,'#171918')
   box(29,178,339,11,grad(178,189,slate,bw))
   for(let x of [86,309]){
     path('M'+(x-28)+' 176 l11 -73 l31 0 l16 73 z',shade(x-30,x+31,bw,slate,bw))
     box(x-22,76,44,35,grad(74,113,bw,slate,bw))
     box(x-25,78,50,6,'#414744')
     many(2,i=>dot(x-16+i*32,125,3.4,3.4,'#a8ada4'))
   }
   box(48,85,301,18,grad(84,103,bw,white,'#646c67',bw))
   for(let i=0;i<3;i++){
      let x=149+45*i,r=[59,41,54][i]
      box(x-9,94-r,28,r*2,grad(94-r,94+r,bw,slate,bw,'#0f1311'))
      for(let k=0;k<5;k++){
         let dx=x-8+5.4*k
         dot(dx,94,10,r,'#232823')
         c.beginPath();c.ellipse(dx,94,10,r,0,pi*1.06,pi*1.84);c.strokeStyle='#858883';c.lineWidth=1.1;c.stroke()
      }
   }
   dot(260,94,29,57,bw,-.1)
   dot(260,94,23,47,'#1a1d1b',-.1)
   for(let k=0;k<6;k++)seg(260,94,260+Math.sin(k*pi/3)*21,94+Math.cos(k*pi/3)*48,'#666964',3)
   dot(260,94,9,15,'#717872')
   box(270,90,17,10,'#888d85')
   stroke([52,112,39,109,35,55,86,53,86,78],'#1b211d',5)
   stroke([322,105,339,105,339,142,315,154],bw,5)
   seg(39,51,85,49,'#454a47',1.4)
   many(5,i=>seg(155+i*6,38,169+i*6,53,'#979b954d',2))
   group(()=>{c.translate(84,94);c.rotate(-.1)
     c.scale(.75,1);ring(0,0,32,'#0e1413',7)
     many(6,i=>seg(0,0,29*Math.cos(i*pi/3),29*Math.sin(i*pi/3),'#242b28',5))
     dot(0,0,7,7,'#65716c')
   })
 }
 function gauge(){
   room()
   box(15,15,170,132,grad(13,139,white,'#b0b3ac'))
   edge(15,15,170,132,slate,2)
   many(5,i=>{let y=19+i*25;edge(22,y,156,22,'#747d76',1);box(79,y+5,40,9,slate);box(80,y+7,38,3,white)})
   box(155,189,224,16,bw)
   box(163,184,213,9,slate)
   for(let x of [216,330]){
     box(x-11,26,20,158,shade(x-12,x+10,'#121719','#7d8581',bw))
     box(x-16,163,29,22,bw)
   }
   box(207,12,137,21,bw);box(199,34,150,7,slate)
   box(243,112,58,65,'#19201f')
   box(236,153,75,8,'#69726b')
   box(245,154,55,5,white)
   box(247,165,47,12,slate)
   box(227,92,96,13,'#69726b')
   box(251,90,39,47,shade(251,290,bw,'#88908b',bw))
   place(269,70,.715,1,()=>{c.translate(-269,-70)
   ring(269,70,46,bw,9);dot(269,70,43,43,'#d9d5bb')
   many(48,i=>{
     let a=(-.76+i/47*1.52)*pi,r=i%4===0?29:35
     seg(269+Math.sin(a)*r,70-Math.cos(a)*r,269+Math.sin(a)*39,70-Math.cos(a)*39,bw,i%4===0?1.8:.78)
   })
   seg(258,78,297,49,'#202927',2.2)
   dot(269,70,5,5,slate)
   })
   box(59,155,83,27,bw)
   box(67,145,69,13,slate)
   many(3,i=>{let x=78+i*23;box(x,113,9,33,shade(x,x+9,bw,'#d8ddd1',bw))})
 }
 function labs(){
   box(0,0,W,H,grad(0,H,'#f6f6f2','#e2e5e0','#eaebe5'))
   box(0,727,W,73,grad(727,800,'#74a9aa','#57898b'))
   title('校园与实验室',56,83,54,'#22363a')
   text('难忘岁月',1261,75,29,'#3a5b5e',700,serif,'right')
   seg(56,110,1262,110,'#5b7271',1.7)
   seg(659,138,659,683,'#8e9997',1)
   const cards=[[college,'北京矿业学院　学院路'],[gallery,'四川矿业学院　三汇坝'],[flywheel,'卧式机械'],[gauge,'立式仪器']]
   cards.forEach(([f,s],i)=>{
     let x=60+i%2*622,y=137+294*Math.floor(i/2)
     photo(x,y,578,237,f,'#f9faf7',0,true)
     mid(s,x+289,y+274,24,'#253534',serif)
   })
   text('1953 — 1978',59,770,39,ivory,500,roman)
   text('仪器依馆内陈列绘制',1261,767,25,'#f4f8ed',500,sans,'right')
 }
 const skin=['#c68558','#f5bd89','#ce9164','#e4a672']
 function audience(x,y,w,count,rows,shrink=.42,clothes=['#e5e2d9','#d7e0e8','#b6c0ca','#c6ccd3']){
   const space=w/count
   for(let r=0;r<rows;r++){
     const t=r/Math.max(1,rows-1),q=shrink+(1-shrink)*t
     many(count,i=>{
       const a=x+w/2+(i-(count-1)/2)*space*q+space*(rnd()-.5)*.15
       const b=y+space*(r*shrink+r*(q-shrink)*.5)+space*(rnd()-.5)*.28
       const size=space*q
       dot(a,b+size*.59,.52*size,.65*size,clothes[Math.floor(rnd()*clothes.length)])
       dot(a,b-size*.09,.32*size,.42*size,rnd()>.23?'#191619':'#322b2a')
     })
   }
 }
 function gym(){
   box(0,0,400,230,grad(0,156,'#4e444b','#948379','#d3ac76'))
   box(104,86,192,66,grad(87,154,'#9d754c','#e0bd8b'))
   many(13,i=>{
      const x=18+i*30,xe=132+i*11.5
      seg(x,0,xe,87,'#443b40',4)
      seg(x+1.4,0,xe+1.4,87,'#eaded2',1.3)
      if(i%3===0){
        seg(x-11,0,xe-7,87,'#cec4bb',1.4)
        many(10,r=>{
          let t=r/10,a=x+t*(xe-x),b=t*87
          stroke([a,b,a-6+t*(xe-x)*.04,b+4.3,a+.1*(xe-x),b+8.7],'#c4beb9',.73)
        })
      }
   })
   for(let y of [3,31,51,67,79,85]){
      box(0,y,400,2,'#8e827f')
      seg(0,y+2,400,y+2,'#dbd0c6',.8)
   }
   for(let side of [0,1])place(side?400:0,0,side?-1:1,1,()=>{
     poly([0,0,133,83,133,156,0,169],grad(0,171,'#584b52','#ae9fa2','#625b68'))
     poly([0,76,133,129,133,147,0,141],'#393442')
     poly([0,28,133,95,133,105,0,69],'#332d35')
     many(17,i=>{
       let x=i*7.86,y=25+.51*x
       seg(x,y,x,69+.27*x,'#a79d97',1.9)
     })
     for(let [y,v] of [[24,94],[64,111],[71,116],[106,134],[128,141],[148,151]]){
        seg(0,y,133,v,'#e2d8d2',1.7)
        seg(0,y+3,133,v+2,'#4b4352',1.33)
     }
     for(let i=0;i<39;i++){
        const x=i*3.25
        many(9,r=>{
          let y=80+.375*x+r*(5.5-.027*x)+rnd()*1.7
          dot(x,y,1.72,2.4,['#293144','#cec1b3','#f1e6d9','#888faa','#24222a'][Math.floor(rnd()*5)])
          dot(x,y-1.2,1,1.25,'#1c1922')
        })
     }
     poly([0,126,133,142,133,147,0,139],'#bd241e')
     poly([0,142,132,148,132,158,0,178],'#323653')
     many(7,i=>seg(0,145+4*i,132,149+i,'#c1c1cc',.75))
     for(let x of [63,104]){
        const t=x<80?0:1
        seg(x,t*36,x,21+t*29,'#34242c',.75)
        box(x-9+2*t,21+t*29,18-4*t,59-20*t,grad(21+t*29,79+t*10,'#e9343a','#e74950','#5a399a','#363782'))
        box(x-8+2*t,21+t*29,1,59-20*t,'#ffe8af47')
     }
     many(9,i=>{
        let t=i/8,x=109+43*t,y=4+74*t
        dot(x,y,7-3*t,6-2*t,'#eff1ff3b')
        dot(x,y,3-1.7*t,2.4-t,'#fffef8')
     })
   })
   box(134,116,132,31,grad(116,147,'#c31c1f','#e13528'))
   box(127,121,6,26,'#9b1917');box(267,121,6,26,'#9b1917')
   box(186,92,28,18,'#ae1e16')
   box(185,117,30,1.6,'#f7ae60')
   mid('毕业典礼',200,130,10,'#fff0c9',serif,700)
   many(29,i=>{dot(143+i*4,139,2,4,'#3d313d');dot(143+i*4,136,1.48,1.6,'#cd9977')})
   box(132,140,136,7,'#ad2628')
   poly([0,175,135,146,267,146,400,175,400,230,0,230],grad(146,225,'#a43b2b','#e04a30'))
   for(let i=0;i<3;i++){
      let x=18+i*123,w=117
      poly([139+i*42,148,178+i*42,148,x+w,205,x,205],'#292433')
   }
   // Aisles, blocks of white shirts and a band of seated figures near the camera.
   for(let r=0;r<16;r++){
     const u=r/15,q=.29+.71*u
     for(let i=0;i<3;i++){
        const x=200+(i-1)*123*q
        many(21,k=>{
          const l=5.57*q,xx=x+l*(k-10),yy=150+u*(17+33*u)+l*(rnd()-.5)*.42
          dot(xx,yy+l*.56,l*.5,l*.8,['#e6e4ec','#f0ecdd','#d8dbe5','#cacddc'][Math.floor(4*rnd())])
          dot(xx,yy-l*.17,l*.32,l*.39,'#221e28')
        })
     }
   }
   seg(16,203,383,203,'#53353d',3)
   audience(-4,216,408,31,3,.89)
 }
 function meet(){
   box(0,0,400,230,grad(0,140,'#a3c9dd','#fff9de'))
   many(18,i=>leafy(i*26,154,76+72*rnd(),32))
   box(0,128,400,49,'#a0a969')
   many(6,i=>seg(10+i*68,112,10+i*68,53,'#dedacd',1))
   many(6,i=>poly([10+i*68,53,35+i*68,62,12+i*68,74],['#b32328','#ecbf2d','#526eb2'][i%3]))
   box(0,141,400,89,grad(141,230,'#5390b2','#296c9d'))
   many(7,i=>seg(104+i*32,141,-149+i*118,230,'#e7e7d2',2.4))
   many(73,i=>{let x=i*5.5;box(x-2,117+rnd()*6,4,17,['#e6e3cf','#416480','#262126'][i%3]);dot(x,116+rnd()*5,2,3,'#332824')})
   // Runners on the curved blue track, captured at different points in the stride.
   for(let i of [0,6,5,1,4,2,3]){
     let y=170+39*Math.sin(i/6*pi),a=.69+.27*Math.sin(i/6*pi)
     place(21+61*i,y,a,a,()=>{
       let tone=skin[i%4],col=['#214593','#be3537','#224773','#ece5ce','#d38025','#f7f1de','#6b4d7e'][i]
       let f=i%2?-1:1
       dot(7,0,31,3,'#18263766',-.04)
       c.lineJoin='round';c.lineCap='round'
       stroke([4*f,-68,-13*f,-38,-16*f,-19],tone,8)
       stroke([-12*f,-22,-25*f,-20],white,6)
       stroke([-5*f,-61,13*f,-44,7*f,-2],tone,9)
       stroke([6*f,-4,16*f,-1],i%2?'#ee5132':white,6)
       poly([-14,-84,14,-84,17,-56,1,-55,-1,-65,-8,-55,-19,-61],'#1e283c')
       dot(0,-122,9,13,tone)
       dot(-1,-130,9.4,6.2,'#171820',-.15)
       if(i===2||i===5)path('M-8 -133 Q-17 -143 -31 -120 Q-16 -132 -8 -128','#272529')
       box(-5,-114,10,12,tone)
       path('M-18 -105 L-7 -111 Q0 -102 7 -111 L17 -106 L12 -78 L-14 -78 Z',col)
       stroke([-16*f,-103,-23*f,-83,-13*f,-73],tone,6)
       stroke([15*f,-103,20*f,-92,3*f,-106],tone,6)
       seg(-11,-79,10,-79,'#e5e1cf',1.7)
     })
   }
 }
 function performance(){
   box(0,0,400,230,grad(0,230,'#211d50','#37558e','#84b9c8','#214d87','#201c3c'))
   dot(240,52,23,33,'#f0e7c4');dot(244,47,22,31,'#e8e0c7')
   for(let i=0;i<3;i++){
      let a=[-4,189]
      for(let x=-4;x<405;x+=7)a.push(x,88+i*18+20*Math.sin(x*.029+i)+rnd()*5)
      poly(a.concat([405,190]),['#587c9d','#294878','#182d56'][i])
   }
   for(let i=0;i<2;i++)place(i?400:0,0,i?-1:1,1,()=>{
     box(0,0,16,178,shade(0,16,'#382143','#b74247','#451d2b'))
     many(22,j=>box(j*4,0,1,rnd()*64,'#141d4094'))
     poly([36,0,55,0,137,198,70,198],'#eaf6ff26')
   })
   box(0,175,400,55,grad(175,230,'#6678a0','#241d4a'))
   for(let i=0;i<13;i++){
     const x=38+i*27
     place(x,179,.88+.08*rnd(),.88+.08*rnd(),()=>{
       dot(0,-71,7.7,9,'#d9a591')
       dot(0,-77,8,6,'#272034')
       box(-3,-65,5,9,'#deafa0')
       if(i%3===0){
         box(-10,-57,20,35,'#201d31');box(-8,-35,6,35,'#201d31');box(3,-35,6,35,'#201d31')
         poly([-6,-59,6,-59,0,-42],'#efeaed')
       }else{
         path('M-12 -58 L10 -58 L7 -40 L18 0 L-18 0 L-8 -41Z',shade(-15,15,'#b4b1c3','#f8f2e2','#bfc3d1'))
       }
       stroke([-10,-55,-18,-40,-7,-40],'#d4b5a7',3)
       stroke([10,-55,17,-41,7,-38],'#dfbeaf',3)
       poly([-10,-49,0,-44,10,-49,10,-37,0,-33,-10,-38],i%2?'#40334c':'#762d44')
     })
   }
   many(22,i=>dot(3+i*19,209,5,5,'#fcbd76'))
   box(0,215,400,15,'#1c1731')
 }
 function reading(){
   box(0,0,400,230,grad(0,230,'#b9d3d4','#f3f4ec','#7fa2a6'))
   box(0,23,400,25,'#738463')
   many(11,i=>leafy(36*i,40,28+35*rnd(),24))
   box(0,42,400,95,grad(42,137,'#87a596','#c8d2bd','#9eada2'))
   many(320,i=>box(400*rnd(),44+93*rnd(),1+rnd()*28,.84,i%3?'#e5e8d9a1':'#4879755e'))
   box(0,137,400,93,grad(137,230,'#7bb4a1','#488e83'))
   for(let i=0;i<2;i++)place(i?400:0,0,i?-1:1,1,()=>{
      for(let x of [59,125]){
        let y=x===59?0:12
        place(x,y,x===59?0.92:0.82,x===59?1:0.87,()=>{
          dot(7,197,45,4,'#1f534352')
          stroke([-24,111,-4,153,-23,192],'#373f37',3)
          stroke([22,190,-4,153,11,142],'#373f37',3)
          poly([-26,114,-9,155,18,155,14,112],'#475949')
          for(let k=0;k<2;k++)stroke([0,141,31+8*k,147,30+17*k,189],'#202431',12)
          dot(46,191,14,4,'#e9e4cb')
          dot(30,189,13,4,'#ebe8db')
          dot(0,80,13,18,'#dcb090')
          dot(-4,70,14,12,'#211b1e')
          if(x===59)dot(-12,84,7,22,'#292127')
          path('M-14 97 Q-3 86 12 95 L22 143 L-14 145 Z',x===59?'#2e3038':'#f9f4ea')
          stroke([-6,100,2,124,32,119],x===59?'#36343c':'#eeeae7',8)
          poly([16,115,34,116,44,105,42,119,35,123,19,120],ivory)
        })
      }
   })
   dot(201,186,57,5,'#32635377')
   for(let x of [173,228])box(x,150,6,38,'#39322d')
   poly([151,124,249,124,257,164,145,164],'#ceb293')
   many(10,i=>seg(156+10*i,125,151+11*i,163,'#ebd4b6'))
   many(4,i=>seg(152,131+i*9,252,131+i*9,'#a3856b'))
   path('M189 126 L185 101 L215 101 L209 126Z','#efe7c9')
   bush(200,98,24,13,'#497142','#aec068',23)
   many(17,i=>dot(177+rnd()*46,86+rnd()*16,4,4,i%2?'#e78e36':'#fff5df'))
 }
 function redAlbum(){
   box(0,0,W,H,wash(0,0,W,H,'#701614','#b31e21','#b82a21','#7e1418'))
   group(()=>{
     for(let i=0;i<52;i++){
       path('M-8 '+(525+5*i)+' Q345 '+(865+2*i)+' 745 '+(520+4*i)+' T1340 '+(544+5*i),null,'#fece6d35',1.2)
     }
   })
   title('南湖校园纪事',55,84,54,'#fff4ce')
   text('盛世华章',1260,78,27,'#ffdda0',700,serif,'right')
   seg(58,108,1263,108,'#edbb67',2)
   photo(60,152,750,489,gym,'#f2d9a5')
   text('2026',58,727,54,'#f7da9c',500,roman)
   text('学生毕业典礼',195,725,36,'#fff6e1',600,serif)
   text('南湖体育馆',811,725,26,'#ffdfae',500,sans,'right')
   const strip=[[meet,'第六十四届田径运动会'],[performance,'新年音乐会'],[reading,'镜湖畔的读书会']]
   strip.forEach(([f,s],k)=>{
     const y=143+k*213
     photo(855,y,404,164,f,'#f7dbb2')
     mid(s,1057,y+198,23,'#fff0d7',serif,500,404)
   })
 }
 function daySky(){
   box(0,0,400,230,grad(0,161,'#6ba5c8','#aecfdd','#fff5dc'))
   for(let i=0;i<4;i++){
      let x=rnd()*400,y=10+rnd()*71
      many(15,()=>dot(x+rnd()*79,y+rnd()*9,5+rnd()*26,1+rnd()*6,'#fffeef31',-.04))
   }
 }
 function museum(){
   // Panorama is twice as wide as the other prints. Use an 800 by 230 camera.
   place(0,0,.5,1,()=>{
     place(0,0,2,1,daySky)
     for(let i=0;i<30;i++)leafy(i*29,166,33+rnd()*51,27)
     box(0,137,800,97,grad(140,230,'#ad9b81','#edd8b1','#cbb994'))
     many(33,i=>seg(400,137,108*i-1340,230,'#4e43212b',.75))
     many(17,i=>{let y=144+i*i*.46;seg(0,y,800,y,'#55503340',.6)})
     for(let r of [106,112,253,260]){
        c.beginPath();c.ellipse(400,167,r,r*.17,0,0,2*pi);c.strokeStyle='#756e58';c.lineWidth=2;c.stroke()
     }
     box(230,61,340,76,grad(61,135,'#445a67','#8aa2a9','#566e77'))
     box(232,133,336,17,'#1b2521')
     box(396,137,24,12,'#d6e6dd')
     box(320,78,160,55,grad(76,138,'#6b9bb0','#37576b','#143431','#334347'))
     box(322,125,156,7,'#232f32')
     many(28,i=>box(322+5.7*i,78,1,53,'#202f39'))
     many(5,i=>box(321,79+11.5*i,157,1,'#243637'))
     for(let d of [0,1])place(d?800:0,0,d?-1:1,1,()=>{
       box(34,49,308,103,'#172e37')
       box(125,84,109,50,grad(84,134,'#365364','#2d4954','#25442f'))
       many(25,i=>box(42+i*8,70,1,72,'#7e989a77'))
       poly([30,31,245,32,357,58,357,151,245,150,245,51,196,51,196,109,30,109],
        shade(34,350,'#bcac96','#d3c1a6','#ae9b80','#cabaa3','#a99c86'))
       poly([196,51,245,51,245,148,229,137,229,69,196,51],'#5c5c53')
       poly([196,51,229,69,229,71,196,57],'#414337')
       box(30,109,166,4,'#595348')
       box(246,33,4,117,'#f7e7cb')
       poly([244,35,354,58,354,66,244,42],'#c2b199')
       poly([282,55,289,57,289,145,282,145],'#353b3a')
       poly([319,64,327,66,327,150,319,150],'#353b3a')
       box(33,128,160,43,'#baa98f')
       box(31,126,165,5,'#dfd1b3')
       for(let k=0;k<2;k++){
          const x=k?248:30,y=k?41:32,w=k?106:165,h=k?107:77
          many(Math.floor(w/9),i=>seg(x+i*9,y+(k?i*1.85:0),x+i*9,y+h,'#4d4e473d',.8))
          many(Math.floor(h/8.6),i=>seg(x,y+i*8.6,x+w,y+i*8.6+(k?(10-i)*1.68:0),'#675f494d',.8))
       }
       many(18,i=>seg(36+9*i,131,36+9*i,170,'#6359466e',.63))
       many(4,i=>seg(33,133+i*9,193,133+i*9,'#63594666',.72))
       poly([186,128,214,138,214,173,190,170],'#827b69')
       for(let x of [14,33,207,229,258])bush(x,165+(rnd()-.5)*12,17,18,'#253c20','#617139')
       for(let x=20;x<193;x+=18)bush(x,174,14,6,'#36542d','#63792e')
     })
     box(691,42,61,63,grad(42,103,'#24536b','#437482','#233d44'))
     many(7,i=>seg(693+i*10,42,693+i*10,104,'#25323b',1.2))
     box(688,42,4,66,'#e8d0af')
     poly([609,112,648,112,704,180,659,180],'#796f60')
     many(17,i=>seg(609+i*3,112+i*4,647+i*3.3,112+i*4,'#eedcc4',1.85))
     for(let x of [609,628,648]){
       seg(x,105,x+52,178,'#f1e5d0',4)
       seg(x+1,108,x+52,181,'#504d43',1.8)
     }
     for(let x of [76,114,151,178]){
        box(x-15,183,30,5,'#6f5d42')
        box(x-10,168,22,14,'#a9601c')
        box(x-8,168,18,9,'#e2a12d')
        dot(x-3,175,6,6,'#be7620')
        dot(x-3,175,2.8,2.8,'#524833')
        seg(x+4,180,x+12,173,'#f8c751',2.2)
     }
     // Two verified names on the left facade, clear of the stair facing the other wing.
     text('中国煤炭科技博物馆',66,60,9.8,'#322e26',700,sans)
     text('中国矿业安全博物馆',66,78,9.8,'#322e26',700,sans)
     dot(55,56,5,5,'#873a27');dot(55,74,5,5,'#395977')
     dot(400,167,43,8,'#738b37')
     box(392,157,16,8,'#7c6a52')
     box(390,163,20,3,'#bd9d75')
     path('M394 157 L399 146 L397 135 L394 129 L397 127 L400 132 L405 127 L406 116 L409 116 L408 131 L404 136 L404 147 L407 157 L403 157 L401 149 L398 157Z','#564131')
     dot(401,127,3,3.8,'#46362a')
     dot(407,114,2.5,4.1,'#a2633e')
     for(let x of [0,780])leafy(x,192,87,26)
   })
 }
 function water(y,top,bot){
   box(0,y,400,230-y,grad(y,230,top,bot))
   many(340,i=>box(400*rnd(),y+(230-y)*rnd(),2+22*rnd(),.35+.73*rnd(),i%2?'#fffcd865':'#081e1c47'))
 }
 function pavilion(){
   daySky()
   for(let i=0;i<35;i++)leafy(i*13,159,70+rnd()*109,12+rnd()*32)
   box(0,138,400,26,'#718033')
   box(0,144,400,4,'#343e2b')
   water(149,'#565f2b','#91a36b')
   for(let x of [169,195,263,294])box(x,146,5,24,'#242621')
   poly([0,131,149,131,184,151,309,151,309,161,178,161,143,140,0,140],'#c8b89b')
   seg(0,139,144,139,'#554c37',2)
   for(let x of [161,195,265,296]){
      box(x,73,6,80,shade(x,x+6,'#170f11','#4a2923','#191819'))
      box(x-1,144,8,9,'#342d26')
      box(x-1,72,8,16,'#312323')
   }
   box(161,128,139,4,'#272423');box(161,145,139,3,'#1d1d1d')
   many(12,i=>seg(166+i*12,130,166+i*12,145,'#15191a',2))
   path('M125 49 Q173 113 231 13 Q277 106 331 46 Q320 80 299 83 L265 91 L195 91 L163 86 Q143 83 125 49Z','#222028')
   path('M131 58 Q168 98 194 59 Q210 40 231 13 Q248 39 267 60 Q294 100 329 51 L310 79 L271 84 L236 81 L195 84 L158 79Z',shade(130,326,'#252736','#4d5361','#252935','#535766','#242639'))
   path('M185 63 Q231 117 273 63 Q250 45 231 14 Q207 49 185 63Z','#475268')
   many(35,i=>{
     const u=i/34,x=231+u*85-43
     c.beginPath();c.moveTo(231,16);c.quadraticCurveTo(231+(x-231)*.6,54+Math.sin(u*pi)*22,x,66+18*Math.sin(pi*u))
     c.strokeStyle=i%2?'#626a7b':'#2a303f';c.lineWidth=1.2;c.stroke()
   })
   path('M129 51 Q151 88 182 63 Q233 109 278 63 Q300 81 332 48',null,'#191d29',4.1)
   for(let p of [[124,45],[183,58],[278,58],[333,43],[231,11]])seg(p[0],p[1],p[0]+(p[0]-231)*.026,p[1]+10,'#272741',2.5)
   dot(231,12,3,4,'#1a1b2b')
   for(let x of [163,195,265,296])box(x,165,4,39,'#15180965')
   many(67,i=>box(140+rnd()*163,164+rnd()*46,rnd()*39+2,.75,'#dac99486'))
   many(13,i=>{
     let x=13+i*28,y=184+i*1.35
     poly([x,y,x+20,y,x+28,y+5,x+8,y+5],'#d8d8c6')
     poly([x+8,y+5,x+28,y+5,x+28,y+12,x+8,y+12],'#737a70')
     seg(x+4,y+6,x+4,y+27,'#c6dcce96',3)
   })
   many(74,i=>{
     const x=335+rnd()*97,y=-20+rnd()*91
     path('M'+x+' '+y+' q-20 46 -6 '+(18+rnd()*120),null,['#475826ac','#6f8738bb','#364521ad'][i%3],.8+rnd()*2.2)
   })
 }
 function sails(){
   box(0,0,400,230,grad(0,184,'#5e869f','#e4a773','#ffdfaa'))
   dot(311,42,15,20,'#ffdfae')
   many(8,i=>{let x=57*i-12,y=46+rnd()*16;box(x,y,52,90,'#746558');many(6,k=>many(8,q=>box(x+q*6.5,y+k*10+4,5,7,(q+k+i)%7?'#39464b':'#ffdc7c')))})
   many(32,i=>tree(i*13,129,47+rnd()*58,'#213730','#485031',.29))
   box(0,125,400,43,'#4c6027')
   many(8,k=>seg(0,125+k*4,400,125+k*4,k%2?'#879841':'#28361c',2.2))
   water(161,'#546974','#91a49e')
   many(105,()=>box(301+rnd()*34,162+67*rnd(),1+15*rnd(),1.2,'#ffd376aa'))
   dot(200,160,135,9,'#485753')
   dot(200,157,135,9,'#92926f')
   dot(200,154,135,8,'#73a98f')
   for(let p of [[98,99,106,154],[137,62,154,154],[159,99,158,155],[258,45,241,155],[251,93,249,155],[305,94,292,153]]){
      seg(...p,'#faf1df',2.6)
      seg(p[0],p[1],p[2]-10,p[3],'#f7ecd699',.75)
      seg(p[0],p[1],p[2]+11,p[3],'#f7ecd699',.75)
   }
   path('M95 101 Q123 89 137 62 Q167 86 207 90 Q234 92 258 44 Q273 77 306 95 Q278 88 252 101 Q203 86 155 106 Q133 92 95 101Z',grad(44,110,'#fffceb','#fff2c7','#d4bb97'))
   path('M95 101 Q124 95 137 62 L155 106 Q130 94 95 101 M258 44 Q273 77 306 95 Q278 88 252 101Z','#fff9e4')
   path('M95 101 Q123 89 137 62 Q167 86 207 90 Q234 92 258 44 Q273 77 306 95 Q278 88 252 101 Q203 86 155 106 Q133 92 95 101Z',null,'#f9f2df',1.7)
   path('M155 105 L137 63 L121 96 M252 101 L258 45 L284 92 M258 45 Q238 96 196 94',null,'#987d6366',1.1)
   for(let x of [27,57,352,377]){
      seg(x,134,x,99,'#454b47',1.1)
      dot(x,97,2.4,3.5,'#ffe8a2')
      dot(x,97,6,7,'#ffd78e4f')
   }
   many(78,i=>box(110+rnd()*159,173+rnd()*26,1+rnd()*22,.8,'#f4d7a16a'))
 }
 function goldAlbum(){
   box(0,0,W,H,wash(0,0,W,H,'#ffeab0','#e6aa39','#ffda74','#c68731'))
   many(18,i=>{
     let x=702+i*31
     poly([x,0,x+90,0,520+i*13,800,487+i*13,800],'#fff9dc12')
   })
   title('南湖掠影',55,77,55,'#633316')
   text('盛世华章',1260,72,28,'#744018',700,serif,'right')
   seg(59,98,1260,98,'#956027',2)
   photo(58,134,1203,286,museum,'#fff6db')
   box(484,393,353,49,'#633215')
   mid('中国煤炭科技博物馆',660,427,27,ivory,serif,600)
   photo(58,471,583,245,pavilion,'#fff7e1')
   photo(679,471,582,245,sails,'#fff7e1')
   mid('海淀亭',349,765,31,'#4b2e1f',serif,700)
   mid('镜湖映月台',970,765,31,'#4b2e1f',serif,700)
 }
 ;[early,emblems,teacherGroup,labs,redAlbum,goldAlbum][n]()
 speck(W,H,3600,.075)
 return el
}

