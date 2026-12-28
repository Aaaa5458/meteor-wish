# 流星寄语 · 元旦快乐

> 我向流星许愿，愿你眼里常有星河，心中永有热爱；愿前路璀璨，万事顺意，岁岁皆有星光相伴。元旦快乐！

一个可交互的新年祝福动效页面：**圆形光窗 → 银河扩张 → 流星雨 → 逐字手写寄语 → 粒子聚成「元旦快乐！」**。纯原生 HTML / CSS / JavaScript，零框架；除共享愿望 API 外不发起其它外部请求，桌面与手机自适应。全站仅保留参考视频这一套固定文案，无模板切换。

- 在线体验：<https://aaaa5458.github.io/meteor-wish/>
- 离线单文件：下载 `dist/index.html`（约 3.5 MB，背景 / 字体 / 脚本全部内联），双击即可在断网环境下播放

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

## 祝福星海（共享愿望 · v4.1 星笺气泡）

终帧稳定后，右下角出现低调入口「✎ 写下我的新年祝福」；每条已加载祝福都会渲染为有体积感的半透明光笺气泡，从屏幕底部陆续升起、漂浮呼吸、淡出后再回到队列轮播。

- **气泡视觉**：桌面约 78px、手机约 68px；暖金约 65%、柔白约 35%。气泡带多层柔光、细描边、内部高光渐变与底部小尾光点；笺内直接显示名字（最多 12 字）与祝福摘要（前 8–12 字，超出省略号）。
- **轮播调度池**：桌面同屏最多 9 个、手机最多 5 个（手机端按正文与片尾之间的真实空带排两行，避免叠压）；约每 1.0–1.5s 冒出一个，单个生命周期约 10–14s（底部升起 → 锚点漂浮呼吸 → 向上淡出）。多条愿望分层错位占用安全槽位，避免拥挤重叠；锚点避开标题、五句正文、片尾、`#controls` 与 `#wish-dock`。
- **新提交愿望**：提交成功后不 reload；成功态短暂展示约 0.7s 后自动收起弹窗，让专享大号暖金星笺（桌面约 104×100px、手机约 92×88px）从屏幕底部中央升起并斜向飞入空闲星位，带光晕扩散环与小拖尾光屑，随后汇入星海；页面同时出现 `role=status` / `aria-live=polite` 的短暂提示「已点亮你的愿望星」。
- **共享对象**：`https://api.restful-api.dev/objects/ff808181a2289a8e01a2bb4796e42d18`；对象 `name` 固定为 `meteor-wish-wishes`，`data.app` 固定为 `meteor-wish-wishes-v1`。
- **写入流程**：读最新列表 → 追加（同 id 视为幂等）→ 按时间戳排序并保留最多 300 条 → PUT → 等待 450ms 后 GET 校验；最多重试 5 次，退避 120–500ms。
- **字段与限制**：每条为 `{id, name, message, date, ts}`；名字按 Unicode 字符限 12、祝福语限 50；空白输入不提交；非法或缺字段项在读取时安全过滤。
- **安全**：名字、祝福语、日期与 aria-label 全部通过 `textContent` / `setAttribute` 写入，不拼接 HTML；XSS 载荷只作为纯文本显示。气泡按钮热区桌面 ≥64px、手机 ≥60px；详情卡关闭按钮 ≥36px。
- **离线边界**：`file://` 或 API 不可用时仍可预览动画并打开表单；提交失败保留全部输入并显示中文提示，不会假装成功，也不会在本地伪造已有愿望星。
- **存储边界**：愿望只保存在共享 API；页面不新增愿望相关 `localStorage` 读写。

## 并发与共享边界（v4.1 实测）

- 公共对象无 CAS / ETag；写入依靠「GET → 追加 → PUT → 450ms 后 GET 校验」+ 最多 5 次退避重试。两个独立上下文同时提交的实测中，两条新愿望最终都保留；极端同时写入仍可能瞬时覆盖，如需强一致请替换为 CloudBase / Supabase 等带事务后端。
- 线上双隔离浏览器上下文实测：A 提交 → B 全新上下文刷新可见并点开星卡（名字 + 祝福 + 日期）；本地测试全部由 Playwright route mock 拦截，不向生产对象写入测试愿望。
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
- **祝福星笺**：已有愿望气泡在终帧后错峰从底部升起、漂浮呼吸并轮播；点击气泡（或键盘 Enter）打开星卡；弹窗 / 星卡打开期间 `R` 键不触发重播，Esc 先关闭弹窗或星卡。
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
│   ├── og.jpg                  # 分享封面 1200×630
│   ├── favicon-64.png / apple-touch-icon.png / icon-512.png
│   └── manifest.json            # 素材清单（尺寸、字节、来源、字体覆盖核验结果）
├── scripts/
│   ├── index.source.html        # 页面源模板（<link>/<script> 外链形式，构建输入）
│   ├── build-standalone.mjs     # 把 CSS / JS / 背景 / 字体 / 图标 base64 内联，产出 dist/index.html
│   ├── font-subset.py           # 字体子集生成 + cmap 覆盖核验 + 回写 manifest
│   ├── shot.py                  # Playwright 定帧截图（固定文案各帧 + 离线终帧）
│   ├── wish_sea_shots.py        # 祝福星笺入口 / 表单 / 升空气泡 / 星卡截图与布局校验（mock API）
│   ├── wish_bubbles_record.py    # 星笺轮播、详情卡、新愿望大星笺 + toast 的帧序列录屏（mock API）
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
python3 scripts/wish_bubbles_record.py # 合成星笺轮播录屏 artifacts/wish-bubbles/recording.webm
python3 scripts/make-compare.py     # 生成参考帧对比拼图
```

## 对比截图 · 录屏 · 性能指标（v3）

`artifacts/compare-v3/` 目录：

- `compare_t{0.0, 3.0, 4.3, 5.2, 6.0, 13.5, 18.5, 26.0, 29.5}.png`：上为参考视频同帧（1280 宽等比缩放）、下为新版网页定帧（1440×900 同等宽）的上下拼图并标注
- `recording.webm`：0 → 30.5s 连续时间轴录屏（15fps 定帧采集 + VP9 编码，约 3.3 MB），覆盖开场光窗、流星雨、逐行手写与结尾聚拢
- `screenshots/`：桌面 1440×900 与手机 390×844 各阶段定帧（固定文案 + 离线终帧），全部 0 console error、0 pageerror、0 failed request
- `metrics.json`：双端 t=6.0 / 13.5 / 18.5 / 29.5 的 `visible_counts`（与视口矩形相交的可见流星）与 `total_counts`（数组总数）、帧间隔均值 / P95、dist 字节、错误计数、字体子集字节与字形数；`window.__meteor.state()` 返回值含 `meteors`（可见数）、`meteorsTotal`（总数）与 `wishes`
- `artifacts/wish-sea/`：桌面 / 手机的已有星笺、入口、表单、升空气泡、星卡截图与 `report.json`
- `artifacts/wish-bubbles/`：20s 星笺轮播录屏 `recording.webm`、帧序列与 `report.json`，覆盖多条气泡漂浮、点开详情卡、新愿望大星笺升空与 toast

外链白名单：`dist/index.html` 内仅允许 `https://api.restful-api.dev/objects/` 前缀；其它 `http(s)://` 链接必须为 0；禁用词 `豆包 / Doubao / AI生成 / 由AI` 为 0。

实测参考值（1440×900 / 390×844）：桌面可见 151–160、总数 154–166，帧间隔均值 18.57ms / P95 16.8ms；手机可见 86–99、总数 93–103，均值 17.53ms / P95 16.8ms；`dist/index.html` 约 3.55 MB。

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
