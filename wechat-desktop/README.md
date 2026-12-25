# 电脑端同步预览

不扫码，直接在浏览器里点。

- 公开地址：https://jrn-123-qaz.github.io/blue-star-life-sim-play/wechat-desktop/
- 本地：双击 `index.html`；或 `python -m http.server 8000` 后打开本目录。
- 版本：和微信小程序同一份 `v0.33.2-miniprogram-desktop-sync` 源。

## 这是什么

不是重画一份网页，也不是假截图。这里把小程序的这一页原封不动搬进浏览器：

- `miniprogram/pages/index/index.wxml` → `wxml-ast.js`（只带这页实际用到的 `wx:if/elif/else`、`wx:for`、`{{}}`）；
- `miniprogram/pages/index/index.wxss` + `app.wxss` → `mini-styles.css`；
- `miniprogram/data/*.js` + `utils/domain.js` + `pages/index/index.js` → `mini-bundle.js`。

`preview.js` 只补了微信运行壳：`wx.getWindowInfo / onWindowResize / showToast`、`this.setData`、点击/输入事件代理。导航、能量条、大招、对手预警、首通/再战、输入搜索和数值仍是同一套状态机和同一份视图。

## 两个尺寸与操作

- 默认 `K70 835×360`：与用户真机读数相同（顶栏 81、安全区 37/12/8、胶囊预留 107）。
- `844×390`：官方开发者工具默认窗口。
- 点 `重开一档` 或刷新：回到新档（状态只在内存里，和微信预览一样）。
- 用鼠标点页面里的页签 / 按钮；智库搜索框可以输入。
- 战斗仍是自动普攻；3 格满时点【放大招！】，不点 3 秒后自动放；对手红字满能量时能点大招打断。

## 重新同步

小程序页面、WXSS、`domain.js` 或数据一变，重跑：

```powershell
node tools/build-wechat-desktop-preview.mjs
```

生成物是 `wxml-ast.js`、`mini-styles.css`、`mini-bundle.js`，不要手改。若新增了这页 WXML 没用的指令（例如 `wx:for-item`、`wx:model`），要在 `preview.js` 的渲染器里补。

## 验收

无头 Edge（CDP）实际在浏览器里点过：K70 835×360 框、四主导航、角色配装子页签、整备 hub → 装备、档案 → 智库输入（含重新渲染后保持焦点）、N01 首通不可跳过 → 手点大招打断 → 确认战果 → 再战「跳过演示」→ 3 秒自动大招 → 对手红字并吃 125 伤害。**33/33 通过，0 runtime error，0 WXML warning**。QA 脚本和截图在仓库 `_desktop-preview-qa/`。

这是电脑端预览，不会连接微信账号，也不是微信真机兼容性验收；真机行为仍以微信小程序为准。
