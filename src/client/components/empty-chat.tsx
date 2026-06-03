import { MessageSquare } from "lucide-react";

export function EmptyChat() {
	return (
		<div className="flex h-full w-full flex-col items-center justify-center">
			<div className="flex gap-3">
				<div className="flex size-10 items-center justify-center rounded-lg border bg-card">
					<MessageSquare />
				</div>
				<div>
					<h2 className="font-semibold text-lg">Ask Agent</h2>
					<p className="text-muted-foreground text-sm">
						Start chatting with the agent powered by AI SDK X.
					</p>
				</div>
			</div>
		</div>
	);
}
