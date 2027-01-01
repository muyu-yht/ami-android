# 阿秘（Ami）· Android 私人 AI 秘书

阿秘是一款本地优先的 Android AI 秘书应用：今日、对话、日程、待办、文书、会议纪要、联系人、记忆中心与设置都在同一个手机端完成，业务数据保存在应用私有目录，无遥测；支持接入多家模型服务商，并由 WebView 界面与 Kotlin 原生桥接协作实现系统能力。

当前版本：**v1.12.0-mobile.1**（versionCode 20，包名 `com.yht.ami`）

## 主要功能

- **今日与对话**：今日概览、快速记录、流式对话；支持复制、引用、编辑重发、重新生成、删除单条等消息操作，可由对话受控创建日程、待办与记忆。
- **日程与待办**：列表 / 周 / 月视图、重复日程、日期快速选择、冲突提示、提醒与稍后提醒；待办截止时间、优先级、子任务与完成状态分组。
- **文书**：按文种 / 语气 / 篇幅起草，支持润色、精简、扩写、翻译与清空重来；「篇幅」含简短 / 适中 / 详细三档预设与「自定义」档，自定义目标字数为 **100–50000 字**。
- **会议纪要**：导入文档 / 图片 / 录音，生成会议纪要并提取行动项；会议记录本机上限 **100000 字**，超限时标红并阻止生成 / 保存，不再静默截断。
- **联系人、记忆中心与「问阿秘」**：结构化联系人、记忆分类与检索、跨资料问答。
- **系统能力**：本机 OCR 支持中文 / 英文 / 日文 / 韩文 / 天城文；系统提醒与桌面小组件、应用锁、PDF 导出、数据备份与恢复。
- **设置**：多服务商接入与模型分档、本机 OCR、通知与权限、目录快捷跳转等。

## 下载与安装

推荐直接下载 GitHub Releases 中 `v1.12.0-mobile.1` 的附件，或使用仓库内归档包：

- 文件：`成品/阿秘-Android-1.12.0-mobile.1-arm64-v8a-release.apk`
- 大小：16,329,668 字节（约 15.57 MiB）
- SHA-256：`58510d785fa2f1d7da82423583b435e79dda58a17d7fbbdf5e74c802ce469f60`
- 校验文件：`成品/阿秘-Android-1.12.0-mobile.1-arm64-v8a-release.apk.sha256`

安装说明：

- 适用系统：Android 8.0 及以上（minSdk 26，targetSdk 35）；APK 仅包含 `arm64-v8a`，适用于 2024 年后主流真机。
- 该 APK 使用正式签名；如手机此前安装的是调试签名版本，需要先卸载旧版再安装，避免签名不一致导致覆盖失败。
- 首次启动请按引导完成通知等权限授权；模型服务商与 API Key 由用户在应用内自行配置，仓库与安装包均不包含任何 Key。
- 校验示例（PowerShell）：`Get-FileHash .\阿秘-Android-1.12.0-mobile.1-arm64-v8a-release.apk -Algorithm SHA256`

## 目录结构

| 路径 | 说明 |
|---|---|
| `源码/android/app/src/main/` | Android 原生层：Kotlin 桥接、WebView 容器、OCR / 录音 / 导出 / 提醒 / 小组件等，以及构建后的 `assets/www` 静态资源 |
| `源码/android/web-src/` | 前端与共享业务源码：HTML / CSS / 原生 JS 视图、`backend/entry.js`、Node 兼容 shim 与 `build.js`（esbuild 打包） |
| `源码/android/build.gradle.kts` 等 | Gradle 工程配置（AGP 8.7.2、Kotlin 2.0.21、compileSdk 35） |
| `成品/` | v1.12.0-mobile.1 Release APK 与 SHA-256 侧车 |

公开仓库仅包含通用源码与 Release 安装包；测试与示例均为通用占位或合成数据。

## 构建

环境要求：JDK 17、Android SDK Platform 35 与 Build Tools 35、Gradle 8.11.x（或兼容的 Android Studio 版本）、Node.js 18 及以上（本版使用 Node.js 26 验证）。

1. 构建 Web 资源（仓库已包含与 v1.12.0 一致的构建产物 `app/src/main/assets/www`；修改 `web-src` 后需重新执行）：

```powershell
cd 源码/android/web-src
npm ci
node build.js
```

`build.js` 会生成 `js/backend.bundle.js` 并把页面、样式、脚本与资源复制到 `源码/android/app/src/main/assets/www`。

2. 构建 Android 安装包：

```powershell
cd 源码/android
gradle assembleDebug
```

调试包输出在 `源码/android/app/build/outputs/apk/debug/`，无需配置签名即可直接安装验证。

3. 构建正式签名 Release（可选）：

仓库不包含签名密钥。如需自行签名，请在仓库根目录创建 `签名/keystore.properties`（已被 `.gitignore` 忽略，切勿提交）：

```properties
storeFile=your-release.keystore
storePassword=你的存储库密码
keyAlias=你的别名
keyPassword=你的密钥密码
```

`app/build.gradle.kts` 会读取该配置；未配置时 Release 构建产物为未签名包。随后执行：

```powershell
cd 源码/android
gradle assembleRelease
```

产物位于 `源码/android/app/build/outputs/apk/release/`。

## 版本要点（v1.12.0-mobile.1）

- 【文书】自定义篇幅范围调整为 100–50000 字；空值、非整数、小数与越界值会标红并阻止生成，提示与占位符统一为「100–50000」。
- 生成文书时按 `max(2048, min(100000, round(目标字数 × 2)))` 计算输出 token 上限：100/200/400/800 → 2048，1500 → 3000，3000 → 6000，50000 → 100000。
- 若所选模型最大输出不足（如输出上限 64K / 65K 的模型收到 `max_tokens=100000`），会显示中文错误提示并恢复原成稿；此时请缩短篇幅或更换输出上限更高的模型。本版未实现自动分章续写。
- v1.11.0 的会议记录 100000 字上限、计数与超限阻止，以及文书自定义档、清空重来保留档位等能力保持不变。

## 隐私说明

- 仓库与 Release APK 不包含真实姓名、联系方式、住址、个人设备信息、真实使用经历或内测反馈记录，也不包含 API Key、聊天记录、个人配置、签名密钥或真实个人数据；测试使用通用占位或合成数据。
- 已对公开文件做独立隐私复核：源码 113 个文本文件、Release APK 443 个条目（扫描 167 个文本条目）均 **0 命中**；APK 签名证书为通用占位主体（`CN=Ami Mobile`）。
- 应用业务数据保存在本机应用私有目录；仅在用户主动发起对话 / 生成等操作时，才按要求把相关内容发送到用户自行配置的模型服务商。

## 验证与已知边界

- 自动化、全量自检与视觉核查基于 Android 15 模拟器（1080×2400，412×842 CSS px）；不同厂商系统、折叠屏、横屏与超大字号下的表现仍建议在真机复核。
- Release 冒烟覆盖全新安装、版本与能力位、会议记录 100000 字边界、文书自定义篇幅本地校验与清空保留，不包含真实模型生成；`max_tokens=100000` 的请求体由调试包配合本地 mock 抓包验证。
- 50000 字目标的实际成稿长度受所选模型输出上限、上下文窗口、生成时长与费用影响。
