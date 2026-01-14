# MiroFlow Web Demo - Private Deployment

轻量级 Web 前端，替代 Gradio Demo，用于私有化部署。

## 特点

- ✅ **零依赖前端**：纯 HTML + CSS + Vanilla JS
- ✅ **SSE 流式响应**：实时显示 Agent 思考过程
- ✅ **可折叠思考过程**：不干扰最终答案查看
- ✅ **内网友好**：无需外网依赖

## 快速开始

### 1. 安装依赖

```bash
cd apps/web-demo
pip install fastapi uvicorn
```

### 2. 设置环境变量

```bash
export DEFAULT_LLM_PROVIDER=private
export DEFAULT_AGENT_SET=mirothinker_v1.5_private
export BASE_URL=http://197.68.33.214:9510/v1
```

### 3. 启动服务

```bash
python server.py
```

### 4. 访问

打开浏览器访问：`http://localhost:8000`

## 文件结构

```
web-demo/
├── index.html       # 主页面
├── server.py        # FastAPI 服务器
├── static/
│   └── style.css    # 样式文件
├── pyproject.toml   # 依赖配置
└── README.md        # 本文件
```

## API 接口

### `GET /`

返回主页面

### `GET /api/stream?query=xxx&task_id=xxx`

SSE 流式接口，返回 Agent 执行事件

### `GET /api/health`

健康检查

## 与 Gradio Demo 的区别

| 特性 | Gradio Demo | Web Demo |
|------|-------------|----------|
| 依赖 | 需要 Gradio 库 | 零前端依赖 |
| 渲染 | Gradio 组件 | 原生 HTML |
| 可靠性 | 有流式更新问题 | SSE 直连更可靠 |
| 定制性 | 受限于 Gradio | 完全可定制 |
