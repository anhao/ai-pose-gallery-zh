# AI 角色参考与合成工作台 · 中文版（4合1）

> **原创角色卡（1,000 张：13 大分类，正/侧/背三视图 + 隐形人台服装拆解） + 姿势库（1,439 张素体白模 + 1,439 张深度图 Depth） + 服装库（3,224 套：ギア写实 1,407 + Shisei 中国历代 57 套/227 视角 + ギア动漫 1,320 + CharaDB 二次元 440） + 人像库（1,499 位） = 7,162 条参考数据 / 14,022 张本地高清图，另有 1,760 张来源站点参考图**，支持 **中文 / English / ไทย** 三语界面，内置 **零安装 Remote MCP 服务（`/mcp`）**、**角色卡创作台（`/character-studio`）**、**双模式 AI 角色合成工作台** 与 **原生 ComfyUI 自定义节点插件（`custom_nodes`）**。

![画廊总览预览](docs/preview.jpg)

![原创角色卡库预览（1,000 张）](docs/characters.jpg)

![AI 角色合成台预览（角色卡模式）](docs/studio.jpg)

<details><summary>手机端预览</summary>

![手机端预览](docs/mobile.jpg)

</details>

**在线演示：** <https://ai-pose-gallery.anhao.app/>
**Remote MCP 端点（零安装直连）：** `https://ai-pose-gallery.anhao.app/mcp`（详见下方 [Remote MCP 接入指南](#remote-mcp-接入零安装连接图库数据) 或网页端 `/mcp-guide`）
**原始站点：**
- 姿势库（白模）：<https://ai-pose-gallery.pages.dev/>
- 姿势深度图库（Depth）：<https://ai-pose-depth-gallery.pages.dev/>
- 服装库：<https://ai-costume-gallery.pages.dev/>
- 人像库：<https://ai-portrait-gallery.pages.dev/>

**原有图库作者：** ギア（@giaaibusi）；二次元服装作者：たき AI（[@taki_auto](https://x.com/taki_auto) · [CharaDB](https://charadb-2fi.pages.dev/)）。
**中文版维护：** Anhao · [X @anhao_ai](https://x.com/anhao_ai)
**GitHub：** <https://github.com/anhao/ai-pose-gallery-zh>

> ⚠️ **免责声明（必读）**：
> 1. **学习与创作限定**：本项目及配套插件/工作流**仅供个人学习、人体动态研究、合法艺术创作与技术交流使用**，严禁用于任何违反法律法规、生成违法违规/淫秽色情内容或侵害他人合法权益（如未经授权的真人肖像换脸）的用途。
> 2. **NSFW 敏感内容提示**：图库包含部分 18+ 成人向人体素体姿势与内衣/性感穿搭参考，系统默认开启「安全模式 (SFW)」隐藏，**未成年人严禁解锁或访问**。
> 3. **来源与版权声明**：原有姿势、现实服装、人像参考图源自原作者 **ギア（@giaaibusi）** 公开站点；440 套二次元服装源自 **たき AI（@taki_auto）** 的 [CharaDB](https://charadb-2fi.pages.dev/)（详见其 [LICENSE](https://github.com/taki-ttt/charadb/blob/main/LICENSE)），版权归各自原作者所有；本仓库仅为中文翻译整理与工程学习存档，禁止将图库图片打包倒卖。使用者因违规使用产生的一切法律责任由使用者本人独立承担。

---

## 这是什么

原站是ギア（@giaaibusi）发布的三大 AI 绘画参考图库（姿势、服装、人像），元数据全部为日文，且分散在三个独立站点。本仓库（v2.0）完成了**三站合一、全量中文化、AI 角色合成工作台与 ComfyUI 原生插件升级**：

1. **四大参考图库全量本地高清图（14,022 张）** —— 除完整镜像姿势库（素体白模 2,878 张 + 深度图 Depth 2,878 张）、服装库（写实 2,814 张 + Shisei 历代 454 张）、人像库（2,998 张）外，新增 **1,000 张纯原创角色设定卡**（2,000 张 `1536×1024` 高清原图 + 缩略图 WebP），支持纯离线浏览与静态托管。
2. **全量中英泰三语元数据** —— 角色卡设定、动作体系、姿势分类、服装款式、穿搭标签、人像分区、发长与 51 种细分发型均提供完整中文与英文/泰文显示层，同时自动组装的生图提示词始终保持纯净中文。
3. **双模式 AI 角色合成工作台（Web Studio）** —— 基于 **React 19 + Tailwind CSS 4 + TypeScript 7 + shadcn/ui + TanStack Router** 构建的响应式多页面应用（兼容 PC / 平板 / 手机）：
   - 支持 **`自由组合（人像 + 服装 + 姿势）`** 与 **`角色卡模式（角色设定卡 + 姿势，支持可选叠加换装）`** 双模式一键切换，自带角色卡专属一致性提示词；
   - 支持吸底悬浮生成栏、桌面端结果区吸顶跟随，以及拖拽、剪贴板粘贴（`Cmd+V` / `Ctrl+V`）或 URL 添加多张自定义附加参考图；
   - 内置 **7 大 AI 图像协议直连**（Google Gemini、OpenAI GPT Image、阿里云百炼 Qwen、字节火山方舟 Doubao、PixAI、ImagineArt、**本地 ComfyUI**），生成记录通过 **IndexedDB** 本地持久化保存。
4. **原生 ComfyUI 自定义节点插件（`custom_nodes`）** —— 本仓库同时是一个即插即用的 ComfyUI 插件！直接 `git clone` 到 `ComfyUI/custom_nodes/` 即可在 ComfyUI 画布内使用 **姿势 / 服装 / 人像 / 三合一角色配方** 4 个自定义节点（姿势与配方节点内置 `use_depth` 深度图切换，可直接接入 ControlNet Depth）与内置的 **6,162 条中文可视化弹窗选图器**。
5. **零安装 Remote MCP 服务（`/mcp`）** —— 基于 Cloudflare Workers 暴露标准 **Streamable HTTP MCP** 接口，外部 AI Agent（Codex / Claude Code / Antigravity / WorkBuddy / Cursor 等）无需克隆 6.8 GB 图库、无需 API Key，填一行 URL 即可双语检索全站 7,162+ 参考资产、查看 WebP 缩略图并一键组装生图 Prompt。

---

## 核心功能

### 1. 四大参考图库（角色卡 / 姿势 / 服装 / 人像）
- **原创角色卡库（`/characters`）** `NEW`：**1,000 张** `3:2` 高清原创角色设定卡（`1536×1024` WebP，写实摄影 919 张 / 二次元 2.5D 立绘 81 张），统一采用「左侧正/侧/背完整三视图 + 右侧纯隐形人台服装拆解、材质特写与 5 色色卡」版式；覆盖 **13 个 4 字分类**（纯欲辣妹 / 泳装度假 / 甜美少女 / 礼服派对 / 国风雅韵 / 都市职场 / 街头潮酷 / 甜美哥特 / 幻想立绘 / 法式复古 / 日韩日常 / 学院制服 / 运动休闲），支持**画风/性别筛选、随机乱序、手气不错、中英泰三语检索**与一键加入角色配方。
- **姿势参考库（`/poses`）**：4 大体系（全身单人・标准系 / 全身单人・性感系 / 上半身单人 / 双人缠绵）、26 个动作分类、288 组姿势、5 种视角（正面 / 斜前 / 侧面 / 背面 / 俯视），支持**按姿势分组 / 逐张浏览**双模式、卡片内多角度切换，以及 **`[ 素体白模 | 深度图 (Depth) ]` 一键切换预览与下载**。
- **服装参考库（`/costumes`）**：8 大穿搭分类（春季 / 夏季 / 秋季 / 冬季 / 内衣・睡衣 / 性感穿搭 / 泳装・度假 / 派对・礼服）、86 个中文细节标签与英文 Prompt 关键词。
- **人像参考库（`/portraits`）**：2 大分区（正脸参考 893 / 造型氛围 606）、4 种发长（短发 / 中发 / 中长发 / 长发）、51 种细分发型，支持**精选题集**与**热门榜单**一键筛选。
- **统一交互体验**：中英泰三语关键词实时检索、灯箱高清原图缩放预览与下载、一键「加入角色配方」。

### 2. AI 角色合成台（`/studio`）
- **双模式参考图组合**：支持 **`自由组合（人像 + 服装 + 姿势）`** 与 **`角色卡模式（角色卡 + 姿势）`** 无缝切换（两种模式所选素材独立保留），角色卡模式下支持 3:2 宽幅主槽展示、随机换卡、上传自定义角色卡与可选叠加换装，并自动生成角色卡专属防网格/防拆解提示词；姿势槽位内置 `[ 白模 | 深度 ]` 实时切换；同时支持任意张自定义附加参考图（点击上传、拖拽文件、剪贴板粘贴、填写图片 URL）。
- **吸底悬浮生成栏 & 吸顶结果预览**：操作栏吸底悬浮，桌面端右侧「生成结果」面板吸顶跟随，调整参数或提示词后可随时一键生成并实时预览。
- **参考拼图预览与导出**：弹窗查看三合一高清参考拼图（`1800×1200` Canvas 实时合成），支持一键下载拼图 PNG。
- **12 种画风预设 & 纯中文结构化提示词**：内置「无预设（跟随参考图）」、写实人像写真、日韩杂志画报、复古胶片写真、2.5D 游戏原画立绘、日系二次元插画、新海诚感动画电影、日式黑白漫画网点、3D 次世代角色渲染、3D 潮玩手办质感、赛博朋克霓虹、角色设定集立绘（纯白底）共 12 种画风，根据已选素材自动组装提示词。
- **7 大 AI 图像协议与高级参数**：
  - **Google Gemini**：`gemini-3.1-flash-image-preview`、`gemini-3-pro-image-preview`、`gemini-2.5-flash-image`（支持宽高比 `aspectRatio`、分辨率 `1K/2K/4K`）
  - **OpenAI GPT Image**：`gpt-image-2.5`、`gpt-image-2`、`gpt-image-1.5`、`gpt-image-1`（支持 `/v1/images/edits` JSON URL 直传 / Multipart 上传、尺寸、质量、背景透明度）。在高级参数中，Images Edits 和 Responses 可按画幅选择 1K / 2K / 4K 预设，实际可用尺寸取决于模型和服务商。GPT Image 1 系列使用标准尺寸。
  - **阿里云百炼 Qwen**：`qwen-image-3.0-pro`、`qwen-image-2.1-pro`、`qwen-image-2.0-pro`、`qwen-image-edit-plus`（支持 `multimodal-generation` 多图参考输入、智能改写 `prompt_extend`、水印开关）
  - **字节火山方舟 Doubao**：`doubao-seedream-5-0`、`doubao-seedream-4-5-251128`、`doubao-seedream-4-0-250828`、`doubao-seededit-3-0-i2i-250628`（支持多图融合 `image: [...]`、2K/4K 分辨率）
  - **PixAI**：`Tsubaki.3`、`Tsubaki.3 Flash`（人像/服装/姿势三图上传，任务可恢复查询，见 [docs/pixai.md](docs/pixai.md)）
  - **ImagineArt**：`imagineart-2.0-edit`（1–3 张参考图，图库图片直传公网地址、本地上传经资产上传），异步提交后轮询，刷新可恢复原任务
  - **本地 ComfyUI 工作流引擎**：支持自动将三合一拼图及单张人像/服装/姿势图上传至本地 ComfyUI（`/upload/image`），注入自定义 API 工作流占位符或自动识别节点提交 `/prompt` 队列并轮询取回成品图；支持导入/导出通用 `.api.json` 工作流模板。
- **跨页面后台生图 & IndexedDB 历史记录**：切换页面不会中断正在进行的生图请求；生成结果自动存入浏览器 IndexedDB（避免 `localStorage` 容量限制），支持复用提示词与原图下载。
- **批量生成**：在提示词下方选择单张、2、4 或 8 张。每张使用开始时的参考图、提示词和参数，依次提交并独立保存。可在当前图片完成后暂停或取消剩余任务。失败时可手动重试该张并继续。刷新页面会清空尚未提交的队列，PixAI 与 ComfyUI 的待确认任务沿用原有恢复流程。

> 本地 ComfyUI 三图合成（Qwen Image Edit 2509）的模型清单、工作流说明和本地运行方法见 [docs/comfyui-local.md](docs/comfyui-local.md)。

> 导入 API 后的动态高级参数、设定集参考上传与可选显示声明见 [ComfyUI 工作流高级参数](docs/comfyui-workflow-parameters.md)。

> WebSocket 实时进度、HTTP 保底与刷新恢复见 [ComfyUI 任务连接与恢复](docs/comfyui-task-tracking.md)。

### 2.5 角色卡创作台（`/character-studio`） `NEW`
- **4 套专业角色设定卡版式**：套装参考卡（`3:2`，左三视图 + 右隐形人台服装拆解与 5 色色卡）、白底六格（`16:9` 零文字）、灰棚四格（`3:2` 零文字）、经典设定表（`4:3` 角色档案栏 + 身高比例三视图 + 细节面板）。
- **纯文字原创 & 参考图转三视图双模式**：支持 0 张参考图纯文生图原创，也支持上传 / 拖拽 / `Ctrl+V` / 一键带入配方人像与服装（最多 4 张），将人物一键转为三视图设定卡。
- **8 组风格预设 + 1,000 卡库随机灵感 + 实时中/英 Prompt**：复用 `/settings` 已配置的 GPT Image / Gemini / Qwen / Doubao 接口；不配 Key 也可直接复制结构化提示词使用。
- **「我的角色卡」本地历史 + 一键送去合成台摆姿势**：生成结果自动存入浏览器 IndexedDB，点击即可载入 `/studio` 角色卡模式继续换姿势出图。

### 3. ComfyUI 原生自定义节点插件（`comfyui_plugin/`）
将本仓库克隆到 `ComfyUI/custom_nodes/ai-pose-gallery-zh` 后，ComfyUI 画布右键菜单 **「AI角色三合一参考图集」** 下自动提供 4 个节点：
- **AI 姿势参考图 (`PoseGalleryNode`)**：输出 `姿势图 (IMAGE)`、`图片ID`、`姿势提示词`（支持 `use_depth` 开关一键切换输出素体白模或深度图）
- **AI 服装参考图 (`CostumeGalleryNode`)**：输出 `服装图 (IMAGE)`、`图片ID`、`中文服装描述`、`英文服装Prompt`
- **AI 人像参考图 (`PortraitGalleryNode`)**：输出 `人像图 (IMAGE)`、`图片ID`、`人像发型描述`
- **AI 角色三合一合成配方 (`CharacterRecipeNode`)**：单节点同时输出 `人像图`、`服装图`、`姿势图（支持 use_depth 深度图切换）`、`三合一拼图` 以及自动组装的 `中文合成Prompt` 与 `英文合成Prompt`，并内置 **6,162 条中文可视化弹窗选图器（含 🌗 深度图预览开关）**与节点内实时缩略图预览。


### 4. 界面语言：中文（默认）/ English / ไทย
- 页面右上角的国旗按钮可切换 **中文 / English / ไทย**，选择会保存在浏览器 `localStorage`；首次访问按浏览器语言自动选择（`th*` → 泰文，`en*` → 英文，其余一律中文）。
- 中文为默认语言且数据不变：英文 / 泰文只是附加的显示层，界面文案在 `src/i18n/locales/`，数据标签（角色卡名称/标题/发型/穿搭摘要、姿势名称、服装名称、分类、标签、配色等）在 `data/i18n/<lang>/`，按原有 id 索引；未翻译的内容自动回退为中文。
- 发送给图像模型的提示词始终使用原始数据，与界面语言无关；安全模式（SFW）规则不变。

---

## 数据规模

| 图库 | 分类 / 体系划分 | 记录数 | 本地图片文件数 |
| --- | --- | ---: | ---: |
| **原创角色卡（Character）** | 纯欲辣妹 (110) · 泳装度假 (110) · 甜美少女 (110) · 礼服派对 (105) · 国风雅韵 (95) · 都市职场 (70) · 街头潮酷 (70) · 甜美哥特 (65) · 幻想立绘 (65) · 法式复古 (55) · 日韩日常 (50) · 学院制服 (50) · 运动休闲 (45) | 1,000 | 2,000 张（缩略图 `.webp` + `1536×1024` 原图 `.webp`） |
| **姿势库（Pose 白模）** | 全身标准 (365) · 全身性感 (399) · 上半身 (400) · 双人缠绵 (275) | 1,439 | 2,878 张（缩略图 `.jpg` + 原图 `.png`） |
| **姿势深度图（Pose Depth）** | 与 1,439 条姿势 ID 一一对应（`POSE-DB-02`） | 1,439（共享索引） | 2,878 张（缩略图 `.webp` + 原图 `.webp`） |
| **服装库（ギア写实）** | 春季 (215) · 夏季 (254) · 秋季 (244) · 冬季 (253) · 内衣睡衣 (199) · 性感 (140) · 泳装 (54) · 礼服 (48) | 1,407 | 2,814 张（缩略图 `.webp` + 原图 `.webp`） |
| **中国历代服装（Shisei）** | 商至清代历代服装（正面 / 斜侧 / 侧面 / 背面多视角） | 57（227 视角） | 454 张（缩略图 `.webp` + 原图 `.png`） |
| **动漫服装（ギア动漫）** | 春季 · 夏季 · 秋季 · 冬季 · 内衣睡衣 · 性感 · 泳装 · 礼服 | 1,320 | 原站热链，仓库与发布包不存图 |
| **二次元服装（CharaDB）** | 15类，中文名称与原始Danbooru标签 | 440 | 原站热链，仓库与发布包不存图 |
| **人像库（Portrait）** | 正脸参考 (893) · 造型氛围 (606) / 短发 (727) · 中发 (376) · 中长发 (260) · 长发 (136) | 1,499 | 2,998 张（缩略图 `.webp` + `1600×2000` 原图 `.webp`） |
| **合计** | **4 大图库全中英泰索引（含角色设定卡 + 白模/深度双视图）** | **7,162** | **14,022 张** |

---

## Remote MCP 接入（零安装连接图库数据）

本站提供公开、只读、免 API Key 的 **Remote MCP（Model Context Protocol · Streamable HTTP）** 服务，让外部 AI 客户端和 Agent 直接检索全站 **7,162+ 条角色卡 / 姿势 / 服装 / 人像** 参考数据与高清图片链接，并自动组装多图生图 Prompt。

- **线上端点**：`https://ai-pose-gallery.anhao.app/mcp`（同时兼容 `/api/mcp`）
- **本地开发端点**：`http://localhost:5173/mcp`（运行 `pnpm dev` 自动挂载）
- **传输协议**：无状态 Streamable HTTP（兼容 MCP `2025-11-25` / `2025-06-18` / `2025-03-26` / `2024-11-05`），支持 CORS
- **默认安全策略**：默认开启 **SFW 安全模式**（隐藏 18+ 姿势与服装），支持中 / 英双语检索，所有工具均为只读（`readOnlyHint: true`）

### 1. 主流 Agent 工具接入配置

#### 1) Codex（OpenAI Codex CLI / App / IDE）

```bash
codex mcp add ai-pose-gallery --url https://ai-pose-gallery.anhao.app/mcp
```

或手动写入 `~/.codex/config.toml`：

```toml
[mcp_servers.ai-pose-gallery]
url = "https://ai-pose-gallery.anhao.app/mcp"
```

#### 2) Claude Code

```bash
claude mcp add --transport http ai-pose-gallery https://ai-pose-gallery.anhao.app/mcp
```

#### 3) Antigravity

写入 `~/.gemini/config/mcp_config.json`（或在客户端右上角 **… → MCP Servers** 添加）：

```json
{
  "mcpServers": {
    "ai-pose-gallery": {
      "url": "https://ai-pose-gallery.anhao.app/mcp"
    }
  }
}
```

#### 4) WorkBuddy

在侧边栏 **连接器 → 自定义连接器** 的 mcp.json 编辑器中添加，或写入 `~/.workbuddy/mcp.json`（项目级为 `.workbuddy/mcp.json`）：

```json
{
  "mcpServers": {
    "ai-pose-gallery": {
      "type": "http",
      "url": "https://ai-pose-gallery.anhao.app/mcp"
    }
  }
}
```

> **注意**：`type` 必须写 `http`（Streamable HTTP 端点）。WorkBuddy 不识别 `streamableHttp` 写法，写错时该条目会被静默忽略，连接器列表里不显示也不报错。
> 直接编辑 `~/.workbuddy/mcp.json` 后，需要**彻底退出并重启 WorkBuddy**（或在面板编辑器中保存一次）才会重新读取配置；出现条目后点「信任」启用。

#### 5) Cursor / Windsurf / Cherry Studio / Claude Desktop / 通用客户端

在 MCP JSON 配置中加入：

```json
{
  "mcpServers": {
    "ai-pose-gallery": {
      "url": "https://ai-pose-gallery.anhao.app/mcp"
    }
  }
}
```

> Claude Desktop 可直接在 **Settings → Connectors → Add custom connector** 粘贴 `https://ai-pose-gallery.anhao.app/mcp`（无需 OAuth 或 API Key）。

#### `curl` 快速自检

```bash
# 1. 查看服务元信息与工具清单
curl -s https://ai-pose-gallery.anhao.app/mcp

# 2. 调用工具：检索国风旗袍角色卡
curl -s -X POST https://ai-pose-gallery.anhao.app/mcp \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "search_characters",
      "arguments": { "query": "旗袍", "limit": 3 }
    }
  }'
```

### 2. 可用工具（8 Tools）

| 工具名 | 功能说明 | 常用参数 |
| --- | --- | --- |
| `get_gallery_stats` | 获取四大图库总数、13 个角色卡分类、姿势体系/视角、服装来源与 51 款发型目录 | 无 |
| `search_characters` | 中/英文检索 1,000 张 3:2 原创角色设定卡，返回原图/缩略图 URL 与穿搭色卡 | `query`, `category`, `style`, `gender`, `random`, `limit`, `include_preview` |
| `search_poses` | 中/英文检索 1,439 张 5 视角姿势图（同时返回白模与 Depth 深度图链接） | `query`, `system`, `category`, `angle`, `use_depth`, `include_nsfw`, `include_preview` |
| `search_costumes` | 检索 3,224 套现实/二次元服装（ギア / Shisei / CharaDB），附英文关键词与来源许可 | `query`, `tier`, `source`, `category`, `include_nsfw`, `include_preview` |
| `search_portraits` | 检索 1,499 张 CC0 1.0 人像与 51 款发型参考 | `query`, `hairstyle`, `hair_length`, `featured_only`, `popular_only`, `include_preview` |
| `get_item_detail` | 按 `type` + `id` 获取单条高清详情、同组全视角链接及默认 WebP 视觉预览图 | `type`, `id`, `use_depth`, `include_image` |
| `compose_character_recipe` | 一键拼齐「角色卡 + 姿势」或「人像 + 服装 + 姿势」有序参考图 URL 与多图生图 Prompt | `character_id`, `portrait_id`, `costume_id`, `pose_id`, `use_depth`, `style_preset`, `lang`, `random` |
| `build_character_sheet_prompt` | 使用 4 套版式（`outfit` 3:2 / `lineup` 16:9 / `studio` 3:2 / `classic` 4:3）生成 2K 角色卡 Prompt | `template`, `lang`, `style`, `base_character_id`, `appearance`, `outfit`, `reference_count` |

> 💡 **多模态看图**：在 `search_*` 传入 `include_preview: true`（单次最多附带 4 张 WebP 缩略图）或在 `get_item_detail` 保持 `include_image: true`，支持视觉的客户端可直接看到参考图再决定选用哪张。

### 3. Resources 与 Prompts

- **Resources**：`gallery://stats`、`gallery://categories`、`gallery://templates`、以及动态模板 `gallery://item/{type}/{id}`
- **Prompts**：`compose-character-prompt`（按场景自动挑图并组装生图配方）、`design-character-sheet`（引导创作 2K 三视图角色设定卡提示词）

### 4. 连上后可以直接这样问 AI

- *「帮我从 ai-pose-gallery 找 3 张国风旗袍角色卡（带上预览图），再配一个回眸站姿的 Depth 深度图，输出可直接发给 GPT Image 的中文提示词和参考图链接。」*
- *「随机抽一套现实穿搭 + 坐姿正面 + CC0 短发人像配方，给我英文生图 Prompt。」*
- *「参考 `char_001` 的配色，帮我按 `studio` 3:2 灰棚四格版式写一份 2K 角色设定卡英文 Prompt。」*

---

## 在 ComfyUI 中使用（双模式支持）

### 模式 A：作为 ComfyUI 原生插件安装（在 ComfyUI 画布内选图）

无需安装额外 Python 依赖（直接复用 ComfyUI 自带的 `torch`、`numpy`、`Pillow`、`aiohttp`）：

```bash
cd /path/to/ComfyUI/custom_nodes
git clone --depth 1 https://github.com/anhao/ai-pose-gallery-zh.git
```

重启 ComfyUI 后：
1. 在画布空白处右键 → **新建节点** → **AI角色三合一参考图集**；
2. 选择 **「AI 角色三合一合成配方 (3-in-1 Recipe)」** 或单个姿势 / 服装 / 人像节点；
3. 点击节点上的 **「🎨 打开三合一选图器 (6,162张)」** 按钮（或直接点击节点上的缩略图），即可在弹窗中按分类、视角、发长筛选或中文搜索，一键填入节点并输出 `IMAGE` 张量与中英文 Prompt。

### 模式 B：从 Web 合成台直连本地 ComfyUI API

如果您使用线上网页端（或本地 `pnpm dev`）选图，希望直接调用本机 ComfyUI 生图：
1. 启动本地 ComfyUI：
   - **ComfyUI Desktop**：默认监听 `http://127.0.0.1:8000`；若从线上网页端直连，请在设置中开启跨域（CORS）。
   - **便携版 / 源码版**：默认监听 `http://127.0.0.1:8188`，启动时加上跨域参数：
     ```bash
     python main.py --enable-cors-header "*"
     ```
2. 打开本工作台 **「接口配置」** 页面 → 切换到 **「本地 ComfyUI」** → 点击「检测连接」：
   - 线上网页端默认指向 `http://127.0.0.1:8000`（ComfyUI Desktop 默认端口）；本地 `pnpm dev` 默认走同源代理 `/comfy`（转发至 `COMFYUI_URL`，默认 `http://127.0.0.1:8000`，免配 CORS）。
   - 若使用 `8188` 端口的便携版/源码版，直接在「接口配置」切换到 `http://127.0.0.1:8188`，或在本地开发时以 `COMFYUI_URL=http://127.0.0.1:8188 pnpm dev` 启动即可；点击「检测连接」也会自动依次探测当前地址、`8000` 与 `8188`。
3. 可直接导入您在 ComfyUI 中通过 `工作流 -> 导出 (API)` 保存的 `.json` 文件（支持 `{{prompt}}`、`{{seed}}`、`{{width}}`、`{{height}}`、`{{composite_image}}`、`{{portrait_image}}`、`{{costume_image}}`、`{{pose_image}}` 占位符，或由系统自动匹配 `CLIPTextEncode` / `KSampler` / `LoadImage` 节点），也可在 **「合成台」** 一键导出内置通用工作流模板。

---

## 技术栈与目录结构

- **前端框架**：React 19.3 + TypeScript 7.0 + Vite 8 (Rolldown)
- **路由与状态**：TanStack Router + TanStack Query + IndexedDB 本地存储
- **样式与组件**：Tailwind CSS 4.3 + shadcn/ui (Radix UI) + Lucide Icons
- **ComfyUI 插件**：Python (`aiohttp` + `Pillow` + `torch`) + LiteGraph Frontend Extension
- **代码质量**：Oxlint + Oxfmt

```text
.
├── __init__.py             # ComfyUI 自定义节点插件根入口 (NODE_CLASS_MAPPINGS / WEB_DIRECTORY)
├── comfyui_plugin/         # ComfyUI 原生插件模块
│   ├── nodes.py            # 姿势 / 服装 / 人像 / 三合一角色配方 4 个 ComfyUI 节点实现
│   ├── routes.py           # ComfyUI PromptServer 本地目录与图片静态服务路由
│   └── web/                # ComfyUI 画布节点缩略图预览与 4,785 张可视化弹窗选图器 (extension.js / style.css)
├── src/
│   ├── components/         # 通用组件、AppLayout 响应式导航、GalleryLightbox 灯箱、RecipeDock
│   ├── routes/             # 页面路由：概览(index)、角色卡(characters)、姿势(poses)、服装(costumes)、人像(portraits)、合成台(studio)、角色卡创作台(character-studio)、MCP接入(mcp-guide)、配置(settings)、指南(guide)
│   ├── i18n/               # 界面多语言（中文默认，附加 en / th；locales/ 为界面文案）
│   ├── services/           # 5 大 AI 图像协议客户端 (aiGenerator.ts) 与 Canvas 拼图合成 (canvasComposer.ts)
│   ├── store/              # 全局配方、生图状态与 IndexedDB 历史管理 (studioStore.tsx)
│   ├── lib/                # 数据加载器 (dataLoader.ts) 与 IndexedDB 工具 (idbStorage.ts)
│   └── types/              # 三库数据结构与 5 大 AI 协议类型定义 (gallery.ts)
├── functions/
│   ├── api/proxy.ts        # Cloudflare Pages Functions / Workers 同源 CORS 代理 (/api/proxy)
│   ├── api/mcp.ts          # Cloudflare Pages Functions / Workers MCP 入口 (/mcp & /api/mcp)
│   └── mcp/                # Remote MCP 核心检索引擎、提示词引擎与 Streamable HTTP 协议服务
├── worker.ts               # Cloudflare Workers 入口（静态资源 ASSETS + /mcp + /api/proxy 路由）
├── wrangler.jsonc          # Cloudflare Workers 配置文件
├── data/
│   ├── character-roster.json / character-zh.json # 原创角色卡设定表 & 图库索引（1,000 条）
│   ├── pose.json / pose-zh.json                 # 姿势库原始数据 & 中文数据（1,439 条）
│   ├── costume.json / costume-zh.json           # 服装库原始数据 & 中文数据（1,407 条）
│   ├── portrait.json / portrait-zh.json         # 人像库原始数据 & 中文数据（1,499 条）
│   ├── meta-zh.json / *-meta-zh.json            # 四库中文体系分类元数据与热门榜单
│   ├── i18n/en/ · i18n/th/                      # 英文 / 泰文数据标签（characters / poses / costumes / terms，按原有 id 索引）
│   └── translations.csv                         # 日⇄中翻译对照表
├── thumbs/                 # 缩略图目录（姿势根目录 + depth/ + costume/ + portrait/ + character/）
├── img/                    # 高清原图目录（姿势根目录 + depth/ + costume/ + portrait/ + character/）
├── scripts/
│   ├── generate_characters.py # 原创角色卡批量生成、WebP 压缩与索引构建脚本（支持断点续传）
│   ├── download.py         # 四站并发下载器（支持 DATASET=all|pose|depth|costume|portrait）
│   ├── i18n.py             # 日译中词典与人像发型/服装标签映射
│   ├── apply_translation.py# 生成三库 *-zh.json 纯中文数据与检索索引
│   ├── verify.py           # 校验本地图片完整性（存在性 / 大小 / 文件头）
│   └── build.sh            # 构建 Cloudflare 发布目录 dist/
├── skills/                 # Claude Code / Agent 姿势・服装・人像检索技能包
└── README.md
```

---

## 本地开发与构建

需要 **Node.js 20+** 与 **pnpm**：

```bash
# 1. 安装依赖
pnpm install

# 2. 启动本地开发服务器（默认 http://localhost:5173）
pnpm dev

# 3. 类型检查 + 生产构建 + 代码规范检查
pnpm build && pnpm lint
```

### 数据与图片维护脚本（Python 3）

```bash
# 拉取/补全三站图片（已存在的文件自动跳过，支持断点续传）
python3 scripts/download.py
WORKERS=64 python3 scripts/download.py   # 调整并发线程数

# 修改 scripts/i18n.py 词典后，重新生成三库中文 JSON
python3 scripts/apply_translation.py

# 批量生成/补齐原创角色卡（支持断点续传与指定 ID 单张重出）
LINKAI_API_KEY="sk-..." python3 scripts/generate_characters.py --model gpt-image-2.6-cf --concurrency 8
python3 scripts/generate_characters.py --index-only   # 仅从本地图片重建 character-zh.json

# 校验全部图片文件是否完整
python3 scripts/verify.py
```

---

## 部署到 Cloudflare（Workers / Pages）

本项目自带 [wrangler.jsonc](wrangler.jsonc) 与 [worker.ts](worker.ts)，同时支持 **Cloudflare Workers（含静态 Assets + `/api/proxy` 同源代理）** 与 **Cloudflare Pages** 部署。发布目录 `dist/` 总体积约 `1.3 GB`、总文件数约 `14,079` 个、单文件全部 `< 2 MB`，完全符合 Cloudflare 免费版限制（单文件 ≤ 25 MiB，文件数 ≤ 20,000）。

> 💡 **自定义代理域名白名单（可选）**：`/api/proxy` 默认放行五大官方 AI 接口域名，并在切换至阿里云百炼（Qwen）或火山方舟（Doubao）时自动开启。若需通过服务端代理转发自定义中转站，可在 Cloudflare 环境变量或 `wrangler.jsonc` 的 `vars.PROXY_ALLOWED_ORIGINS` 中配置逗号分隔的来源白名单（支持精确域名与泛子域名，如 `https://api.example.com,https://*.openai.com`）。

### 方式一：Cloudflare Workers 自动/命令行部署（推荐，内置 `/api/proxy` 解决千问/豆包跨域）

```bash
# 1. 构建前端与静态资源目录 dist/
bash scripts/build.sh

# 2. 本地或预览环境验证
npx wrangler versions upload

# 3. 正式部署到 Cloudflare Workers
npx wrangler deploy
```

若使用 Cloudflare Dashboard 连接 GitHub 自动构建 Workers：
- **Build command**：`bash scripts/build.sh`
- **Deploy command**：`npx wrangler deploy`

### 方式二：Cloudflare Pages 部署

1. 登录 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
2. 选择本仓库 → 生产分支 `main`
3. 构建设置：

   | 字段 | 值 |
   | --- | --- |
   | Framework preset | `None`（或 `Vite`） |
   | Build command | `bash scripts/build.sh` |
   | Build output directory | `dist` |

---

## Agent 技能（Skills）

`skills/` 下提供 9 个 `SKILL.md` 格式的 Agent 技能，让 AI Agent 检索姿势、服装、人像参考。原有技能的 `references/catalog.csv` 用**相对路径**（`../../img/…`）指向本仓库 `img/`；二次元技能使用原站URL，不重复存图：

| 技能 | 图片数 | 范围 |
| --- | ---: | --- |
| `pose-reference-standard` | 365 | 全身单人・标准系 |
| `pose-reference-upper` | 400 | 上半身单人 |
| `pose-reference-sexy` | 399 | 全身单人・性感系（18+） |
| `pose-reference-couple` | 275 | 双人缠绵（18+） |
| `pose-reference-all` | 1,439 | 全部姿势 |
| `costume-reference` | 1,068 | 服装：春夏秋冬・派对礼服・泳装度假（按单品 / 颜色 / 英文关键词检索） |
| `costume-reference-anime` | 440 | CharaDB 二次元服装，联网参考图，独立来源限制 |
| `costume-reference-sexy` | 339 | 服装：内衣睡衣・性感穿搭（18+） |
| `portrait-reference` | 1,499 | 人像：正脸参考・造型氛围，按发长 / 51 种发型检索 |

```bash
git clone --depth 1 https://github.com/anhao/ai-pose-gallery-zh.git ~/ai-pose-gallery-zh
mkdir -p ~/.claude/skills
for d in ~/ai-pose-gallery-zh/skills/*-reference*; do ln -s "$d" ~/.claude/skills/; done
```

原有技能靠相对路径读取 `img/`，请**软链**而不是复制，并保留整个仓库。`costume-reference-anime` 使用原站URL，不保存图片，且适用独立来源限制。组合参考时须分别遵守各来源条件。

---

## 二次元服装（CharaDB）

新增 **たき AI（[@taki_auto](https://x.com/taki_auto)）** [CharaDB](https://charadb-2fi.pages.dev/) 公开版 **440 套**二次元服装：服装页与 ComfyUI 选图器均支持按 **`[ 全部 | 现实 | 二次元 ]`** 一级分类、15 个二级分类及单品颜色标签筛选，支持中文名称、英文 Danbooru 标签和编号检索。

- **在线原图加载**：根据[原作者 LICENSE](https://github.com/taki-ttt/charadb/blob/main/LICENSE)（标签为 CC0，图片仅作参考且禁止再分发、禁止用于真人或未成年人用途），本仓库仅收录中文翻译与标签元数据（`data/costume-anime-zh.json`），图片直接从原站在线加载，不随本仓库打包分发。
- **数据更新脚本**：
  ```bash
  python3 scripts/import_charadb.py
  ```

## 免责声明与版权说明（Disclaimer）

1. **合法合规与学习用途声明（严禁违法）**
   - 本项目（含前端工作台、ComfyUI 插件、工作流模板及 Agent 技能）**仅供个人学习、人体结构研究、绘画动作参考与技术交流使用**。
   - **严禁将本项目用于任何违法违规用途**，包括但不限于生成制作传播淫秽色情物品、暴力恐怖内容、虚假违法信息，或未经他人明确授权使用真实人物照片进行换脸/深伪合成（Deepfake）等侵犯他人肖像权、隐私权与名誉权的行为。
   - 本工作台为纯前端/本地工具，所有 AI 生图请求均由使用者自行配置的云端 API 或使用者本机 ComfyUI 环境执行，平台不收集、不存储任何用户上传的图片或生成结果。**使用者对其上传素材及生成内容承担全部法律责任，本仓库作者及贡献者不对使用者的任何不当或违法行为承担责任。**
2. **NSFW（18+）敏感内容声明**
   - 图库中包含部分成人向 3D 素体姿势（全身单人・性感系、双人缠绵）及性感/内衣穿搭参考，旨在服务插画师与创作者的人体动态与光影练习。
   - 站点与插件默认开启 **「安全模式 (SFW)」** 屏蔽上述分类；**未满 18 周岁的未成年人严禁关闭安全模式或访问相关内容**。
3. **数据来源与版权归属声明**
   - 本仓库原有姿势（`ai-pose-gallery.pages.dev`）、服装（`ai-costume-gallery.pages.dev`）、人像（`ai-portrait-gallery.pages.dev`，CC0 1.0 协议）图片与原始数据的著作权归原作者 **ギア（@giaaibusi）** 所有。
   - 新增的 **1,000 张原创角色设定卡**（`img/character/`、`thumbs/character/`、`data/character-zh.json`）为本项目纯原创 AI 生成资产（版式参考了开源项目 [sleepy-character-studio](https://github.com/sleepy-zone/sleepy-character-lab/tree/main/skills/sleepy-character-studio) 的套装参考卡思路），同样仅供个人学习与合法艺术创作参考，禁止打包倒卖。
   - 本仓库仅为中文本地化翻译与前端工程实践存档，不对原始图片主张任何权利，**严禁任何人将本仓库图片提取后进行商业倒卖或付费分发**。若原作者对镜像存档有任何异议，请联系维护者立即处理。
4. **开源协议**
   - 前端应用代码（`src/`）、ComfyUI 插件（`comfyui_plugin/`）与数据处理脚本（`scripts/`）以 [MIT 协议](LICENSE) 开源；该协议**不覆盖** `img/`、`thumbs/` 与 `data/` 中的图片及原始数据。
