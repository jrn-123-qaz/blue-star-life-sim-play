# 电脑端同步预览

不扫码，直接在浏览器里点。

- 公开地址：https://jrn-123-qaz.github.io/blue-star-life-sim-play/wechat-desktop/
- 本地：双击 `index.html`；或 `python -m http.server 8000` 后打开本目录。
- 版本：和微信小程序同一份 `v0.34.0-miniprogram-read-intent-battle` 源。

## 这是什么

不是重画一份网页，也不是假截图。这里把小程序的这一页原封不动搬进浏览器：

- `miniprogram/pages/index/index.wxml` → `wxml-ast.js`（只带这页实际用到的 `wx:if/elif/else`、`wx:for`、`{{}}`）；
- `miniprogram/pages/index/index.wxss` + `app.wxss` → `mini-styles.css`；
- `miniprogram/data/*.js` + `utils/domain.js` + `pages/index/index.js` → `mini-bundle.js`。

`preview.js` 只补了微信运行壳：`wx.getWindowInfo / onWindowResize / showToast`、`this.setData`、点击/输入事件代理。导航、下一手、破绽、三命令、省心自动、首通/再战、输入搜索和数值仍是同一套状态机和同一份视图。

## 两个尺寸与操作

- 默认 `K70 835×360`：与用户真机读数相同（顶栏 81、安全区 37/12/8、胶囊预留 107）。
- `844×390`：官方开发者工具默认窗口。
- 点 `重开一档` 或刷新：回到新档（状态只在内存里，和微信预览一样）。
- 用鼠标点页面里的页签 / 按钮；智库搜索框可以输入。
- 战斗默认**手动**：敌人名字旁会亮出「下一手」，看清楚再点 普攻 / 格挡 / 大招。4 格破绽打满会让对手失衡、下一击 +50%；看到重击可以格挡（完美格挡 0 伤害）；3 格大招能打断对手准备的大招。
- 回合条里可点**省心自动**（默认关）；开着才会替你选招。首通仍不能跳过；再战的「跳过演示」在回合条里，点了会用自动策略快进完整场。

## 重新同步

小程序页面、WXSS、`domain.js` 或数据一变，重跑：

```powershell
node tools/build-wechat-desktop-preview.mjs
```

生成物是 `wxml-ast.js`、`mini-styles.css`、`mini-bundle.js`，不要手改。若新增了这页 WXML 没用的指令（例如 `wx:for-item`、`wx:model`），要在 `preview.js` 的渲染器里补。

## 验收

无头 Edge（CDP）实际在浏览器里点过：K70 835×360 框、四主导航、角色配装子页签、整备 hub → 装备、档案 → 智库输入（含重新渲染后保持焦点）、首通看下一手手动选招（停住 700ms 不自动走）→ 重击预警 → 完美格挡 → 准备大招 → 4 格破绽打散 → 24 伤害 → 确认战果 → 再战「跳过演示」→ 省心自动打通 → 不拆招实吃 125 伤害。**47/47 通过，0 runtime error，0 WXML warning，0 HTTP 4xx/5xx**。QA 脚本、结果和 12 张截图在仓库 `_desktop-preview-qa/`。

这是电脑端预览，不会连接微信账号，也不是微信真机兼容性验收；真机行为仍以微信小程序为准。
