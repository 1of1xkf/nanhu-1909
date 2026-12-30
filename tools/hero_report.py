"""Offline QA index. Set run names, then build from completed evidence in work/hero1909.
No image transformations. Screenshots and JSON records are copied byte for byte.
"""
from pathlib import Path
import hashlib,json,shutil,csv,re
import numpy as np
R=Path(__file__).resolve().parents[1]
W=R/'work/hero1909'
D=R/'交付/写实主角升级'
DATA=D/'实测数据'
PHOTO=D/'实机截图'
for path in [DATA,PHOTO]:path.mkdir(parents=True,exist_ok=True)
OLD=['original03','original04']
NEW=['release01','release02']
FEMALE=['releaseF']
PRE_FEMALE=['originalF']
CASES=[
 ('library','图书馆广场','步行区前进','07:50'),('avenue','行健西路','电动车直行','09:07'),
 ('lecture','博一阶梯教室','后排连续环视','08:27'),('lunch','梅苑餐厅入口','午间环视','12:06'),
 ('dining','梅苑餐厅室内','自选餐厅环视','12:06'),('track','第一运动场','沿跑道冲刺','16:55'),
 ('ride','镜湖高速骑行','电动车加速','17:11')]
AUDIT='round-tbgmm7ut'
LIVE='liveB'
LEGACY='oldB'
TAG='parcelB'
SWITCH='v5'
VIS='final'
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def rd(p):return json.loads(p.read_bytes())
def put(p,d):p.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf8')
def preserve(src,dest):
 dest.parent.mkdir(exist_ok=True,parents=True)
 if not dest.exists() or sha(src)!=sha(dest):shutil.copy2(src,dest)
 return dest
def sample(p,name):return rd(preserve(p,DATA/name))
def copyrun(name):
 p=W/'perf'/(name+'.json')
 run=sample(p,name+'.json')
 a=run['info'];v=run['samples']
 assert not run['errors'] and len(v)==7 and a['quality']==1 and a['options']['density']==1
 assert a['buffer']==[1920,1080] and a['resolution']==[1920,1080] and not a['touch']
 assert bool(a['options']['female'])==(name in FEMALE+PRE_FEMALE)
 assert a['sha256']==(original if name in OLD+PRE_FEMALE else final)
 assert a['options']['weather']=='sun'
 for row in v:
  assert row['start']['render']==a['buffer'] and not row['end']['error'] and row['end']['active']
  assert abs(sum(row['dt'])/1000-row['stats']['seconds'])<.02
  assert 7.87<row['stats']['seconds']<8.24
  assert row['stats']['browserGpuMiB'][0]>0
  assert abs(row['externalSeconds']-row['stats']['seconds'])<.37
  preserve(W/'perf'/f"{name}-{row['stats']['name']}.jpg",PHOTO/'跑测'/f"{name}-{row['stats']['name']}.jpg")
 return run
def aggregate(names,k):
 parts=[next(r for r in trials[label]['samples'] if r['stats']['name']==k)for label in names]
 s=parts[0]
 assert all((r['spot'],r['hour'],r['keys'],r['warm'])==(s['spot'],s['hour'],s['keys'],s['warm'])for r in parts)
 dt=np.array([x for r in parts for x in r['dt']],float)
 hw=[q for r in parts for q in r['hardware']]
 def metric(key):return np.array([q[key] for q in hw if key in q])
 mem=metric('browserGpuMiB');total=metric('vramMB')
 prec=lambda x:round(float(x),2)
 return dict(frames=len(dt),seconds=round(dt.sum()/1000,3),fps=prec(1000/dt.mean()),
  p95=prec(np.percentile(dt,95)),p99=prec(np.percentile(dt,99)),peak=prec(dt.max()),late=int((dt>33.45).sum()),
  under=prec(100*(dt<=16.75).mean()),process=prec(mem.mean()),maxprocess=prec(mem.max()),
  system=prec(total.mean()),maxsystem=prec(total.max()),npc=prec(np.average([r['stats']['npcs']for r in parts],weights=[len(r['dt'])for r in parts])),
  speed=prec(sum(r['stats']['distance']for r in parts)*3600/dt.sum()),samples=len(mem),
  clock=s['hour'],spawn=s['spot'],input='+'.join(s['keys']),warm=s['warm'])
def series(b):
 return [b['fps'],b['p95'],b['p99'],b['peak'],b['late'],b['under'],b['process'],b['maxprocess'],b['system'],b['maxsystem'],b['npc'],b['speed'],b['frames'],b['seconds']]
def fmt(b):
 return f"{b['fps']:.1f} | {b['p95']:.1f} | {b['process']:.0f} / {b['maxprocess']:.0f}"
def combine():
 assert len(set(a['info']['renderer'] for a in trials.values()))==1
 cases=[]
 with (DATA/'场景汇总.csv').open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f)
  w.writerow(['场景','版本','时刻','操作','平均FPS','P95毫秒','P99毫秒','最长毫秒','超过33.45毫秒帧数','16.75毫秒内比例%','进程显存均值MiB','进程显存峰值MiB','全卡均值MiB','全卡峰值MiB','附近NPC计数均值','平均速度km/h','帧数','时间秒'])
  for k,title,what,hour in CASES:
   record=dict(key=k,title=title,route=what,hour=hour)
   for tag,names,v in [('a',OLD,'原版男生'),('b',NEW,'升级男生'),('w',PRE_FEMALE,'原版女生'),('f',FEMALE,'升级女生')]:
    record[tag]=m=aggregate(names,k)
    w.writerow([title,v,hour,what]+series(m))
   for tag in ['clock','spawn','input','warm']:
    assert record['a'][tag]==record['b'][tag]==record['f'][tag]==record['w'][tag]
   cases.append(record)
 return cases
def qa_inputs():
 global original,final,trials
 a=rd(W/'pack/archive-game.json');b=rd(W/'pack/archive-backup.json');src=rd(W/'pack/archive-source.json')
 assert src['build']==a['build']
 original=b['build'];final=a['build']
 assert final==sha(R/'assets/nanhu.js')
 assert original==sha(W/'original/assets/nanhu.js')
 for info in (a,b,src):
  assert info['sourcesMatch'] and info['crc'] and sha(D/info['filename'])==info['sha256']
  info.pop('staged',None)
 put(DATA/'包校验.json',[a,src,b])
 trials={n:copyrun(n)for n in OLD+NEW+FEMALE+PRE_FEMALE}
 return combine()
def rollup(cases):
 print('version',final)
 report=dict(version=final,cases=cases)
 p=W/'qa'/TAG
 saved=sample(p/'save.json','存档.json')
 kb=sample(p/'release/keys.json','键鼠.json')
 mobile=sample(p/'phone/phone.json','触屏模拟.json')
 assert saved['optionsPreserved'] and not saved['errors'] and not kb['errors'] and not mobile['errors'] and all(mobile['steps'].values())
 report.update(controls=len(kb['records']),phone=len(mobile['steps']),save=saved['offsetMetres'],sameStorage=saved['sameStorage'])
 checks=sample(W/'regression'/AUDIT/'results.json','校园回归.json')
 assert len(checks)==19 and not any(i['exit']for i in checks)
 for i in checks:preserve(W/'regression'/AUDIT/i['log'],DATA/'校园回归'/i['log'])
 preserve(W/'route-original.log',DATA/'校园回归/route_full_original.log')
 report['interiors']=[json.loads(r['last']) for r in checks if r['case'].startswith('interiors')]
 v=sample(W/'visibility'/(VIS+'.json'),'可见性逐帧.json')
 assert all(not x['error']for x in v)
 report['coverage']={'n':len(v),'room':max(x['room']['max'] for x in v),'crop':max(x['border']['max']for x in v),
  'guard':max(x['guard']['max'] for x in v),'guardMAE':round(max(x['guard']['mae']for x in v),4)}
 switch=sample(W/'switch'/(SWITCH+'.json'),'换装与切换视角.json')
 assert not any(x['stats']['gl'] for x in switch.values())
 trace=lambda pattern:[t for k,val in switch.items()if re.search(pattern,k)for t in val['times']]
 pov=trace('^(switch|after)[0-9]');closet=trace('^[01]-|^female')
 report['openms']=[max(switch[tag]['times'])for tag in ['start','open']]
 report.update(actions=len(switch),mib=round(max(x['stats']['bytes']for x in switch.values())/1048576,2),
   pov=[round(float(x),1)for x in (np.percentile(pov,95),max(pov))],
   clothes=[round(float(x),1)for x in (np.percentile(closet,95),max(closet))])
 preserve(W/'blender/bake.log',DATA/'Blender复核.log')
 motion=sample(W/'motion/motion_report.json','动作与骨架.json')
 report['npc']=motion['npc']
 assert motion['npc']['maxDifference']==0
 report['frames']=sum(x['frames'] for name in ['male','female']for x in motion['after'][name]['campus'])
 report['gait']=[]
 for s,sex in [('male','男'),('female','女')]:
  for k,label in [('walk','步行'),('run','慢跑'),('sprint','冲刺'),('strafe','横移'),('retreat','后撤')]:
   vals=[]
   for version in ['before','after']:
    m=next(i for i in motion[version][s]['gait'] if i['kind']==k)
    vals.extend([round(m['elbow'][2]*100,2),m['slip'][2]])
   report['gait'].append([sex,label,*vals])
 return report

def collect_images(report):
 def add(p,k):return preserve(p,PHOTO/k)
 for name,tag in [('原版',LEGACY),('新版',LIVE)]:
  path=W/'views'/tag
  shots=sample(path/'views.json','截图参数_'+name+'.json')
  assert len(shots)>=(20 if tag==LEGACY else 121)
  for key,args,meta in shots:
   assert not meta['gl'] and meta['q']==1
   add(path/(key+'.jpg'),name+'/'+key+'.jpg')
  if tag==LIVE:
   report['models']={key:sum(v for name,v in meta['hero'])for key,_,meta in shots if key in ('m-portrait','m-walk','f-portrait','f-walk')}
 for j in range(1,6):
  k=f'motion_{j:02d}'
  data=sample(W/'motion'/(k+'.json'),'动作图参数_'+k+'.json')
  assert len(data['records'])==24 and all(not r['gl']for r in data['records'])
  add(W/'motion'/(k+'.jpg'),k+'.jpg')
 for key in ['menu.jpg','wardrobe.jpg','photo.png']:
  add(W/'qa'/TAG/'release'/key,key)
 add(W/'qa'/TAG/'continued.jpg','continued.jpg')
 group={}
 for v in ['before','after']:
  group[v]={}
  for d in sorted((D/'动作帧'/v).iterdir()):
   if not d.is_dir():continue
   data=rd(d/'index.json')
   assert len(data['records'])==len(list(d.glob('*.jpg')))==data['shot'][-1]
   assert all(not r['gl']for r in data['records'])
   assert data['bundle']==(original if v=='before'else final)
   group[v][d.name]=len(data['records'])
 assert group['before']==group['after'] and len(group['after'])==10
 report['pairs']=sum(group['after'].values())
 for trial in ['final01','final02','female01']:
  p=W/'perf'/(trial+'.json')
  if p.exists():preserve(p,DATA/'调校过程'/(trial+'.json'))
 preserve(R/'tools/hero_scrubber.html',D/'实机动作对照.html')
def extra(r):
 quality=sample(W/'qa/quality/quality.json','画质切换.json')
 assert [(a['grade'],a['world']) for a in quality]==[(0,'cloud'),(2,'sun'),(1,'rain')]
 assert all(a['live']and a['density']==1 and not a['gl']and a['meshes']for a in quality)
 for a in quality:
  key='quality-'+str(a['grade'])+'.jpg'
  preserve(W/'qa/quality'/key,PHOTO/key)
 build=sample(W/'pack/rebuild.json','解包重建.json')
 assert build['archive']==rd(W/'pack/archive-source.json')['sha256'] and build['fullManifest']
 assert len(build['rows'])==4 and all(row['identical']and not row['exit'] and row['sha256']==sha(R/'assets'/row['file'])for row in build['rows'])
 wear=sample(W/'pack/wear/audit.json','服装网格.json')
 assert wear['sha256']==sha(R/'assets/heroWear.js')
 both=[]
 for key,name,ver in [('steadyOld','原版',original),('steadyNew','升级版',final)]:
  t=sample(W/'switch'/(key+'.json'),'连续切视角_'+name+'.json')
  assert t['bundle']==ver and t['env']==[1920,1080,1,1,False,False]
  assert [i['info']['name']for i in t['cases']]==['stand','sprint','ride']
  for z in t['cases']:
   assert len(z['counts'])==12 and [x[0]for x in z['view']]==[True,False]*6
  both.append([i['info']for i in t['cases']])
 r['repeat']=both

def switch_text(r):
 before,after=r['repeat']
 lines=['## 连续切换视角','',
  '另启独立窗口，在图书馆广场站立、第一运动场冲刺和镜湖骑行中，各按 12 次 V 键，交替切换第一与第三人称。相邻操作间隔约 0.61 秒，保留过渡、移动和等待时间。两版均使用男生、均衡画质、默认人群和 1920 × 1080 绘图缓冲。每一段从首次按键后的第一条帧记录算起。按键后逐次核对目标视角。表内为游戏提交的帧间隔，单位毫秒，不代表按键至显示器成像的延迟。','',
  '| 过程 | 原 P95 | 新 P95 | 原 P99 | 新 P99 | 原最长 | 新最长 | 新版超过 33.45 毫秒的帧 |',
  '|---|---:|---:|---:|---:|---:|---:|---:|']
 for title,a,b in zip(['站立','操场冲刺','镜湖骑行'],before,after):
  lines.append(f"| {title} | {a['p95']:.2f} | {b['p95']:.2f} | {a['p99']:.2f} | {b['p99']:.2f} | {a['peak']:.1f} | {b['peak']:.1f} | {b['late']} |")
 lines+=['','[原版记录](实测数据/连续切视角_原版.json)　·　[升级记录](实测数据/连续切视角_升级版.json)　·　[三档画质](实测数据/画质切换.json)','']
 return '\n'.join(lines)

def deliver_files():
 (D/'从这里开始.txt').write_text("""南湖 1909   /   写实主角版

游玩
    将“南湖1909_写实主角版_免安装版.zip”完整解压到新目录。
    打开里面的“一键启动.cmd”或“index.html”。请保留同目录的 assets 文件夹。
    建议使用开启硬件加速的 Edge 或 Chrome。操作见包内“操作说明.md”。
    D 盘现有工程已是同一版本。想接着原有存档游玩，优先使用原位置、同一个浏览器和相同浏览器配置。
    不同文件路径可能对应不同的本地存储。无须将其他压缩包叠加到游戏目录。

查看
    “实机复查.html”中可拖动分界线查看升级前后画面，点击图片查看大图。
    “实机动作对照.html”可原速、慢放、逐帧比较。保留“动作帧”、“实机截图”和“实测数据”文件夹。
    “测试报告.md”和“实测数据/场景汇总.csv”含七个场景的升级前后实测。
    两个网页均可离线打开。只玩游戏时无需复制这些复查材料。

编辑和恢复
    “南湖1909_写实主角版_游戏源码.zip”含可运行项目、开发说明、主角生成脚本及测试工具。
    “南湖1909_主角与服装.blend”是可编辑网格、服饰和动作副本，修改后不会自动同步到游戏。
    “南湖1909_主角升级前原版.zip”请在单独的目录中解压，保留原件。
    “SHA256SUMS.txt”列出本目录交付文件的校验值，相对路径按 UTF-8 存储。
""",encoding='utf-8-sig')
 files=sorted(p for p in D.rglob('*')if p.is_file()and p!=D/'SHA256SUMS.txt')
 (D/'SHA256SUMS.txt').write_text(''.join(sha(p)+'  '+p.relative_to(D).as_posix()+'\n'for p in files),encoding='utf-8',newline='\n')

def write_md(r):
 cases=r['cases']
 def minmax(key,field):
  a=[row[key][field] for row in cases];return min(a),max(a)
 a,b=minmax('b','fps');x,y=minmax('b','p95')
 f,g=minmax('f','fps')
 total=sum(o[k]['frames']for o in cases for k in 'abwf')
 over=sum(o['b']['late']for o in cases)
 mv=max(c['b']['maxprocess']for c in cases)
 sample=next(c for c in cases if c['key']=='lecture')
 d=r['coverage']
 testdate=trials[NEW[0]]['info']['begin'][:10]
 data=[f"""# 南湖 1909　/　写实主角版实机复查

{testdate}　·　Windows　·　Edge　·　NVIDIA GeForce RTX 4070 Laptop GPU　·　ANGLE D3D11

[实机图文对照](实机复查.html)　|　[新旧实机动作对照](实机动作对照.html)　|　[逐场景 CSV](实测数据/场景汇总.csv)　|　[原始计时记录](实测数据)

## 主要结果

升级后，男生两轮合并，七种工况平均 **{a:.1f} 至 {b:.1f} FPS**，各场景 P95 帧间隔 **{x:.1f} 至 {y:.1f} 毫秒**。女生单轮为 **{f:.1f} 至 {g:.1f} FPS**。博一阶梯教室男生从 {sample['a']['fps']:.1f} 提升至 {sample['b']['fps']:.1f} FPS，P95 从 {sample['a']['p95']:.1f} 降至 {sample['b']['p95']:.1f} 毫秒。

主角升级后，浏览器 GPU 进程的专用显存采样峰值为男生 {mv:.0f} MiB、女生 {minmax('f','maxprocess')[1]:.0f} MiB。男生两轮共 {over} 帧超过 33.45 毫秒。男生的平均帧率在另六处降低了 {min(c['a']['fps']-c['b']['fps'] for c in cases if c['key']!='lecture'):.1f} 至 {max(c['a']['fps']-c['b']['fps'] for c in cases):.1f} FPS。统计按整段实际游戏帧计算，平均数不保证每帧均在 16.67 毫秒内。结果仅代表本机和下列路线，其他驱动、浏览器、多任务负载和温度均会影响表现。

## 男生升级前后

显存栏为独立浏览器 GPU 进程的专用显存均值 / 样本峰值，单位 MiB。P95 为毫秒，数值越低越好。

| 地点 | 操作 | 原 FPS | 原 P95 | 原显存 | 新 FPS | 新 P95 | 新显存 |
|---|---|---:|---:|---:|---:|---:|---:|"""]
 for c in cases:data.append(f"| {c['title']} | {c['hour']} {c['route']} | {fmt(c['a'])} | {fmt(c['b'])} |")
 data.append("""
## 女生升级前后

| 地点 | 原 FPS | 原 P95 | 原显存 MiB | 新 FPS | 新 P95 | 新显存 MiB | P99 毫秒 | 最长毫秒 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|""")
 for c in cases:data.append(f"| {c['title']} | {fmt(c['w'])} | {fmt(c['f'])} | {c['f']['p99']:.1f} | {c['f']['peak']:.1f} |")
 data.append("""
## 长尾与现场负载

NPC 计数为游戏在人物系统提交阶段的附近人物计数，包含车辆内的部分乘客，随活动状态变化。最后一列为 NVML 的整卡实测均值，包含桌面和其他应用。

| 地点 | 新版男生 P99 毫秒 | 最长毫秒 | 不超过 16.75 毫秒 | 前后 NPC 均值 | 新版速度 km/h | 整卡均值 MiB |
|---|---:|---:|---:|---:|---:|---:|""")
 for c in cases:
  z=c['b']
  data.append(f"| {c['title']} | {z['p99']:.1f} | {z['peak']:.1f} | {z['under']:.1f}% | {c['a']['npc']:.1f} / {z['npc']:.1f} | {z['speed']:.1f} | {z['system']:.0f} |")
 data.append(f"""
## 测试条件

- 在同一台电脑上运行 1920 × 1080 浏览器和同尺寸实际绘图缓冲。均衡档 q=1，密度 1.0，第三人称，晴朗，正常时间流速，默认卫衣和背包。旧版从独立备份启动，新版从免安装包解压目录启动。无头 Edge 开启硬件加速，使用独立离线配置。没有与日常浏览器共享存档。
- 使用 tests/hero_perf.py 按键驱动正常循环。每一轮启动新浏览器，先等待 2.2 秒，再依次跑图书馆、行健西路、博一、餐厅入口、运动场、镜湖、餐厅室内。每个地点就绪后等 1.75 秒，按下真实按键再预热 0.45 秒，高速骑行预热 2.30 秒。每段约 8 秒，合计 {total:,} 帧。广场按 W，行健西路按 W，教室和两处用餐点长按右方向键环视，操场和镜湖按 W + Shift。
- 原版男生 {', '.join(OLD)}，升级男生 {', '.join(NEW)}，原版女生 {', '.join(PRE_FEMALE)}，升级女生 {', '.join(FEMALE)}。调校阶段的中间数据单列“调校过程”，未混入最终统计。两轮数据按场景合并所有帧间隔，用总帧数除以总时长得到 FPS，P95 和 P99 取合并样本分位。按键与时间点相同，物理时步和浏览器调度可能导致路径与人物计数轻微不同。高速骑行按实际位移折算速度。
- 浏览器每次实际提交游戏帧时记录 requestAnimationFrame 时间戳。均衡档在拥挤场景中用零超时 GPU 栅栏检查排队，延后的时间仍保留在下一次帧间隔内。另记录进程外墙钟时间 externalSeconds。计时包含模拟、着色、资源更新等引起的帧间波动，不等同于显示器逐帧采样或独立 GPU 耗时。冷启动、场景跳转、截图和菜单不计入行走 FPS。
- 约每 0.49 秒读取一次 Windows GPU Process Memory 专用显存，同时保存全卡 NVML 指标。进程计数包含浏览器缓存及帧缓冲。采样峰值可能漏掉更短的峰值。

## 动作和模型

| 角色 | 动作 | 原肘外展 P95 厘米 | 新肘外展 P95 厘米 | 原支撑点速度 P95 米/秒 | 新支撑点速度 P95 米/秒 |
|---|---|---:|---:|---:|---:|""")
 for sex,label,a,v,s,q in r['gait']:data.append(f'| {sex} | {label} | {a:.2f} | {s:.2f} | {v:.4f} | {q:.4f} |')
 data.append(f"""
肘外展取躯干坐标系里肘部相对同侧肩膀的侧向距离。支撑点速度基于脚底参考点在预设支撑相位内的世界位移，排除腾空阶段。旧版和新版的支撑时序不同，指标只能说明指定相位的稳定性，不代表整双鞋、所有场地和衣物表面始终无穿插。完整样本定义见 tests/hero_motion.js。

- 通过游戏运动控制器和骨架采集男女各 16 组校园动作，共 {r['frames']:,} 个角色状态帧，包含电动车、两类自行车、汽车、公交上下车和驾驶、入座、用餐、阅读、翻越、楼梯、冲刺起跳、球类和雨天。网页另提供 {r['pairs']:,} 对实机连续帧，时间步为 1/60 秒，外部观察相机保持同一组相对机位，未对画面插帧或美化。对照帧使用固定时间步，不用于计时。
- 普通人物总表 {r['npc']['campus']:,} 条，比较 {r['npc']['actors']:,} 个 NPC 姿态中 {r['npc']['compared']:,} 个矩阵元素，与备份版的最大差值为 {r['npc']['maxDifference']}。没有下调人流设置。主角单独拥有 18 个关节变换与形态控制。男生默认卫衣背包近景 {r['models']['m-portrait']:,} 三角形，常规第三人称 {r['models']['m-walk']:,}。女生成对数据为 {r['models']['f-portrait']:,} 和 {r['models']['f-walk']:,}。这里只计当前主角部件网格，额外透明和投影通道会重复绘制部分三角形。
- 近景使用发片、独立眼球、皮肤和织物着色。原始肤色素材由内置图像生成工具制作，再做 UV 绑定。参考图用于设定美术方向。实际人物仍为实时游戏模型，单根发丝、眼睫、手指和近距离衣物接触可见简化，眨眼和握持采用局部形态控制。Blender 文件是可编辑的网格与动作副本，材质预览与浏览器不同。
""")

 data.append(f"""## 兼容性和边界

- 原有校园用例 19 组全部正常退出。带 NPC 的室内通行检查，第一、第三人称各完成 18 条，记录的相机穿墙计数均为 0。额外的交叉通行用例通过。环线测试的 12 次到站记录中，旧版和新版都在模拟 162.2 秒时出现一次通勤 NPC 命中车体加 17 厘米的邻近范围。车辆相互重叠、阻塞、车门异常计数为 0。本轮没有改变交通规则，仍保留这项原有边界现象。
- 解压后的实际游戏通过 {r['controls']} 条键鼠操作记录、{r['phone']} 个触摸模拟检查。按 P 保存的照片为 1920 × 1080。触摸检查只涵盖 Edge 手机视口和输入模拟，未在实体手机上做性能结论。
- 在临时 Edge 配置中用旧版创建女生、夹克、眼镜和第一人称存档，再由新包读取。{('浏览器直接识别原存储。' if r['sameStorage'] else '浏览器隔离了两个路径，测试把原始存档原样导入解压路径。')}外观和设置一致，位置差 {r['save']:.3f} 米。不会读取或覆盖日常浏览器的用户档案。
- 换装和视角会话记录 {r['actions']} 段，轮换男女、脸型、发型、服装、包与眼镜，未出现 WebGL 错误。六段切换视角窗口的 rAF 间隔 P95 / 最大值为 {r['pov'][0]} / {r['pov'][1]} 毫秒，菜单换装窗口为 {r['clothes'][0]} / {r['clothes'][1]} 毫秒。后者含菜单主动限频，不等于游玩 FPS。该轮主角几何缓冲采样最大 {r['mib']} MiB。
- 首次进入游戏和初次打开换装页的窗口中分别观察到最长 {r['openms'][0]}、{r['openms'][1]} 毫秒的浏览器帧回调间隔。菜单首开、缓存命中及设备负载可能带来短暂停顿。这两项与持续游玩和下方连续切视角实测分开统计。
- {d['n']} 组不推进模拟时间的实机帧对照。按 8 位 RGB 中最大通道差比较，墙体剔除开关的最大差为 {d['room']}/255，地板裁剪的最大差为 {d['crop']}/255。均衡档室内反射为减少重复绘制，使用边缘余量与动态刷新，局部反射采样会变化。综合开关下最差单帧的整屏平均差为 {d['guardMAE']:.4f}/255，最大像素差 {d['guard']}/255。详见可见性逐帧数据。
- 角色模型、换装、入座、手脚约束、光照与跟随镜头均经抽样。未穷举所有脸型、视角、发型、服装、天气和位置的组合。普通学生保留原有外观。所有图像均来自游戏实际画面，特写使用测试相机，性能记录只来自正常游玩循环。未制作新宣传片。

- 从“游戏设置”切换至流畅档清晨阴天、精细档正午晴天、均衡档夜晚小雨，分别恢复游戏并实际行走，核对画质、天气、人物网格、人流和 WebGL 错误。可查看[清晨](实机截图/quality-0.jpg)、[正午](实机截图/quality-2.jpg)和[夜间](实机截图/quality-1.jpg)。
  
{switch_text(r)}
## 文件校验与复查

- 从源码包解压到独立目录，先核验包内全部散列值，再重建游戏脚本、发型、服装、皮肤与手部数据。这四个输出均和交付文件逐字节相同。详见[重建记录](实测数据/解包重建.json)和[服装网格](实测数据/服装网格.json)。

- 原版网页脚本 SHA-256 为 `{original}`。
- 升级版网页脚本 SHA-256 为 `{final}`。
- 两个版本逐次计时 JSON 含完整帧间隔、硬件采样、开始结束位置、控制、游戏时刻、画质与渲染器信息。各包内含 SHA256SUMS.txt，包摘要见[包校验](实测数据/包校验.json)。
- 重跑方法见源码包的“写实主角开发说明.md”。所有对照采用游戏原始摄像机或固定相对观察机位，动作证据与跑测截图分别存放。
""")
 (D/'测试报告.md').write_text('\n'.join(data),encoding='utf8')
def main():
 cases=qa_inputs();rep=rollup(cases)
 collect_images(rep);extra(rep)
 put(DATA/'汇总.json',rep);write_md(rep)
 template=(R/'tools/hero_report.html').read_text(encoding='utf8')
 data=json.dumps(rep,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
 (D/'实机复查.html').write_text(template.replace('__RESULTS__',data),encoding='utf8')
 deliver_files()
 for c in cases:print(c['title'],fmt(c['a']),fmt(c['b']),fmt(c['f']))
 print(rep['frames'],rep['pairs'],rep['mib'],rep['models'],rep['pov'],rep['clothes'])
if __name__=='__main__':main()
