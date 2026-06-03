import { useAgentChat } from "@cloudflare/ai-chat/react";
import { useAgent } from "agents/react";
import { useState } from "react";
import { AgentHeader } from "@/components/agent-header";
import { ChatMessages } from "@/components/chat-messages";
import { Composer } from "@/components/composer";

export function App() {
	const [input, setInput] = useState("");

	const agent = useAgent({
		agent: "ChatAgent",
		name: "default",
	});

	const {
		clearHistory,
		isRecovering,
		isStreaming,
		messages,
		sendMessage,
		status,
		stop,
	} = useAgentChat({ agent });

	const isBusy =
		isStreaming || status === "submitted" || status === "streaming";
	const canSend = input.trim().length > 0 && !isBusy;

	function clearConversation() {
		clearHistory();
		void agent.stub.clearContext();
	}

	function submitPrompt() {
		const text = input.trim();
		if (!text || isBusy) {
			return;
		}
		sendMessage({ text });
		setInput("");
	}

	return (
		<main className="flex h-dvh flex-col bg-background text-foreground">
			<AgentHeader
				canClear={messages.length > 0 && !isBusy}
				isRecovering={Boolean(isRecovering)}
				isStreaming={Boolean(isStreaming)}
				onClear={clearConversation}
				onStop={() => stop()}
				status={status}
			/>
			<ChatMessages isStreaming={Boolean(isStreaming)} messages={messages} />
			<Composer
				canSend={canSend}
				input={input}
				isBusy={isBusy}
				onChange={setInput}
				onSubmit={submitPrompt}
			/>
		</main>
	);
}
