"use client";

import { Button } from "@/components/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import {
	CheckCircle,
	ChevronDown,
	Loader2,
	Settings,
	XCircle,
} from "lucide-react";
import { useState } from "react";

export type ToolPart = {
	errorText?: string;
	input?: Record<string, unknown>;
	output?: Record<string, unknown> | string;
	state:
		| "input-available"
		| "input-streaming"
		| "output-available"
		| "output-error";
	toolCallId?: string;
	type: string;
};

export type ToolProps = {
	className?: string;
	defaultOpen?: boolean;
	toolPart: ToolPart;
};

function formatValue(value: unknown): string {
	if (value === null) {
		return "null";
	}
	if (value === undefined) {
		return "undefined";
	}
	if (typeof value === "string") {
		return value;
	}
	if (typeof value === "object") {
		return JSON.stringify(value, null, 2);
	}
	return String(value);
}

function Tool({ className, defaultOpen = false, toolPart }: ToolProps) {
	const [isOpen, setIsOpen] = useState(defaultOpen);
	const { input, output, state, toolCallId } = toolPart;

	const stateIcon = {
		"input-available": <Settings className="text-amber-600" />,
		"input-streaming": <Loader2 className="animate-spin text-primary" />,
		"output-available": <CheckCircle className="text-emerald-600" />,
		"output-error": <XCircle className="text-destructive" />,
	}[state];

	const stateLabel = {
		"input-available": "Ready",
		"input-streaming": "Processing",
		"output-available": "Completed",
		"output-error": "Error",
	}[state];

	return (
		<div className={cn("rounded-lg border", className)}>
			<Collapsible onOpenChange={setIsOpen} open={isOpen}>
				<CollapsibleTrigger asChild>
					<Button
						className="h-auto w-full justify-between rounded-none px-3 py-2 font-normal"
						variant="ghost"
					>
						<div className="flex items-center gap-2">
							{stateIcon}
							<span className="font-mono text-sm font-medium">{toolPart.type}</span>
							<span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
								{stateLabel}
							</span>
						</div>
						<ChevronDown className={cn(isOpen && "rotate-180")} />
					</Button>
				</CollapsibleTrigger>
				<CollapsibleContent className="border-t">
					<div className="flex flex-col gap-3 p-3">
						{input && Object.keys(input).length > 0 ? (
							<div className="flex flex-col gap-2">
								<h4 className="text-sm font-medium text-muted-foreground">Input</h4>
								<pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-md bg-muted p-2 font-mono text-xs">
									{formatValue(input)}
								</pre>
							</div>
						) : null}
						{output ? (
							<div className="flex flex-col gap-2">
								<h4 className="text-sm font-medium text-muted-foreground">Output</h4>
								<pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-md bg-muted p-2 font-mono text-xs">
									{formatValue(output)}
								</pre>
							</div>
						) : null}
						{state === "output-error" && toolPart.errorText ? (
							<div className="rounded-md border border-destructive/30 bg-destructive/10 p-2 text-sm text-destructive">
								{toolPart.errorText}
							</div>
						) : null}
						{toolCallId ? (
							<div className="border-t pt-2 font-mono text-xs text-muted-foreground">
								Call ID: {toolCallId}
							</div>
						) : null}
					</div>
				</CollapsibleContent>
			</Collapsible>
		</div>
	);
}

export { Tool };
