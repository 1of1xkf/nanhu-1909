// Offline exhibit illustrations. All coordinates are in a 1320 × 800 artboard.
// The material packs square and expands to 1.65:1 when mounted on the wall.
export function historyArt(j,dim){
 const el=document.createElement('canvas')
 el.width=el.height=dim
 const c=el.getContext('2d'), W=1320,H=800,PI=Math.PI, TAU=PI*2
 c.scale(dim/W,dim/H)
 const idx=Math.max(0,Math.min(9,j|0))
 let seed=(86713+idx*13313)>>>0
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const mix=(a,b,t)=>a+(b-a)*t
 const group=(f)=>{c.save();f();c.restore()}
 const at=(x,y,k,f)=>group(()=>{c.translate(x,y);c.scale(k,k);f()})
 const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 const rim=(x,y,w,h,col,l=2)=>{c.strokeStyle=col;c.lineWidth=l;c.strokeRect(x,y,w,h)}
 function shape(a,fill,stroke,l=1.7,closed=true){
   c.beginPath();c.moveTo(a[0],a[1])
   for(let q=2;q<a.length;q+=2)c.lineTo(a[q],a[q+1])
   if(closed)c.closePath()
   if(fill){c.fillStyle=fill;c.fill()}
   if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke()}
 }
 const line=(a,col,l=2)=>shape(a,null,col,l,false)
 const seg=(x,y,u,v,col,l=2)=>line([x,y,u,v],col,l)
 const dot=(x,y,rx,ry,col,spin=0)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,spin,0,TAU);c.fill()}
 const oval=(x,y,rx,ry,col,l=2)=>{c.strokeStyle=col;c.lineWidth=l;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.stroke()}
 const path=(s,fill,stroke,l=2)=>{const p=new Path2D(s);if(fill){c.fillStyle=fill;c.fill(p)}if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke(p)}}
 function gradient(x,y,a,b,cols){const g=c.createLinearGradient(x,y,a,b);cols.forEach((col,i)=>g.addColorStop(i/(cols.length-1),col));return g}
 const grad=(top,bot,...cols)=>gradient(0,top,0,bot,cols)
 function frame(x,y,w,h,f){
   group(()=>{c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();f(w,h)})
 }
 const serif='"Songti SC","SimSun","Noto Serif CJK SC","Source Han Serif SC",serif'
 const sans='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif'
 const roman='"Georgia","Times New Roman",serif'
 function text(s,x,y,siz,col,fw=500,face=sans,al='left',limit=1200){
   c.font=fw+' '+siz+'px '+face;c.textAlign=al;c.textBaseline='alphabetic';c.fillStyle=col;c.fillText(s,x,y,limit)
 }
 function para(lines,x,y,size,gap,col,w=1180,face=sans){
   lines.forEach((v,i)=>text(v,x,y+gap*i,size,col,400,face,'left',w))
 }
 const chapter=['风雨沧桑','难忘岁月','励精图治','盛世华章','尾厅']
 const theme=Math.floor(idx/2)
 const pal=[
   ['#f6ecd7','#e6d6b9','#352a21','#76422e','#ae854f'],
   ['#eef0e8','#dbe3df','#22363c','#355d63','#648d92'],
   ['#fbf5ec','#e8e4d7','#382e29','#823f30','#a97454'],
   ['#19487a','#082a4d','#fff5dd','#f1d394','#79aabf'],
   ['#f3ebd7','#e4d7b9','#322e24','#553f2a','#a97736']
 ][theme]
 const [paper,shade,ink,accent,gilt]=pal
 const caption=(s,x,y,col=accent,width=800)=>text(s,x,y,22,col,500,sans,'left',width)
 const serifTitle=(s,x,y,sz,w,col=ink)=>text(s,x,y,sz,col,700,serif,'left',w)
 const date=(s,x,y,size,col=accent)=>text(s,x,y,size,col,500,roman)
 const rule=(y=88,x=60,x2=1260,col=gilt)=>seg(x,y,x2,y,col,2)
 function mast(k,o=false){
   const mask=o?'#fff1d7':accent,small=o?'#f4f2df':ink
   text(chapter[theme],60,60,30,mask,700,serif)
   seg(200,34,200,61,mask,1.8)
   text(k,225,59,24,small,500)
   text('中国矿业大学校史馆',1260,58,22,small,500,sans,'right')
   rule(84,60,1260,o?'#efe3bfab':gilt)
 }
 function note(label,x,y,size=24,col=ink){
   seg(x,y-8,x+29,y-8,col,1.7);text(label,x+43,y,size,col)
 }
 function striate(x,y,w,h,delta,col,tilt=18){
   frame(x,y,w,h,()=>{for(let p=-tilt-h;p<w+tilt+h;p+=delta)seg(p,0,p-tilt,h,col,1.2)})
 }
 function texture(x,y,w,h,count,bright=false){
   group(()=>{
    for(let i=0;i<count;i++){
     const f=rnd()
     c.globalAlpha=.025+rnd()*(bright?.12:.084)
     box(x+w*rnd(),y+h*rnd(),.8+rnd()*2.45,.9+rnd()*1.85,f<.51?'#fffcef':'#302814')
    }
   })
 }
 function range(w,h,y,amp,col,rough=4,low=0){
   const phase=rnd()*7,b=rnd()*7
   let a=[-4,h+4];for(let x=-4;x<w+16;x+=6){
    let xx=x/w
    a.push(x,y+amp*(.34*Math.sin(11*xx+phase)+.26*Math.cos(16*xx+b)+.15*Math.sin(28*xx+phase)+.07*Math.sin(60*xx+1))+rough*(rnd()-.5)+low*xx)
   }
   a.push(w+10,h+4);shape(a,col);return a
 }
 function clump(x,y,w,h,dark,light,n=30){
   dot(x,y,w*.82,h*.81,dark)
   for(let j=0;j<n;j++){
    const a=j*2.39996, r=Math.sqrt(rnd()),u=r*Math.cos(a),v=r*Math.sin(a)
    dot(x+w*u,y+h*v,(.1+rnd()*.23)*w,(.12+rnd()*.18)*h,v<-.22&&rnd()<.7?light:dark,rnd()-.5)
   }
 }
 function tree(x,y,h,base='#3f4637',leaf='#72775b',wide=.245,lean=.02){
   const ax=x+h*lean
   shape([x-h*.022,y,x+h*.014,y,ax+h*.007,y-h*.73,ax-h*.009,y-h*.73],base)
   for(let n=0;n<6;n++){
    const t=.24+n*.089,d=h*wide*(.45+rnd()*.39)*(n%2?-1:1)
    seg(x,y-h*t,ax+d,y-h*(t+.23),base,Math.max(1.2,h*.017))
    clump(ax+d*.86,y-h*(t+.2),h*wide*.57,h*.154,base,leaf,16)
   }
   clump(ax,y-h*.835,h*wide*.69,h*.149,base,leaf,16)
 }
 function grove(w,y,step,minH,dark,light){
   for(let t=-step*.3;t<=w+step*.54;t+=step*(.6+rnd()*.76)){
    const h=minH*(.65+rnd()*.85)
    clump(t,y-h*.32,step*.8,h*.46,dark,light,14)
    seg(t,y-h*.68,t,y+h*.25,dark,Math.max(1,h*.086))
   }
 }
 function clouds(w,h,col,n=37){
   for(let i=0;i<n;i++){
     let x=rnd()*w, y=rnd()*h
     seg(x,y,x+w*(.016+.13*rnd()),y+rnd()*2,col,1+rnd()*2.1)
   }
 }
 function arched(x,y,w,h,fill,stroke,l=2){
   c.beginPath();c.moveTo(x,y+h);c.lineTo(x,y+w/2);c.arc(x+w/2,y+w/2,w/2,PI,2*PI);c.lineTo(x+w,y+h);c.closePath()
   c.fillStyle=fill;c.fill()
   if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke()}
 }
 function pane(x,y,w,h,base,bar,rows=2,cols=2){
   box(x,y,w,h,base)
   for(let a=1;a<cols;a++)seg(x+w*a/cols,y,x+w*a/cols,y+h,bar,1.3)
   for(let b=1;b<rows;b++)seg(x,y+h*b/rows,x+w,y+h*b/rows,bar,1.3)
   box(x-1,y+h,w+2,1.5,bar)
 }
 function pagoda(x,y,w,h,tile,shade,trim,up=10){
   const peak=y-h
   shape([x,y-up,x+w*.17,peak+6,x+w*.14,peak-4,x+w*.18,peak,x+w*.82,peak,x+w*.86,peak-4,x+w*.83,peak+6,x+w,y-up,x+w*.972,y+5,x+w*.03,y+5],tile,shade,1.8)
   for(let q=.02;q<.99;q+=.018)seg(x+w*(.17+.66*q),peak+5,x+w*q,y-2,trim,1.05)
   box(x+w*.148,peak-1,w*.704,4,shade)
   box(x+w*.03,y+4,w*.94,6,shade)
   for(let q=.072;q<.97;q+=.065)box(x+w*q-2,y+3,5,9,trim)
 }
 function tower(x,y,h,dark,thin){
   at(x,y,h/200,()=>{
    for(let s of [-1,1]){
      seg(s*49,0,s*21,-155,dark,6)
      seg(s*22,0,s*16,-161,dark,3.5)
    }
    for(let i=0;i<6;i++){
     const a=49-i*4.4,b=a-4.4,y=-25*i
     seg(-a,y,a,y,dark,3.7);seg(-a,y,b,y-25,thin,2.2);seg(a,y,-b,y-25,thin,2.2)
    }
    box(-34,-160,69,6,dark);box(-26,-161,4,26,dark);box(21,-161,4,26,dark)
    for(let t of [-17,17]){
      oval(t,-179,15.5,15.5,dark,4)
      for(let j=0;j<4;j++)seg(t+Math.sin(j*PI/4)*15,-179+Math.cos(j*PI/4)*15,t-Math.sin(j*PI/4)*15,-179-Math.cos(j*PI/4)*15,thin,2)
    }
    line([-37,-201,37,-201,37,-163,-37,-163,-37,-201],dark,3)
    seg(-41,-202,41,-202,dark,5)
    seg(-17,-194,-179,-59,dark,1.8);seg(-11,-179,-11,-3,dark,1.6);seg(18,-174,18,-3,dark,1.6)
   })
 }
 box(0,0,W,H,gradient(188,0,498,H,[paper,shade]))


 function jiaozuo(w,h){
   const dark='#433a31',stone='#8f7960',trim='#c3ae86'
   box(0,0,w,h,grad(0,h,'#d2c5ab','#f6e8c6','#a09372'))
   clouds(w,h*.38,'#fff6d68a')
   range(w,h,145,54,'#c3b79e')
   for(let s of [-1,1]){
    let x=s<0?-27:520
    box(x,199,253,209,'#8f8064');box(x,190,253,17,dark)
    for(let q=0;q<5;q++)pane(x+11+q*51,225,30,97,dark,stone,5,2)
    for(let i=0;i<16;i++)seg(x,202+i*8,x+250,202+i*8,'#46382c57',1)
   }
   box(0,376,w,71,'#b4a789')
   shape([180,h,337,369,413,369,580,h],'#d6bd90')
   at(371,376,1,()=>{
    box(-153,-278,307,285,'#65543f')
    box(-144,-273,283,275,'#a38a68')
    for(let i=0;i<34;i++){
      const y=-266+i*8
      seg(-144,y,139,y,'#6f533ba6',.95)
      for(let x=-141+(i%2)*11;x<139;x+=23)seg(x,y,x,y+8,'#513e2c56',1)
    }
    box(-162,-272,326,11,dark);box(-159,-285,318,14,trim)
    box(-142,-333,285,50,stone)
    arched(-41,-358,82,73,trim,dark,3)
    box(-141,-308,280,23,stone)
    for(let i=-2;i<=2;i++){
     box(i*59-4,-328,8,40,'#af9d7a')
    }
    seg(0,-355,0,-401,dark,2)
    for(let s of [-1,1]){
     let l=s<0?-139:88
     box(l,-276,51,276,stone);box(l,-252,15,241,'#796447')
     for(let i=0;i<18;i++)box(l+3,-243+i*13,43,11,i%3===0?'#a9926c':'#947c5b')
     box(l-7,-267,66,13,trim);box(l-4,-250,60,8,dark)
     box(l-6,-30,63,9,trim);box(l-4,-22,61,21,'#564632')
     box(l+2,-283,42,6,dark)
    }
    arched(-83,-225,166,228,trim,dark,2)
    arched(-66,-209,132,211,dark,'#60472d',3)
    for(let i=0;i<18;i++){
     const t=PI+i*PI/17
     seg(67*Math.cos(t),-142+67*Math.sin(t),83*Math.cos(t),-142+83*Math.sin(t),stone,2)
    }
    box(-64,-139,128,137,'#514131')
    for(let k=-5;k<=5;k++)seg(k*11,-194+Math.abs(k)*4,k*11,-3,'#251f19',2.4)
    seg(-64,-140,64,-140,trim,3)
    for(let y of [-133,-79,-20])box(-65,y,129,5,'#342c23')
    for(let x of [-56,-11,11,56])for(let y of [-116,-76,-36])dot(x,y,2.1,2.1,'#c89f64')
    box(-75,-269,150,37,dark);rim(-72,-266,144,31,trim,1.4)
    // Plain type replaces the historic inscription.
    text('焦作路矿学堂',0,-243,20,'#eee0be',700,serif,'center',135)
    for(let i=0;i<4;i++)box(-90-i*9,i*5,180+i*18,5,i%2?dark:trim)
   })
   for(let i=0;i<12;i++){
    const x=rnd()<.5?rnd()*185:w-rnd()*137
    tree(x,377+rnd()*27,151+rnd()*254,'#3d3b29','#777044',.145,rnd()*.17-.12)
   }
   for(let i=0;i<34;i++){
    let x=rnd()>.52?rnd()*212:w-rnd()*209
    clump(x,371+rnd()*35,22+rnd()*20,7+rnd()*20,dark,'#736949',12)
   }
   for(let j=0;j<4;j++)seg(301-j*40,401+j*9,447+j*36,401+j*9,'#695c4255',1.5)
   striate(0,0,w,h,6,'#3c2f2018',36)
   texture(0,0,w,h,2700,true)
 }
 function founder(){
   mast('焦作办学')
   serifTitle('焦作路矿学堂',57,166,66,696)
   date('1909',863,169,79)
   text('年  3 月 1 日',1034,165,30,accent)
   frame(60,206,742,445,jiaozuo)
   rim(60,206,742,445,'#795f40',2.5);rim(68,214,726,429,'#ecdbb3ad',2)
   caption('焦作路矿学堂旧貌',60,689)
   seg(832,207,832,695,gilt,1.4)
   para(['在河南焦作的哲美森矿附近，','英国福公司开办了一所学堂。','学堂首批招生二十人，','培养采矿、冶金和铁路人才。'],864,249,27,45,ink,396,serif)
   frame(862,408,401,244,(w,h)=>{
     range(w,h,160,66,'#beaa7c66')
     range(w,h,173,37,'#8d784f8a')
     for(let u of [42,112,309]){
       box(u,152,77,39,'#847251')
       shape([u-6,154,u+33,132,u+85,154],'#543d2c')
       for(let i=0;i<5;i++)box(u+4+13*i,164,9,12,'#34281b')
     }
     box(33,74,11,112,'#71593b');box(31,70,15,6,'#352819')
     tower(219,190,174,'#493928','#6c5a41')
     box(0,191,w,9,'#513f2b')
     for(let i=0;i<9;i++)seg(110-i*13,202+i*i*.55,269+i*16,202+i*i*.55,'#896e4f',2)
     seg(164,198,90,246,'#413527',5);seg(211,198,270,246,'#413527',5)
   })
   caption('矿井与铁路示意',864,689)
   rule(720)
   text('1915 年，学堂改称河南福中矿务学校。',61,762,25,ink,500,serif)
 }
 function courtyard(w,h,old){
   const dk='#433a2d',mid='#8c7657',cream='#c8b38a'
   box(0,0,w,h,grad(0,h,'#baa887','#f4e2bf','#ad9b76'))
   clouds(w,h*.31,'#f9f0dca4')
   if(old){
     box(26,107,w-52,151,'#a78f69')
     for(let x of [68,371]){
      pane(x,142,101,77,dk,'#a88d67',5,5)
      box(x+45,142,9,81,'#d7ba84')
     }
     arched(185,132,138,124,dk,'#e5cf9f',6)
     box(215,182,78,73,cream);box(232,196,42,59,mid)
     for(let a=0;a<7;a++)box(199-7*a,251+5*a,121+14*a,5,a%2?'#51472f':'#d1b486')
     for(let x of [37,174,329,467]){
       box(x,118,13,141,dk);box(x-4,107,21,17,mid)
       box(x+1,132,2,120,cream);box(x-3,254,18,8,cream)
       line([x-23,115,x+6,134,x+38,115],dk,6)
     }
     pagoda(2,95,w-4,58,'#60543d','#342b21','#b4a17e',7)
     for(let u of [79,226,368])box(u,108,59,8,'#63583e')
     for(let x of [35,489])tree(x,h-2,125,'#403d2c','#76723d',.19)
   }else{
     range(w,h,112,50,'#aa9773')
     box(0,182,w,130,'#c5aa7b')
     shape([w*.44,199,w*.56,199,w*.77,h,w*.24,h],'#ede2bf')
     for(let s of [-1,1]){
       let x=s<0?0:w
       shape([x,92,w/2+s*51,147,w/2+s*51,203,x,269],mid)
       shape([x,72,w/2+s*46,130,w/2+s*33,153,x,117],dk)
       for(let i=0;i<13;i++){
        let t=i/13,u=mix(x,w/2+s*54,1-(1-t)**2)
        const r=(u-x)/(w/2+s*54-x)
        seg(u,112+39*r,u,268-62*r,dk,9-6*r)
        tree(mix(u,w/2,.17),h-6-r*87,86-52*r,'#575038','#82764b',.25,.05)
       }
     }
     box(w/2-49,130,98,73,'#947b54');arched(w/2-17,157,34,46,dk,cream,4)
     box(w/2-31,101,62,37,'#a38657')
     pane(w/2-22,109,44,23,dk,cream,2,3)
     pagoda(w/2-67,136,134,20,mid,dk,cream,6)
     pagoda(w/2-47,97,94,17,mid,dk,cream,6)
     for(let x of [26,w-57]){box(x,0,31,h,dk);box(x,0,4,h,mid)}
     for(let i=0;i<9;i++)seg(w/2-44-i*11,204+i*i*1.44,w/2+44+i*11,204+i*i*1.44,mid,1.6)
   }
   striate(0,0,w,h,5,'#24180c13',45)
   texture(0,0,w,h,1310,true)
 }
 function journeys(){
   mast('战时迁徙')
   serifTitle('从焦作到城固',58,153,54,536)
   para(['抗战爆发后，焦作工学院先后迁往西安、天水。','1938 年，四校的工科力量在陕西城固汇合。'],584,129,26,39,ink,669,serif)
   frame(60,200,512,302,(w,h)=>courtyard(w,h,true))
   frame(590,200,670,302,(w,h)=>courtyard(w,h,false))
   caption('焦作工学院　河南焦作',60,536)
   caption('国立西北工学院　陕西城固',590,536)
   rule(571)
   const span=[['1931','私立焦作工学院'],['1938','合组国立西北工学院'],['1946','在河南洛阳复校'],['1949','迁回焦作原址']]
   seg(62,657,1258,657,gilt,2.5)
   for(let i=0;i<4;i++){
    const x=[62,345,700,1005][i]
    date(span[i][0],x,634,46)
    box(x,650,14,14,accent)
    text(span[i][1],x,714,28,ink,600,serif)
   }
   rule(753)
 }


 function tianjin(w,h){
   const dk='#263a40',m='#819495',lt='#ccd4cb'
   box(0,0,w,h,grad(0,h,'#93a8ad','#fbf8e6'))
   clouds(w,h*.6,'#fefae566')
   const py=(x,t)=>mix(180-.284*x,312+.079*x,t)
   const quad=(x,v,X,V,col)=>shape([x,py(x,v),X,py(X,v),X,py(X,V),x,py(x,V)],col)
   quad(38,0,w,.99,lt);quad(35,-.024,w,.013,dk)
   quad(42,.062,w,.257,m)
   for(let i=0;i<17;i++){
     let f=i/17,t=(i+1)/17
     let x=50+430*(.25*f+.75*f*f),u=50+430*(.25*t+.75*t*t),l=u-x
     quad(x,.074,u-l*.12,.241,'#f6f3e5')
     quad(x+l*.1,.084,u-l*.21,.231,dk)
     quad(x+l*.45,.084,x+l*.52,.231,m)
   }
   quad(38,.263,w,.288,dk);quad(40,.288,w,.31,'#ebeddf')
   quad(50,.314,478,.885,'#42595c')
   for(let j=0;j<4;j++)quad(58,.354+j*.142,477,.364+j*.142,'#879490')
   for(let i=0;i<=13;i++){
    const t=i/13,x=62+404*(.33*t+.67*t*t),u=5+t*15
    box(x,py(x,.321),u,py(x,.892)-py(x,.321),gradient(x,0,x+u,0,[lt,'#f6f5e7',m,'#657372']))
    quad(x-u*.15,.88,x+u*1.21,.921,'#e8e9dc')
    quad(x-u*.21,.316,x+u*1.23,.35,'#dde0d3')
    quad(x-u*.1,.359,x+u,.374,m)
    for(let n=0;n<4;n++)seg(x+u*(.44+n*.114),py(x,.389),x+u*(.44+n*.114),py(x,.869),'#53636859',.8)
   }
   quad(40,.927,w,.97,m);quad(23,.981,w,1.013,dk)
   for(let i=0;i<5;i++){
     let x=502+18*(i%2)
     quad(x,.35+i*.125,w,.455+i*.125,dk)
     quad(x+6,.35+i*.125,x+9,.455+i*.125,m)
   }
   tree(34,h+15,h+58,dk,'#57655b',.23);tree(w+24,h+14,288,dk,'#53625c',.25)
   for(let j=0;j<8;j++)clump(w*rnd()*.38,h-8,32,21,dk,'#677164',15)
   texture(0,0,w,h,1450,true)
 }
 function beijing(w,h){
   const dark='#233338',shadow='#657678',trim='#adb6b4',white='#d6dcd3'
   box(0,0,w,h,grad(0,h,'#becdcb','#f6f4e7','#abb5aa'))
   clouds(w,90,'#fffaf8a6')
   box(0,175,w,115,trim);box(0,141,w,23,'#858e81')
   for(let j=0;j<4;j++)for(let x=0;x<w;x+=22)pane(x,174+j*25,16,18,dark,trim,2,2)
   for(let [x,y,width,rows,dist] of [[10,111,163,4,true],[221,126,113,3,true],[342,72,252,5,false]]){
    box(x,y,width,210,white)
    shape([x,y,x-21,y+18,x-21,282,x,298],shadow)
    box(x-5,y-5,width+14,7,dark);box(x-5,y+8,width+12,5,shadow)
    let sh=dist?24:36
    for(let r=0;r<rows;r++){
     let n=dist?5:7
     let base=y+22+r*sh
     box(x+1,base-2,width-1,sh-.5,r%2?'#cfd5c9':'#ced1c6')
     for(let b=0;b<n;b++){
      let m=width/n
      pane(x+5+b*m,base,m-10,sh*.6,dark,shadow,2,3)
     }
     box(x,base+sh*.81,width,2,shadow)
    }
    if(!dist){
      arched(x+67,y+112,107,116,white,shadow,4)
      arched(x+80,y+127,82,100,shadow,dark)
      box(x+68,y+172,104,7,white)
      box(x+116,y+129,8,92,white)
      for(let j=0;j<5;j++)box(x+65-j*3,y+215+4*j,110+j*6,4,j%2?white:shadow)
    }
    pagoda(x-12,y-9,width+24,width*.145,shadow,dark,'#bcc6c1',8)
   }
   shape([0,h,0,277,w,300,w,h],'#a8aea1')
   shape([60,h,382,294,501,293,391,h],'#d7daca')
   for(let x of [14,68,148,196,238,328,575])tree(x,293,94+rnd()*55,'#35443f','#708070',.21)
   box(82,284,171,24,'#35443e')
   for(let x=80;x<256;x+=12)clump(x,286,12,8,'#424d42','#718575',8)
   texture(0,0,w,h,1790,true)
 }
 function academy(){
   mast('天津与北京')
   para(['1950 年，中国矿业学院在天津建立。','1952 年，北洋大学、唐山交通大学、','清华大学的采矿系并入学校。'],60,626,27,42,ink,548,serif)
   para(['1953 年，学校迁往北京，改称北京矿业学院。','在海淀区的学院路上，矿院与多所高校为邻。','1960 年，学校被确定为全国重点高校。'],667,626,26,42,ink,598,serif)
   frame(60,189,543,350,tianjin);frame(662,189,598,350,beijing)
   seg(633,113,633,729,'#72928cb0',1.75)
   for(let [x,yr,site] of [[60,'1950','中国矿业学院'],[662,'1953','北京矿业学院']]){
     date(yr,x,157,56);serifTitle(site,x+148,155,42,417)
   }
   note('天津校舍',60,577,22,accent);note('北京学院路校舍',665,577,22,accent)
   rule(754)
 }
 function terraces(w,h){
   box(0,0,w,h,grad(0,h,'#d5e0df','#f7f4db','#758888'))
   clouds(w,65,'#ebefe7')
   range(w,h,81,90,'#9bafae',9,-8)
   const high=range(w,h,125,129,'#688082',7,-24)
   group(()=>{
    c.beginPath();c.moveTo(high[0],high[1]);for(let i=2;i<high.length;i+=2)c.lineTo(high[i],high[i+1]);c.closePath();c.clip()
    for(let i=0;i<44;i++){
     let x=rnd()*w,y=35+rnd()*145,wd=40+rnd()*285
     line([x,y,x+wd*.3,y+38,x+wd*.63,y+47,x+wd*.86,y+73,x+wd,y+99],'#d0d6c020',3+rnd()*9)
     for(let j=0;j<5;j++)seg(x+15*j,y+4*j,x+.53*wd+12*j,y+76+8*j,'#263c4230',1.2)
    }
   })
   range(w,h,188,67,'#455e63',6,24)
   range(w,h,281,51,'#88988b',4,0)
   const forest=(x,y,wid,n,h)=>{
     for(let i=0;i<n;i++){
       const u=rnd()*wid
       clump(x+u,y-h*.6+rnd()*h,h*.45,h*.65,'#334b49','#536c60',8)
     }
   }
   function hall(x,y,z,n,r){
    let wd=n*z,ht=r*z*.86+7
    box(x,y-ht,wd,ht,'#c5c6ae')
    shape([x,y-ht,x-z*2,y-ht-5,x-z*2,y-6,x,y],'#89958c')
    shape([x-6,y-ht+1,x-z*2-5,y-ht-7,x+wd-z*1.5,y-ht-7,x+wd+5,y-ht+1],'#394e50')
    for(let j=0;j<r;j++){
     const yy=y-ht+j*z*.86+3
     for(let col=0;col<n;col++){
      box(x+col*z+2,yy,z*.72,z*.56,'#34484d')
      box(x+col*z+z*.5,yy,1,z*.56,'#b8bdaa')
     }
     seg(x,yy+z*.69,x+wd,yy+z*.69,'#677975',1.1)
    }
    box(x-2,y,wd+6,4,'#485b55')
   }
   forest(42,267,w-70,115,20)
   hall(257,225,8,15,2);hall(499,218,8,11,3);hall(675,227,9,18,3)
   forest(235,259,532,69,17)
   hall(101,292,12,15,3);hall(303,284,11,11,4);hall(450,285,13,18,3);hall(739,288,12,6,3);hall(842,287,12,16,4)
   forest(0,309,w-14,112,14)
   shape([0,356,w,308,w,469,0,469],'#77877d')
   for(let i=0;i<12;i++){
    let y=321+i*14
    line([0,y+31,253,y+12,392,y+17,634,y+13,824,y-8,w,y-13],i%3?'#405954':'#bfbaa1',2.5)
   }
   hall(215,367,13,17,2);hall(536,355,11,12,2);hall(774,349,14,15,3)
   for(let x of [0,46,153,345,711,1021,1117,w-34]){
    tree(x,430,95+rnd()*141,'#293f42','#4e6962',.217)
   }
   for(let i=0;i<45;i++)clump(rnd()*w,h-9,30,12+rnd()*24,'#293f42','#4b665b',9)
   texture(0,0,w,h,3702,true)
 }
 function sichuan(){
   mast('四川矿业学院')
   frame(0,115,W,439,terraces)
   box(0,112,W,3,gilt);box(0,551,W,3,gilt)
   date('1970',62,646,58);date('1978',260,646,58)
   seg(193,626,246,626,accent,3)
   serifTitle('华蓥山下的三汇坝',60,726,46,462)
   seg(542,601,542,737,gilt)
   para(['学校从北京迁至合川，在三汇坝办学，','校名改为四川矿业学院。','1978 年，学校开始向江苏徐州迁移。'],588,629,30,49,ink,658,serif)
 }


 function block(x,y,w,h,n,r,base,win,frame){
   box(x,y,w,h,base)
   for(let a=0;a<r;a++){
    let ht=h/(r+.34),z=y+ht*(a+.2)
    box(x,z,w,ht*.64,frame)
    for(let b=0;b<n;b++){
     const stride=w/n
     box(x+b*stride+2,z+1,stride-4,ht*.57,rnd()<.33?'#606c70':win)
     if(stride>14)seg(x+(b+.5)*stride,z+1,x+(b+.5)*stride,z+ht*.56,frame,1.25)
    }
    box(x,z+ht*.72,w,1,win)
   }
   box(x-3,y-3,w+6,5,frame)
 }
 function wenchang(w,h){
   box(0,0,w,h,grad(0,h,'#a8b7b7','#e8e3cf','#ece0ca','#87a075'))
   clouds(w,h*.36,'#fef9e588',52)
   range(w,h,147,74,'#9ea397')
   range(w,h,178,58,'#707d71')
   for(let i=0;i<13;i++){
    const u=rnd()*w,r=2+Math.floor(3*rnd())
    block(u,249-r*15,134,r*15,13,r,'#c6bfa6','#606d6a','#ada992')
   }
   grove(w,267,29,58,'#526049','#849073')
   block(35,221,241,92,14,4,'#c8bc9e','#414f52','#9a967c')
   block(532,213,183,105,10,4,'#e6d8bb','#3b4f51','#aca48b')
   box(0,303,w,h-303,'#7b8c64')
   shape([0,341,294,305,424,305,w,345,w,h,0,h],'#859369')
   block(167,86,398,205,20,8,'#e4d9c1','#374348','#b5a27d')
   box(157,80,422,7,'#dfd5bb');box(165,86,402,4,'#777765')
   for(let i=0;i<=20;i++)seg(167+i*19.9,90,167+i*19.9,285,'#f6e5c8',2.7)
   box(314,261,98,39,'#354344');box(308,256,109,6,'#b7a37f')
   for(let n=0;n<6;n++)box(317+n*18,267,4,35,'#dbc6ab')
   for(let x of [48,468]){
    block(x,252,206,46,14,2,'#e5cda9','#464e48','#b6a47e')
    box(x-4,245,214,10,'#cfb47e')
   }
   shape([332,300,398,300,493,h,197,h],'#d7c8a6')
   for(let s of [-1,1]){
     let x=s<0?18:435
     for(let ix=0;ix<8;ix++)tree(x+ix*38,323-rnd()*9,65+rnd()*49,'#414c35','#687342',.21)
     for(let p=0;p<5;p++){
       let u=365+s*(69+p*46),y=331+p*21
       dot(u,y,52,9,'#d3c8a8')
       clump(u,y-19,38,20,'#364b34','#667846',28)
     }
     tree(s<0?21:w-14,h,171,'#334337','#676948',.16)
   }
   // Fountain, paving and flagpole along the Wenchang campus axis.
   dot(366,397,113,29,'#d1ceb2')
   dot(366,395,104,23,'#839e93');oval(366,395,93,18,'#f6ecd8',3)
   dot(366,392,44,10,'#66733f');dot(366,390,27,7,'#beb394')
   seg(366,196,366,391,'#403a31',3)
   dot(366,195,3,4,'#7f6048')
   shape([368,197,403,204,430,216,427,242,393,225,368,224],'#a6462f')
   shape([403,204,430,216,421,220,398,216],'#8e3524')
   for(let i=0;i<126;i++){
    const a=rnd()*TAU,r=rnd()*42
    dot(366+Math.cos(a)*(52+r),384+Math.sin(a)*13-rnd()*r*.4,1.3,1.6,'#faf1d590')
   }
   texture(0,0,w,h,3150)
 }
 function xuzhou(){
   mast('徐州办学')
   frame(490,128,770,461,(w,h)=>wenchang(w,h))
   caption('文昌校区主楼与广场',490,630)
   date('1978',57,219,86)
   serifTitle('迁建徐州',60,302,61,373)
   rule(345,60,405)
   para(['从三汇坝到徐州，','学校恢复使用','“中国矿业学院”校名。','在金山东路建设的校园，','今天称为文昌校区。'],60,400,30,51,ink,400,serif)
   seg(61,670,1260,670,gilt,2)
   date('1981',60,745,49)
   text('学校成为全国首批博士学位授予单位之一。',206,739,30,ink,500,serif)
 }
 function boundBook(x,y,w,h,col,edge,title){
  const off=63
  shape([x,y,x+w,y,x+w+off,y-32,x+off,y-32],col,'#44392c',2)
  shape([x+w,y,x+w+off,y-32,x+w+off,y-32+h,x+w,y+h],'#dad1af','#6d5b43',2)
  for(let t=0;t<10;t++)seg(x+w+2,y+3+t*.085*h,x+w+off-2,y-27+t*.085*h,'#84775c',1.35)
  box(x,y,w,h,grad(y,y+h,col,edge,col))
  rim(x,y,w,h,'#362d21',2)
  for(let t of [18,24,w-46,w-42,w-16])seg(x+t,y+2,x+t,y+h-2,'#dac38a',2.25)
  text(title,x+48,y+.7*h,h*.493,'#f9eac3',500,serif,'left',w-116)
 }
 function booklife(w,h){
   box(0,0,w,h,grad(0,h,'#cdbea2','#eee3ca','#beaa8b'))
   for(let x=0;x<w;x+=48)seg(x,0,x,h,'#ffffff55',1.5)
   for(let y=10;y<h;y+=48)seg(0,y,w,y,'#ffffff55',1.5)
   for(let i=0;i<26;i++){
     let x=16+rnd()*(w-30),y=27+rnd()*187
     seg(x-6,y,x+6,y,'#83765e6d',1.2);seg(x,y-6,x,y+6,'#83765e6d',1.2)
   }
   dot(341,419,320,53,'#3d332747',.011)
   at(15,176,.91,()=>{
    boundBook(0,222,421,65,'#463229','#734c34','采矿')
    boundBook(13,157,391,64,'#2f3c36','#536357','冶金')
    boundBook(45,101,400,54,'#69552e','#957441','测量')
   })
   // Mid-century optical theodolite silhouette with tripod and sights.
   at(513,149,.97,()=>{
    let metal='#27352f',brass='#a08757',light='#d0b577'
    for(let s of [-1,1]){
     seg(14*s,98,133*s,337,'#4a402c',18)
     seg(14*s,98,133*s,337,'#a57c45',8)
     seg(23*s,118,47*s,168,metal,21)
     seg(109*s,287,123*s,315,metal,17)
    }
    seg(7,111,26,355,'#a87e49',19);seg(1,113,21,355,metal,4)
    box(-60,85,127,24,metal);dot(3,86,63,14,'#55685a');oval(3,84,60,12,light,3)
    for(let x of [-38,5,45]){box(x-6,67,12,27,metal);box(x-10,66,20,6,brass)}
    dot(0,55,62,13,metal);box(-61,46,123,11,metal);dot(0,48,61,12,'#586454')
    for(let s of [-1,1])box(s*52-9,-53,18,105,metal)
    dot(0,-19,58,63,metal);dot(0,-19,51,56,brass);dot(0,-19,39,43,metal);oval(0,-19,46,50,light,2.4)
    for(let j=0;j<48;j++){
     let a=j/48*TAU
     seg(43*Math.sin(a),-19+47*Math.cos(a),49*Math.sin(a),-19+52*Math.cos(a),'#f6d688',1.3)
    }
    dot(0,-19,20,20,'#576654');dot(0,-19,12,12,light)
    group(()=>{
      c.rotate(-.18)
      box(-90,-81,171,31,metal);box(-72,-76,116,6,'#516257')
      box(-114,-89,36,47,metal);box(-116,-87,6,44,brass)
      for(let x of [-75,53,75])box(x,-84,6,38,brass)
      box(81,-75,27,19,'#374338');box(99,-78,8,26,metal)
    })
    for(let y of [22,78]){box(56,y,24,6,brass);box(77,y-5,11,16,metal)}
   })
   texture(0,0,w,h,1400)
 }
 function books(){
   mast('校名沿革与学科建设')
   serifTitle('中国矿业大学',60,169,66,615)
   date('1988 — 2000',747,163,51)
   frame(60,219,644,507,booklife)
   caption('工科书籍与测量仪器示意',60,763)
   seg(745,223,745,719,gilt,2)
   for(const [y,yr,tx] of [
    [260,'1988',['在徐州办学十年后，','学校更名为中国矿业大学。']],
    [448,'1997',['学校成为国家“211 工程”','建设高校。']],
    [631,'2000',['学校转由教育部直属管理。']]
   ]){
    box(738,y-18,14,14,accent)
    date(yr,791,y,44)
    para(tx,790,y+57,31,46,ink,460,serif)
   }
 }


 function mine(w,h){
   for(let t=0;t<w;t+=48)seg(t,0,t,h,'#88c4dd33',1)
   for(let t=0;t<h;t+=48)seg(0,t,w,t,'#88c4dd33',1)
   range(w,h,155,70,'#265580',5)
   range(w,h,181,50,'#416d8a',3)
   for(let u of [58,125,420,525]){
    const wd=u<100?61:93
    box(u,164,wd,49,'#346079');rim(u,164,wd,49,'#e1d6ba',1.4)
    for(let k=0;k<6;k++)pane(u+wd*.129*k+8,173,wd*.089,21,'#abcbd0','#2a4760',2,1)
    box(u-5,157,wd+10,7,'#b1c9c8')
   }
   box(0,211,w,h-211,'#567178')
   const seam=(x)=>Math.sin(x/89+.13)*23+Math.cos(x/49)*4+x*.065
   const layers=['#6f898d','#a79574','#234154','#183042','#476276','#987a54','#744e36','#101f32','#917f64','#56626a','#8c795b']
   for(let j=0;j<layers.length;j++){
     let y=250+24*j
     const a=[0,h]
     for(let i=-3;i<=w+10;i+=11)a.push(i,y+seam(i)+rnd()*3)
     a.push(w+9,h);shape(a,layers[j],'#d0c396',1.35)
   }
   for(let n=0;n<830;n++){
    const x=rnd()*w,y=236+rnd()*372,r=3+rnd()*12,s=seam(x+r)-seam(x)
    seg(x,y,x+r,y+s,'#f8dba337',rnd()*1.25+1)
   }
   for(let a of [341,453]){
    box(262,a,410,14,'#142537')
    rim(262,a,410,14,'#ffd995',2)
    for(let t=0;t<18;t++)seg(317+t*20,a+2,317+t*20,a+11,'#ebcba5ab',2)
   }
   box(268,211,44,272,'#15293b');rim(268,211,44,272,'#e8c38c',3)
   seg(289,203,289,481,'#ecbc84',1.5)
   for(let j=0;j<7;j++)seg(272,251+j*31,279,251+j*31,'#eee9d2')
   box(279,284,24,24,'#d6ad69')
   for(let t=0;t<3;t++)box(281+t*8,287,5,17,'#1f4258')
   tower(289,211,193,'#f6dc9d','#b8ced4')
   box(0,207,w,5,'#c4b08c')
   seg(363,36,481,36,'#e9e3c9',1.65);seg(363,36,314,60,'#e9e3c9',1.65)
   text('井架',493,45,24,'#f3e5c4')
   line([278,312,178,276,86,276],'#fcf6df',2)
   text('井筒',87,264,23,'#fff7df')
   line([443,341,493,298,590,298],'#ffebc2',2)
   text('巷道',501,290,24,'#fff5df')
   line([152,446,115,505,37,505],'#ffeec4',2)
   text('煤层',41,538,24,'#fff8e1')
   for(let p of [[314,60],[278,312],[443,341],[152,446]])dot(...p,4.2,4.2,'#fff2d2')
 }
 function engineering(){
   mast('学科建设')
   frame(602,118,658,561,mine)
   serifTitle('矿业与安全',58,193,62,516)
   rule(229,60,522)
   for(let [i,t,d] of [[0,'2004',['学校正式设立研究生院。']],[1,'2017',['学校入选首轮“双一流”','建设高校名单。']],[2,'2022',['第二轮建设启动。矿业工程和','安全科学与工程是学校重点','建设的两大学科群。']]]){
     const y=300+i*150
     date(t,60,y,49)
     para(d,62,y+44,28,39,ink,495,serif)
   }
   text('矿井剖面示意',1260,719,23,ink,400,sans,'right')
   rule(758)
 }
 function lakeside(w,h){
   box(0,0,w,h,grad(0,h,'#7bafb9','#bdcfc2','#ffda8c','#cf9571'))
   const sky=c.createRadialGradient(w*.69,100,6,w*.69,100,260)
   sky.addColorStop(0,'#fff7d9d0');sky.addColorStop(1,'#fff8b500')
   box(0,0,w,h,sky)
   clouds(w,167,'#f3edd0af',74)
   range(w,h,163,65,'#9d9290',2,-24)
   range(w,h,181,58,'#697578',2,-13)
   range(w,h,198,37,'#485e60',1,-9)
   for(let a of [0,115,890,1045])block(a,192,167,81,11,5,'#c7c4af','#4e5c59','#b3b4a2')
   grove(w,267,29,35,'#414f43','#697043')
   box(268,144,180,119,'#a4957c');block(286,160,174,109,11,6,'#a29f93','#586168','#8c8f81')
   box(381,112,462,144,'#d4b290')
   box(818,120,58,146,'#c7a77c')
   for(let x of [834,852])pane(x,135,13,94,'#4e5753','#dbbd8b',6,1)
   frame(408,56,394,194,()=>{
    const gl=gradient(0,0,394,0,['#223943','#355661','#597378','#203c4d','#213e50','#475858'])
    box(0,40,394,151,gl)
    for(let i=0;i<44;i++){
      let f=i/44,t=(i+1)/44
      let x=197-197*Math.cos(f*PI),x2=197-197*Math.cos(t*PI)
      let q=1-Math.sin(f*PI),top=25+14*q,base=193-6*q
      box(x,top,x2-x,base-top,gl)
      for(let k=0;k<11;k++){
        const y=top+9+(base-top-14)/11*k
        box(x+1,y,x2-x-1.3,9+k*.26,rnd()<.22?'#a2adb13a':'#b2cdd11c')
        if(k===0||k===2||k===7||k===9)box(x,y,x2-x,.94,'#b8ccd485')
        else box(x,y,x2-x,1.15,'#233942')
      }
      box(x,top,Math.max(1,(x2-x)*.16),base-top,'#152d38')
      box(x+1,top,Math.max(.7,(x2-x)*.065),base-top,'#abc1b286')
      if(i>20&&i<33)box(x+1,top,x2-x-2,base-top,gradient(245,0,323,0,['#fff4c217','#fff0a694','#efd2940e']))
    }
    for(let j=0;j<104;j++){
     const f=j/104,x=197-197*Math.cos(f*PI),y=18+16*(1-Math.sin(f*PI))
     box(x,y,1.16,11,'#192f38');box(x,y+9,3.8,1.7,'#384341')
    }
    box(176,172,47,23,'#c8b896');box(180,176,39,19,'#1a2c30')
   })
   box(378,74,30,190,'#d6bf97')
   box(800,79,29,185,'#e5c597')
   for(let x of [389,813])seg(x,91,x,241,'#a2855c',2)
   // Square stone clock tower to the viewer's left of the bowed curtain wall.
   box(290,27,41,229,'#ddc69e')
   shape([331,27,348,36,348,251,331,256],'#817a6c')
   for(let yy=34;yy<254;yy+=14)seg(290,yy,331,yy,'#908a753b',1.2)
   for(let i=0;i<5;i++)box(296+i*6,93,3,140,'#7f7768')
   box(290,68,41,6,'#9f855f');box(287,23,46,5,'#e1d1b0')
   dot(310,47,15.2,15.2,'#f9f5d9');oval(310,47,15.2,15.2,'#5a564d',2)
   for(let i=0;i<12;i++)dot(310+Math.cos(i*PI/6)*12.8,47+Math.sin(i*PI/6)*12.8,1,1,'#39444a')
   line([302,42,310,47,317,38],'#2d474b',2.1)
   shape([0,276,323,238,497,247,789,244,w,274,w,308,0,308],'#bdb292')
   for(let k=0;k<6;k++)seg(469-k*10,260+k*4,744+k*8,260+k*4,'#8c846f',1.6)
   shape([379,277,403,256,489,259,468,279],'#6d8131')
   shape([715,259,846,254,905,274,752,278],'#687433')
   seg(289,285,927,285,'#e1c194',3)
   for(let x of [196,284,375,491,698,821,919,1045]){
    tree(x,281,58+rnd()*44,'#45482b','#687437',.33)
    for(let j=0;j<17;j++){
      const z=x+rnd()*48-24
      seg(z,241-rnd()*29,z+rnd()*6-3,268+rnd()*9,'#48532ef2',1+rnd()*2)
    }
   }
   const shore=292
   box(0,shore,w,h-shore,grad(shore,h,'#a38962','#5d817e','#30596b'))
   function reflection(x,wd,ht,base){
    for(let i=0;i<Math.floor(ht*1.4);i++){
      let t=rnd(),y=shore+t*ht,x1=x+Math.sin(y*1.22)*6+rnd()*16
      box(x1,y,wd*(.95+rnd()*.08),1.7+rnd()*3,base)
    }
   }
   reflection(394,413,176,'#203b48ae');reflection(290,39,181,'#e7b773b8')
   for(let x of [193,280,370,482,698,817,917,1040])reflection(x-24,49,73,'#34452d91')
   for(let n=0;n<420;n++){
    let x=rnd()*w,y=shore+(h-shore)*rnd()
    seg(x,y,x+13+37*rnd(),y,'#f6e2a53b',.9+rnd())
   }
   for(let k=0;k<320;k++){
    let t=rnd(),u=rnd()-.5,y=shore+t*(h-shore)
    box(641+u*(107+139*t),y,rnd()*33+3,rnd()*2+.45,'#ffde8e99')
   }
   for(let n=0;n<5;n++){
     const x=923+32*n,y=74-6*n+(n-2)**2*3.5
     line([x-6,y-2,x,y,x+5,y-5],'#46585a',1.4)
   }
   texture(0,0,w,h,2800)
 }
 function waterside(){
   mast('南湖校区')
   serifTitle('镜湖畔的新馆',59,157,50,510)
   text('中国矿业大学图书馆',1258,154,26,gilt,400,sans,'right')
   frame(60,191,1200,433,lakeside)
   rim(60,191,1200,433,'#d7ba86')
   date('2007',60,693,45)
   date('2008',576,693,45)
   para(['南湖校区图书馆落成。'],60,750,28,36,ink,454,serif)
   seg(530,659,530,753,gilt,1.3)
   text('主馆从文昌迁来，3 月 10 日正式启用。',576,750,29,ink,500,serif)
 }


 function miners(w,h){
   const dk='#352821',dark='#524234',copper='#996333',gold='#cc955a',lt='#f6d192'
   box(0,0,w,h,gradient(0,0,w,h,['#ceb278','#f7e8cb','#cda878']))
   range(w,h,174,76,'#b29a71',4,53)
   range(w,h,242,60,'#9e7d55',3,23)
   for(let t=0;t<4;t++){
    const x=25+t*107,y=242-18*Math.sin(t*2)
    box(x,y,106,68,'#776348')
    for(let j=0;j<7;j++)pane(x+4+j*14,y+4,8,26,'#43372e','#88744f',2,1)
    shape([x-3,y+1,x+45,y-23,x+110,y+1],dark)
    seg(x,y+36,x+102,y+36,dk,3)
   }
   tower(220,257,194,dk,dark)
   for(let x of [27,53,393]){
    box(x,136,16,145,dark);box(x-3,138,22,10,dk)
    for(let i=0;i<17;i++)seg(x,147+i*7,x+16,147+i*7,dk)
   }
   grove(w,326,23,52,'#5d5139','#827447')
   box(0,321,w,h-321,grad(321,h,'#80633e','#433124'))
   for(let q=0;q<12;q++)seg(12,327+q*17,w-13,315+q*17,'#32271e7a',1.8)
   // Faceted coal specimen on the near edge of the worktable.
   at(217,466,.92,()=>{
    let p=[-187,29,-171,-53,-108,-100,-72,-141,7,-154,64,-113,129,-89,185,13,99,45,17,54,-110,51]
    dot(1,51,217,22,'#30251e')
    shape(p,'#282620','#211d1b',5)
    let fc=['#4a443b','#73695d','#373532','#211f1e','#544d43','#37322f','#2a2926','#161b1a','#41423b','#2c2b27','#504a42']
    for(let i=0;i<p.length;i+=2){
     let n=(i+2)%p.length
     let xc=p[i]*.65+rnd()*31,yc=p[i+1]*.61-10
     shape([p[i],p[i+1],p[n],p[n+1],xc,yc],fc[i/2],'#322e29',1.5)
     shape([p[n],p[n+1],xc,yc,-15,-42],fc[(i+4)%fc.length],'#33302c',1.4)
    }
    for(let q=0;q<110;q++){
     const x=rnd()*245-125,y=rnd()*86-74
     seg(x,y,x+3+rnd()*19,y-7-rnd()*6,'#bfa99255',1.5)
    }
    line([-171,-53,-86,-91,-65,-75,-23,-112,49,-102,128,-88],'#938976',2.2)
   })
   at(510,307,1,()=>{
    const metal=(x,w)=>gradient(x,0,x+w,0,[dk,copper,lt,copper,dk])
    const turned=(y,a,r)=>{box(-a,y,a*2,r,metal(-a,a*2));oval(0,y,a,7,gold,2);dot(0,y+r,a,5,dark);dot(0,y,a,6,metal(-a,a*2))}
    dot(0,206,108,22,'#28211c8c')
    path('M -48 -122 C -67 -240 -54 -248 0 -265 C 50 -257 61 -209 49 -118',null,dk,9)
    path('M -48 -122 C -67 -240 -54 -248 0 -265 C 50 -257 61 -209 49 -118',null,gold,2)
    turned(161,85,30);turned(108,72,51);turned(93,82,13)
    box(-62,-2,124,96,gradient(-62,0,62,0,[dark,'#edba66','#ffe9a3','#e1ab66',dark]))
    for(let x of [-66,-30,30,66]){
     box(x-4,-25,8,122,metal(x-4,8))
     box(x-6,87,12,9,dark)
    }
    turned(-19,77,16);turned(-156,62,133)
    for(let y=-145;y<-31;y+=6)seg(-60,y,60,y,dk,2.8)
    box(-55,-149,7,126,metal(-55,7));box(48,-149,7,126,metal(48,7))
    turned(-163,70,12);turned(-185,48,17)
    for(let x=-29;x<=29;x+=14)dot(x,-174,3,4,dark)
    oval(0,132,25,17,dk,3);dot(0,132,10,9,copper)
   })
   texture(0,0,w,h,2834)
 }
 function alumni(){
   mast('校友与馆藏')
   serifTitle('一号毕业证',58,185,65,492)
   seg(62,216,514,216,gilt,2.2)
   text('校友　张广石',62,279,38,accent,700,serif)
   para(['张广石原名张世忠。','1912 年 12 月，他从焦作路矿','学堂毕业，领到编号为第一号','的毕业证。次年，他到矿厂','实习，任“练习工程师”。'],62,353,28,46,ink,473,serif)
   rule(575,60,517)
   para(['2013 年，他的儿子张印将这份','毕业证捐赠给中国矿业大学。'],62,643,28,47,ink,478,serif)
   frame(591,133,668,551,miners)
   rim(591,133,668,551,'#6c4e36')
   caption('矿山、煤样与矿灯示意',591,730)
 }
 function campus(w,h){
   const building='#774e34',street='#ad9e72',sky='#6a9c9b'
   box(0,0,w,h,grad(0,h,'#ede6cb','#e8d7b3'))
   const draw=(points,width=8)=>{
     line(points,street,width+3);line(points,'#f8eed6',width)
   }
   // Schematic north-up relationships, drafted with no embedded tiles.
   for(let x=22;x<w;x+=51)seg(x,0,x,h,'#72562222',1)
   for(let y=12;y<h;y+=51)seg(0,y,w,y,'#72562222',1)
   let p=(x,y)=>[348+x*.646,448-y*.537]
   const coords=(xy)=>xy.flatMap(q=>p(...q))
   const road=(xy,w)=>draw(coords(xy),w)
   for(let i=0;i<315;i++){
     const a=rnd()*TAU,t=rnd()*.35+.62
     clump(w*.49+Math.cos(a)*w*t*.53,h*.49+Math.sin(a)*h*t*.51,9,8,'#a7ac75a3','#c0b57aa0',8)
   }
   const blue=coords([[-381,-150],[-382,10],[-344,80],[-170,80],[-89,96],[-41,89],[8,45],[53,10],[115,94],[87,150],[-68,307],[74,477],[145,603],[213,686],[307,642],[523,592],[573,526]])
   line(blue,sky,9)
   shape(coords([[-178,89],[-31,90],[-5,137],[-21,199],[-81,284],[-72,315],[78,477],[-57,311],[93,151],[117,93],[53,8],[10,29],[-4,9]]),sky)
   line(coords([[-81,287],[-70,319],[78,479]]),sky,10)
   const wb=coords([[-388,77],[-407,15],[-405,-223],[-362,-277],[-232,-320]])
   line(wb,sky,9)
   road([[597,318],[531,350],[544,510],[500,554],[217,617],[123,636],[-225,172],[-364,135],[-405,98],[-443,-20],[-443,-293]],10)
   road([[531,350],[436,169],[240,-13],[72,-255],[-111,-320],[-168,-293]],10)
   road([[-350,-181],[-350,44],[-223,172]],7)
   road([[-355,47],[-126,55],[-6,0],[140,-42],[232,-13]],7)
   road([[123,636],[0,740],[-210,784],[-349,614],[-220,513],[-169,583]],8)
   road([[-344,506],[-225,390],[-140,305],[-66,259],[36,200],[311,487]],7)
   road([[119,531],[-41,305],[113,118],[246,-5]],7)
   road([[363,717],[346,570],[318,499],[91,189]],16)
   road([[450,434],[221,160],[101,69],[14,28]],5)
   road([[81,558],[450,148]],6)
   group(()=>{
    c.translate(...p(-243,683));c.rotate(.031)
    dot(0,5,46,32,'#72522e47');dot(0,0,46,32,'#b57e4a')
    dot(0,0,37,26,'#fff3ce');dot(0,0,35,23,'#8a6641')
    for(let k=0;k<9;k++)seg(-30+7*k,-14,-28+7*k,14,'#d9b07b',2)
   })
   const footprint=(x,y,theta,kind=0)=>{
    group(()=>{
     c.translate(...p(x,y));c.rotate(theta)
     const outline=(dx,dy,wd,ht)=>{
      box(dx+2,dy+4,wd,ht,'#66543559');box(dx,dy,wd,ht,building)
      box(dx+1.5,dy+1.5,wd-3,ht-3,'#c58e56')
      seg(dx+1,dy+1,dx+wd-1,dy+1,'#f4d18f',1.1)
     }
     if(kind===1){
       for(let y of [-15,3,19])outline(-24,y,47,8)
       outline(11,-13,7,37)
     }else{
       outline(-24,-19,51,8);outline(-21,-17,9,34);outline(12,-19,9,36)
       if(!kind)outline(-21,10,41,8)
     }
    })
   }
   for(let p of [[-286,-44,0,1],[-183,-21,0,1],[-282,-151,0,1],[-184,-207,0,1],[-73,-208,0,1],
     [447,469,.77,2],[455,336,.79],[355,207,.79],[244,89,.79,2],[165,170,.79],
     [241,280,.79],[328,360,.79,2],[108,383,.82],[193,512,.86,2],[-318,568,.66,2]])footprint(...p)
   group(()=>{
    c.translate(...p(339,519))
    path('M-50 -10 L-26 -23 Q 0 25 35 -21 L 55 -5 Q 13 49 -50 1Z',building)
    path('M-48 -13 L-26 -25 Q 0 20 35 -26 L 53 -10 Q 13 41 -48 -3Z','#ba783d','#704928',2)
    path('M-41 -14 Q 3 33 43 -17',null,'#f7d18d',3)
    dot(0,-12,3.5,3.5,'#734320')
   })
   group(()=>{
    c.translate(...p(-97,166));c.rotate(.12)
    path('M -30 -25 L 15 -25 A 27 27 0 0 1 13 30 L -32 30 Z','#764a31')
    path('M -28 -29 L 15 -29 A 27 27 0 0 1 13 26 L -30 26 Z','#bb8449','#75472c')
    box(-21,-21,20,36,'#e7daaf');box(3,-18,9,34,'#e7daaf')
    line([19,-22,27,-14,30,0,24,17],'#794c2f',4)
   })
   function flag(name,x,y,dx,dy,align='left'){
    const [u,v]=p(x,y),tx=u+dx,ty=v+dy
    line([u,v,tx+(align==='left'?-9:9),ty-8],'#59402d',2)
    dot(u,v,4.6,4.6,'#7c3f28');dot(u,v,2,2,'#faeac9')
    c.strokeStyle='#f4e9cb';c.lineWidth=5;c.lineJoin='round'
    c.font='600 24px '+sans;c.textAlign=align;c.strokeText(name,tx,ty)
    text(name,tx,ty,24,'#483729',600,sans,align)
   }
   flag('北门',360,680,45,-24)
   flag('博物馆',346,518,74,-17)
   flag('体育馆',-242,686,-60,-32,'right')
   flag('图书馆',-95,173,-69,-9,'right')
   flag('镜湖',29,81,51,41)
   flag('博学楼群',-193,-144,-84,51,'right')
   flag('学院大道',191,328,-57,-15,'right')
   text('北',729,75,22,accent,700,serif,'center')
   shape([729,83,720,117,729,111,738,117],accent)
   seg(729,101,729,138,accent,2.5)
   texture(0,0,w,h,2900)
 }
 function university(){
   mast('校园风貌')
   frame(58,130,787,611,campus)
   rim(58,130,787,611,'#957647',2);rim(64,136,775,599,'#957647',1)
   serifTitle('中国矿业大学',883,188,52,385)
   text('徐州　南湖校区',886,237,28,accent)
   rule(273,884,1259)
   para(['从北门进入校园，','迎面可见博物馆。','走过学院大道，','可在镜湖边望见图书馆。'],887,340,28,48,ink,378,serif)
   para(['站在图书馆前的石阶上，','隔着镜湖，可以看见对岸','映月台的白色篷顶。'],887,554,27,46,ink,375,serif)
   rule(686,887,1258)
   caption('图为南湖校区局部示意',886,733,accent,366)
 }
 ;[founder,journeys,academy,sichuan,xuzhou,books,engineering,waterside,alumni,university][idx]()
 texture(0,0,W,H,4057)
 return el
}

