# 南湖 1909 · NANHU 1909

**[进入游戏](https://cumt-university-1909.yummy-fern-1791.chatgpt.site/)**　·　[GitHub Pages](https://1of1xkf.github.io/nanhu-1909/)　·　[浏览完整源码](https://github.com/1of1xkf/nanhu-1909/tree/source)　·　[下载游戏与源码](https://github.com/1of1xkf/nanhu-1909/releases/tag/map-v59.1)　·　[操作说明](操作说明.md)　·　[素材与署名](素材与署名.md)

从中国矿业大学南湖校区的图书馆出发，骑车过致远桥，在镜湖边等日落，或搭一班夜间校园小巴。没有任务和固定路线。

![南湖校区实景建模](assets/cover.jpg)

## 校园实景更新

按 **N**，从出发点列表末尾选择 **东门校徽**、**不显山**、**同功亭** 或 **图书馆南侧**。从东门看校名和铜质校徽，沿林间小径上山，或到钟楼下的广场坐一会儿。

如果列表仍显示 26 个地点，联网载入完成后关闭原游戏标签页，再打开同一网址。无需清除浏览器数据。

## 开始游玩

建议使用开启硬件加速的桌面版 Edge 或 Chrome，手机请横屏。首次进入需要下载校园与人物资源，建议连接 Wi-Fi。加载完成后点 **走进南湖**。设置和漫游位置保存在当前浏览器中。

| 操作 | 按键 |
| --- | --- |
| 移动、冲刺、跳跃 | W A S D、Shift、空格 |
| 环顾、缩放、切换视角 | 鼠标、滚轮、V |
| 互动、驾驶 | E、F |
| 地点、菜单 | N、M |

## 源码与素材

**[source 分支](https://github.com/1of1xkf/nanhu-1909/tree/source)** 提供可直接运行和修改的工程。离线游玩下载第一项，开发游戏选择第二项。完整解压后打开 `index.html` 即可。

| 下载 | 大小 | 用途 |
| --- | ---: | --- |
| **[免安装版](https://github.com/1of1xkf/nanhu-1909/releases/download/map-v59.1/Nanhu-1909-Offline.zip)** | 132 MB | 含实景精修版地图，解压即玩 |
| **[游戏源码与运行素材](https://github.com/1of1xkf/nanhu-1909/releases/download/map-v59.1/Nanhu-1909-Game-Source.zip)** | 235 MB | 解压即玩，含源码、地图、人物、贴图、动捕、音效、测试及构建工具 |
| [V59 校园建模源码](https://github.com/1of1xkf/nanhu-1909/releases/download/source-v59/Nanhu-Campus-V59-Source.zip) | 420 MB | 编辑地形、道路、建筑、材质和光照，重新导出校园 |
| [校园 Blender 场景](https://github.com/1of1xkf/nanhu-1909/releases/download/source-v59/Nanhu-Campus-V59.blend) | 388 MB | 在 Blender 4.5 中编辑校园场景、机位与灯光 |
| [主角与服装 Blender 工程](https://github.com/1of1xkf/nanhu-1909/releases/download/source-v59/Nanhu-Characters.blend) | 66 MB | 在 Blender 5.2 中编辑男女主角、服装、两套骨架和 12 组动作 |

新版东门、不显山与图书馆的[场景增量及生成工具](https://github.com/1of1xkf/nanhu-1909/tree/source/tools/landmarks)已随游戏源码发布。V59 校园建模与 Blender 工程保留原始版本。

[新版发布页与校验值](https://github.com/1of1xkf/nanhu-1909/releases/tag/map-v59.1)　·　[开发与构建说明](https://github.com/1of1xkf/nanhu-1909/blob/source/README.md)　·　[人物与动作](https://github.com/1of1xkf/nanhu-1909/tree/source/src)　·　[原模与贴图](https://github.com/1of1xkf/nanhu-1909/tree/source/models)

使用 Git 下载时请指定源码分支。

~~~sh
git clone --branch source --single-branch https://github.com/1of1xkf/nanhu-1909.git
~~~

## 网页运行版

`main` 分支用于在线试玩。使用支持 HTTPS 的静态站点或本地 HTTP 服务器打开根目录。资源均从站点自身加载。服务器无需数据库、账户服务或额外的在线地图接口。

本项目为个人独立制作的三维探索游戏，非校方发布。建筑、内景和交通包含创作与推定，不能用作真实导航或校车时刻表。地图数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)。第三方素材的作者和许可见[署名页](素材与署名.md)。
