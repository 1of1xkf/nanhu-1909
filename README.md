# 南湖 1909 · NANHU 1909

**[在线游玩](https://cumt-university-1909.yummy-fern-1791.chatgpt.site/)**　·　[GitHub Pages](https://1of1xkf.github.io/nanhu-1909/)　·　[下载游戏源码包](https://github.com/1of1xkf/nanhu-1909/releases/download/map-v59.2/Nanhu-1909-Game-Source.zip)　·　[校园与角色工程](https://github.com/1of1xkf/nanhu-1909/releases/tag/source-v59)　·　[操作说明](操作说明.md)　·　[素材与署名](素材与署名.md)

这是中国矿业大学南湖校园第三人称开放世界游戏的源码分支。包含游戏逻辑、Three.js 渲染、着色器、离线场景、人物原模与贴图、动作、音效、测试和网页构建工具。校园模型采用 V59，游戏包含写实主角、鹿园动物、镜湖天鹅和调整后的环境风声。

本次更新重建了行健楼北侧的好学楼外立面。按 **N → 好学楼** 从斑马线出发，穿过玻璃连廊下的柱廊前往内院。新版还更新了力行楼，开放了博学一至五楼的室内和分层导览。已保存的位置和设置保留在原浏览器、原网址下。

![从镜湖望向图书馆](assets/cover.jpg)

## 运行游戏

下载并完整解压游戏源码包，打开根目录的 **index.html**。Windows 也可以双击 **一键启动.cmd**。请使用开启硬件加速并支持 WebGL 2 的浏览器。单机游玩无需安装开发工具，无需另外下载模型。

使用 Git 获取同一套代码和可直接运行的资源。

~~~sh
git clone --branch source --single-branch https://github.com/1of1xkf/nanhu-1909.git
cd nanhu-1909
~~~

## 修改游戏

开发环境使用 Python 3.13。Windows x64 版随附已固定版本的 esbuild 0.25.10 和许可文件。其他平台可通过环境变量 `ESBUILD` 指向本机对应的可执行文件。下列命令均在源码根目录执行。

~~~sh
python tools/get_models.py --check-source
python tools/setup.py
python tools/build.py
~~~

第一条用于核对刚下载的原版文件，改动源码后跳过。修改 JavaScript 或 GLSL 后执行最后一条，刷新本地游戏。修改 HTML 或 CSS 后可直接刷新。

要生成与 [main 分支](https://github.com/1of1xkf/nanhu-1909/tree/main) 相同的分块加载网页，先完成上面的构建，再执行下列命令。

~~~sh
python tools/build_web.py
python -m http.server 8000 --bind 127.0.0.1 --directory dist
~~~

打开 [本地预览](http://127.0.0.1:8000/)。构建工具只生成文件，不会发布站点。再次导出时可用 `--out dist-next` 指定新的目录。浏览器的离线缓存功能需要 HTTPS 或本机回环地址。 同目录的 [haoxue.html](https://1of1xkf.github.io/nanhu-1909/haoxue.html) 提供好学楼入口。旧版首次重访可能显示缓存首页，直接访问这个入口也能载入新菜单。升级后联网优先检查首页，断网时使用最后一份完整缓存。

| 修改内容 | 入口 |
| --- | --- |
| 人物、动作和视角 | [src](src) 下的 person、rig、motion、camera 和 hero 系列 |
| 交通、骑行、行人 | [transport.js](src/transport.js)、[cycles.js](src/cycles.js)、[life.js](src/life.js) |
| 镜湖、鹿园、天气 | [swans.js](src/swans.js)、[yard.js](src/yard.js)、[weather.js](src/weather.js) |
| 东门、不显山与图书馆 | [场景修改及烘焙说明](tools/landmarks/README.md)、[引入地图数据](src/landmarks.js)、[路线检查](tests/landmarks.js) |
| 好学楼与力行楼 | [好学楼参考资料与建模](tools/landmarks/haoxue/SOURCES.md)、[好学楼通行测试](tests/haoxue.js)、[力行楼](tools/landmarks/lixing.py) |
| 博学楼 | [室内与推定范围](tools/landmarks/boxue/SOURCES.md)、[导览逻辑](src/boxueGuide.js)、[室内测试](tests/boxue.js) |
| 校园渲染与地图 | [campus](campus)、[assets](assets)、[地图同步](tools/update_campus.py) |
| 人物原模和贴图 | [models/human](models/human)、[models/hero](models/hero)、[角色制作说明](写实主角开发说明.md) |
| 动捕和拟音 | [BVH 数据](work/motion)、[原始 WAV](work/sound)、[步态采样](tools/gait.py)、[音效处理](tools/foley.py) |
| 工具与回归测试 | [开发说明](开发说明.md)、[tools](tools)、[tests](tests) |

两段主步态和两段辅助检查动作均随包提供，可直接用于 `tools/gait.py`。鹿园毛皮和网格已生成，重新生成时使用 [鹿园开发依赖](tools/requirements-yard.txt)。测试与部分美术工具还使用 Node.js 24、Edge 或 Blender。旧版本性能对比报告需要另备对应的历史版本和运行记录。

## 编辑校园或角色

以下三项只在编辑原始场景或骨骼时需要。可按需单独下载，也可以运行 `python tools/get_models.py --download` 将三项下载到 `editable/`，并校验大小和 SHA-256。手动下载后可运行 `python tools/get_models.py --verify` 核对。

| 下载 | 大小 | 内容 |
| --- | ---: | --- |
| [V59 校园建模源码](https://github.com/1of1xkf/nanhu-1909/releases/download/source-v59/Nanhu-Campus-V59-Source.zip) | 420 MB | 参数模型、最终几何、道路、地形、材质、烘焙光照和导出脚本 |
| [校园 Blender 场景](https://github.com/1of1xkf/nanhu-1909/releases/download/source-v59/Nanhu-Campus-V59.blend) | 388 MB | Blender 4.5 工程，内嵌贴图，可编辑建筑、环境和机位 |
| [主角与服装 Blender 工程](https://github.com/1of1xkf/nanhu-1909/releases/download/source-v59/Nanhu-Characters.blend) | 66 MB | Blender 5.2 工程，含男女主角、服装、两套骨架和 12 组动作 |

**校园同步**　本次实景精修的数据和生成工具包含在游戏源码中。上表的 V59 原始工程保持原版，单独打开校园 Blender 文件看不到游戏运行时新增的地形与构件。

解压建模源码，先读其中的 `release/工程说明.md`。网页版和 Blender 由同一套参数与几何数据分别生成。只改 .blend 不会自动更新游戏。更换校园基线的步骤见 [开发说明](开发说明.md)。

**版本核对**　[MODELS.json](MODELS.json) 记录公开下载版的校验值。原工程的 `campus.current.json` 保留当时导入的归档指纹。公开版保留游戏所用的完整建模源和素材，移除了独立的校园导览短片，调整了可选 QGIS 脚本的路径。可用环境变量 `NANHU_QGIS` 指向本地 QGIS 环境。两份 Blender 文件中的本机路径已改为相对路径。重新生成地理数据 ZIP 时，归档时间会影响 ZIP 的校验值。

## 来源

本作由个人独立制作，非校方发布。建筑细节与校园交通含创作和推定，仅用于虚拟游览。地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。第三方代码、素材和数据保留各自的许可与署名，见 [素材与署名](素材与署名.md)、[动捕数据说明](work/motion/READMEFIRST.txt)、[Three.js 许可](assets/THREE-LICENSE.txt) 和 [esbuild 许可](tools/ESBUILD-LICENSE.txt)。原创部分未另行指定统一的开源许可证。
