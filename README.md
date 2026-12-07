# 羽白 · Personal Universe V3.0

Enough abstraction makes it concrete. 羽白的个人站，使用原生 HTML、CSS、JavaScript，静态托管于 GitHub Pages。

## 运行

无需安装依赖或构建。在仓库根目录运行：

```bash
python3 -m http.server --bind 127.0.0.1 8080
```

访问 http://127.0.0.1:8080/。直接打开 `index.html` 也能浏览静态星图、星球详情和终端；浏览器的本地文件模块限制需要用 HTTP 预览才能渲染实时 3D。

## 内容与交互

V3.0 首屏优先呈现个人定位与作品入口，精选作品为 CareLink、Podcast Workspace 与 Agent Stack Atlas，保留当前坐标、关于与访客终端。笔记、五个世界、交互星图及有感作品暂时下架，源内容与资源保留以便后续恢复；AI 室友从首页集合点出发，在整个视口内独立漫游（走路、跑步、跳跃、飞行及待机），避开导航、终端与可交互控件；使用原画分层关节实现步态、扇翼、抱书、招手、眨眼及表情。悬停及键盘聚焦时停下，召唤室友返回集合点，回复直接出现在访客终端；遵循系统减少动态效果设置。终端和导航不再公开下架内容的入口。视觉采用克制的墨色、暖白与香槟色强调，作品按案例展陈。

- 白羽星核与 技术、智能、人生、观察者、创意五座微缩世界。正文里的简介是预览、无障碍描述和自动探索的共同数据来源。「人生」保留 `ventures` 内部标识。可以点击模型或使用 HTML 星球链接在首屏聚焦。悬停和键盘聚焦会显示简介，点击后保留预览和 `#focus-ventures` 等定位链接。View Story 进入唯一的 Worlds 详情区，`#world-ventures` 等直达链接保留。Escape 或「返回星图」回到首屏。自动探索由访客开启，每 4.6 秒更新一次镜头与预览，主动操作、离开星图或切到后台时停止。五个详情采用不同的插图和排版，观察者的实拍照片支持轻微滚动视差，创意页有可用键盘或触控打开的小物件。
- 作品、当前坐标、观察笔记、个人理念与 GitHub 均可直接访问。当前公开顺序为 Hero（含 Space Console） → Selected Work → Now → About → Connect；Field Notes 与 Worlds 暂时隐藏。Field Notes 收录有感公开目录中的编辑手记（可在本页展开全文）、播客工作台的公开虚构样例、一篇通用推理测评框架笔记和两个小宇宙节目链接。未添加未证实的发布日期、工作经历或联系渠道。
- 终端保留 `help`、`about`、`now`、`projects`、`links`、`fortune`、`echo`、`clear`、历史与隐藏 `neko`；`universe` 返回全景，`orbit` 开启自动探索，`visit <planet>` 打开指定星球的故事。快捷按钮复用相同的命令解析与历史。项目链接与当前状态直接读取页面内容。`visit life` 同样能进入「人生」。`claude`、`gpt`、`deepseek` 是本地彩蛋，可以输入命令，也可以点选终端旁的室友。三位室友默认出现在星图；两种命令方式都会显示头像和预写回复，回到星图会短暂高亮对应角色。Claude 与 GPT 使用按参考图制作的透明底角色插画，DeepSeek 使用原角色的透明底版本。
- 无 WebGL、节省流量、模块加载失败或直接打开本地文件时显示静态星图；HTML 入口仍然可用。减少动态效果时保留可点击的静止 3D 场景。场景离开视口或切到后台后暂停渲染。
- 星图点角色可抽取问候。「召唤室友！」会在访客终端打开群聊。终端支持 `summon`、`chat` 及 `chat midnight`、`chat coding`、`chat life`、`chat yubai`、`chat chaos`，也可点频道快捷按钮。问候、单聊和群聊均为虚构的本地角色剧本，群聊逐条出现。输入新命令会结束当前群聊的待发送消息。
- 进入「技术」并滚动到 Origin Lab，可拆解 GPU 封装、检查六层架构的零件，或播放一次预设 AI 请求。场景在可见时加载，WebGL 不可用或系统要求减少动态效果时可通过 2D 示意查看零件及单步回放。直接打开本地文件时显示静态 2D 图。

## 文件与资源

- `index.html`、`styles.css`：语义结构、作品数据、SEO 与桌面/移动端布局。
- `universe-ui.js`：HTML 星球入口、详情、导航及终端桥接。
- `universe.js`、`universe-models.js`：实时场景、模型、相机和射线交互；按模型包围盒和画布宽高比取景。
- `origin-lab/`：实验室按需加载、组件资料、3D 场景和界面。
- `terminal.js`、`roommate-dialogue.js`：访客终端与本地室友剧本（每位 32 条问候、36 条回复，25 个常规群聊场景及彩蛋）。
- `roommate-rig.js`：基于原画的 SVG 分层关节和表情动画，发言事件触发角色反应。
- `public/vendor/`：本地固定版本 Three.js 0.180.0 模块及 MIT 许可。
- `public/universe-*.webp`：独立生成的深空远景和实时模型的静态回退渲染。远景由 ImageGen 生成，提示为「近黑靛色深空、细小银蓝星光、右上远处星系、右下蓝色地平线；左侧留空，无文字或前景对象」。
- 观察者的实拍照片为 `public/observatory-dusk.webp`（[MAK](https://unsplash.com/photos/tree-shadows-cast-on-a-tiled-sidewalk-at-dusk-LfnG_9kXGIA)）和 `public/observatory-empty-chair.webp`（[Cam Ballard](https://unsplash.com/photos/empty-chair-and-table-with-dramatic-sunlight-shadows-Uoe9z4fA9Y8)），按 [Unsplash License](https://unsplash.com/license) 使用。有感配图保留其生成视觉标注。
- `public/world-*.webp`：各星球的模型渲染。精选项目封面来自实际界面截图：CareLink 的服务工作台（本地陪诊演示）、Podcast Workspace 公开虚构单集的录制台、Agent Stack Atlas 的模型部署模拟界面、有感站点的作品流首页。手记与观察者仍使用有感的原始作品图。分享封面 `public/universe-share.jpg` 由站内远景和静态星图合成。

## 验证

Node.js 22 以上可运行 `node --test tests/*.test.mjs`，检查五个模型、镜头曲线、HTML 入口、静态资源路径及室友剧本。

浏览器回归脚本为 `tests/browser-smoke.cjs`，可用已有 Playwright 安装运行，不是站点运行依赖：

```sh
PLAYWRIGHT_MODULE=/path/to/node_modules/playwright CHROME_CHANNEL=chrome SCREENSHOTS_DIR=/tmp/yubai-v25 node tests/browser-smoke.cjs
```

不指定 `CHROME_CHANNEL` 时使用 Playwright 安装的 Chromium。脚本用临时本机端口模拟 Pages 子路径，并覆盖 1440 × 980、1280 × 900、768 × 1024、390 × 844 和 375 × 812 的排版，以及射线交互、原地聚焦、View Story、历史、移动导航、终端与 AI 室友、文案同步、自动探索及 WebGL 回退。可选截图包含上述尺寸、星球聚焦、五篇世界详情、Selected Work、Field Notes、About、三位 AI 室友和桌面、手机完整页面。

## GitHub Pages

从 `main` 分支的根目录发布即可；无需 npm 安装、构建步骤或外部 CDN。保持 `public/vendor/` 与 `public/*.webp` 一起发布，页面资源路径均相对于站点目录。
