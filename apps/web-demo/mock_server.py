# Copyright (c) 2025 MiroMind
# Mock Server for Frontend UI Testing

import asyncio
import json
import logging
import uuid
import os
from fastapi import FastAPI, Query
from fastapi.responses import StreamingResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="MiroFlow Mock Server")

# Allow CORS for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Static files - Serve assets from Vue build output
WEB_DEMO_DIR = Path(__file__).parent.resolve()
DIST_DIR = WEB_DEMO_DIR / "frontend" / "dist"
ASSETS_DIR = DIST_DIR / "assets"
UPLOAD_DIR = WEB_DEMO_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

if ASSETS_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(ASSETS_DIR)), name="assets")
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

@app.get("/", response_class=HTMLResponse)
async def index():
    html_path = DIST_DIR / "index.html"
    if html_path.exists():
        return HTMLResponse(content=html_path.read_text(encoding="utf-8"))
    return "Frontend not built. Run 'npm run build' in frontend directory."

# @app.post("/api/upload")
# async def upload_file(file: UploadFile = File(...)):
#     unique_name = f"{uuid.uuid4().hex}_{file.filename}"
#     file_path = UPLOAD_DIR / unique_name
#     content = await file.read()
#     file_path.write_bytes(content)
#     return {
#         "success": True,
#         "filename": file.filename,
#         "path": str(file_path),
#         "url": f"/uploads/{unique_name}",
#         "size": len(content),
#     }

@app.post("/api/stop")
async def stop_task(task_id: str = Query(...)):
    return {"status": "ok", "message": "Mock stop signal received"}

@app.get("/api/stream")
async def stream_query(query: str = Query(...), task_id: str = Query(default=None)):
    task_id = task_id or str(uuid.uuid4())
    
    async def event_generator():
        # 1. Initial Message
        yield f"event: task_id\ndata: {{\"task_id\": \"{task_id}\"}}\n\n"
        await asyncio.sleep(0.5)
        
        msg_payload = {"message_id": "msg-1", "delta": {"content": "Hello! I am the **Mock Server**. I will demonstrate all UI features for you.\n\n"}}
        yield f"event: message\ndata: {json.dumps(msg_payload)}\n\n"
        await asyncio.sleep(0.5)

        # 2. Deep Think (Thinking Process)
        # Start "show_text" tool
        think_id = f"call-{uuid.uuid4().hex[:8]}"
        yield f"event: tool_call\ndata: {json.dumps({'tool_call_id': think_id, 'tool_name': 'show_text', 'delta_input': {'text': '<think>'}})}\n\n"
        
        thoughts = "I need to access the bank knowledge base... querying rules... analyzing data..."
        for char in thoughts:
            yield f"event: tool_call\ndata: {json.dumps({'tool_call_id': think_id, 'tool_name': 'show_text', 'delta_input': {'text': char}})}\n\n"
            await asyncio.sleep(0.05)
            
        yield f"event: tool_call\ndata: {json.dumps({'tool_call_id': think_id, 'tool_name': 'show_text', 'delta_input': {'text': '</think>'}})}\n\n"
        await asyncio.sleep(0.5)

        # 3. Message from thinking conclusion (Frontend splits </think> to message)
        msg_payload = {"message_id": "msg-1", "delta": {"content": "I have finished thinking. Now I will search the knowledge base.\n\n"}}
        yield f"event: message\ndata: {json.dumps(msg_payload)}\n\n"
        await asyncio.sleep(1)

        # 4. RAG Tool Call
        rag_id = f"call-{uuid.uuid4().hex[:8]}"
        yield f"event: tool_call\ndata: {json.dumps({'tool_call_id': rag_id, 'tool_name': 'search_knowledge_base', 'tool_input': {'query': query, 'retrieval_mode': 'hybrid'}})}\n\n"
        await asyncio.sleep(1.5) # Simulate network lag
        
        # RAG Result
        rag_result = "**Found 3 documents:**\n1. *Password Policy v2.0*\n2. *Security Handbook*\n3. *Login FAQ*"
        yield f"event: tool_result\ndata: {json.dumps({'tool_name': 'search_knowledge_base', 'result': rag_result})}\n\n"
        await asyncio.sleep(1)

        # 5. Code Interpreter Tool Call
        code_id = f"call-{uuid.uuid4().hex[:8]}"
        code_input = "print('Calculating risk score...')\nimport time\ntime.sleep(1)\nprint('Risk Level: LOW')"
        yield f"event: tool_call\ndata: {json.dumps({'tool_call_id': code_id, 'tool_name': 'python_interpreter', 'tool_input': {'code': code_input}})}\n\n"
        await asyncio.sleep(2) # Simulate execution
        
        # Code Result
        code_result = "Calculating risk score...\nRisk Level: LOW"
        yield f"event: tool_result\ndata: {json.dumps({'tool_name': 'python_interpreter', 'result': code_result})}\n\n"
        await asyncio.sleep(1)

        # 6. Final Answer
        final_text = "Analysis complete. Based on the **RAG results** and **Code Execution**, your request is approved. \n\nIs there anything else I can help with?"
        for word in final_text.split(" "):
            msg_payload = {"message_id": "msg-1", "delta": {"content": word + " "}}
            yield f"event: message\ndata: {json.dumps(msg_payload)}\n\n"
            await asyncio.sleep(0.1)

        # 7. Done
        yield "event: done\ndata: {}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
