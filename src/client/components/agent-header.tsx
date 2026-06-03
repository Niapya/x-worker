import { CircleStop, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { AGENT_MODEL_ID } from "../../shared/agent-model";

type AgentHeaderProps = {
	canClear: boolean;
	isRecovering: boolean;
	isStreaming: boolean;
	onClear: () => void;
	onStop: () => void;
	status: string;
};

function formatStatus(
	status: string,
	isRecovering: boolean,
	isStreaming: boolean,
) {
	if (isRecovering) {
		return "Recovering";
	}
	if (isStreaming) {
		return "Streaming";
	}
	return status === "idle" ? "Ready" : status;
}

export function AgentHeader({
	canClear,
	isRecovering,
	isStreaming,
	onClear,
	onStop,
	status,
}: AgentHeaderProps) {
	const statusText = formatStatus(status, isRecovering, isStreaming);

	return (
		<header className="flex h-16 shrink-0 items-center justify-between border-b px-5">
			<div className="flex min-w-0 items-center gap-3">
				<div className="min-w-0">
					<div className="flex items-center gap-2">
						<h1 className="truncate font-semibold text-sm">Agent</h1>
						<Badge variant="outline">AI SDK X</Badge>
					</div>
					<p className="mt-1 truncate text-muted-foreground text-xs">
						Cloudflare Worker Demo · {AGENT_MODEL_ID}
					</p>
				</div>
			</div>
			<div className="flex items-center gap-2">
				{isStreaming ? (
					<Loader size="sm" text="Streaming" variant="text-shimmer" />
				) : null}
				<Badge variant={isStreaming ? "default" : "secondary"}>
					{statusText}
				</Badge>
				<Button disabled={!isStreaming} onClick={onStop} variant="outline">
					<CircleStop data-icon="inline-start" />
					Stop
				</Button>
				<Button disabled={!canClear} onClick={onClear} variant="ghost">
					<Trash2 data-icon="inline-start" />
					Clear
				</Button>
			</div>
		</header>
	);
}
