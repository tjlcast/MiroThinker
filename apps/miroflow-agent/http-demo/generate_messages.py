#!/usr/bin/env python3
"""
generate_messages.py

解析指定的 cg-manager.json（或任意包含 messages 列表的 JSON 文件），
按 messages 中的顺序创建文件（命名格式：序号_{role}.md），
文件内容为对应消息的 content 字段。

用法:
  python generate_messages.py path/to/cg-manager.json [-o output_dir]

如果找不到 messages，脚本会尝试在 JSON 中递归搜索第一个看起来像 messages 的列表。
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional


def sanitize_role(role: str) -> str:
    """把 role 中不安全字符替换为下划线，长度限制避免过长文件名"""
    if not isinstance(role, str) or role == "":
        return "unknown"
    s = re.sub(r"[^0-9A-Za-z._-]+", "_", role)
    return s[:64]


def looks_like_messages_list(obj: Any) -> bool:
    """判断 obj 是否像 messages 列表：列表且元素为 dict、并包含 role/content 等字段之一"""
    if not isinstance(obj, list) or len(obj) == 0:
        return False
    count_dict = sum(1 for e in obj if isinstance(e, dict))
    if count_dict == 0:
        return False
    # 在 dict 中查找 role/content/author 等字段
    useful = 0
    for e in obj:
        if not isinstance(e, dict):
            continue
        keys = set(e.keys())
        if keys & {"role", "content", "author", "message"}:
            useful += 1
    return useful >= max(1, len(obj) // 3)


def find_messages(obj: Any) -> Optional[List[Dict[str, Any]]]:
    """在 JSON 对象中查找 messages 列表，优先级：直接 messages -> input.messages -> 递归搜索"""
    if isinstance(obj, dict):
        # common locations
        for k in ("messages", "Messages", "dialog", "conversations"):
            if k in obj and looks_like_messages_list(obj[k]):
                return obj[k]
        # nested input
        if "input" in obj and isinstance(obj["input"], dict):
            if "messages" in obj["input"] and looks_like_messages_list(obj["input"]["messages"]):
                return obj["input"]["messages"]
        # fallback: try any value
        for v in obj.values():
            res = find_messages(v)
            if res:
                return res
    elif isinstance(obj, list):
        if looks_like_messages_list(obj):
            # type: ignore[return-value]
            return obj
        for item in obj:
            res = find_messages(item)
            if res:
                return res
    return None


def extract_content_field(message: Dict[str, Any]) -> str:
    # content 可能是字符串，也可能是 dict（比如有 parts 或 content 字段）
    if not isinstance(message, dict):
        return ""
    if "content" in message:
        c = message["content"]
        if isinstance(c, str):
            return c
        # 如果 content 是 dict，尝试常见位置
        if isinstance(c, dict):
            # 有时候 content: { "text": "..." } 或 {"parts":["..."]}
            if "text" in c and isinstance(c["text"], str):
                return c["text"]
            if "parts" in c and isinstance(c["parts"], list):
                return "\n".join(str(p) for p in c["parts"])
            # 最后退回到 json 序列化
            try:
                return json.dumps(c, ensure_ascii=False, indent=2)
            except Exception:
                return str(c)
    # 备选字段
    for key in ("message", "text", "body"):
        if key in message and isinstance(message[key], str):
            return message[key]
    # 无可用内容
    return ""


def main() -> None:
    parser = argparse.ArgumentParser(description="从 cg-manager.json 创建 messages 对应的 .md 文件")
    parser.add_argument("json_path", type=Path, help="要解析的 JSON 文件路径")
    parser.add_argument("-o", "--out", type=Path, default=None, help="输出目录（默认：JSON 文件所在目录）")
    args = parser.parse_args()

    json_path: Path = args.json_path
    if not json_path.exists():
        print(f"错误：找不到文件 {json_path}")
        raise SystemExit(2)

    try:
        raw = json_path.read_text(encoding="utf-8")
        data = json.loads(raw)
    except Exception as e:
        print(f"读取或解析 JSON 失败: {e}")
        raise

    messages = find_messages(data)
    # 如果顶层包含 output 字段且为非空字符串，则将其作为一条 assistant 消息追加到 messages 末尾
    try:
        top_output = data.get("output") if isinstance(data, dict) else None
    except Exception:
        top_output = None
    if isinstance(top_output, str) and top_output.strip():
        # 如果 messages 是 None，先创建一个新的列表
        if messages is None:
            messages = []
        # 追加一条 role=assistant 的消息
        try:
            messages.append({"role": "assistant", "content": eval(f'"{top_output}"')})
        except Exception:
            messages.append({"role": "assistant", "content": top_output})
    if not messages:
        print("未在 JSON 中找到 messages 列表。请确认文件格式。")
        raise SystemExit(3)

    out_dir = args.out or json_path.parent
    out_dir.mkdir(parents=True, exist_ok=True)

    created: List[Path] = []
    for idx, msg in enumerate(messages, start=1):
        role = msg.get("role") or msg.get("author") or msg.get("from") or "unknown"
        role_safe = sanitize_role(str(role))
        filename = f"{idx}_{role_safe}.md"
        fp = out_dir / filename
        content = extract_content_field(msg)
        # 若 content 为空，则写入 JSON 序列化的整个消息以便排查
        if content == "":
            try:
                content = json.dumps(msg, ensure_ascii=False, indent=2)
            except Exception:
                content = str(msg)
        fp.write_text(content, encoding="utf-8")
        created.append(fp)

    print(f"已为 {len(created)} 条消息生成文件，目录：{out_dir}")
    for p in created[:50]:
        print(" -", p.name)


if __name__ == "__main__":
    main()
