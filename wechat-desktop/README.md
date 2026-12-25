# 电脑端同步预览

不扫码，直接在浏览器里点。

- 公开地址：https://jrn-123-qaz.github.io/blue-star-life-sim-play/wechat-desktop/
- 本地：双击 `index.html`；或 `python -m http.server 8000` 后打开本目录。
- 版本：和微信小程序同一份 `v0.36.0-miniprogram-stamina-skeleton` 源。

## 这是什么

不是重画一份网页，也不是假截图。这里把小程序的这一页原封不动搬进浏览器：

- `miniprogram/pages/index/index.wxml` → `wxml-ast.js`（只带这页实际用到的 `wx:if/elif/else`、`wx:for`、`{{}}`）；
- `miniprogram/pages/index/index.wxss` + `app.wxss` → `mini-styles.css`；
- `miniprogram/data/*.js` + `utils/domain.js` + `pages/index/index.js` → `mini-bundle.js`。

`preview.js` 只补了微信运行壳：`wx.getWindowInfo / onWindowResize / showToast`、`this.setData`、点击/输入事件代理。导航、能量条、外勤目标、省心自动、首通/再战、输入搜索和数值仍是同一套状态机和同一份视图。

## 两个尺寸与操作

- 默认 `K70 835×360`：与用户真机读数相同（顶栏 81、安全区 37/12/8、胶囊预留 107）。
- `844×390`：官方开发者工具默认窗口。
- 点 `重开一档` 或刷新：回到新档（状态只在内存里，和微信预览一样）。
- 用鼠标点页面里的页签 / 按钮；智库搜索框可以输入。
- 战斗默认**手动**：平时只有一个 **普攻**，每下攒 1 格能量；满 3 格才多出 **放大招！**（2.5 倍，可打断对手正在准备的大招）。对手满能量会亮红字，用 3 格大招能打断；不打断就会吃它的大招。没有格挡、破绽、重击或下一手预告。
- 血条**是多少就是多少**：没有入场缩放、没有宽度过渡；受击只闪底色，不再整块面板横移或抖动。扣血那一拍，数字和条宽一起直接到位。
- 顶栏资源条显示 **体力 ∞**：开发期 `STAMINA_UNLIMITED_DEV=true`，开战/扫荡不真扣，`state.stamina` 保持 30；把开关关掉才按「每局/每次扫荡 1 点」扣，不足会拒绝开局/扫荡。还没有自动恢复或购买。
- 角色第三页签是 **外勤目标**：通关、拿到装备、强化、放大招和其他小目标达成后，点一下领奖；奖励有星筹、淬光晶屑、残晶、扩增级装备和协合级装备，不再全是星筹。旧职阶页签已下架。
- 敌人血量按简化后的战斗重新校准：旧版「前两阶六件扩增装」基准 N01–N09 稳定、N10 约七成；前三关正常掉三件装打 N04 约六成，不再被旧数值墙卡死。
- 回合条里可点**省心自动**（默认关）；开着才会替你出招。首通仍不能跳过；再战的「跳过演示」在回合条里，点了会用自动策略快进完整场。

## 重新同步

小程序页面、WXSS、`domain.js` 或数据一变，重跑：

```powershell
node tools/build-wechat-desktop-preview.mjs
```

生成物是 `wxml-ast.js`、`mini-styles.css`、`mini-bundle.js`，不要手改。若新增了这页 WXML 没用的指令（例如 `wx:for-item`、`wx:model`），要在 `preview.js` 的渲染器里补。

## 验收

无头 Edge（CDP）实际在浏览器里点过：K70 835×360 框、四主导航、角色第三页签为外勤目标、整备 hub → 装备、档案 → 智库输入（含重新渲染后保持焦点）、顶栏「体力 ∞」与 30 点初始状态、顶栏 835 不溢出、开始 N01 后体力仍 30 → N01 首通不能跳过 → 第 1 回合等 700ms 不动 → 普攻两次 → 第 3 回合红字预警时出现**放大招！**按钮 → 打断打出 40 → 确认战果 → 在外勤目标点「初战告捷」领 80 星筹、点「第一件装备」领淬光晶屑 ×2 → 再战「跳过演示」→ 刷新后省心自动默认关 → 点开省心自动会自己普攻、攒满能量放大招并打完 → 不按大招打断，就实打实挨对手大招 125 伤害。还实测血条 `animationName=none / transitionDuration=0s / transform=none`。**49/49 通过，0 runtime error，0 WXML warning，0 HTTP 4xx/5xx**。QA 脚本、结果、9 张截图在仓库 `_desktop-preview-qa/`。

这是电脑端预览，不会连接微信账号，也不是微信真机兼容性验收；真机行为仍以微信小程序为准。
