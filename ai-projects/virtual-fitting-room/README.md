# MIRRA · 3D 虚拟试衣间 MVP

一个可本地运行的 **3D 虚拟试衣间**：3D 数字模特站在 WebGL 舞台上，从衣柜里把一件 **3D 服装模型**拖向模特，松手后衣服在 3D 空间里被「抬起 → 转正 → 展开 → 落位回弹」穿上身，骨骼绑定让衣服跟着模特呼吸摆动，布料近似让衣摆随空气和惯性轻晃；也可以上传真人照片，以 **3D 立牌**的形式站进同一个 3D 场景，3D 服装照样贴合上去，并生成真人试穿结果图。

- 技术栈：React 19 + TypeScript + Vite 8 + **Three.js 0.188 / @react-three/fiber 9**（WebGL 3D，无第三方动画/物理库）
- 3D 资产：默认模特与 4 件服装都是程序化生成的 **glTF 2.0 二进制（GLB）**，带蒙皮骨骼（20 根）与顶点权重，可重新生成
- 试穿引擎：默认 `Mock AI`（浏览器本地运行，无需外部服务）；已留好同接口的真实服务适配器
- 桌面端（鼠标）与移动端（单指旋转 / 双指缩放 / 触摸拖拽）都可用
- 需求来源：`ai-output/documents/virtual-fitting-room-prompts-20261230/虚拟试衣间App-智能体总提示词.md`（强制 3D 约束）

| 3D 初始界面 | 拖拽到模特 · 射线落点反馈 | 3D 穿衣动画 | 上身 + 对比 |
| --- | --- | --- | --- |
| ![](design/screenshots/01-主界面-3D初始.png) | ![](design/screenshots/02-拖拽到3D模特-落点反馈.png) | ![](design/screenshots/03-3D穿衣动画-贴合中.png) | ![](design/screenshots/04-风衣上身-前后对比.png) |

更多截图见 `design/screenshots/`（四件服装上身、拖动身上的衣服、旋转视角、真人照片 3D 立牌与结果、失败重试、模型/服装加载失败、灵感册、移动端拖拽与缩放）。

---

## 1. 已实现的功能

**3D 场景（强制 3D 约束）**
- Three.js / React Three Fiber 的 WebGL `Canvas`：透视相机（fov 30）、半球光 + 主方向光（阴影）+ 两盏辅光 + 点光、拱门背景、地面、圆形展台、落点提示环、雾效
- 模特为 `public/assets/models/model-linxi.glb`（GLB，`SkinnedMesh` + 20 根骨骼，9106 顶点），加载带进度条 / 失败提示 / 重试；`SkeletonUtils.clone` 后替换材质并播放待机动画（髋 / 脊柱 / 胸 / 颈 / 头 / 手臂 / 大腿轻微摆动）
- 服装为独立 GLB 网格（`public/assets/garments/{trench,dress,cardigan,shirt}.glb`），带骨骼权重与顶点色；每件有 `modelUrl / garmentMeshUrl / skeletonBinding / clothConfig / animationPreset / modelPosition / modelScale / modelRotation`
- 相机控制 `CameraRig`：拖动空白处旋转（yaw ±60°、pitch 限幅）、滚轮 / 双指捏合缩放（2.9–6.2）、阻尼平滑、右上角「重置视角」；指针按在衣服上时不旋转相机，交给衣服拖拽
- 2D 图片只用于缩略图 / 商品卡 / 上传预览 / 前后对比 / UI，不参与试穿画面

**拖拽与 3D 交互（不是拖 DOM 图片）**
- 衣柜卡片 `pointerdown` 后进入拖拽：指针坐标写入共享 `interactionRef`，3D 场景每帧做 **Raycaster** 射线检测 —— 射线与 `z = 1.15` 拖拽平面求交，3D 衣服用弹簧阻尼（135 / 19）跟手，带速度相关的倾斜、摆动与布料惯性冲量
- 同一束射线检测不可见落点代理（`visible=false` 的圆柱，Raycaster 仍可命中）→ 命中时状态 `near-model`：衣服吸附到身上位置、放大到 1.02 倍并略微半透明，地面提示环亮起，DOM 浮层显示取景框与「松手，为她穿上」
- 松手在落点内 → `fitting` 播放 3D 穿衣动画；松手在落点外 → 3D 衣服 320ms 飞回衣柜卡片方向（或飞回身上），保持原穿着
- **直接拖动穿在模特身上的 3D 衣服**：`GarmentInstance` 的 `onPointerDown` 射线拾取命中后，从身上「拎起」重新拖拽，拖回模特身上松手再次穿上
- 每张卡片另有「试穿」按钮（键盘可达），走同一套 `fitting` 流程，衣服从右前方斜着飞入
- 移动端：触摸拖拽（Pointer Events）、单指拖动旋转、双指捏合缩放（`touch-action: none`）

**3D 穿衣动画（780–1120ms，落在 600–1200ms 区间）**
- `src/three/animation.ts` 的 `sampleFitting(preset, t)` 是纯函数，由 `FittingController` 每帧驱动 3D 衣服的位移 / 旋转 / 缩放 / 布料冲量，**不是图片替换**：
  - 位移：从松手瞬间的手持 3D 位置（或快捷试穿的入场位置）经抛物线抬升 + 朝镜头拉近，落到身上位置
  - 旋转：从手持姿态转正（或真人模式下的目标姿态），叠加衰减的惯性摆动
  - 缩放：起点 → 上身尺寸，带横向收拢再展开（`unfoldX / unfoldY`）与落位回弹（`easeOutBack`）
  - 布料：落位瞬间给裙摆 / 衣摆一个衰减冲量 `clothKick`
- 四件服装预设：`coat-swing` 1000ms、`dress-flow` 1120ms、`knit-soft` 880ms、`shirt-crisp` 780ms
- 状态机（`src/state/fittingMachine.ts`，纯函数 reducer）：`idle → dragging → near-model → fitting → worn / error`，另支持 `UNDO`、`RESET`、`RETRY_FIT`、`CLEAR_ERROR`、`FIT_DIRECT`、`SET_MODEL_TYPE`；每次进入 `fitting` 自增 `fittingToken`，过期的 `FITTING_DONE / FITTING_FAIL` 会被丢弃

**3D 服装的骨骼绑定与布料近似（详见第 8 节）**
- 服装网格按骨骼名重绑定到模特的实时骨架，模特待机动画带动衣服一起动
- CPU Verlet 质点弹簧布料（结构 / 剪切 / 弯曲约束、重力、阻尼、风、惯性冲量、形状记忆）+ 椭圆截面身体碰撞 + 最大位移限制；抽象接口 `ClothSolver` + 工厂 `createClothSolver`，可替换为真实物理引擎

**真人照片替换（第一版：3D 立牌）**
- 选图 / 拖入 → 校验类型与大小（JPG / PNG / WebP，≤ 8MB）→ 上传预览（缩略图、文件名、体积、分辨率）→ 人物检测（真实像素前景分析 + 分步进度）→ 检测摘要（人物数、置信度、体型比例、方法）
- 检测完成后照片以 **3D 立牌（billboard）** 贴进 3D 场景（`TextureLoader` 贴图 + 背板 + 底座），隐藏默认模特；`computePersonStageLayout` 按检测出的人体框计算立牌尺寸与 3D 服装的摆放位置 / 缩放，3D 服装照常拖拽、播放穿衣动画、布料模拟，并生成真人试穿结果图
- 穿上 / 更换任意衣服自动提交试穿任务：3 步流程、总进度条、任务进度；完成后展示结果图并可下载；对比区切换为「试穿前（原图）/ 试穿后（真人结果）」
- 支持重新上传、恢复默认模特、失败重试；非法文件给出明确校验提示；「故障演练」开关让下一次 mock 试穿任务模拟失败

**其他**
- 重置：清空穿着 / 历史 / 错误并复位相机；撤销：按历史栈回到上一套
- 保存：截取当前 3D 舞台（`preserveDrawingBuffer: true` 的 Canvas `toDataURL`）压成 360px JPEG 缩略图存入灵感册；下载：导出当前 3D 舞台 PNG；真人模式可单独下载结果图
- 前后对比：默认模特为「试穿前 3D 截图 vs 试穿后 3D 截图」，真人模式为「原图 vs 真人结果图」，可拖动滑块或键盘 ← →
- 加载 / 成功 / 失败 / 空状态齐全：模型加载进度条、服装加载失败进入 `error` 态并可重试、WebGL 不可用与上下文丢失兜底、React ErrorBoundary、低性能设备自动降级（dpr / 阴影 / 布料强度）
- 资源释放：卸载与 `pagehide` 时释放几何体 / 材质 / 贴图 / GLB 缓存，布料求解器随组件销毁
- 响应式：≥1024px 双栏，≤760px 单栏 + 横向可滚动顶栏，移动端已实测

## 2. 目录与主要文件

```
virtual-fitting-room/
├─ index.html / vite.config.ts / tsconfig.json / package.json / .env.example
├─ public/assets/
│  ├─ models/                     model-linxi.glb（3D 模特，20 骨骼）+ 头像 / 对比兜底图
│  ├─ garments/                   4 件 3D 服装 GLB + 商品卡图 *-card.webp + 2D 抠图 *-cutout.webp（仅 mock 结果图用）
│  └─ persons/sample-person.webp  示例真人照
├─ design/
│  ├─ source/                     生成素材原图与设计工程文件（.miora 等）
│  └─ screenshots/                3D 版界面效果截图（含移动端）
├─ src/
│  ├─ main.tsx / App.tsx
│  ├─ types/index.ts              Garment（modelUrl / garmentMeshUrl / skeletonBinding / clothConfig / animationPreset / modelPosition / modelScale / modelRotation…）、Model（modelUrl / skeletonUrl / defaultCameraPosition）、TryOnTask、PersonImage、PersonDetection、SavedLook、ClothConfig
│  ├─ data/
│  │  ├─ models.ts                默认 3D 模特「林汐」
│  │  ├─ garments.ts              4 件服装的 3D 配置（骨骼绑定、布料参数、动画预设、2D 海报参数）
│  │  └─ garment3d.generated.ts   由生成脚本产出的服装网格拓扑元数据（rings / segments / simStartRow…）
│  ├─ three/
│  │  ├─ Stage3D.tsx              3D 舞台：灯光、布景、真人立牌、WornGarment / HeldController / FittingController、截图桥、WebGL 兜底
│  │  ├─ GarmentInstance.tsx      3D 服装实例：加载 GLB、重绑定骨架、布料求解、射线拾取
│  │  ├─ cloth.ts                 VerletClothSolver + ClothSolver 接口 + createClothSolver 工厂
│  │  ├─ animation.ts             sampleFitting / sampleReturn / FITTING_ANIM_SPECS / 缓动函数
│  │  ├─ CameraRig.tsx            轨道相机（旋转 / 缩放 / 重置 / 阻尼）
│  │  ├─ layout.ts                真人立牌与服装摆放计算、默认模特标准摆放
│  │  ├─ glb.ts                   GLB 加载缓存、进度、释放
│  │  ├─ interaction.ts           InteractionState / StageApi / 变换类型
│  │  └─ perf.ts                  性能档位探测、WebGL 可用性检测
│  ├─ lib/                        geometry（槽位 / 映射工具）、vision（像素级人物检测）、image（校验 / 读取）、export（下载 / DataURL 工具）
│  ├─ state/                      fittingMachine（试穿状态机）、uploadFlow（上传 → 检测 → 生成）
│  ├─ services/
│  │  ├─ ai/types.ts              AiTryOnService 接口（uploadPersonImage / detectPerson / tryOnGarment / getTryOnResult）、AiServiceError
│  │  ├─ ai/mockAiService.ts      Mock 服务（校验、检测、任务队列、进度、失败注入）
│  │  ├─ ai/compose.ts            Mock 试穿结果图合成（2D，用 garment.poster）
│  │  ├─ ai/remoteAiService.ts    真实服务适配器（REST 约定写在文件顶部）
│  │  ├─ ai/index.ts              服务工厂（环境变量切换 mock / remote）
│  │  └─ lookbook.ts              灵感册持久化
│  ├─ hooks/useFittingRoom.ts     编排：状态机 + 拖拽指针 + 3D 回调 + 上传任务 + 截图导出 + 调试接口
│  ├─ components/                 Header、Stage（Canvas + DOM 浮层 + ErrorBoundary）、Wardrobe、GarmentInfo、CompareCard、BeforeAfter、PersonPanel、LookbookDrawer、Toasts、icons
│  └─ styles/index.css            全部样式
├─ test/                          vitest：状态机 8、上传流程 5、几何/数据 9、检测 4、3D 动画 6、3D 布局 4、GLB 资产 3、布料 6
└─ tools/
   ├─ generate-assets.mjs         程序化生成 3D 模特与 4 件 3D 服装 GLB + garment3d.generated.ts
   ├─ process_assets.py           把 design/source 的素材处理成 2D 商品卡 / 抠图
   └─ verify-ui.mjs               playwright-core + 本机 Edge 的端到端验证（79 项）
```

## 3. 本地启动

```bash
cd ai-projects/virtual-fitting-room
npm install
npm run dev        # http://127.0.0.1:5273
```

> 端口用 5273（5173 可能被本机其它应用占用）。生产构建与预览：

```bash
npm run build      # tsc --noEmit && vite build → dist/
npm run preview    # http://127.0.0.1:4273
```

重新生成 3D 资产（改模特体型或服装版型后）：

```bash
npm run assets:generate    # node tools/generate-assets.mjs → public/assets/{models,garments}/*.glb + src/data/garment3d.generated.ts
```

## 4. 测试与验证

| 命令 | 结果 |
| --- | --- |
| `npm run typecheck`（`tsc --noEmit`） | 通过，0 错误 |
| `npm test`（`vitest run`） | **8 个测试文件、45 项全部通过**：状态机 8、上传流程 5、几何与数据 9、人物检测 4、3D 动画 6、真人立牌布局 4、GLB 资产 3、布料模拟 6 |
| `npm run build` | 通过（JS 1,281 KB / gzip 356 KB，CSS 30.4 KB / gzip 7.0 KB；three.js 使包体变大，Vite 提示 chunk > 500 KB） |
| `node tools/verify-ui.mjs`（需先 `npm run dev`，可用 `APP_URL` 指定地址） | **79/79 项通过**，主流程控制台零报错 |

`verify-ui.mjs` 覆盖：
- **首屏**：WebGL Canvas、GLB 模特加载完成、截图像素非黑屏、衣柜 4 件、按钮禁用态、空状态
- **拖拽全流程**：鼠标从卡片拖到 3D 模特 → 3D 射线 `near=true` 且 `held=true` → 落点高亮 → 松手 `fitting` → 3D 穿衣动画 → `worn` → 对比滑块生成 → 下载可用
- **落空回位**：拖到舞台外 → 保持原穿着、回位动画结束后 `held` 清空、浮层消失
- **快捷试穿 + 撤销**、**四件服装依次上身**、重复点「再穿一次」不重复播放
- **拖动身上的 3D 衣服**：射线拾取 → 拖离（`dragging`、`near=false`）→ 拖回（`near-model`）→ 松手重新穿上
- **相机**：拖动旋转（yaw / pitch 变化）、滚轮缩放、重置视角恢复默认机位
- **真人模式**：示例照上传 → 检测摘要（体型比例 0.35–0.6）→ 3D 立牌像素非黑块 → 结果图生成 → 对比切换为真人结果 → 换衣自动重跑 → 故障演练失败与重试 → 恢复默认模特
- **非法文件校验**、**保存 / 灵感册 / 下载 PNG / 重置**
- **移动端 390×844**：无横向溢出、CDP 触摸拖拽试穿、单指旋转、双指捏合缩放
- **异常恢复（独立页面）**：拦截模特 GLB → 错误态 → 重新加载恢复；拦截服装 GLB → `error` 态 → 重试成功

截图输出在 `tools/_verify/`（已 gitignore），精选副本在 `design/screenshots/`。

## 5. 当前使用 Mock 的部分

- **试穿结果生成**：`MockAiService.tryOnGarment` 用定时器模拟约 2.2s 任务进度，结束时用 Canvas 把服装的 2D 抠图按 `garment.poster` 参数叠到真人照片上输出 JPEG DataURL（只用于「真人试穿结果图」与对比区；3D 舞台上的衣服是真实 3D 模型）。
- **人物检测**：不是深度学习模型，而是真实的像素分析（`src/lib/vision.ts`：逐行取左右边缘中位色做水平插值背景 → 前景掩码 → 行覆盖率筛出人物行 → 列统计得人体框 → 置信度启发式）。对纯色 / 渐变墙面、带地板的全身照有效；复杂背景会退回默认全身框并降低置信度。
- **人物分割 / 姿态估计**：没有实现，人体框是矩形，真人模式下 3D 服装按人体框等比缩放贴合（见「已知限制」）。
- **3D 资产是程序化生成的**：没有外部美术模型 / 动作捕捉，模特与服装由 `tools/generate-assets.mjs` 用代码建模导出 GLB；待机动画是代码里的骨骼摆动，不是动画剪辑。
- 文件校验、读取、尺寸测量、3D 渲染 / 骨骼绑定 / 布料模拟、Canvas 截图导出、灵感册持久化都是真实逻辑，不是 mock。

## 6. 接入真实服务 / 替换资产的位置

1. **AI 试穿服务（服务层）**：完善 `src/services/ai/remoteAiService.ts`（已实现 `AiTryOnService` 全部方法），在 `.env.local` 设置：
   ```env
   VITE_AI_PROVIDER=remote
   VITE_AI_API_BASE=https://your-service.example.com/v1
   VITE_AI_API_KEY=******
   ```
   `src/services/ai/index.ts` 的工厂自动切换，页面组件、状态机、上传流程无需改动。接口约定：
   - `POST /person-images`（multipart `file`）→ `PersonImage`
   - `POST /person-images/{id}/detect` → `PersonDetection`（`bodyBox`、`confidence`、`bodyRatio` 等）
   - `POST /try-on/tasks` `{ personImageId, garmentId, garmentImage }` → `TryOnTask`
   - `GET /try-on/tasks/{id}` → `TryOnTask`（`status` / `progress` / `resultImage` / `error`）
   字段不同时在 `RemoteAiService` 里做映射即可。
2. **3D 模特**：替换 `public/assets/models/model-linxi.glb` 为任意带骨骼的 GLB（建议与 `tools/generate-assets.mjs` 的 20 根骨骼命名一致，或同步改 `garment.skeletonBinding.bones`），更新 `src/data/models.ts` 的 `modelUrl / skeletonUrl / defaultCameraPosition / bodyBox / aspect`。
3. **3D 服装**：把新服装 GLB（`SkinnedMesh` + 顶点色或贴图）放进 `public/assets/garments/`，在 `src/data/garments.ts` 增加条目：`garmentMeshUrl`、`skeletonBinding.bones`、`clothConfig`（`rings / segments / simStartRow` 与网格拓扑一致）、`animationPreset`、`modelPosition / modelScale / modelRotation`、以及 mock 结果图用的 `poster`；若用脚本建模，在 `tools/generate-assets.mjs` 增加 `buildXxx()` 后重跑 `npm run assets:generate`。
4. **真实布料物理**：实现 `src/three/cloth.ts` 的 `ClothSolver` 接口（`kind / step(dt, ctx) / reset() / dispose()`）并在 `createClothSolver` 里切换 —— 例如 Rapier / Cannon / Ammo 的布料刚体或关节，或 GPU compute shader / 顶点动画纹理；`GarmentInstance` 与 `Stage3D` 不需要改动。
5. **真人照片升级为真实 3D 人体**：把 `Stage3D.tsx` 的 `PersonStandee` 换成带骨骼的 3D 人体模型（或 SMPL 类参数化人体），用检测到的 `bodyBox` 缩放对齐；`computePersonStageLayout` 已把「人体区域 → 3D 服装摆放」抽象出来，`StageApi` 与状态机无需改动。
6. **本地结果合成算法**：`src/services/ai/compose.ts` 的 `composeTryOnResult`（例如换成带人体分割蒙版的合成，或直接展示真实服务返回的图）。
7. **人物检测模型**：实现 `detectPerson` 返回符合 `PersonDetection` 的结果即可，舞台立牌与服装对齐只依赖 `bodyBox`。

## 7. 当前已知限制

- **3D 资产是程序化建模**：模特与服装为代码生成的风格化模型（肤色管状躯干 + 球形关节、管状衣身 + 袖管 + 小部件），不是写实美术资产；服装没有独立的领口 / 开襟 / 手指级细节。
- **布料是 CPU 近似模拟**：Verlet 质点弹簧 + 形状记忆 + 椭圆截面身体碰撞 + 位移上限，只有管状衣身的下摆部分参与模拟（袖子、领子、腰带等跟随骨骼），不能自碰撞、不能与手臂 / 腿做精确碰撞，也不支持撕裂 / 堆叠；低性能设备上模拟强度与频率会降级。真实物理引擎接口已预留（见第 6 节）。
- **真人模式是 3D 立牌**：照片以贴图平面站在 3D 场景里（不是 3D 人体网格），3D 服装按检测人体框等比缩放贴在立牌前，不处理侧身、遮挡（手臂在衣服前 / 后）、人物原有衣物的隐藏；不同姿势、半身照效果会明显下降。真人「试穿结果图」是 2D 合成（mock）。
- **人物检测是启发式**：依赖人物与背景的对比度，背景杂乱或人物与背景同色时可能退回默认全身框（置信度会显示偏低）；一次只支持单人。
- **衣柜固定 4 件**：没有后台上传新衣服的入口，新增需要加 GLB 并配置 `garments.ts`（可用生成脚本扩展）。
- **待机动画是代码驱动的骨骼摆动**：没有 GLB 动画剪辑 / 蒙皮动画混合（AnimationMixer 未接入），姿态变化幅度小。
- **包体较大**：three.js 全量打包后 JS 约 1.28 MB（gzip 356 KB），尚未做路由 / 代码分割；Vite 会给出 chunk 体积提示。
- **截图导出依赖 `preserveDrawingBuffer: true`**：为保证 `toDataURL` 可用而开启，略有性能开销；软件渲染（无 GPU 的 headless 环境）帧率低，动画按帧推进会更慢。
- **灵感册存在 localStorage**：最多 12 套、只存 360px 缩略图，换浏览器 / 清缓存会丢失；Safari 无痕模式可能不可用（会提示改用下载）。
- **移动端**：衣柜卡片 `touch-action: none`，在卡片上滑动不会滚动页面（保证拖拽手感），页面滚动需从卡片以外区域滑动；小屏上相机提示文字隐藏。
- 真人照片只在浏览器内存中处理，不会上传到任何服务器（Mock 模式）。

## 8. 3D 模型 / 骨骼 / 布料 / 碰撞的实现方式

**GLB 资产（`tools/generate-assets.mjs`）**
- 用 Three.js `GLTFExporter` 在 Node 里导出二进制 GLB（脚本顶部 polyfill 了 `FileReader`）。每个 GLB 是一个合并后的 `SkinnedMesh`：`POSITION / NORMAL / COLOR_0 / JOINTS_0 / WEIGHTS_0` + `skin`（`inverseBindMatrices` + 20 根骨骼节点）。
- 骨架：`Root → Hips → Spine → Chest → Neck → Head`，`Chest → Left/RightShoulder → UpperArm → ForeArm → Hand`，`Hips → Left/RightThigh → Shin → Foot`，绑定姿势无旋转。
- 模特：躯干 / 颈 / 头 / 手臂 / 腿 / 手 / 脚由参数化曲面与椭球几何拼成，含五官（眼白 / 虹膜 / 瞳孔 / 高光 / 睫毛 / 眉毛 / 鼻 / 唇）、偏分发帽 + 鬓角发绺 + 低发髻，以及象牙色修身基础内搭（领口滚边 + 贴体肩带）；肤色与发色用顶点色，`assignWeights` 按高度用链式权重（`chainWeights`）分配骨骼权重并归一化。
- 服装不是「封闭筒套在模特身上」：用 `makeShell` 按每一行的领口高度、下摆高度与前中开口半角 `gap(y)` 生成真实衣片壳体（`gap < 0` 表示前中叠门，两片衣襟互相压住），再用 `makeRibbon` / `makeCurveTube` 沿衣片表面追加领口滚边、V 形翻领、后领座、门襟罗纹、肩章、口袋盖、腰带与带扣带尾、吊带、荡领褶等结构件，以及沿手臂中心线 `ARM_CENTER` 生成的合体袖管与袖克夫 / 罗纹袖口。顶点顺序 `row * columns + col`，闭口衣片 `columns = segments`，前中开口 `columns = segments + 1`（首尾两列不相连）。
- 拓扑元数据（`rings / segments / columns / closed / simStartRow / simStartY / hemY / topY`）自动写入 `src/data/garment3d.generated.ts`，布料配置 `clothOf` 直接读取。

**骨骼绑定**
- `GarmentInstance` 加载服装 GLB 后 clone 几何体与材质，新建 `SkinnedMesh`，按骨骼名把服装骨架的每根骨骼替换成模特实时骨架里的同名 `Bone`，`boneInverses` 沿用服装 GLB 的绑定矩阵，再 `instance.bind(new Skeleton(bones, boneInverses), new Matrix4())`。
- 效果：模特待机动画旋转骨骼时，穿在身上的 3D 服装（包括固定在肩 / 胸的上半部分）跟着一起动；拖拽中 / 穿衣动画中的服装同样绑定，只是整体变换由控制器驱动。

**布料模拟（`src/three/cloth.ts`）**
- 只有 `row >= simStartRow - 1` 的行参与模拟，第一行固定为缝线锚点（缝在肩 / 胸口，跟随骨骼），其余行是 Verlet 质点。
- 约束：横向 + 纵向结构约束（权重 1）、斜向剪切约束（0.45 / 0.2）。闭口衣片首尾列环绕相连；开口衣片（风衣 / 开衫 / 衬衫）首尾两列不相连，门襟两缘可各自随风摆动。每次 `step` 迭代 `iterations` 次（默认 2）。
- 受力：重力、随空间与时间变化的阵风（`wind` 由 `GarmentInstance` 每帧用多频正弦生成）、拖拽 / 穿衣动画写入的惯性冲量 `impulse`（逐帧衰减）、阻尼 0.985、越靠下摆权重越大（`weight = 0.25 + 0.75 * depth`）。
- 形状记忆：每个质点受 `(rest - pos) * shapeMemory` 的回拉加速度，纵向再加 8 倍系数（梭织 / 针织衣片不会被重力拉长，避免模拟首行与固定行之间裂开露出内搭），让衣摆保持剪裁轮廓，只在风与惯性下柔和摆动，避免被吹成「气球」。
- 每步结束把质点位置写回 `BufferGeometry.position`、重算法线，并扩大包围球保证射线拾取与视锥裁剪正确；低性能档位每两帧写回一次、模拟时间减半。
- 抽象：`ClothSolver` 接口 + `createClothSolver(geometry, cfg, lowPerf)` 工厂，替换实现不影响场景组件。

**碰撞近似**
- 身体碰撞用沿 Y 轴的一组**椭圆截面**（`{ y, rx, rz }`，取自模特躯干轮廓 `BODY_TORSO` 外扩 12mm，比基础内搭再外扩 6mm）：给定质点 y 插值出 `rx / rz`，计算归一化距离 `e = hypot(x / rx, z / rz)`，`e < 1` 时沿缩放后的径向把质点推回椭圆边界（`x *= 1/e, z *= 1/e`）。
- 另有 `maxOffset`（默认 0.1–0.2）把每个模拟质点相对静止版型的位移限制在上限内，既防止强风把布料吹穿身体，也保证形状稳定。
- 早期用圆形碰撞半径 0.2 会把静止半径更小的开衫 / 衬衫下摆顶成一圈外翻的「裙边」，改为贴合躯干的椭圆截面后轮廓正常，且布料被风吹向身体时不会陷进皮肤。

**动画与交互**
- 穿衣动画是纯函数 `sampleFitting`：`position`（`easeInOutCubic` + 抛物线抬升 `lift`）、`rotation`（转正 + `sway` 衰减摆动）、`scale`（`easeOutCubic` + `easeOutBack` 回弹 + `unfoldX/unfoldY` 展开）、`clothKick`（`exp(-3t)(1-t)` 单调衰减）四段合成；`FittingController` 用 `useFrame` 按 `spec.duration` 推进，结束时 `onFittingDone(token)`。
- 手持 / 拖拽由 `HeldController` 驱动：指针 → NDC → `Raycaster.setFromCamera` → 与拖拽平面求交 → 弹簧阻尼跟随；同时同一束射线与落点代理求交得出 `near`，写回 `interactionRef.near` 并回调状态机 `ENTER_ZONE / LEAVE_ZONE`。
- 相机 `CameraRig` 每帧按 `1 - exp(-dt * 9)` 平滑逼近目标 yaw / pitch / radius，`camera.lookAt(TARGET)`；`StageApi.getCamera()` 暴露当前轨道参数供调试与端到端验证。
- 截图：`StageApi.capture()` 调 `gl.render(scene, camera)` 后 `canvas.toDataURL`，用于前后对比、灵感册缩略图与下载。

## 9. 后续升级建议

- **写实 3D 资产（近期）**：替换为带骨骼的标准人体 GLB（如 MakeHuman / Ready Player Me / SMPL-X 导出）与带 PBR 贴图、法线贴图的服装 GLB，接入 `AnimationMixer` 播放待机 / 转身动画；`GarmentInstance` 的按名重绑定与 `clothConfig` 拓扑元数据可继续沿用（只需按新网格更新 `rings / segments / simStartRow`）。
- **真实布料物理（中期）**：在 `createClothSolver` 里接入 Rapier / Cannon / Ammo 或 GPU 布料（compute shader / VAT），把椭圆碰撞换成真实身体碰撞体（胶囊 / 凸包），支持袖子、裙摆分层与自碰撞；`ClothSolver.step(dt, ctx)` 的接口保持不变。
- **真人升级为 3D 人体（中期）**：用姿态估计 / 人体重建（MediaPipe Pose + SMPL 拟合、或单图人体重建服务）替换 `PersonStandee`，让 3D 服装真正穿在带骨骼的真人网格上，并保留立牌作为降级方案；`computePersonStageLayout` 可平滑过渡。
- **生成式试穿服务（近期可接）**：把 `VITE_AI_PROVIDER=remote` 接到 IDM-VTON / OOTDiffusion / Kolors-Virtual-Try-On 等服务，真人结果图直接使用服务返回的 `resultImage`；舞台继续用 3D 服装做实时预览，形成「3D 实时预览 + 生成式成图」双轨。
- **性能与工程化**：three.js 按需引入 / 代码分割、`KTX2` 压缩贴图、`InstancedMesh` 复用、低端机自动降帧；`verify-ui.mjs` 接入 CI；衣柜数据迁移到远端配置支持运营上新；灵感册改用 IndexedDB + 云端同步。
- **交互增强**：拖拽时在 3D 场景中显示服装投影 / 落点提示；支持多件叠穿（内搭 + 外套）、配色 / 尺码切换（重新着色或换 GLB）、拍照 / 录制 3D 试穿短视频。
