# 流星寄语 · 元旦快乐 —— 复刻规格（v4.6，2026-12-29）

参考视频：`/home/user/.doubao/agent_mode/workspace/.sessions/38456418886368002/attachments/live_1798421103892_1_video.mp4`
（1280×720，30.09s，音轨静音）
参考关键帧已复制到 `artifacts/reference/`（旧版）；v3 对照帧在 `artifacts/reference-v3/`（`ref_0.0.jpg` … `ref_29.5.jpg`，覆盖开场光窗、扩张、手写与结尾各阶段）。
原始聊天截图：`artifacts/reference/ref-chat-screenshot.png`（文件名 `流星寄语_元旦快乐.html`，2.1MB）。

## 一、固定文案（逐字，不得改动）

- 大标题：`我向流星许愿，`
- 五句小字（按顺序，逐行）：
  1. `愿你眼里常有星河，心中永有热爱，`
  2. `愿所有奔赴都有回响，`
  3. `所有等待都不被辜负。`
  4. `愿前路璀璨，万事顺意，`
  5. `岁岁皆有星光相伴。`
- 结尾大字：`元旦快乐！`

## 二、时间轴（与参考视频对齐；30s 之后保持最终画面 + 继续流星雨）

| 时间 (s) | 画面 |
| --- | --- |
| 0.0–3.3 | 纯黑底 + 居中出现一个圆形「光窗」（直径约 0.60×画面高 ≈ 430px@720p）。窗沿有多层细金属环 + 48–72 根细刻度线（像镜头光圈/星盘），外圈柔和暗影。窗内是放大的银河（约 2.2× 缩放，缓慢旋转/平移），窗内已有少量细流星。光窗整体沿水平方向缓慢漂移（约 ±0.18×画面宽，周期约 4.4s 的往返）。 |
| 3.3–5.3 | 光窗平滑扩张（easeInOutCubic 加速）直到覆盖整个屏幕；窗内画面同步缩放到正常全屏比例。5.2s 时已全屏。 |
| 5.2–30+ | 全屏银河背景 + 持续流星雨（见下）。 |
| 7.8–9.9 | 「我向流星许愿」在**画面正中**逐字手写出现（笔尖带闪烁星屑粒子，写完即含逗号「，」）。字号约 64px@720p。 |
| 10.0–10.4 | 标题快速位移并放大到**左上角**（字号约 68px@720p，左边距约 48px，上边距约 40px），之后保持。 |
| 10.6–24.8 | 五句小字在标题下方逐行手写出现（左对齐，首行缩进约 34px@720p；字号约 26px@720p，行高约 1.5；两行相邻文字基线间距约 40px@720p）。节奏：行1 10.6–13.8，行2 13.8–16.6，行3 16.6–19.4，行4 19.4–22.2，行5 22.2–24.8。 |
| 24.8–25.4 | 画面中右（约 0.62W, 0.55H）爆发一颗极亮流星：星芒 + 光晕扩散。 |
| 25.5–27.2 | 大量星屑粒子在**右下角**聚拢、点亮成「元旦快乐！」（约 92px@720p，右对齐，右边距约 70px，底边约 0.82H）；27.2 后保持，带轻微呼吸辉光与残余星屑。 |
| 27.2–30+ | 最终画面：左上标题 + 五句 + 右下「元旦快乐！」；流星雨继续。30s 后底部出现低调的「重播」入口。 |

### 流星雨参数（v3.1，@720p 基准按视口高度等比缩放）
- 方向：左上 → 右下约 22°，单颗 ±3° 随机抖动；长度 / 粗细 / 亮度 / 速度 / 色温随机。
- 三层深度：
  - 远层（约 55%）：多、细（宽 0.6–1.0px）、长尾（100–260px）、速度 390–540px/s、alpha 0.32–0.5。
  - 中层（约 30%）：宽 1.0–1.6px、尾 130–280px、速度 450–640px/s、alpha 0.5–0.78。
  - 近层（约 15%）：少、细锐（宽 1.8–2.8px）、长尾（180–420px）、速度 500–780px/s、亮（alpha 0.85–1）；头部小半径柔光晕 + 锐利亮核，近层 / 亮流星才加十字星芒。
- 画法：尾迹分柔光渐隐长尾 + 细亮芯两层预渲染 sprite；头端最亮、越往尾越透明，头尾无缝衔接；删除 swap-pop O(1)。
- 入屏：72% 从顶边（x ∈ [-0.05W, 0.98W]，y ∈ [-40, 0.06H]）生成，其余从左边（x ∈ [-40, 0.05W]，y ∈ [0, 0.7H]）；出生即在屏内或 0.1s 内入屏，避免屏外堆积。
- 数量 / 速率：桌面生成 78 颗/s、手机 100 颗/s（光窗阶段 26 / 26）；同屏上限桌面 240 / 手机 140。`state().meteors` 为与视口矩形相交的可见数，`state().meteorsTotal` 为数组总数；实测可见桌面 144–156、手机 91–99（总数 152–163 / 97–104）。
- 颜色：冷白淡蓝主体，约 12% 暖金、约 6% 淡紫。
- 特殊：节拍亮流星（4.0 / 7.0 / 10.4 / 13.4 / 16.2 / 18.5 附近）带十字星芒；25.2s 的爆闪为最大的一颗（见时间轴）。
- 性能：尾迹 / 辉光 / 星芒用离屏预渲染 sprite（按尺寸 / 色温缓存），`drawImage` 缩放旋转；目标 1440×900、DPR≤2，帧间隔均值 ≤22ms。
- 背景星点：canvas 另绘 130（桌面）/ 90（手机）颗分层呼吸闪烁、缓慢视差漂移的柔光星点；光窗阶段随圆形裁剪限制在窗内。

## 三、视觉风格
- 背景：深蓝夜空 + 斜跨银河带（左下 → 右上），蓝紫/粉紫/青蓝星云，密集星点；**不要**自带流星、行星、文字、水印（流星全部由 canvas 绘制）。
- 主色：深夜蓝（约 #060a20 → #101838），文字冷白 `#f3f6ff`，辉光淡蓝白。
- 书法字体：毛笔/行书手写感（参考图见 `t_13.5.jpg`、`t_29.5.jpg`）。标题笔画较粗、带飞白；小字细一些。
- 文字整体有淡淡的外发光（白 → 淡蓝），不要厚重描边。

## 四、交互（叠加在默认效果之上，不改变默认画面）
1. **重播**：仅明确的「↻ 重播」按钮（30s 后底部出现）或 `R` 键从光窗开场重播；点击画面任意处不重播。输入框内 / 带修饰键时 `R` 不触发。
2. **环境音**：默认关闭；一个小的音乐开关按钮，点击后用 WebAudio 合成柔和空灵 pad + 稀疏风铃声（不加载任何外部音频）。再次点击关闭。
3. 任何时刻不得出现「豆包 / Doubao / AI生成 / 由AI」等字样；离线单文件内字体 / 图片全部内嵌（分享封面除外）。外链白名单仅 `https://api.restful-api.dev/objects/` 前缀与自身站点 `https://aaaa5458.github.io/meteor-wish/` 前缀（后者只用于微信分享封面绝对 URL），其它 `http(s)://` 必须为 0。
4. 文案固定为第一节五句 + 标题 + 结尾；页面不提供模板切换入口，不读取旧版本 localStorage 模板 / 心愿键，也不使用 localStorage 保存愿望。

## 四附、微信分享卡片（2026-12-28 增补）

- 页面 `<title>` 固定「流星寄语_元旦快乐」；`og:title` / `og:site_name` / `twitter:title` / 封面回退 `alt` / manifest `name` 同为「流星寄语_元旦快乐」（v4.6 按用户要求改回）。
- `meta description` / `og:description` / `twitter:description` 统一短句「我向流星许愿，愿你眼里常有星河，心中永有热爱。」，不写整段长祝福。
- 分享封面：`assets/og.jpg`，1200×630 RGB JPEG、约 175KB、非 webp，画面为银河流星 + 可辨手写「元旦祝福语」「元旦快乐！」。
- 绝对 HTTPS 地址：`https://aaaa5458.github.io/meteor-wish/assets/og.jpg`，同时写入 `og:image`、`og:image:secure_url`、`og:image:width=1200`、`og:image:height=630`、`og:image:type=image/jpeg`、`twitter:image`、`<link rel="image_src">`、`<meta itemprop="image">`。
- body 顶部保留真实 JPG 回退节点 `#wx-share-cover img`（`width="300" height="300"`、原图 1200×630、非 `display:none`、极低透明度且不拦截点击）供微信抓图；构建脚本将 `assets/og.jpg` 复制到 `dist/assets/og.jpg` 随 gh-pages 发布，线上直访须 200 且 `Content-Type: image/jpeg`。
- 离线单文件交付名：`流星寄语_元旦快乐.html`。

## 四附、祝福星海（v4.3 整批全屏散布文字条，2026-12-28 增补）

- 共享对象：`https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18`；PUT body 的 `name` 固定 `meteor-wish-wishes`，`data.app` 固定 `meteor-wish-wishes-v1`。
- 每条 wish：`{id, name, message, date:"YYYY-MM-DD", ts:毫秒}`；id 为不可猜测短串；按 `ts` 升序，最多 300 条，超出丢弃最旧。
- 写入必须读-改-写：GET 最新 → 同 id 幂等 → append → 排序截断 → PUT → 450ms 后 GET 校验；失败最多重试 5 次，随机退避 120–500ms。
- 名字 Unicode 字符 ≤12，祝福语 ≤50；trim 后纯空白报错；非法字段、超限或非字符串项读取时过滤。
- 所有用户内容只能 `textContent` / `setAttribute` 写入，禁止 innerHTML 拼接；XSS 载荷不得生成元素。
- 终帧 `t>=30.0` 显示 `#wish-dock`；`t>=28.0`（或 reduced-motion）文字条层 active。每条愿望渲染为 `.wish-strip` 横向发光完整文字条：轻薄半透明暖金 / 柔白光带 + 细下边线与微光晕；不是厚重卡片、圆角大块或尾光点。条内只显示祝福全文，不显示名字。
- 条内文字为 `.strip-text`，使用 `textContent = wish.message`；禁止省略号、摘要截断或只显示片段。单行完整显示，超长最多优雅换两行；`white-space: normal`、`overflow-wrap: break-word`、`text-overflow: clip`。桌面字号 `clamp(16px, 1.35vw, 21px)`，手机 `clamp(14px, 3.6vw, 17px)`；条宽随文字自适应（`width: max-content`），桌面 `max-width: min(760px, calc(100vw - 32px))`，手机 `max-width: calc(100vw - 32px)`、内边距 5px 6px；左右至少 16px 安全边距；祝福超过 36 字加 `.long` 收紧字距 `-0.02em`，保证 50 字最长祝福在 390×844 手机也最多两行。条高单行约 44–52px、双行约 46–66px；整条按钮为热区，手机最小高度 44px。
- 文字条由 batch scheduler 整批轮播：桌面同批目标 12 条（上限 16），手机同批目标 8 条（上限 10）。整批错峰升起总延迟 ≤350ms，单条上升约 1.5s；愿望数 ≤ 容量时每轮全部愿望一起出现并在下一轮重新错位，超过容量时按批次轮播，轮内不重复、跨轮不漏。
- 整批稳定停留 9–11s（默认 10s），淡出 ≤650ms（默认 580ms）；淡出完成后 ≤400ms 内下一批整批弹出。整批同步淡出，不使用单条各自生命周期；下一批更换锚点位置。
- 锚点使用全屏候选网格 + 抖动随机装箱：桌面覆盖约 `0.10W–0.90W` 与 `90px–H−120px`，手机覆盖整屏高度并在宽度允许时左右错位。按真实 `getBoundingClientRect()` 记录 `anchorRect`，做视口内（左右 ≥16px）、条间碰撞（桌面间距 10–12px、手机 8–10px）以及与 `#finale`、`#controls`、`#wish-dock` 的矩形重叠校验。文字层位于主文案层之下，可从标题 / 正文后方经过，但不得遮挡片尾与底部控件；resize 后当前批重新装箱落位。
- 文字条按钮热区满足整条点击；详情卡关闭按钮热区 ≥36px。所有用户内容只走 `textContent` / `setAttribute`，不拼接 HTML；XSS 载荷不得生成元素。
- 写愿望表单在隐私提示下固定显示提示条「写下即上传并公开展示，提交后不可删除。」；前端不提供删除入口，提交成功即写入共享对象。
- 成功提交后不 reload；成功态短暂展示约 700ms 后自动收起弹窗，以免模态层遮挡底部中央升起的新条。
- 分享标题 v4.6：`<title>` / `og:title` / `og:site_name` / `twitter:title` / 封面回退 `alt` / manifest `name` 统一为「流星寄语_元旦快乐」；封面图暂不改动，保持手写「元旦祝福语」「元旦快乐！」。
- 网络韧性 v4.4：GET 15s / PUT 20s AbortController 超时；首屏失败按 800/1600/3000ms 重试并每 6.5s 自动重连，`online` / `visibilitychange` 触发立即重连；错误态提供「重试连接星海」按钮；提交失败保留待提交愿望与稳定 id，可手动「重试提交」；主视觉不阻塞，成功读取后才启动共享星池。
- 页面版本 `v4.6`：`<meta name="app-version" content="v4.6">`、可见页脚版本号与 `window.__meteor.state().version` 同步。新提交条从屏幕底部中央升起，带约 2.8s 高亮光晕呼吸与轻微上升；优先占用当前批空闲位置，无空闲时移除最靠下普通条后补入当前批，不打断整批节奏。同时显示 `role=status` / `aria-live=polite` 的 toast「已点亮你的愿望星」，约 2.5s 自动消失。
- 详情卡显示完整名字、完整祝福语、日期；弹窗 / 详情卡打开期间 R 键不重播；Esc 先关闭弹窗 / 详情卡；输入框内 R 不被吃掉。
- 离线或 API 失败时可预览动画与表单；失败保留全部输入、显示中文错误，不假装成功，不在本地伪造愿望星。
- `window.__meteor.state().wishes = {count, loaded, error}`；`refreshWishes()` 供测试与手动刷新。

## 五、工程结构与资产契约

```
meteor-wish/
  index.html                     站点入口（引用 assets/* 与 src/*）
  assets/
    bg-desktop.webp              16:9 银河背景 ≥2400×1350（建议 2560×1440，≤480KB）
    bg-mobile.webp               9:16 竖版背景 ≥1080×1920（建议 1080×1920 或 1440×2560，≤400KB）
    font-brush.woff2             书法字体子集（必须覆盖：固定文案全部字符 + 界面用字「重播 环境音 音乐 开启 关闭 完成 点击」等；目标 ≤ 450KB）
    og.jpg                       1200×630 分享封面
    favicon-64.png / apple-touch-icon.png(180) / icon-512.png
  src/style.css, src/app.js      纯原生 HTML/CSS/JS（canvas + requestAnimationFrame），不用框架
  scripts/build-standalone.mjs   把 css/js/字体/背景 base64 内联，产出 dist/index.html（=「流星寄语-元旦快乐-离线单文件.html」）
  scripts/wish_sea_shots.py      祝福文字条 mock 截图、布局校验与 report.json
  scripts/wish_bubbles_record.py 文件名保留兼容；内部使用 .wish-strip，录制文字条轮播 / 详情卡 / 新提交高亮条与 toast
  dist/index.html                单文件站点（GitHub Pages 直接发布这一个文件）
  artifacts/                     参考帧、预览截图、字体候选、规格
```

- 桌面（宽 ≥ 1024 或横屏）用 `bg-desktop.webp`；竖屏手机用 `bg-mobile.webp`（`<picture>` / CSS 媒体查询 / canvas 选图均可）。
- 背景必须 **cover** 填满，不留黑边；文字大小/边距以短边为基准做自适应（桌面按 720p 比例，手机竖屏按宽度比例放大到可读，不得溢出、不得与「元旦快乐！」重叠）。
- 性能：canvas 使用 `devicePixelRatio` 上限 2；`prefers-reduced-motion` 时直接呈现最终画面（静态）并把时间轴倍速拉快；页面首帧 ~0.5s 内出现光窗（背景未解码时先黑底+环，解码后淡入）。
- 目标：桌面 1440×900 与手机 390×844 下，0 console error / 0 外链请求；离线 `file://` 直接打开可完整播放。

## 六、交付物（最终）
- `流星寄语-元旦快乐-离线单文件.html`（单文件，约 2–4MB，离线可播）
- `流星寄语-网站部署包.zip`（dist/ 单文件站点）
- `流星寄语-源码包.zip`（源码 + 脚本 + 说明）
- `流星寄语-预览截图/`（桌面与手机关键帧）
- `流星寄语-说明文档.md`
- GitHub 仓库 `Aaaa5458/meteor-wish` → `https://aaaa5458.github.io/meteor-wish/`

## 附：文案唯一性备注（2026-12-28）

- 全站仅第一节固定文案；旧版本的三句备选文案、模板切换按钮、心愿编辑弹窗与相关 localStorage 键已全部移除，URL 参数也不能改变文案。
- 结尾「元旦快乐！」旁缀三枚纯 SVG 四角星芒（一大两小），无 emoji 依赖。
- 字体子集由 `scripts/font-subset.py` 基于 `artifacts/font-candidates/MaShanZheng.ttf` 生成，覆盖核验结果回写 `assets/manifest.json`。

## 附：v3 视觉打磨备注（2026-12-28）

- 背景：替换为 `artifacts/bg-v3/` 新版银河（桌面 2560×1440 / 手机 1080×1920），复制到 `assets/bg-desktop.webp`、`assets/bg-mobile.webp`，`assets/manifest.json` 同步尺寸 / 字节 / sha1。
- 开场过渡：0–3.3s 光窗水平轻微漂移（0s 居中、3s 略偏右再回中）；3.3–5.3s 圆形边界 easeInOut 扩张到满屏，圆外加向外扩散的柔和蓝色光晕环（无方形硬边）；5.3s 前圆外纯黑，之后 `#bg` 0.2s 淡入与光窗内画面无缝交接。
- 手写文字：标题 7.8–9.9s 先出，固定五句沿用 10.6–24.8s 节奏逐行揭示。每行 `clip-path` 从左到右揭示 + 缓入缓出 + 轻微上浮 / 去模糊 + 柔光笔锋；起笔喷暖色星屑。桌面小字约 33u、行距 1.6，手机约 20px；标题约 68u、柔光加强。
- 交付自检产物位于 `artifacts/compare-v3/`：9 张参考 / 网页上下拼图、`recording.webm`（30.5s，VP9）、`metrics.json`（双端同屏数、帧间隔 mean/P95、错误计数、字体与 dist 字节）；截图在 `artifacts/screenshots/`。
- 保留约束：不恢复全局 click 重播；保留 `#btn-replay` 与带保护的 `R` 键；手机 `@media (max-width:600px)` 下 `#controls` 竖排且 `#btn-replay .ctl-label` 显示；保留 `index.source.html` cache meta、30s 时间轴、字体子集、结尾星芒与 `#sparkles`；`state()` 返回 `meteors`（可见数）与 `meteorsTotal`（总数），`template` 固定为 `"video"`、`lines` 为五句固定文案。
