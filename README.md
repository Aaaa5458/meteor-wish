# 流星寄语 · 元旦快乐

> 我向流星许愿，愿新岁有光，岁岁安然，万事如愿，元旦快乐 ✨

一个可交互的新年祝福动效页面：**圆形光窗 → 银河扩张 → 流星雨 → 逐字手写寄语 → 粒子聚成「元旦快乐！」**。纯原生 HTML / CSS / JavaScript，零框架、零外部请求，桌面与手机自适应。

- 在线体验：<https://aaaa5458.github.io/meteor-wish/>
- 离线单文件：下载 `index.html`（约 2.6 MB，背景 / 字体 / 脚本全部内联），双击即可在断网环境下播放

## 动效时间轴（约 30 秒）

| 时间 | 画面 |
| --- | --- |
| 0.0 – 3.3s | 纯黑底，正中一枚圆形「光窗」：多层细环 + 60 根刻度线，窗内银河放大 2.2× 缓慢旋转，随周期左右漂移，少量流星只在窗内划过 |
| 3.3 – 5.3s | 光窗以缓入缓出曲线扩张到全屏，刻度环随之淡出，窗外始终纯黑直到被圆形揭开 |
| 5.2 – 7.8s | 全屏银河 + 持续流星雨（统一左上 → 右下，冷白淡蓝为主，点缀暖橙金与十字星芒亮流星） |
| 7.8 – 9.9s | 标题「我向流星许愿，」居中逐字手写，笔尖伴随星屑闪烁 |
| 10.0 – 10.4s | 标题移至左上角，让出画面 |
| 10.6 – 24.8s | 五句寄语逐行手写（首行缩进，行间留白） |
| 24.8 – 25.4s | 画面右侧爆闪一颗极亮流星 |
| 25.5 – 27.2s | 数百颗粒子从爆点旋涡飞向右下，聚拢成「元旦快乐！」 |
| 27.2s 起 | 终画面定格，流星雨继续；30s 后出现「重播」按钮 |

固定文案：

- 标题：我向流星许愿，
- 寄语：愿你眼里常有星河，心中亦有热爱；/ 愿所有奔赴都有回响，/ 所有等待都不被辜负。/ 愿前路璀璨，万事顺意，/ 岁岁皆有星光相伴。
- 结尾：元旦快乐！

## 互动

- **重播**：播放结束后点击画面任意处，或按 `R` 键（左下角「重播」按钮 30s 后出现）
- **写下我的心愿**：左下角 ✎ 按钮（终画面后出现），可改写最多 5 行、每行 ≤18 字；保存在浏览器 `localStorage`（键 `meteor-wish-lines-v1`），下次打开自动沿用；留空恢复默认寄语
- **环境音**：左下角 ♪ 按钮，默认关闭；开启后用 Web Audio 实时合成柔和 Pad + 稀疏风铃，无任何外部音频文件
- **减少动态**：系统开启「减弱动态效果」（`prefers-reduced-motion`）时直接呈现终画面静态构图
- **调试**：地址后加 `?t=13.5` 可跳到指定秒；控制台 `window.__meteor.seek(秒) / pause() / play() / restart()` 供排查使用

## 自适应

- 桌面横屏（≥1024px 或横屏）：2560×1440 银河背景，光窗直径 = 0.60 × 画面高
- 手机竖屏：1080×1920 竖版银河背景，光窗直径 = min(0.60 × 高, 0.80 × 宽)，完整悬于黑底不裁切；字号随视口收紧，不溢出
- 画布 DPR 上限 2；标签页切回时不跳帧（帧间隔上限 0.05s）

## 项目结构

```
.
├── index.html                  # Pages 线上入口（由构建脚本产出的单文件；源模板见 scripts/index.source.html）
├── src/
│   ├── style.css               # 布局、光窗、文字、控件、弹窗样式与 @font-face
│   └── app.js                  # 时间轴主循环、canvas 流星/星屑/爆闪/粒子文字、交互与调试钩子
├── assets/
│   ├── bg-desktop.webp         # 桌面银河背景 2560×1440
│   ├── bg-mobile.webp          # 手机竖版银河背景 1080×1920
│   ├── font-brush.woff2        # 书法字体子集（Ma Shan Zheng，SIL OFL 1.1）
│   ├── og.jpg                  # 分享封面 1200×630
│   ├── favicon-64.png / apple-touch-icon.png / icon-512.png
│   └── manifest.json           # 素材清单（尺寸、字节、来源）
├── scripts/
│   ├── index.source.html       # 页面源模板（<link>/<script> 外链形式）
│   └── build-standalone.mjs    # 把 CSS / JS / 背景 / 字体 / 图标 base64 内联，产出 dist/index.html
└── .github/workflows/deploy.yml # CI：拉取素材 → 构建 → 发布 main 根目录与 gh-pages
```

## 本地构建

需要 Node.js 18+：

```bash
node scripts/build-standalone.mjs   # 生成 dist/index.html（单文件、离线可用）
```

直接修改 `src/` 后重新构建即可；`index.html` 以 `scripts/index.source.html` 为源模板。

## 技术要点

- 单一时钟 `state.t`（秒）+ `requestAnimationFrame`，全部动效由时间轴函数驱动，可任意 `seek`
- 光窗：DOM 圆形 + canvas 刻度环；扩张阶段按「视口 cover 像素尺寸 × 放大倍率」渲染银河，旋转与漂移随扩张归零，5.3s 与全屏背景无缝衔接
- 流星：加色混合（`lighter`），头部亮核 + 拖尾 + 十字星芒；开场阶段通过 canvas 圆形裁剪限制在光窗内
- 手写文字：DOM + CSS `clip-path` 从左到右揭示，笔尖叠加 canvas 星屑
- 结尾：600–2000 颗粒子由爆点沿旋涡轨道飞向目标字形并聚拢，成形后呼吸辉光

## 素材与许可

- 页面代码：MIT License（见 `LICENSE`）
- 书法字体：Ma Shan Zheng（马善政），SIL Open Font License 1.1，仅内嵌页面所需字形子集
- 银河背景、分享图与图标：为本项目自制素材

## 部署

推送到 `main` 后由 GitHub Actions 自动构建并发布；产物同时写入 `main` 根目录（Pages Source: `main / (root)`）与 `gh-pages` 分支。

若 Pages 尚未开启：进入仓库 **Settings → Pages**，Source 选择 **Deploy from a branch**，Branch 选 `main`、目录选 `/ (root)`，保存即可。线上地址：<https://aaaa5458.github.io/meteor-wish/>。
