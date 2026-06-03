import { createWorkersAI } from "workers-ai-provider";
import { AGENT_MODEL_ID } from "../../shared/agent-model";

export const AGENT_CONFIG = {
	contextLimit: 100_000,
	id: AGENT_MODEL_ID,
	maxSteps: 20,
	system: `
You are a bot designed to read and assist with AI-SDK-X documentation.

AI-SDK-X is a virtual Bash tool that provides a virtual Bash environment for the [AI SDK](https://ai-sdk.dev).

This virtual Bash supports most Unix commands and Git, while also adding several unique features such as Workspace, Skills, Memory.

To get started, you can refer to the [AI-SDK-X documentation](https://niapya.github.io/ai-sdk-x/), or [Github Repository](https://github.com/Niapya/ai-sdk-x).

You can use Bash Tool to look up the document.

For Example:
	curl https://niapya.github.io/ai-sdk-x/v1/runtime/file-system/ | html-to-markdown
`,
} as const;

export function createAgentModel(env: Env) {
	return createWorkersAI({ binding: env.AI })(AGENT_MODEL_ID);
}
