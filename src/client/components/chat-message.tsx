import { Badge } from "@/components/ui/badge";
import { Loader } from "@/components/ui/loader";
import {
	Message,
	MessageActions,
	MessageAvatar,
	MessageContent,
} from "@/components/ui/message";
import {
	Reasoning,
	ReasoningContent,
	ReasoningTrigger,
} from "@/components/ui/reasoning";
import { Tool } from "@/components/ui/tool";
import {
	getOrderedMessageParts,
	getToolParts,
	type MessagePart,
} from "./message-parts";

type ChatMessageProps = {
	message: {
		id: string;
		parts: unknown[];
		role: string;
	};
};

export function ChatMessage({ message }: ChatMessageProps) {
	const parts = message.parts as MessagePart[];
	const orderedParts = getOrderedMessageParts(parts);
	const toolParts = getToolParts(parts);
	const isUser = message.role === "user";

	return (
		<Message
			className={isUser ? "ml-auto max-w-2xl flex-row-reverse" : "max-w-3xl"}
		>
			<MessageAvatar
				alt={isUser ? "User" : "Agent"}
				fallback={isUser ? "User" : "AI"}
			/>
			<div className="flex min-w-0 flex-1 flex-col gap-2">
				<div
					className={`flex items-center gap-2 ${isUser ? "justify-end" : ""}`}
				>
					<span className="font-medium text-muted-foreground text-xs">
						{isUser ? "You" : "Agent"}
					</span>
					<Badge variant="outline">{message.role}</Badge>
				</div>
				{orderedParts.length > 0 ? (
					orderedParts.map((part) => {
						if (part.type === "text") {
							return (
								<MessageContent
									className={
										isUser ? "bg-primary text-primary-foreground" : "bg-card"
									}
									key={`${message.id}-${part.key}`}
									markdown={!isUser}
								>
									{part.text}
								</MessageContent>
							);
						}

						if (part.type === "reasoning") {
							return (
								<Reasoning
									className="rounded-lg border bg-card p-3"
									key={`${message.id}-${part.key}`}
								>
									<ReasoningTrigger className="font-medium text-sm">
										Reasoning
									</ReasoningTrigger>
									<ReasoningContent
										className="mt-2"
										contentClassName="text-sm"
										markdown
									>
										{part.text}
									</ReasoningContent>
								</Reasoning>
							);
						}

						return (
							<Tool
								defaultOpen={part.toolPart.state !== "output-available"}
								key={part.toolPart.toolCallId ?? `${message.id}-${part.key}`}
								toolPart={part.toolPart}
							/>
						);
					})
				) : (
					<MessageContent className="flex items-center gap-2 bg-card">
						<Loader size="sm" variant="typing" />
						<span className="text-muted-foreground text-sm">
							Running tools...
						</span>
					</MessageContent>
				)}
				<MessageActions className={isUser ? "justify-end" : ""}>
					<span className="text-xs">
						{toolParts.length > 0
							? `${toolParts.length} tool event`
							: ""}
					</span>
				</MessageActions>
			</div>
		</Message>
	);
}
