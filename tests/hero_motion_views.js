// Called in the isolated manual QA runtime. Every picture is a WebGL
// frame from game.render; the offscreen canvas adds labels and spacing.
window.motionSheets = {
 '01': ['步态与转向',[
  ['步行','walk',5,0,0,-1.47,3.38,49,9],
  ['慢跑','run',5,1,2,2.16,3.43,50,6],
  ['急转身','turn',5,0,0,-1.04,3.59,0,5],
  ['助跑起跳与落地','jump',5,0,0,1.54,3.88,1,11]
 ]],
 '02': ['阶梯与翻越',[
  ['图书馆上楼','up',19,0,0,-1.29,3.27,92,6],
  ['图书馆下楼','down',19,1,0,-1.16,3.29,104,6],
  ['矮栏翻越 · 支撑侧','vault',0,0,0,1.36,3.77,2,8],
  ['矮栏翻越 · 摆腿侧','vault',0,1,0,-1.45,3.77,2,8]
 ]],
 '03': ['上下车与乘车',[
  ['电动车上车','mount',1,1,0,-1.66,3.92,2,12],
  ['共享单车下车','bike',6,0,0,1.53,3.89,1,12],
  ['轿车离座与下车','car',4,0,0,1.65,4.03,10,13],
  ['校车登车与扶杆','bus',3,1,0,-1.53,3.99,27,12]
 ]],
 '04': ['校园生活',[
  ['阶梯教室 · 入座与起身','lecture',15,1,0,-1.24,3.14,0,0],
  ['图书馆 · 入座阅读','read',20,0,0,-1.37,2.97,16,11],
  ['梅苑餐厅 · 进餐','meal',16,0,0,-1.12,2.73,54,43],
  ['体育馆 · 接球后跳投','court',21,1,2,1.52,4.25,0,11]
 ]],
 '05': ['侧移与后撤',[
  ['男生 · 横移换向','strafe',5,0,0,3.08,3.45,62,7],
  ['女生 · 横移换向','strafe',5,1,2,.21,3.45,59,8],
  ['男生 · 后撤慢跑','retreat',5,0,1,-1.36,3.39,65,5],
  ['女生 · 后撤快走','retreat',5,1,0,1.18,3.39,10,8]
 ]]
}
window.motionSheet=id=>{
 const [title,rows]=motionSheets[id],records=[]
 const w=412,h=508,gap=7,pad=35,caption=58,head=100
 const board=document.createElement('canvas')
 board.width=w*6+gap*5+pad*2;board.height=head+rows.length*(h+caption)+pad
 const ctx=board.getContext('2d',{alpha:false})
 const font=(weight,size)=>weight+' '+size+'px "Microsoft YaHei",sans-serif'
 ctx.fillStyle='#121d25';ctx.fillRect(0,0,board.width,board.height)
 ctx.font=font(600,42);ctx.fillStyle='#f1f4f6';ctx.fillText(title,pad,64)
 ctx.font=font(400,23);ctx.fillStyle='#a6bac5';ctx.textAlign='right'
 ctx.fillText('南湖 1909     /     实机动作校验    '+id+'     /     物理时步 1/120 秒    ·    帧号按 60 Hz 标注',board.width-pad,62)
 ctx.textAlign='left'
 let y=head
 for(const [label,action,spot,female,style,angle,d,first,stride] of rows){
  Object.assign(game.options,{female:!!female,style,weather:'sun',glasses:false,timeRate:0,outfit:0,bag:true,alt:0})
  s.style();s.weather='sun';game.enter(spot);s.timeOfDay(15.18)
  game.menu.instant=true;hud.visible=false;game.recording=true
  const p=s.player
  let heading=s.cam.yaw
  const tick=(n,move=0,x=0)=>{
   for(let i=0;i<n;i++){
    const a=s.cam.yaw-heading,forward=move?1:0
    s.tick(1/60,{...keysOff,y:forward*Math.cos(a)+x*Math.sin(a),x:x*Math.cos(a)-forward*Math.sin(a),fast:move===3,walk:move===1})
   }
  }
  tick(8)
  if(action==='jump'||action==='turn')tick(45,action==='jump'?3:2)
  if(action==='jump')s.key('Space',{...keysOff,y:1,fast:true})
  if(action==='down'){
   tick(304,1);heading=p.yaw+Math.PI;p.put({...p},heading);s.cam.reset(heading);tick(1)
  }
  if(action==='vault'){
   const rails=s.ground.props.filter(q=>q.kind==='rail')
   const r=rails[female?1:0]||rails[0]
   heading=r.yaw
   const z=s.ground.floor(r.x,r.y,r.z)
   p.put({x:r.x-.62*Math.sin(heading),y:r.y-.62*Math.cos(heading),z},heading)
   s.cam.reset(heading);tick(1);s.key('Space',{...keysOff,y:1})
   if(!p.hurdle)throw Error('Rail unavailable')
  }
  if(action==='meal'||action==='read'){
   const near=q=>Math.hypot(p.x-q.x,p.y-q.y,3*(p.z-q.z))
   const found=s.ground.indoor.concat(s.ground.benches).filter(x=>(action==='meal'?x.eat:x.study)&&!x.edge).sort((a,b)=>near(a)-near(b))
   for(let b of found.slice(0,36)){
    const o=s.exitAt(b)
    if(!o)continue
    p.put(o,b.yaw);s.cam.reset(b.yaw);tick(1)
    if(s.nearest?.kind==='seat')break
   }
  }
  if(action==='court'){
   const v=s.sports.training[1]
   let shot=false
   for(let i=0;i<400;i++){
    if(i>39&&s.nearest?.text==='招手要球')s.key('KeyE')
    if(i>164&&v.owner===p&&v.stage==='dribble'){
     s.cam.yaw=Math.atan2(v.x-p.x,v.y-p.y);s.key('KeyE');shot=true;break
    }
    tick(1)
   }
   if(!shot)throw Error('No pass from court')
  }
  if(action==='mount'){s.key('KeyE');tick(96)}
  if(['bike','car','mount','bus','lecture','meal','read'].includes(action))s.key('KeyE')
  const speed={walk:1,run:2,jump:3,up:1,down:1}[action]||0
  ctx.font=font(500,27);ctx.fillStyle='#f2f5f6';ctx.fillText(label,pad,y+38)
  y+=caption
  let prior=0
  for(let i=0;i<6;i++){
   const frame=action==='lecture'?[0,23,43,79,101,126][i]:first+i*stride
   if(action==='lecture'&&i===3){tick(72-prior);prior=72;s.key('KeyE')}
   if(action==='strafe'||action==='retreat'){
    s.cam.first=true
    for(let n=prior;n<frame;n++)
     s.tick(1/60,{...keysOff,...(action==='strafe'?{x:n<67?1:-1}:{y:-1,walk:n<53})})
    // Simulate first-person controls, then observe the complete body with
    // the external QA camera. The normal eye-level pass masks the head.
    s.cam.first=false;s.cam.hiddenPlayer=false
   }else tick(frame-prior,speed,action==='turn'?1:0)
   prior=frame
   const actor=s.character,c=s.cam.frame,v=s.vehicle
   const auto=action==='car'||action==='bus'
   const yaw=(action==='turn'?heading:auto?v.yaw:actor.yaw)+angle
   const rel=(x,y)=>({x:v.x+y*Math.sin(v.yaw)+x*Math.cos(v.yaw),y:v.y+y*Math.cos(v.yaw)-x*Math.sin(v.yaw)})
   const focus=action==='bus'?rel(.79,1.023):action==='car'?rel(-.59,.12):actor
   const seated=['read','lecture','meal'].includes(action)
   const center=auto?1.017:action==='court'?1.21:seated?.892:.976
   const gaze=(auto?v.z:actor.z)+center*(auto?1:actor.scale)-.389*p.rise
   const z=gaze+(seated?.47:action==='vault'?.536:.283)
   Object.assign(c,{pos:[focus.x-d*Math.sin(yaw),focus.y-d*Math.cos(yaw),z],yaw,pitch:Math.atan2(gaze-z,d),roll:0,fov:40})
   game.render(0,keysOff,false)
   if(!i)game.render(0,keysOff,false)
   const x=pad+i*(w+gap)
   ctx.drawImage(e.canvas,0,0,e.canvas.width,e.canvas.height,x,y,w,h)
   ctx.fillStyle='#0a111bbd';ctx.fillRect(x+8,y+h-37,69,29)
   ctx.font='18px Consolas';ctx.fillStyle='#f7fafc'
   ctx.fillText('F '+String(frame).padStart(3,'0'),x+17,y+h-16)
   records.push({id,label,frame,spot,female,style,mode:s.mode,fit:actor.fit,step:actor.step,xyz:[actor.x,actor.y,actor.z],gl:e.r.getContext().getError()})
  }
  y+=h
 }
 return {records,title,jpg:board.toDataURL('image/jpeg',.969).split(',')[1]}
}

