#!/usr/bin/env python3
"""
MiroThinker Tool Execution Test Script

这是一个独立的测试文件，用于测试MiroThinker项目中的工具执行功能。
通过execute_tool_call函数执行各种类型的工具，包括Python代码执行、网络搜索、网页抓取等。
"""

import asyncio
import os
import sys
from pathlib import Path

# 添加项目路径
project_root = Path(__file__).parent
sys.path.insert(0, str(project_root / "libs/miroflow-tools/src"))
sys.path.insert(0, str(project_root / "apps/miroflow-agent/src"))

from miroflow_tools.manager import ToolManager
from mcp import StdioServerParameters
from src.config.settings import create_mcp_server_parameters  # 修正导入路径
from omegaconf import OmegaConf, DictConfig


async def test_tool_execution():
    """测试工具执行功能"""
    
    print("开始测试MiroThinker工具执行...")
    
    # 创建模拟配置
    cfg_dict = {
        'agent': {
            'main_agent': {
                'tools': [
                    'tool-python',  # Python代码执行工具
                    'tool-google-search',  # 搜索工具
                    'tool-reader',  # 阅读器工具
                    'tool-transcribe',  # 转录工具
                    'tool-vqa',  # 视觉问答工具
                ],
                'max_turns': 20
            }
        }
    }
    cfg = OmegaConf.create(cfg_dict)
    
    # 创建服务器参数
    try:
        server_configs, tool_blacklist = create_mcp_server_parameters(cfg, cfg.agent.main_agent)
        
        # 初始化ToolManager
        tool_manager = ToolManager(server_configs, tool_blacklist=tool_blacklist)
        
        print("\n=== 工具定义列表 ===")
        # 获取所有工具定义
        tool_definitions = await tool_manager.get_all_tool_definitions()
        for server_def in tool_definitions:
            print(f"\n服务器: {server_def['name']}")
            for tool in server_def['tools']:
                print(f"  - {tool['name']}: {tool['description'][:100]}...")
        
        print("\n=== 执行工具测试 ===")
        
        # 测试Python工具 - 创建沙箱
        print("\n1. 测试Python工具 - 创建沙箱:")
        sandbox_result = await tool_manager.execute_tool_call(
            server_name="tool-python",
            tool_name="create_sandbox",
            arguments={"timeout": 600}
        )
        
        if 'result' in sandbox_result and 'sandbox_id:' in sandbox_result['result']:
            sandbox_id = sandbox_result['result'].split('sandbox_id:')[-1].strip()
            print(f"   沙箱创建成功，ID: {sandbox_id}")
            
            # 测试Python工具 - 执行简单代码
            print("\n2. 测试Python工具 - 执行简单代码:")
            code_result = await tool_manager.execute_tool_call(
                server_name="tool-python",
                tool_name="run_python_code",
                arguments={
                    "code_block": "import datetime; print(f'当前时间: {datetime.datetime.now()}')",
                    "sandbox_id": sandbox_id
                }
            )
            print(f"   代码执行结果: {code_result}")
            
            # 测试Python工具 - 执行数学运算
            print("\n3. 测试Python工具 - 执行数学运算:")
            math_result = await tool_manager.execute_tool_call(
                server_name="tool-python",
                tool_name="run_python_code",
                arguments={
                    "code_block": "import numpy as np; arr = np.array([1, 2, 3, 4, 5]); print(f'数组均值: {np.mean(arr)}')",
                    "sandbox_id": sandbox_id
                }
            )
            print(f"   数学运算结果: {math_result}")
        else:
            print(f"   沙箱创建失败: {sandbox_result}")
        
        # 如果有搜索工具，尝试搜索
        search_servers = [s for s in tool_definitions if any(t['name'] in ['google_search', 'bing_search', 'sogou_search'] for t in s['tools'])]
        if search_servers:
            search_server_name = search_servers[0]['name']
            print(f"\n4. 测试搜索工具 ({search_server_name}):")
            search_result = await tool_manager.execute_tool_call(
                server_name=search_server_name,
                tool_name="google_search",  # 根据实际情况可能需要更改工具名
                arguments={"query": "MiroThinker 人工智能项目", "num_results": 3}
            )
            print(f"   搜索结果: {search_result}")
        
        # 如果有reader工具，尝试抓取网页
        reader_servers = [s for s in tool_definitions if any(t['name'] in ['scrape_website', 'read_website'] for t in s['tools'])]
        if reader_servers:
            reader_server_name = reader_servers[0]['name']
            print(f"\n5. 测试网页抓取工具 ({reader_server_name}):")
            scrape_result = await tool_manager.execute_tool_call(
                server_name=reader_server_name,
                tool_name="scrape_website",  # 根据实际情况可能需要更改工具名
                arguments={"url": "https://www.baidu.com"}
            )
            print(f"   抓取结果: {scrape_result}")
        
        print("\n=== 工具执行测试完成 ===")
        
    except Exception as e:
        print(f"测试过程中出现错误: {e}")
        import traceback
        traceback.print_exc()


async def test_specific_tool(server_name: str, tool_name: str, arguments: dict):
    """测试特定工具的执行"""
    
    print(f"\n正在测试工具: {server_name}.{tool_name}")
    print(f"参数: {arguments}")
    
    # 创建基本配置
    cfg_dict = {
        'agent': {
            'main_agent': {
                'tools': [server_name],
                'max_turns': 20
            }
        }
    }
    cfg = OmegaConf.create(cfg_dict)
    
    try:
        server_configs, tool_blacklist = create_mcp_server_parameters(cfg, cfg.agent.main_agent)
        tool_manager = ToolManager(server_configs, tool_blacklist=tool_blacklist)
        
        result = await tool_manager.execute_tool_call(
            server_name=server_name,
            tool_name=tool_name,
            arguments=arguments
        )
        
        print(f"工具执行结果: {result}")
        return result
        
    except Exception as e:
        print(f"执行工具时出错: {e}")
        import traceback
        traceback.print_exc()
        return {"error": str(e)}


def print_environment_requirements():
    """打印环境要求"""
    print("=== 环境要求 ===")
    print("请确保设置了以下环境变量:")
    print("- E2B_API_KEY: E2B沙箱API密钥 (用于tool-python)")
    print("- SERPER_API_KEY: Serper搜索API密钥 (用于tool-google-search)")
    print("- JINA_API_KEY: Jina API密钥 (用于网页抓取)")
    print("- OPENAI_API_KEY: OpenAI API密钥 (如果使用OpenAI相关工具)")
    print("- ANTHROPIC_API_KEY: Anthropic API密钥 (如果使用Claude相关工具)")
    print("\n如果没有这些API密钥，某些工具测试将会失败。")


def main():
    """主函数"""
    print("MiroThinker 工具执行测试程序")
    print("=" * 50)
    
    print_environment_requirements()
    
    # 检查是否提供了命令行参数来指定特定工具测试
    if len(sys.argv) >= 4:
        server_name = sys.argv[1]
        tool_name = sys.argv[2]
        try:
            # 解析参数，假设是简单的键值对格式
            args_str = " ".join(sys.argv[3:])
            # 简单的参数解析，实际应用中可能需要更复杂的解析
            import json
            arguments = json.loads(args_str)
        except:
            print("参数解析失败，请使用JSON格式传递参数，例如: {\"query\": \"test\"}")
            return
            
        asyncio.run(test_specific_tool(server_name, tool_name, arguments))
    else:
        print("\n运行完整测试套件...")
        asyncio.run(test_tool_execution())


if __name__ == "__main__":
    main()