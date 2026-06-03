import { AIChatAgent } from "@cloudflare/ai-chat";
import { callable } from "agents";
import { Session } from "agents/experimental/memory/session";
import {
	convertToModelMessages,
	type LanguageModelUsage,
	type StreamTextOnFinishCallback,
	stepCountIs,
	streamText,
	type ToolSet,
} from "ai";
import { AGENT_CONFIG, createAgentModel } from "./config";
import { createAgentRuntime, xToolConfig } from "./runtime/x-runtime";

type ChatAgentState = {
	usedContextTokens: number;
};

const CONTEXT_LIMIT_ERROR =
	"This conversation has reached the 200,000 token context limit. Please start a new session.";

function estimateTextTokens(text: string) {
	return Math.ceil(text.length / 4);
}

function estimateMessageTokens(messages: typeof ChatAgent.prototype.messages) {
	return messages.reduce((total, message) => {
		const partTokens = message.parts.reduce((sum, part) => {
			if (part.type === "text" && typeof part.text === "string") {
				return sum + estimateTextTokens(part.text);
			}
			return sum;
		}, 0);
		return total + partTokens;
	}, 0);
}

function usageTokens(usage: LanguageModelUsage) {
	return (
		usage.totalTokens ?? (usage.inputTokens ?? 0) + (usage.outputTokens ?? 0)
	);
}

export class ChatAgent extends AIChatAgent<Env, ChatAgentState> {
	initialState = {
		usedContextTokens: 0,
	};

	private xRuntime?: ReturnType<typeof createAgentRuntime>;

	chatRecovery = {
		maxAttempts: 3,
		stableTimeoutMs: 45_000,
		terminalMessage:
			"The previous response was interrupted and could not be recovered. Please send the request again.",
	};

	private createSession() {
		return Session.create(this).withCachedPrompt();
	}

	private getAgentRuntime() {
		this.xRuntime ??= createAgentRuntime({
			agent: this,
			env: this.env,
			instanceName: this.name,
		});
		return this.xRuntime;
	}

	@callable()
	clearContext() {
		this.setState({ usedContextTokens: 0 });
	}

	async onChatMessage(
		onFinish: StreamTextOnFinishCallback<ToolSet>,
		options?: { abortSignal?: AbortSignal },
	) {
		const session = this.createSession();
		const x = this.getAgentRuntime();
		const [systemPrompt, tools] = await Promise.all([
			session.freezeSystemPrompt(),
			x.getTools(xToolConfig),
		]);
		const modelMessages = await convertToModelMessages(this.messages, {
			tools,
		});
		const estimatedRequestTokens =
			estimateMessageTokens(this.messages) +
			estimateTextTokens(AGENT_CONFIG.system) +
			estimateTextTokens(systemPrompt);

		if (
			this.state.usedContextTokens + estimatedRequestTokens >=
			AGENT_CONFIG.contextLimit
		) {
			return Response.json(
				{
					error: CONTEXT_LIMIT_ERROR,
					limit: AGENT_CONFIG.contextLimit,
					used: this.state.usedContextTokens,
				},
				{ status: 409 },
			);
		}

		const persistUsage: StreamTextOnFinishCallback<typeof tools> = async (
			event,
		) => {
			await onFinish(event as unknown as Parameters<typeof onFinish>[0]);
			const nextUsed =
				this.state.usedContextTokens + usageTokens(event.totalUsage);
			this.setState({ usedContextTokens: nextUsed });
		};

		const result = streamText({
			abortSignal: options?.abortSignal,
			messages: modelMessages,
			model: createAgentModel(this.env),
			onFinish: persistUsage,
			stopWhen: stepCountIs(AGENT_CONFIG.maxSteps),
			system: [systemPrompt, AGENT_CONFIG.system].join("\n\n"),
			tools,
		});

		return result.toUIMessageStreamResponse();
	}
}
