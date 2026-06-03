import { Send, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	PromptInput,
	PromptInputAction,
	PromptInputActions,
	PromptInputTextarea,
} from "@/components/ui/prompt-input";

type ComposerProps = {
	canSend: boolean;
	input: string;
	isBusy: boolean;
	onChange: (value: string) => void;
	onSubmit: () => void;
};

export function Composer({
	canSend,
	input,
	isBusy,
	onChange,
	onSubmit,
}: ComposerProps) {
	return (
		<div className="shrink-0 border-t bg-background p-4">
			<PromptInput
				className="mx-auto max-w-4xl"
				disabled={isBusy}
				isLoading={isBusy}
				onSubmit={onSubmit}
				onValueChange={onChange}
				value={input}
			>
				<PromptInputTextarea
					aria-label="Prompt"
					placeholder="Ask the agent to inspect files, run Bash, or explain a workflow..."
				/>
				<div className="flex items-center justify-between gap-3 pt-2">
					<PromptInputActions>
						<PromptInputAction tooltip="Powered By AI SDK X">
							<Button
								aria-label="Powered By AI SDK X"
								size="icon-sm"
								variant="ghost"
							>
								<Terminal data-icon="inline-start" />
							</Button>
						</PromptInputAction>
					</PromptInputActions>
					<Button disabled={!canSend} onClick={onSubmit}>
						<Send data-icon="inline-start" />
						Send
					</Button>
				</div>
			</PromptInput>
		</div>
	);
}
