# 流星寄语 · 元旦快乐

> 我向流星许愿，愿你眼里常有星河，心中永有热爱；愿前路璀璨，万事顺意，岁岁皆有星光相伴。元旦快乐！

一个可交互的新年祝福动效页面：**圆形光窗 → 银河扩张 → 流星雨 → 逐字手写寄语 → 粒子聚成「元旦快乐！」**。纯原生 HTML / CSS / JavaScript，零框架；除共享愿望 API 外不发起其它外部请求，桌面与手机自适应。全站仅保留参考视频这一套固定文案，无模板切换。

- 在线体验：<https://aaaa5458.github.io/meteor-wish/>
- 离线单文件：下载 `流星寄语_元旦快乐.html`（即 `dist/index.html`，约 3.5 MB，背景 / 字体 / 脚本全部内联），双击即可在断网环境下播放
- 微信分享卡片：标题「流星寄语_元旦快乐」，摘要「我向流星许愿，愿你眼里常有星河，心中永有热爱。」；封面 `https://aaaa5458.github.io/meteor-wish/assets/og.jpg`（1200×630 JPEG），已写绝对 HTTPS 的 `og:image` / `og:image:secure_url` / `og:image:width|height|type` / `twitter:image` / `image_src` / `itemprop=image`，并在 body 顶部保留 300×300 的真实 JPG 回退 `<img>`。

## 固定文案（唯一一套，逐字不可改）

| 位置 | 文字 |
| --- | --- |
| 标题 | 我向流星许愿， |
| 寄语第一行 | 愿你眼里常有星河，心中永有热爱， |
| 寄语第二行 | 愿所有奔赴都有回响， |
| 寄语第三行 | 所有等待都不被辜负。 |
| 寄语第四行 | 愿前路璀璨，万事顺意， |
| 寄语第五行 | 岁岁皆有星光相伴。 |
| 结尾大字 | 元旦快乐！ |

文案由源码固定，URL 参数、`localStorage` 或旧缓存都不会改变显示内容；页面不读取旧版本遗留的模板 / 自定义心愿键，也不使用 `localStorage` 保存文案或愿望。

## 祝福星海（共享愿望 · v4.6 标题回退 + v4.4 网络韧性 + v4.3 整批全屏散布文字条）

终帧稳定后，右下角出现低调入口「✎ 写下我的新年祝福」；当前批次的所有祝福条会在约 350ms 错峰内同时升起，铺满全屏安全区域，整批稳定停留约 10 秒后同步快速淡出，再换一批新位置重新弹出，循环往复。

- **文字条视觉**：暖金约 65%、柔白约 35%；条体是半透明浅光带 + 细下边线与微光晕，不使用厚重卡片、圆角大块、尾光点或名字标签。条内只显示祝福全文，不显示提交者名字。
- **完整文案与排版**：祝福语通过 `textContent` 写入 `.strip-text`，禁止省略号与摘要截断；单行放不下时最多优雅换成两行。桌面字号 `clamp(16px, 1.35vw, 21px)`，手机 `clamp(14px, 3.6vw, 17px)`；条宽随文字自适应（`width: max-content`），桌面 `max-width: min(760px, calc(100vw - 32px))`，手机 `max-width: calc(100vw - 32px)`、左右保留至少 16px 安全边距；超过 36 字加 `.long` 轻微收紧字距，保证 50 字最长祝福在 390px 手机也最多两行。条高单行约 44–52px、双行约 46–66px；整条按钮为点击热区，手机最小高度 44px。
- **整批调度与容量**：桌面同批目标 12 条（上限 16），手机同批目标 8 条（上限 10）。愿望数不超过容量时，每轮全部愿望一起出现，下一轮重新随机错位；愿望数超过容量时按批次轮播，轮内不重复、跨轮不漏。整批错峰升起总延迟 ≤350ms，单条上升约 1.5s；不再逐条 1.2s 慢速冒出。
- **全屏装箱布局**：桌面覆盖约 `0.10W–0.90W` 与 `90px–H−120px`，手机覆盖整屏高度并在宽度允许时左右错位；候选网格 + 抖动随机与真实 `getBoundingClientRect()` 碰撞检测保证条间不重叠（桌面间距 10–12px、手机 8–10px）。文字层位于主文案层之下，可从文案后方经过；落位必须避开 `#finale`、`#controls` 与 `#wish-dock`，所有条保持在视口内。resize 后当前批重新装箱落位。
- **停留、淡出与换批节奏**：每批稳定显示至少 9–11 秒（默认 10s），淡出 ≤650ms（默认 580ms）；淡出完成后 ≤400ms 内下一批整批弹出。整批同步淡出，不再保留单条各自 12s 生命周期；下一批会更换锚点位置，实现文字条在屏幕各处反复出现。
- **新提交愿望**：提交成功后不 reload；成功态弹窗约 0.7s 自动收起。新提交条从底部中央升起，带约 2.8s 高亮光晕，优先占用当前批空闲位置；无空闲时替换最靠下的普通条，随后留在当前批中，不打断整批停留节奏。页面同时出现 `role=status` / `aria-live=polite` 的 toast「已点亮你的愿望星」，约 2.5s 自动消失。
- **共享对象**：`https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18`；对象 `name` 固定为 `meteor-wish-wishes`，`data.app` 固定为 `meteor-wish-wishes-v1`。
- **网络韧性（v4.4 起）**：所有 `fetch` 均经 `AbortController` 超时包装：读取 15 秒、提交 20 秒；首屏读取失败先显示错误态并展示「重试连接星海」按钮，随后按 800 / 1600 / 3000ms 自动重试（共 4 次尝试），仍失败则每 6.5 秒继续自动重试；`online` 与 `visibilitychange` 回到前台时立即重连。主视觉/流星雨不等待接口，未连上不显示共享祝福星，连上后才启动星池与入口计数。
- **写入流程**：读最新列表 → 追加或替换同 id（幂等）→ 按时间戳排序并保留最多 300 条 → PUT → 等待 450ms 后 GET 校验；最多自动尝试 2 次（退避 800 / 1600ms），仍失败则保留稳定 id 与全部输入、按钮变为「重试提交 ✦」提示可重试，不假装成功。
- **字段与限制**：每条为 `{id, name, message, date, ts}`；名字按 Unicode 字符限 12、祝福语限 50；空白输入不提交；非法或缺字段项在读取时安全过滤。
- **安全与提交提示**：表单内明确提示「写下即上传并公开展示，提交后不可删除。」；前端不提供删除入口，提交成功即写入共享对象。名字、祝福语、日期与 aria-label 全部通过 `textContent` / `setAttribute` 写入，不拼接 HTML；XSS 载荷只作为纯文本显示。文字条本身不显示名字；点击整条打开详情卡，卡内才显示完整姓名、完整祝福与日期；详情卡关闭按钮热区 ≥36px。
- **离线边界**：`file://` 或 API 不可用时仍可预览动画并打开表单；提交失败保留待提交愿望（关闭弹窗再打开也恢复输入）并显示「已保留，点击重试提交」提示，不会假装成功，也不会在本地伪造已有愿望星。
- **存储边界**：愿望只保存在共享 API；页面不新增愿望相关 `localStorage` 读写。

## 并发与共享边界（v4.2 本地 mock + 线上真实共享 API 验收）

- 公共对象无 CAS / ETag；写入依靠「GET → 追加 → PUT → 450ms 后 GET 校验」+ 最多 5 次退避重试。两个独立上下文同时提交的实测中，两条新愿望最终都保留；极端同时写入仍可能瞬时覆盖，如需强一致请替换为 CloudBase / Supabase 等带事务后端。
- 公共 API（restful-api.dev）对同一出口的短时连续请求会返回 405，偶发 503；页面已内置重试与中文失败提示并保留输入，验收脚本按约 13 秒/次节流并自动重试。若预计访客量较大，建议按上文替换为自有后端。
- 本地回归：`scripts/check.py`、`wish_sea_shots.py`、`wish_bubbles_record.py` 均用 Playwright route mock，不向生产 REST 对象写入测试愿望；覆盖整批同时出现、全屏 x/y 散布、最长 50 字双端最多两行、条内无名字、无省略号、字号与 16px 安全边距、条间及片尾/控件不重叠、整批 8s 仍可见、淡出与下一批间隔、详情卡、XSS 纯文本、热区、toast、special 高亮与双端 console error 为 0。
- 线上真实验收（`scratch/online_v42_test.py`，报告在 `artifacts/online-v42/report.json`）：先读共享对象仅 1 条真实愿望「小言 / 祝大家天天开心 / 2026-12-28」；A 在隔离桌面上下文提交 28 字长祝福并看到完整两行文字条 + 详情卡；B 全新隔离桌面上下文读到 2 条（小言 + A）；C 全新隔离手机上下文（390×844）读到 A 的完整文字条并打开详情卡；测试愿望 `星海访客A` 已清理，最终对象仍只剩「小言」；API 汇总 GET 200 9 次 / GET 503 2 次 / PUT 200 2 次，页面 console error 0、failed 0。
- 文档以 `gh-pages` 同字节快照加速加载时仍走真实共享 API；部署后线上 `index.html` md5 应与本地 `dist/index.html` 一致。

## 动效时间轴（约 30 秒）

| 时间 | 画面 |
| --- | --- |
| 0.0 – 3.3s | 纯黑底，正中一枚圆形「光窗」：多层细环 + 60 根刻度线，窗内银河放大 2.2× 缓慢旋转，整体沿水平方向轻微漂移（0s 居中、3s 略偏右再回中），流星只在窗内划过 |
| 3.3 – 5.3s | 光窗以缓入缓出曲线扩张到全屏，圆外加一层向外扩散的柔和蓝色光晕环（无方形硬边）；刻度环随之淡出，5.3s 与全屏背景无缝淡入衔接，窗外始终纯黑直到被圆形揭开 |
| 5.2 – 7.8s | 全屏银河 + 密集三层流星雨（统一左上 → 右下约 22°，冷白淡蓝为主，约 12% 暖金、少量淡紫，点缀十字星芒亮流星）；背景另有 130（桌面）/ 90（手机）颗分层呼吸闪烁、缓慢视差漂移的星点 |
| 7.8 – 9.9s | 标题「我向流星许愿，」居中逐字手写，笔尖伴随星屑闪烁 |
| 10.0 – 10.4s | 标题移至左上角，让出画面 |
| 10.6 – 24.8s | 固定五句逐行手写（10.6–13.8 / 13.8–16.6 / 16.6–19.4 / 19.4–22.2 / 22.2–24.8） |
| 24.8 – 25.4s | 画面右侧爆闪一颗极亮流星 |
| 25.5 – 27.2s | 数百颗粒子从爆点旋涡飞向右下，聚拢成「元旦快乐！」，旁缀三枚 SVG 四角星芒闪烁 |
| 27.2s 起 | 终画面定格，流星雨继续；27.4s 控件淡入；30s 后出现「重播」按钮 |

## 互动

- **重播**：仅左下角「重播」按钮（30s 后出现）或 `R` 键触发；点击画面空白 / 文字 / 控件容器不会重启；输入框内或带修饰键时按 `R` 不会误触
- **环境音**：♪ 按钮，默认关闭；开启后用 Web Audio 实时合成柔和 Pad + 稀疏风铃，无任何外部音频文件
- **减少动态**：系统开启「减弱动态效果」（`prefers-reduced-motion`）时直接呈现终画面静态构图
- **祝福文字条**：已有愿望在终帧后整批同时升起、全屏装箱漂浮；整批停留约 10s 后同步淡出并换一批新位置轮播；点击整条文字条（或键盘 Enter）打开详情卡；弹窗 / 详情卡打开期间 `R` 键不触发重播，Esc 先关闭弹窗或详情卡。
- **调试**：地址后加 `?t=13.5` 可定帧；控制台 `window.__meteor.seek(秒) / pause() / play() / restart() / refreshWishes() / state()` 供排查使用；`state().wishes` 返回 `{count, loaded, error}`。

## 自适应

- 桌面横屏（≥1024px 或横屏）：2560×1440 银河背景，光窗直径 = 0.60 × 画面高
- 手机竖屏：1080×1920 竖版银河背景，光窗直径 = min(0.60 × 高, 0.80 × 宽)，完整悬于黑底不裁切；字号随视口收紧，不溢出
- 画布 DPR 上限 2；标签页切回时不跳帧（帧间隔上限 0.05s）

## 项目结构

```
.
├── index.html                  # 线上入口模板（与 scripts/index.source.html 保持一致）
├── src/
│   ├── style.css               # 布局、光窗、文字、控件、星光点缀样式与 @font-face
│   └── app.js                  # 时间轴主循环、canvas 流星/星屑/爆闪/粒子文字与交互
├── assets/
│   ├── bg-desktop.webp         # 桌面银河背景 2560×1440
│   ├── bg-mobile.webp          # 手机竖版银河背景 1080×1920
│   ├── font-brush.woff2        # 书法字体子集（Ma Shan Zheng，SIL OFL 1.1，pyftsubset 生成）
│   ├── og.jpg                  # 分享封面 1200×630（构建时复制到 dist/assets/og.jpg 随站点发布）
│   ├── favicon-64.png / apple-touch-icon.png / icon-512.png
│   └── manifest.json            # 素材清单（尺寸、字节、来源、字体覆盖核验结果）
├── scripts/
│   ├── index.source.html        # 页面源模板（<link>/<script> 外链形式，构建输入）
│   ├── build-standalone.mjs     # 把 CSS / JS / 背景 / 字体 / 图标 base64 内联，产出 dist/index.html
│   ├── font-subset.py           # 字体子集生成 + cmap 覆盖核验 + 回写 manifest
│   ├── shot.py                  # Playwright 定帧截图（固定文案各帧 + 离线终帧）
│   ├── wish_sea_shots.py        # 祝福文字条入口 / 表单 / 升起条 / 详情卡截图与布局校验（mock API）
│   ├── wish_bubbles_record.py    # 文件名保留兼容；内部使用 .wish-strip，录制文字条轮播、详情卡、新条 + toast（mock API）
│   ├── check.py                 # 交互冒烟测试（唯一文案、星海 mock、重播保护、XSS、失败保留输入）
│   ├── metrics.py               # 双端流星同屏数 / 帧间隔 / console 错误 / 字体与 dist 字节采集
│   ├── record.py                # 0 → 30.5s 定帧序列 + 系统 ffmpeg 合成 recording.webm
│   └── make-compare.py          # 参考帧与网页定帧上下拼图（artifacts/compare-v3/）
├── artifacts/
│   ├── screenshots/            # 桌面 / 手机各阶段定帧与离线终帧
│   └── compare-v3/              # 对比拼图、录屏、metrics.json（见下节）
└── dist/index.html              # 离线单文件构建产物
```

## 本地构建

需要 Node.js 18+：

```bash
python3 scripts/font-subset.py      # （可选）重新生成字体子集并核验覆盖
node scripts/build-standalone.mjs   # 生成 dist/index.html（单文件、离线可用）
python3 scripts/shot.py             # 定帧截图自检
python3 scripts/check.py            # 交互冒烟测试
python3 scripts/metrics.py          # 采集双端数量 / 帧间隔 / 错误 / 字节指标
python3 scripts/record.py           # 合成 30.5s 录屏 recording.webm
python3 scripts/wish_bubbles_record.py # 合成祝福文字条轮播录屏 artifacts/wish-bubbles/recording.webm
python3 scripts/make-compare.py     # 生成参考帧对比拼图
```

## 对比截图 · 录屏 · 性能指标（v3）

`artifacts/compare-v3/` 目录：

- `compare_t{0.0, 3.0, 4.3, 5.2, 6.0, 13.5, 18.5, 26.0, 29.5}.png`：上为参考视频同帧（1280 宽等比缩放）、下为新版网页定帧（1440×900 同等宽）的上下拼图并标注
- `recording.webm`：0 → 30.5s 连续时间轴录屏（15fps 定帧采集 + VP9 编码，约 3.3 MB），覆盖开场光窗、流星雨、逐行手写与结尾聚拢
- `screenshots/`：桌面 1440×900 与手机 390×844 各阶段定帧（固定文案 + 离线终帧），全部 0 console error、0 pageerror、0 failed request
- `metrics.json`：双端 t=6.0 / 13.5 / 18.5 / 29.5 的 `visible_counts`（与视口矩形相交的可见流星）与 `total_counts`（数组总数）、帧间隔均值 / P95、dist 字节、错误计数、字体子集字节与字形数；`window.__meteor.state()` 返回值含 `meteors`（可见数）、`meteorsTotal`（总数）与 `wishes`
- `artifacts/wish-sea/`：桌面 / 手机的已有文字条、入口、表单、升起条、详情卡截图与 `report.json`
- `artifacts/wish-bubbles/`：20s 文字条轮播录屏 `recording.webm`、帧序列与 `report.json`，覆盖多条横条漂浮、点开详情卡、新提交高亮条升空与 toast；目录与脚本文件名保留旧名以兼容既有产物路径

外链白名单：`dist/index.html` 内仅允许 `https://api.restful-api.dev/objects/` 前缀；其它 `http(s)://` 链接必须为 0；禁用词 `豆包 / Doubao / AI生成 / 由AI` 为 0。

实测参考值（1440×900 / 390×844）：桌面可见 148–161、总数 154–168，帧间隔均值 18.44ms / P95 16.8ms；手机可见 86–98、总数 94–103，均值 17.21ms / P95 16.7ms；`dist/index.html` 约 3.56 MB。

直接修改 `src/` 后重新构建即可；`index.html` 以 `scripts/index.source.html` 为源模板，两者须保持一致。

## 技术要点

- 单一时钟 `state.t`（秒）+ `requestAnimationFrame`，全部动效由时间轴函数驱动，可任意 `seek`
- 光窗：DOM 圆形 + canvas 刻度环；扩张阶段按「视口 cover 像素尺寸 × 放大倍率」渲染银河，旋转与漂移随扩张归零，5.3s 与全屏背景无缝衔接
- 流星：远 / 中 / 近三层深度（远层多而细长尾暗、近层少而细锐长尾亮），加色混合（`lighter`）。尾迹分柔光渐隐长尾 + 细亮芯两层预渲染 sprite，头部为小半径柔光晕 + 锐利亮核，近层 / 亮流星才加十字星芒；sprite 按长度 / 色温缩放旋转 `drawImage`，避免每帧新建渐变；删除采用 swap-pop O(1)。方向 22° 左上 → 右下，单颗 ±3° 角度抖动；72% 从顶边、其余从左边入屏，保证出生即在屏内或 0.1s 内入屏。生成速率桌面 78 颗/s、手机 100 颗/s（光窗阶段 26 / 26），同屏上限桌面 240 / 手机 140；实测可见桌面 144–156、手机 91–99（总数 152–163 / 97–104）。开场阶段通过 canvas 圆形裁剪限制在光窗内
- 背景星点：130（桌面）/ 90（手机）颗，分层半径 / 相位 / 闪烁频率，极缓慢视差漂移，复用柔光 sprite；光窗阶段同样限制在圆窗内
- 手写文字：DOM + CSS `clip-path` 从左到右揭示，配合缓入缓出、轻微上浮与去模糊，揭示边缘带柔光笔锋；每行起笔在笔尖位置喷少量暖色星屑。桌面小字约 33u、行距 1.6，手机约 20px；标题约 68u、字重与柔光加强
- 结尾：600–2000 颗粒子由爆点沿旋涡轨道飞向目标字形并聚拢，成形后呼吸辉光；三枚纯 SVG 四角星芒闪烁，不依赖 emoji 字体
- 字体子集覆盖页面全部 CJK、ASCII 可打印字符与常用标点；界面符号（♪ ↻）字体缺失时回退系统字体

## 素材与许可

- 页面代码：MIT License（见 `LICENSE`）
- 书法字体：Ma Shan Zheng（马善政），SIL Open Font License 1.1，仅内嵌页面所需字形子集
- 银河背景、分享图与图标：为本项目自制素材

## 部署

推送到 `main` 后由 GitHub Actions 自动构建并发布：`dist/index.html` 同时写入 `main` 根目录与 `gh-pages` 分支根目录（两处均为构建后的单文件成品）。

GitHub Pages 已启用，Source 为 **Deploy from a branch → `gh-pages` / `/ (root)`**；Actions 推送 `gh-pages` 后由 Pages 自动构建生效。线上地址：<https://aaaa5458.github.io/meteor-wish/>。

> 说明：工作流不再调用 `actions/deploy-pages`（仓库 `github-pages` 环境保护规则只允许 `gh-pages` 分支部署，用 `deploy-pages` 会报 `Branch "main" is not allowed to deploy`），仅保留「构建 → 回写 main → 推送 gh-pages」三个步骤。
