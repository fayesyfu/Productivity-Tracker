# Productivity Tracker - 部署指南

## 📱 应用概述

一周 63 小时的生产力追踪器，支持：
- **Daily Tracker** — 记录每天在各 category 上投入的时间
- **Weekly Tracker** — 查看本周各 category 的目标达成率（得分制）
- **趋势图表** — Daily / Weekly / Quarterly 折线图
- **配额管理** — 随时修改各 category 的目标时间

默认配额：
| Category | 每周目标 | 每日目标 |
|----------|---------|---------|
| Personal Growth | 14h | 2h |
| Professional | 35h | 5h |
| Social Relationships | 10h | ~1.4h |
| Wellness | 4h | ~0.6h |
| **合计** | **63h** | **9h** |

---

## 🖥️ Mac 本地部署

### 方法 1：直接双击打开（最简单）
```bash
# 直接在浏览器中打开
open ~/WorkBuddy/20260330170334/productivity-tracker/index.html
```
> ⚠️ 直接用 file:// 打开时，Service Worker 不会生效（无离线缓存），但功能完全正常。

### 方法 2：本地服务器（推荐，支持 PWA 离线）
```bash
cd ~/WorkBuddy/20260330170334/productivity-tracker
python3 -m http.server 8580
```
然后打开浏览器访问 `http://localhost:8580`

### 方法 3：安装为桌面应用
1. 用 Chrome 访问 `http://localhost:8580`
2. 点击地址栏右侧的 **安装** 图标（⬇️ 或 ➕）
3. 点击 "安装"
4. 应用会出现在 Launchpad / Applications 中，像原生 app 一样运行

---

## 📱 iPhone 部署

### 方法 1：局域网访问（Mac 和 iPhone 在同一 WiFi 下）

1. 在 Mac 上启动服务器：
```bash
cd ~/WorkBuddy/20260330170334/productivity-tracker
python3 -m http.server 8580
```

2. 查看 Mac 的局域网 IP：
```bash
ipconfig getifaddr en0
```
（比如得到 `192.168.1.100`）

3. 在 iPhone Safari 中打开：
```
http://192.168.1.100:8580
```

4. 点击 Safari 底部的 **分享按钮** (⬆️)
5. 选择 **"添加到主屏幕"**
6. 命名为 "Productivity" 并确认

> 添加到主屏幕后，它会像一个独立 app 运行，全屏无地址栏。

### 方法 2：iCloud 同步（无需服务器）

1. 把 `productivity-tracker` 文件夹复制到 iCloud Drive
2. 在 iPhone 的 "文件" App 中找到 `index.html`
3. 用 Safari 打开

### 方法 3：长期使用（推荐）

为了在 iPhone 上随时使用，建议用 [Serveo](https://serveo.net) 或 [ngrok](https://ngrok.com) 做内网穿透：
```bash
# 用 ssh 隧道（免费，无需安装）
ssh -R 80:localhost:8580 serveo.net
```
这会给你一个公网 URL，iPhone 任何网络下都能访问。

---

## 💾 数据说明

- 所有数据存储在 **浏览器 localStorage** 中
- Mac 和 iPhone 的数据是**独立的**
- 可以通过 **Settings > Export Data** 导出 JSON 备份
- 可以通过 **Settings > Import Data** 在设备间同步数据

### 数据迁移流程
1. 在 Mac 上打开 Settings → 点击 **Export Data**
2. 会下载一个 JSON 文件
3. 通过 AirDrop / iCloud 传到 iPhone
4. 在 iPhone 上打开 Settings → 点击 **Import Data**

---

## 🔧 自定义

### 修改 Category
编辑 `app.js` 中 `DEFAULT_QUOTAS` 对象即可添加/删除/重命名 category。

### 修改配额
直接在应用内 **Settings** 页面修改，无需改代码。修改会立即生效。
