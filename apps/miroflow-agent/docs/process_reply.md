## 开启机器请求
[await execute_task_pipeline(](../../../apps/web-demo/server.py#L294)
    [await orchestrator.run_main_agent(](../../../apps/miroflow-agent/src/core/pipeline.py#L117)
[await asyncio.wait_for(stream_queue.get(), timeout=1.0)](../../../apps/web-demo/server.py#L334)
    这里在开启循环进行队列消费


## 发送机器人消息
[Orchestrator await self.answer_generator.handle_llm_call(](../../../apps/miroflow-agent/src/core/orchestrator.py#L828)
    [AnswerGenerator await self.llm_client.create_message(](../../../apps/miroflow-agent/src/core/answer_generator.py#L104)
        同时获取agent的keep_tool_result参数
    [BaseClient create_message(](../../../apps/miroflow-agent/src/llm/base_client.py#L223)
    [OpenAIClient await self._create_message(](../../../apps/miroflow-agent/src/llm/base_client.py#L255)
    [OpenAIClient def _create_message(](../../../apps/miroflow-agent/src/llm/providers/openai_client.py#L80)
        构建chat/completion的参数
        [await self.client.chat.completions.create](../../../apps/miroflow-agent/src/llm/providers/openai_client.py#L158)


在 AnswerGenerator 中实施完上面的消息发送后， AnswerGenerator 会调用 parse_llm_response_for_tool_calls 来处理消息返回

## 合并机器人回复
[AnswerGenerator self.llm_client.process_llm_response](../../../apps/miroflow-agent/src/core/answer_generator.py#L137)
    可以观察到LLM的参数都是非流式的
    这里把机器人回复放到 history 中


## 提取工具的调用
[AnswerGenerator self.llm_client.../../..(](../../../apps/miroflow-agent/src/core/answer_generator.py#L144)
    [return parse_llm_response_for_tool_calls(](../../../apps/miroflow-agent/src/llm/providers/openai_client.py#L336)
    [def parse_llm_response_for_tool_calls(](../../../apps/miroflow-agent/src/utils/parsing_utils.py#L211)


## 工具执行
[如果是 subagent](../../../apps/miroflow-agent/src/core/orchestrator.py#L919)
[如果是 常规工具调用](../../../apps/miroflow-agent/src/core/orchestrator.py#L967)
[Orchestrator await self.main_agent_tool_manager.execute_tool_call(](../../../apps/miroflow-agent/src/core/orchestrator.py#L994)
    [tool_result = await session.call_tool(](../../../libs/miroflow-tools/src/miroflow_tools/manager.py#L257)
    [async with ClientSession(](../../../libs/miroflow-tools/src/miroflow_tools/manager.py#L283)
        这里的ClientSession是mcp的客户端
        
[Orchestrator self.tool_executor.post_process_tool_call_result(](../../../apps/miroflow-agent/src/core/orchestrator.py#L1006)
发送工具执行结果


