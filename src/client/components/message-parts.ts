import type { ToolPart } from "@/components/ui/tool";

export type MessagePart = {
	errorText?: string;
	input?: Record<string, unknown>;
	output?: Record<string, unknown> | string;
	state?: ToolPart["state"];
	text?: string;
	toolCallId?: string;
	type: string;
};

export type OrderedMessagePart =
	| {
			key: string;
			text: string;
			type: "reasoning";
	  }
	| {
			key: string;
			text: string;
			type: "text";
	  }
	| {
			key: string;
			toolPart: ToolPart;
			type: "tool";
	  };

export function getMessageText(parts: MessagePart[]) {
	return parts
		.filter((part) => part.type === "text" && part.text)
		.map((part) => part.text)
		.join("");
}

export function getReasoningText(parts: MessagePart[]) {
	return parts
		.filter((part) => part.type === "reasoning" && part.text)
		.map((part) => part.text)
		.join("\n\n");
}

export function getToolParts(parts: MessagePart[]): ToolPart[] {
	return parts
		.filter((part) => part.type.startsWith("tool-"))
		.map((part) => ({
			errorText: part.errorText,
			input: part.input,
			output: part.output,
			state: part.state ?? "input-available",
			toolCallId: part.toolCallId,
			type: part.type.replace(/^tool-/, ""),
		}));
}

export function getOrderedMessageParts(
	parts: MessagePart[],
): OrderedMessagePart[] {
	const counters = new Map<string, number>();
	const nextKey = (prefix: string, value = "") => {
		const count = counters.get(prefix) ?? 0;
		counters.set(prefix, count + 1);
		return `${prefix}-${count}-${value}`;
	};

	return parts.flatMap((part) => {
		if (part.type === "text" && part.text) {
			return [
				{
					key: nextKey("text", part.text.slice(0, 24)),
					text: part.text,
					type: "text" as const,
				},
			];
		}

		if (part.type === "reasoning" && part.text) {
			return [
				{
					key: nextKey("reasoning", part.text.slice(0, 24)),
					text: part.text,
					type: "reasoning" as const,
				},
			];
		}

		if (part.type.startsWith("tool-")) {
			return [
				{
					key: nextKey("tool", part.toolCallId ?? part.type),
					toolPart: {
						errorText: part.errorText,
						input: part.input,
						output: part.output,
						state: part.state ?? "input-available",
						toolCallId: part.toolCallId,
						type: part.type.replace(/^tool-/, ""),
					},
					type: "tool" as const,
				},
			];
		}

		return [];
	});
}
