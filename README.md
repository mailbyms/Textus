
<p align="center">
  <img src="src-tauri/icons/icon.png" alt="Textus" width="120" height="120" />
</p>

<h1 align="center">Textus</h1>

<p align="center">
  <strong>下一代 Markdown 编辑器</strong><br>
  下笔成章，AI 研墨
</p>

<p align="center">
  <a href="https://textus.md"><strong>官网</strong></a> ·
  <a href="https://github.com/CatVinci-Studio/Textus/releases/latest"><strong>下载</strong></a>
</p>

## 写作

所见即所得，使用 Markdown 快速排版。支持多种导出格式，包括 PDF、Word、HTML。

## 从源码编译

macOS、Windows、Linux 使用同一条命令。先安装 Node.js 22 或更高版本和 Rust（通过 rustup），以及各平台的构建工具：

- **macOS：** Xcode Command Line Tools（`xcode-select --install`）。
- **Windows：** Microsoft C++ Build Tools（“Desktop development with C++”工作负载）和 WebView2（Windows 10/11 已自带）。
- **Linux（Debian/Ubuntu）：** `sudo apt install libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev patchelf`。

```sh
npm install
npm run tauri build
```

安装包生成在 `src-tauri/target/release/bundle/`。开发时需要热重载，可用 `npm run tauri dev`。
