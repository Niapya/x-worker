import {
	ChatContainerContent,
	ChatContainerRoot,
	ChatContainerScrollAnchor,
} from "@/components/ui/chat-container";
import { Loader } from "@/components/ui/loader";
import {
	Message,
	MessageAvatar,
	MessageContent,
} from "@/components/ui/message";
import { ChatMessage } from "./chat-message";
import { EmptyChat } from "./empty-chat";

type ChatMessagesProps = {
	isStreaming: boolean;
	messages: Array<{
		id: string;
		parts: unknown[];
		role: string;
	}>;
};

export function ChatMessages({ isStreaming, messages }: ChatMessagesProps) {
	return (
		<ChatContainerRoot className="min-h-0 flex-1">
			<ChatContainerContent className="h-full w-full gap-5 px-5 py-5">
				{messages.length === 0 ? (
					<EmptyChat />
				) : (
					messages.map((message) => (
						<ChatMessage key={message.id} message={message} />
					))
				)}
				{isStreaming ? (
					<Message className="max-w-3xl">
						<MessageAvatar alt="Agent" fallback="AI" />
						<MessageContent className="flex items-center gap-2 bg-card">
							<Loader size="sm" variant="typing" />
							<span className="text-muted-foreground text-sm">
								Streaming response
							</span>
						</MessageContent>
					</Message>
				) : null}
				<ChatContainerScrollAnchor />
			</ChatContainerContent>
		</ChatContainerRoot>
	);
}
