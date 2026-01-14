# Copyright (c) 2025 MiroMind
# MiroFlow Private Deployment - Web Demo Server

import asyncio
import json
import logging
import os
import sys
import threading
import uuid
from pathlib import Path
from typing import Optional

# Setup paths BEFORE any imports from miroflow
# This mimics how gradio-demo sets up its paths

# Set DEMO_MODE for simplified tool configuration and user-friendly prompts
os.environ["DEMO_MODE"] = "1"

project_root = Path(__file__).parent.parent.parent.resolve()
miroflow_agent_dir = project_root / "apps" / "miroflow-agent"
miroflow_agent_src = miroflow_agent_dir / "src"
miroflow_tools_src = project_root / "libs" / "miroflow-tools" / "src"

# Change to miroflow-agent directory so relative imports work
os.chdir(str(miroflow_agent_dir))

# Add to path
sys.path.insert(0, str(miroflow_agent_src))
sys.path.insert(0, str(miroflow_tools_src))
sys.path.insert(0, str(miroflow_agent_dir))

from dotenv import load_dotenv
from fastapi import FastAPI, Query, UploadFile, File
from fastapi.responses import HTMLResponse, StreamingResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from hydra import compose, initialize_config_dir
from omegaconf import DictConfig

from src.config.settings import expose_sub_agents_as_tools
from src.core.pipeline import execute_task_pipeline, create_pipeline_components

# Apply custom prompt patches (same as gradio-demo)
# This adds MiroThinker identity and user-friendly summarize prompt
# Note: Need to add web-demo dir to path since we changed cwd to miroflow-agent
sys.path.insert(0, str(Path(__file__).parent.resolve()))
from prompt_patch import apply_prompt_patch
apply_prompt_patch()
logger_temp = logging.getLogger(__name__)
logger_temp.info("Applied prompt patches for demo mode")

# Load environment variables
load_dotenv()

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format="[%(asctime)s][%(name)s][%(levelname)s] - %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S"
)
logger = logging.getLogger(__name__)

# Ensure correct MIME types for static files (fix for white screen issues)
import mimetypes
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("image/svg+xml", ".svg")

# Global Hydra initialization flag
_hydra_initialized = False

# Store original paths
WEB_DEMO_DIR = Path(__file__).parent.resolve()

# Cancel flags for tasks
_cancel_flags = {}
_cancel_lock = threading.Lock()


def _set_cancel_flag(task_id: str):
    """Set cancel flag for a task"""
    with _cancel_lock:
        _cancel_flags[task_id] = True


def _reset_cancel_flag(task_id: str):
    """Reset cancel flag for a task"""
    with _cancel_lock:
        _cancel_flags[task_id] = False


def _is_cancelled(task_id: str) -> bool:
    """Check if a task is cancelled"""
    with _cancel_lock:
        return _cancel_flags.get(task_id, False)


def _cleanup_cancel_flag(task_id: str):
    """Clean up cancel flag for a task"""
    with _cancel_lock:
        _cancel_flags.pop(task_id, None)


def load_miroflow_config(config_overrides: Optional[dict] = None) -> DictConfig:
    """
    Load the full MiroFlow configuration using Hydra.
    """
    global _hydra_initialized

    # Get the path to the miroflow agent config directory
    miroflow_config_dir = miroflow_agent_dir / "conf"
    print(f"[web-demo] Config dir: {miroflow_config_dir}")

    if not miroflow_config_dir.exists():
        raise FileNotFoundError(
            f"MiroFlow config directory not found: {miroflow_config_dir}"
        )

    # Initialize Hydra if not already done
    if not _hydra_initialized:
        try:
            initialize_config_dir(
                config_dir=str(miroflow_config_dir), version_base=None
            )
            _hydra_initialized = True
        except Exception as e:
            logger.warning(f"Hydra already initialized or error: {e}")

    # Compose configuration with environment variable overrides
    overrides = []

    # Add environment variable based overrides
    llm_provider = os.getenv("DEFAULT_LLM_PROVIDER", "private")
    agent_set = os.getenv("DEFAULT_AGENT_SET", "mirothinker_v1.5_private")
    base_url = os.getenv("BASE_URL", "http://197.68.33.214:9510/v1")
    model_name = os.getenv("DEFAULT_MODEL_NAME", "MiroThinker")
    print(f"[web-demo] LLM provider: {llm_provider}, Agent set: {agent_set}")

    # Map provider names to config files
    provider_config_map = {
        "anthropic": "claude-3-7",
        "openai": "gpt-5",
        "deepseek": "gpt-5",
        "qwen": "qwen-3",
        "private": "default",
    }
    
    llm_config = provider_config_map.get(llm_provider, "qwen-3")
    
    overrides.extend([
        f"llm={llm_config}",
        f"agent={agent_set}",
        "benchmark=gaia-validation",
        "+pricing=default",
    ])
    
    # Only override for standard providers, private uses yaml config
    if llm_provider in ("anthropic", "openai", "qwen", "deepseek"):
        overrides.extend([
            f"llm.provider={llm_provider}",
            f"llm.model_name={model_name}",
            f"llm.base_url={base_url}",
        ])

    try:
        cfg = compose(config_name="config", overrides=overrides)
        return cfg
    except Exception as e:
        logger.error(f"Failed to compose Hydra config: {e}")
        raise


# FastAPI app
app = FastAPI(title="MiroFlow DeepResearch - Private")

# Static files - Serve assets from Vue build output
# Assuming npm run build has been run and output is in frontend/dist
DIST_DIR = WEB_DEMO_DIR / "frontend" / "dist"
ASSETS_DIR = DIST_DIR / "assets"

# Mount /assets to serve JS/CSS/Images
if ASSETS_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(ASSETS_DIR)), name="assets")
else:
    logger.warning(f"Assets directory not found at {ASSETS_DIR}. Did you run 'npm run build'?")

# Upload directory for images and documents
UPLOAD_DIR = WEB_DEMO_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

# Expose uploads as static files so VL servers can access them via HTTP
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

# Server host for constructing upload URLs (hardcoded for private deployment)
SERVER_HOST = os.environ.get("SERVER_HOST", "http://158.58.171.38:8000")

# Pre-load config and components at startup
print("[web-demo] Loading configuration and initializing components...")
cfg = load_miroflow_config(None)
main_agent_tool_manager, sub_agent_tool_managers, output_formatter = create_pipeline_components(cfg)
tool_definitions = asyncio.run(main_agent_tool_manager.get_all_tool_definitions())
if cfg.agent.sub_agents:
    tool_definitions += expose_sub_agents_as_tools(cfg.agent.sub_agents)
print(f"[web-demo] Loaded {len(tool_definitions)} tool definitions")

# Track active tasks for cancellation
_active_tasks = {}


@app.get("/", response_class=HTMLResponse)
async def index():
    """Serve the main HTML page from Vue build"""
    html_path = DIST_DIR / "index.html"
    if not html_path.exists():
        # Fallback for development debugging if build needed
        return HTMLResponse(
            content="""
            <html>
                <body style="font-family: sans-serif; text-align: center; padding-top: 50px;">
                    <h1>MiroFlow Web Demo</h1>
                    <p>Frontend build not found.</p>
                    <p>Please run <code>cd frontend && npm install && npm run build</code> first.</p>
                </body>
            </html>
            """,
            status_code=404
        )
    return HTMLResponse(content=html_path.read_text(encoding="utf-8"))


@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...)):
    """Upload image or document file for Vision tools"""
    # Validate file type
    allowed_extensions = {".pdf", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".doc", ".docx"}
    file_ext = Path(file.filename).suffix.lower()
    
    if file_ext not in allowed_extensions:
        return JSONResponse(
            status_code=400,
            content={"error": f"不支持的文件类型: {file_ext}。支持: {', '.join(allowed_extensions)}"}
        )
    
    # Generate unique filename
    unique_name = f"{uuid.uuid4().hex}{file_ext}"
    file_path = UPLOAD_DIR / unique_name
    
    # Save file
    try:
        content = await file.read()
        file_path.write_bytes(content)
        logger.info(f"Uploaded file: {file.filename} -> {file_path}")
        
        # Construct HTTP URL for the uploaded file
        # SERVER_HOST should be set to e.g. "http://158.58.171.38:8000"
        if SERVER_HOST:
            file_url = f"{SERVER_HOST}/uploads/{unique_name}"
        else:
            file_url = f"/uploads/{unique_name}"  # Relative URL as fallback
        
        return {
            "success": True,
            "filename": file.filename,
            "path": str(file_path),
            "url": file_url,  # HTTP URL for VL servers
            "size": len(content),
            "type": file_ext
        }
    except Exception as e:
        logger.error(f"Upload failed: {e}")
        return JSONResponse(
            status_code=500,
            content={"error": f"上传失败: {str(e)}"}
        )


@app.get("/api/stream")
async def stream_query(
    query: str = Query(..., description="User query"),
    task_id: str = Query(default=None)
):
    """SSE endpoint for streaming agent responses"""
    
    if task_id is None:
        task_id = str(uuid.uuid4())
    
    _reset_cancel_flag(task_id)
    
    async def event_generator():
        stream_queue = asyncio.Queue()
        
        async def run_pipeline():
            try:
                await execute_task_pipeline(
                    cfg=cfg,
                    task_id=task_id,
                    task_description=query,
                    task_file_name=None,
                    main_agent_tool_manager=main_agent_tool_manager,
                    sub_agent_tool_managers=sub_agent_tool_managers,
                    output_formatter=output_formatter,
                    stream_queue=stream_queue,
                    tool_definitions=tool_definitions,
                )
            except asyncio.CancelledError:
                logger.info(f"Task {task_id} was cancelled")
                await stream_queue.put({
                    "event": "cancelled",
                    "data": {"message": "Task was stopped by user"}
                })
            except Exception as e:
                logger.error(f"Pipeline error: {e}", exc_info=True)
                await stream_queue.put({
                    "event": "error",
                    "data": {"error": str(e)}
                })
            finally:
                await stream_queue.put(None)
                _cleanup_cancel_flag(task_id)
        
        # Start pipeline in background
        task = asyncio.create_task(run_pipeline())
        _active_tasks[task_id] = task
        
        try:
            while True:
                # Check cancel flag
                if _is_cancelled(task_id):
                    task.cancel()
                    yield f"event: done\ndata: {{\"cancelled\": true}}\n\n"
                    break
                
                try:
                    message = await asyncio.wait_for(stream_queue.get(), timeout=1.0)
                    if message is None:
                        yield f"event: done\ndata: {{}}\n\n"
                        break
                    
                    if isinstance(message, dict) and "event" in message and "data" in message:
                        event_type = message["event"]
                        data_content = json.dumps(message["data"], ensure_ascii=False)
                        yield f"event: {event_type}\ndata: {data_content}\n\n"
                    else:
                        # Fallback for unstructured messages
                        data = json.dumps(message, ensure_ascii=False)
                        yield f"data: {data}\n\n"
                    
                except asyncio.TimeoutError:
                    # Continue loop, check cancel flag
                    continue
        finally:
            _active_tasks.pop(task_id, None)
            if not task.done():
                task.cancel()
                try:
                    await task
                except asyncio.CancelledError:
                    pass
    
    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
    )


@app.post("/api/stop")
async def stop_task(task_id: str = Query(..., description="Task ID to stop")):
    """Stop a running task"""
    _set_cancel_flag(task_id)
    
    # Also try to cancel the task directly if it exists
    task = _active_tasks.get(task_id)
    if task and not task.done():
        task.cancel()
    
    logger.info(f"Stop requested for task: {task_id}")
    return {"status": "ok", "task_id": task_id, "message": "Stop signal sent"}


@app.get("/api/health")
async def health_check():
    """Health check endpoint"""
    return {"status": "ok", "service": "miroflow-web-demo"}


if __name__ == "__main__":
    import uvicorn
    
    host = os.getenv("HOST", "localhost")
    port = int(os.getenv("PORT", "8000"))
    
    print(f"[web-demo] Starting MiroFlow Web Demo at http://{host}:{port}")
    print("[web-demo] Press Ctrl+C to stop")
    
    uvicorn.run(app, host=host, port=port)

