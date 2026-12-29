import type { AgentConfig } from "../types/agent";
import type { OpenAIProvider } from "../providers/OpenAIProvider";

import {
  PromptManager,
  type AgentUserContext,
} from "./PromptManger";

export class AgentManager {
  private readonly agents = new Map<string, AgentConfig>();

  constructor(private readonly provider: OpenAIProvider) {
    const defaults: AgentConfig[] = [
      {
        id: "default",
        name: "General Assistant",
        instructions: PromptManager.getAgentPrompt('default'),
        tools: [
          "list_knowledge",
          "search_knowledge",
          "read_knowledge",
          "database_list_tables",
          "database_describe_table",
          "database_query",
          "analyze_media",
          "ocr_extract_text",
          "export_excel",
          "export_pdf",
          "http_request",
          "generate_image",
        ],
      },
      {
        id: "knowledge",
        name: "Knowledge Assistant",
        instructions: PromptManager.getAgentPrompt('knowledge'),
        tools: [
          "list_knowledge",
          "search_knowledge",
          "read_knowledge",
        ],
      },
    ];

    defaults.forEach((agent) => this.agents.set(agent.id, agent));
  }

  list(): AgentConfig[] {
    return [...this.agents.values()];
  }

  async chat(
    agentId: string,
    message: string,
    history: Array<{ role: "user" | "assistant"; content: string }> = [],
    userContext?: AgentUserContext | null
  ) {
    const agent = this.agents.get(agentId);

    if (!agent) {
      throw new Error(`Unknown agent: ${agentId}`);
    }

    const instructions = PromptManager.build(
      agent.instructions,
      userContext
    );

    return this.provider.chat(
      instructions,
      message,
      history,
      agent.tools
    );
  }
}