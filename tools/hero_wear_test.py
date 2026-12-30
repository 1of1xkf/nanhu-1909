"""Check player-only outfit data. Optional rendering uses an isolated QA game.
Run from the project root: python tools/hero_wear_test.py [--play]
"""
from pathlib import Path
import argparse, base64, gzip, hashlib, json, math

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'work'/'hero1909'/'wear'/'quality'
ROLES=('student','summer','runner','pullover','teacher','coat','kit')
STRIDE=26
GPU_BYTES=47 # position / art / tint / normal / joints / weights

def check(flag,description):
    if not flag:
        raise ValueError(description)

def audit(path):
    raw=path.read_bytes()
    envelope=b'globalThis.NanhuWear='
    check(raw.startswith(envelope),'invalid wear script')
    pkg=json.loads(raw[len(envelope):].strip().rstrip(b';'))
    data=gzip.decompress(base64.b64decode(pkg['data'],validate=True))
    texture=base64.b64decode(pkg['map'],validate=True)
    check(texture[:4]==b'RIFF' and texture[8:12]==b'WEBP','invalid material image')
    index=pkg['index']
    expected={sex+str(quality)+role+part
              for sex in ('m','f') for quality in (0,1)
              for role in ROLES for part in ('body','bag')}
    check(set(pkg['sets'])==expected,'missing wardrobe or distance variant')
    for name,(off,n,num) in index.items():
        start=off+n*STRIDE
        check(off%4==0 and n>0 and num>0 and num%3==0 and start+num*2<=len(data),name+' invalid range')
        faces=memoryview(data)[start:start+2*num].cast('H')
        check(max(faces)<n,name+' invalid face')
        tags=data[off+9:start:STRIDE]
        for i in range(0,num,3):
            a,b,c=faces[i:i+3]
            check(tags[a]==tags[b]==tags[c],name+' mixed material triangle')
        for i in range(off,start,STRIDE):
            w=data[i+21:i+25]
            check(253<=sum(w)<=257,name+' invalid skin weights')
            check(max(data[i+17:i+21])<18,name+' invalid joint')
    variants={}
    for name,ids in pkg['sets'].items():
        total=sum(index[item][1] for item in ids)
        num=sum(index[item][2] for item in ids)
        check(total<65535,name+' exceeds uint16 geometry')
        variants[name]={'pieces':ids,'vertices':total,'triangles':num//3,
                        'gpuBufferBytes':GPU_BYTES*total+num*2}
    return dict(sha256=hashlib.sha256(raw).hexdigest(),scriptBytes=len(raw),packedGeometryBytes=len(data),
                materialWebpBytes=len(texture),pieces=len(index),variants=variants)

def play(root,out):
    from browser import open_game
    record=[]
    views=(
     # label, scene, yaw offset, distance, target height, eye height, FOV, ticks, key, speed, backpack
     ('front',5,math.pi-.31,1.56,1.241,1.356,47.,26,None,0,False),
     ('back',5,.146,1.85,1.085,1.23,51.,38,None,1,True),
     ('stride',5,-.31,3.41,.941,1.29,39.,47,None,3,True),
     ('cycle',6,1.49,2.48,.948,1.157,47.,79,None,2,True),
     ('scooter',1,-1.11,2.31,1.097,1.194,46.,73,None,2,True),
     ('lecture',15,-1.29,1.28,.977,1.168,54.,94,'KeyE',0,False),
     ('jump',5,1.43,2.492,.953,1.144,47.,21,'Space',3,True),
     ('first',6,0.,0.,0.,0.,0.,94,'KeyV',2,True),
     ('drive',4,0.,0.,0.,0.,0.,81,'KeyV',2,False),
    )
    with open_game(entry=str(root/'index.html'),query='qa&manual&q=1&start=5',width=1120,height=896) as page:
        page.evaluate("""()=>{
          hud.visible=false;game.menu.instant=true;game.recording=true
          window.tryWear=({female,style,view})=>{
            const [name,scene,offset,d,h,z,fov,ticks,key,speed,bag]=view
            Object.assign(game.options,{style,female,outfit:female?4:0,alt:0,bag,timeRate:0,weather:'sun'})
            s.style();s.weather='sun';game.enter(scene)
            if(scene===5)s.timeOfDay(name==='back'?16.3:10.1)
            for(let j=0;j<15;j++)s.tick(1/60,keysOff)
            if(key)s.key(key,keysOff)
            for(let j=0;j<ticks;j++)s.tick(1/60,{...keysOff,y:speed?1:0,fast:speed===3,walk:speed===1})
            const c=s.character,f=s.cam.frame,t=c.yaw+offset,r=female?.947:1
            if(d>0)Object.assign(f,{yaw:t,pitch:Math.atan2((h-z)*r,d),roll:0,
                pos:[c.x-d*Math.sin(t),c.y-d*Math.cos(t),c.z+z*r],fov})
            if(s.cam.first)f.pitch=s.mode==='drive'?-.448:-.708
            game.render(0,keysOff,false)
            return [e.canvas.toDataURL('image/jpeg',.955).split(',')[1],{
               lod:cast.sys.avatarLod,role:s.costume.role,mode:s.mode,
               first:s.cam.first,glError:e.r.getContext().getError(),
               vehicle:s.vehicle?.type??null,jumping:!!s.player.jumping,rise:s.player.rise||0
            }]
          }
        }""")
        for sex in ('m','f'):
            for style,role in enumerate(ROLES):
                for view in views:
                    name=sex+'-'+role+'-'+view[0]
                    data,result=page.evaluate('x=>tryWear(x)',dict(female=sex=='f',style=style,view=view))
                    (out/(name+'.jpg')).write_bytes(base64.b64decode(data))
                    check(result['glError']==0 and result['role']==role,name+' bad state '+str(result))
                    if view[0]=='stride':check(result['lod']==1,name+' missing play LOD')
                    if view[0]=='front':check(result['lod']==0,name+' missing close LOD')
                    mode={'cycle':'ride','scooter':'ride','lecture':'seat','first':'ride','drive':'drive'}.get(view[0],'walk')
                    check(result['mode']==mode,name+' missed mode '+mode)
                    vehicle={'cycle':'share','scooter':'ebike','first':'share','drive':'car'}.get(view[0])
                    check(result['vehicle']==vehicle,name+' incorrect vehicle')
                    if view[0]=='jump':check(result['jumping'] and result['rise']>.04,name+' missed jump')
                    if view[0] in ('first','drive'):check(result['first'],name+' camera did not switch')
                    record.append(dict(name=name,**result))
                print(sex,role,len(record),flush=True)
        check(not page.errors,str(page.errors[:4]))
    return record

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--root',type=Path,default=ROOT)
    parser.add_argument('--out',type=Path,default=OUT)
    parser.add_argument('--play',action='store_true')
    args=parser.parse_args()
    root=args.root.resolve();out=args.out.resolve()
    report=audit(root/'assets'/'heroWear.js')
    out.mkdir(parents=True,exist_ok=True)
    if args.play:report['rendered']=play(root,out)
    target='metrics.json' if args.play else 'audit.json'
    (out/target).write_text(json.dumps(report,indent=2),encoding='utf8')
    print(len(report['variants']),'geometry variants,',len(report.get('rendered',[])),'game views checked',out)
if __name__=='__main__':main()
