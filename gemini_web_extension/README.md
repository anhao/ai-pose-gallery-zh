# Gemini Web Bridge 浏览器插件

免 API Key 直接调用你浏览器里已登录的网页版 Gemini（`https://gemini.google.com/app`），自动上传参考图、填入提示词、点击发送，并将生成的图片自动抓回工作台预览与 IndexedDB 历史记录。

## 权限说明（最小默认权限）

- **默认支持**：官方站 `https://ai-pose-gallery.anhao.app`、`http://localhost`、`http://127.0.0.1`
- **自部署站点（如你的 `*.workers.dev` / `*.pages.dev` / 独立域名）**：插件默认不会向其他域名注入脚本；打开自部署站点后点击插件图标 → **「授权当前站点」**，经浏览器原生权限确认后即可持久化生效，无需修改插件代码。同时仅保留 1 个自部署授权站点（授权新站点会自动覆盖前一个），点击弹窗「打开 AI 角色合成台」时默认优先打开当前已授权站点。

## 安装步骤（Chrome / Edge / ego-browser）

1. 打开浏览器扩展管理页：`chrome://extensions`（Edge 为 `edge://extensions`）
2. 开启右上角 **开发者模式（Developer mode）**
3. 点击 **加载已解压的扩展程序（Load unpacked）**，选择本目录：`gemini_web_extension/`

## 使用方式

1. 在当前浏览器确认已登录 `https://gemini.google.com/app`
2. 打开 AI 角色合成台（`https://ai-pose-gallery.anhao.app/studio` 或你的自部署地址）
   - 若为自部署地址，首次打开后点击浏览器工具栏插件图标 → **「授权当前站点」**
3. 选择协议 **Google Gemini** → 接入方式选择 **网页版 Gemini（浏览器插件，免 Key）**
4. 选好人像 / 服装 / 姿势或角色卡后，点击 **生成** 即可全自动出图并回传。插件默认开启 **「后台静默运行（不切到 Gemini）」**，生成期间无需离开工作台；如遇特定浏览器环境后台发送异常，可在插件弹窗取消勾选该开关切换为前台运行。

> 说明：如 Gemini 网页版后续更新了界面结构导致上传/发送/抓图异常，可在 `content-gemini.js` 中微调对应选择器。
