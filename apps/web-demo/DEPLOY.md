# MiroFlow Web Demo 私有化部署指南

本指南将帮助您在私有化环境中部署 MiroFlow Web Demo。

## 目录结构

部署主要涉及 `apps/web-demo` 目录：

```
apps/web-demo/
├── frontend/          # 前端 Vue 项目
│   ├── dist/          # (构建后生成) 前端静态资源
│   └── ...
├── server.py          # 后端 FastAPI 服务
├── requirements.txt   # 后端依赖 (如果在 web-demo 目录下有的话，否则参考 agent 依赖)
└── DEPLOY.md          # 本文档
```

## 步骤 1: 环境准备

### 1.1 Python 环境

确保已安装 Python 3.10+，并安装了 MiroFlow Agent 所需的依赖。
通常您需要在根目录 (`miro-flow/MiroThinker`) 下安装依赖，或者使用现有的虚拟环境。

如果 `web-demo` 需要独立依赖，请参考项目根目录的 `pyproject.toml` 或 `requirements.txt`。

### 1.2 Node.js 环境

确保已安装 Node.js 18+ 和 npm。

## 步骤 2: 构建前端

在启动服务之前，需要先编译前端代码。

1. 进入前端目录：

   ```bash
   cd apps/web-demo/frontend
   ```

2. 安装依赖：

   ```bash
   npm install
   ```

3. 构建项目：

   ```bash
   npm run build
   ```

   构建成功后，会在 `frontend/dist` 目录下生成 `index.html` 和 `assets` 文件夹。
   **注意**：`server.py` 已经配置为自动读取此目录下的文件，无需手动移动。

## 3. 启动后端服务

回到 `apps/web-demo` 目录并启动 `server.py`。

```bash
cd apps/web-demo
python server.py
```

### 环境变量配置

您可以通过环境变量配置服务：

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `HOST` | `0.0.0.0` | 监听地址 |
| `PORT` | `8000` | 监听端口 |
| `SERVER_HOST` | `http://158.58.171.38:8000` | 用于文件上传返回的 URL 前缀，请修改为实际部署 IP |
| `DEFAULT_LLM_PROVIDER` | `private` | LLM 提供商 |
| `DEFAULT_AGENT_SET` | `mirothinker_v1.5_private` | Agent 配置集 |

例如：

```bash
export HOST=0.0.0.0
export PORT=8080
export SERVER_HOST=http://192.168.1.100:8080
python server.py
```

## 4. 验证部署

访问 `http://<您的IP>:<PORT>` (例如 <http://localhost:8000)，您应该能看到全新的> MiroFlow 界面。

- **新建对话**：点击右上角 ➕
- **历史记录**：点击右上角 📜
- **设置**：点击右上角 ⚙️

## 故障排查

- **前端页面显示 "Frontend build not found"**:
  说明您忘记运行 `npm run build`，或者构建失败。请重新执行步骤 2。

- **无法连接到后端 (API Error)**:
  检查 F12 开发者工具网络面板。
  如果 API 请求 (如 `/api/stream`) 404，请确认 `server.py` 是否正确启动。
  如果上传文件返回 URL 无法访问，请检查 `SERVER_HOST` 环境变量是否配置正确。

- **sse 连接断开**:
  确保中间件 (如 Nginx) 支持长连接和 SSE (Server-Sent Events)，不要缓冲响应。
