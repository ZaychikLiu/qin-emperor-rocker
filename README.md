# 咸阳梦核 · 秦始皇坐喜羊羊儿童摇摇车

> **Three.js Chinese Dreamcore**: Qin Shi Huang riding an aged, blinking Pleasant Goat kiddy ride inside a grand Qin-dynasty Xianyang Palace — featuring real-time PBR + GTAO + Bloom, GPU WebGL Path Tracing, nonlinear rocking physics, and classic coin-operated nursery rhymes.

![咸阳梦核 · 秦始皇坐喜羊羊儿童摇摇车](./docs/preview.jpg)

---

## 在线直玩 & 一键部署 (Live Demo & One-Click Deploy)

- **在线体验 (GitHub Pages)**：👉 **[https://zaychikliu.github.io/qin-emperor-rocker/](https://zaychikliu.github.io/qin-emperor-rocker/)**
- **一键部署到你自己的域名**：

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FZaychikLiu%2Fqin-emperor-rocker)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/ZaychikLiu/qin-emperor-rocker)

> 也可以直接 **Fork 本仓库**，在 `Settings → Pages → Build and deployment → Source` 中选择 **GitHub Actions**，`.github/workflows/deploy.yml` 会自动完成构建与上线。

---

## 主要特性

1. **高精度建模与中式梦核咸阳殿**
   - **非几何化御容雕刻**：秦始皇头部采用平滑雕琢的面部轮廓（额骨、眉弓、颧骨、鼻梁、人中、唇线与耳廓）、十二旒二十四串晃动玉珠冕冠，以及黑金暗纹龙袍与护腕配饰。
   - **做旧劣质塑料质感喜羊羊摇摇车**：微划痕、褪色与氧化清漆材质的羊毛/塑料壳体、铃铛项圈、投币箱与车体贴纸，底座与车身嵌有多色脉冲闪烁 LED 彩灯。
   - **秦代咸阳宫场景**：青灰石阶龙道、朱红漆柱、九连屏烫金云纹漆木屏风、青铜多枝宫灯、悬浮香炉烟雾与体积月光柱，原本的帝王宝座位置被一台超市门口的投币摇摇车取而代之。
2. **非线性动画与双向骨骼联动**
   - 摇摇车采用弹簧阻尼 + 多频叠加的非线性摇摆曲线，秦始皇上身随机械冲量前仰后合，双臂通过 2-Bone IK 紧握羊角扶手，冕冠前后玉珠帘独立惯性摆动。
3. **投币儿歌与双重音轨切换**
   - 浏览器端 Web Audio 合成与语音切片同步：投币提示音 + **《家族歌（爸爸的爸爸叫什么）》** & **《爸爸妈妈去上班，我上幼儿园》**。
   - 支持 **纯儿歌伴奏 / 玩具变声人声** 一键切换、**串烧轮播 / 单曲选择**、**摇摆节奏倍速滑块** 与顶部/底部实时同步歌词条。
4. **灯光、梦核滤镜与双引擎渲染**
   - 4 套灯光氛围预设（咸阳梦核 / 幽蓝月夜 / 金殿烛火 / 迪厅霓虹）+ 7 项实时光学滑块（月光主灯、御前聚光、摇车霓虹、宫灯烛火、梦核雾气、画面曝光、环境闭塞）+ 梦核胶片暗角滤镜。
   - 一键切换 **实时 PBR + GTAO 环境光闭塞 + 泛光** 与 **GPU WebGL 路径追踪（Path Tracing）** 渐进采样模式。
   - 内置 **49 秒导演剪辑版录制器**，可直接在浏览器录制并导出带音频与字幕的 `.webm` 视频。

---

## 操作指南

| 操作 | 效果 |
| :--- | :--- |
| 左键拖拽 / 右键平移 / 滚轮 | 自由观察大殿、御容与摇摇车细节 |
| `Space` 空格 或 `🪙 投币摇摆` | 启动 / 暂停摇摇车（含投币提示音） |
| 机位按钮（5 个预设） | 帝王主视角 / 御容特写 / 摇摇车细节 / 大殿全景 / 仰视威仪 |
| `🎼 模式：纯儿歌` | 切换纯旋律伴奏与经典塑料玩具人声 |
| `✦ 切换路径追踪` | 在实时 GTAO 与 GPU Path Tracing 间无缝切换 |

---

## 本地运行 (Local Quickstart)

需要 Node.js 18+（建议 Node 20/22）和支持 WebGL2 的现代浏览器：

```bash
git clone https://github.com/ZaychikLiu/qin-emperor-rocker.git
cd qin-emperor-rocker
npm install
npm run dev
```

打开终端输出的地址（默认 `http://localhost:5173`）即可体验。项目根目录 `.npmrc` 已内置 `legacy-peer-deps=true`，无需额外手动加参数。

---

## 技术栈

- **3D 渲染与路径追踪**：`three` (`0.185.0`)、`three-gpu-pathtracer` (`0.0.25`)、`three-mesh-bvh` (`0.9.15`)
- **后处理与着色**：`GTAOPass` + `UnrealBloomPass` + ACES Filmic Tone Mapping + PMREM 环境光 + 程序化纹理
- **音频合成**：Web Audio API（脉冲响应大殿混响 + 电子琴/木琴合奏 + 玩具人声切片）
- **构建部署**：Vite 8 + GitHub Actions / GitHub Pages / Vercel / Netlify

---

## License

[MIT](./LICENSE)
