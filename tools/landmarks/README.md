# 南湖 1909 · 校园实景增量

这组工具在 V59 的游戏副本上生成几何、地形、材质、灯光与导航增量。运行游戏无需 Python、Blender 或网络连接。源码已经附带 `src/landmarkData.js`，一般修改 JS 时在源码根目录运行 `python tools/build.py` 即可。

## 重建场景

在源码根目录启动 PowerShell。与交付时一致的环境为 Windows x64、Python 3.13、Node 24。随附的 `work/esbuild.exe` 用于打包。

```powershell
python -m pip install numpy==2.4.1 scipy==1.17.0 shapely==2.2.0 mapbox-earcut==2.1.0
python tools/landmarks/bake.py
python tools/build.py
```

第一条命令只在开发环境缺少这些包时执行。素材路径相对工程根目录解析。运行烘焙会更新 `src/landmarkData.js`，编译会更新 `assets/nanhu.js`。烘焙只读原有分包、步行路线及同目录的轮廓和材质参数，无需网络。

| 文件 | 可改动的内容 |
| --- | --- |
| [haoxue](haoxue/SOURCES.md) | 好学楼和前沿科学中心的体量、题字、玻璃连廊、外窗、屋顶设备与架空层 |
| [boxue](boxue/SOURCES.md) | 博学一至五楼室内布置、开窗、课桌、楼梯、连廊与分层导览 |
| scene.py | ENU 米制坐标、网格解码、顶点及索引、材质、铺装与碰撞写入 |
| east.py | 门楣、题字、铸铜校徽、门禁、减速带、照明和地面网格线 |
| seal-outline.json | 校徽六字、英文、钢轨与锤斧、经纬线和年份的平面轮廓 |
| buxian.py | 不显山局部高程、林下小径、台阶收坡、题名石、蒲苇、黄花、树木和叠石 |
| library_side.py | 馆前坡面、下广场、排水槽、花池、可坐长凳、弧廊和报告厅外缘 |
| lixing.py | 力行楼 A 区西山墙与楼名、南向窗带与遮阳、实训裙房、露台和台阶、B 区入口及架空连廊 |
| lixing-outline.json | 西面力行楼题字与 A 区标识的归一化轮廓，供三维挤出使用 |
| lixing_reference.py | 可选的楼名轮廓标定工具，读取指定的西南视角实拍 |
| promenade.py | 入口人行通道和图书馆新增步行线 |
| src/landmarks.js | 导航、灯光和三维网格的接入顺序，地图不匹配时回退 |
| src/eastGate.js、src/meadow.js、src/tower.js | 闸翼和道杆、花丛远近切换、双面钟盘与时段灯光 |

## 空间与维护

- 不显山只改动 8 米网格内的局部地形。步道切分沿用地形三角形的对角线，树根、灯、长椅、行人和碰撞支撑与渲染使用同一高差。建模高度为照片推定值，保留原道路和溪流岸线。
- 高频重复的小黄花在均衡画质下约 12.5 米内使用单丛 528 三角面的近景网格，再远改用按 24 个原花心生成的 96 面小网格，最后沿用草地裁剪距离。原有地形与模型包保存在 assets 中。
- 双面钟针按游戏时刻转动，每个游戏秒更新一次。夜灯在 17:00 打开，次日 08:00 关闭。靠近闸口才更新门禁。静止时跳过顶点重写。
- 校徽使用随项目保存的轮廓。只在重新校核图样时才需要另装 PyMuPDF，再用 `python tools/landmarks/seal_reference.py "手册.pdf"` 读取[原版图样所在文件](https://xgc.cumt.edu.cn/__local/3/3B/CB/F3833CC99C9D0095E53E957862E_D3C472C9_43ED3D.pdf#page=4)。提取脚本依赖该版页码和绘图顺序，不能直接套用其他版次。资料链接见[素材与署名](../../素材与署名.md)。
- 力行楼的西立面、连廊和南侧窗带参照[矿大 e 发布的多视角照片](https://www.sohu.com/a/445523211_682841)及[天津大学建筑设计规划研究总院的设计说明](https://www.archina.com/index.php?a=show&g=works&id=157270&m=index)。位置和尺寸依据照片与现有道路估算。主楼墙体和西侧台地使用同一组局部坐标。步行导航使用两段坡面和中途平台，踏步保留独立几何细节。
- 重新烘焙直接用仓内的楼名轮廓即可。仅在复核笔画时用 Pillow 和 opencv-python 运行 `python tools/landmarks/lixing_reference.py "西南立面原照.jpg"`。脚本取样位置对应本次 5172 × 3448 原片。玩家无需原照，照片也不随模型分发。
- 地图升级时先在候选目录核对构件名称、网格、材质编号、实例和步行路线，再重新烘焙。模型布局不符时会跳过不兼容增量。不要直接删掉烘焙断言。旧存档继续沿用原有地点编号，新增出发点追加在末尾。

## 检查与交付

```powershell
python -c "from tools import build; build.run_node(build.R,'tests/haoxue.js')"
python -c "from tools import build; build.run_node(build.R,'tests/landmarks.js')"
python -m pip install playwright
python tools/browser.py -w 1440 -H 810 -q 'qa&manual&start=0&q=1' tests/landmark_play.py
python tools/browser.py -w 844 -H 390 --mobile -q 'qa&manual&start=0&q=0' tests/landmark_play.py
python tools/package_game.py --landmarks
python tools/package_game.py --landmarks --source
```

力行楼检查覆盖西楼名顺序、门前人行道、两段台阶上下行、平台转弯、前庭及连廊下方通行，同时核对校车和骑行路线。导航结果写入 `work/landmark-test.json`。离线浏览器检查使用独立上下文和默认安装的 Microsoft Edge。可将 GAME_BROWSER 指向本机 Chromium 浏览器。结果写入 `work/site-replay/live.json`，下一轮检查会更新同名记录。浏览器检查按固定步长驱动真实控制器，适合检查碰撞与动画，不能用它估算帧率。性能测试应使用正常渲染循环。

打包只读取受控清单，不会带入开发中的照片、演示录像或用户浏览器存档。
