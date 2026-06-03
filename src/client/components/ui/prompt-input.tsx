"use client";

import { Textarea } from "@/components/ui/textarea";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import React, {
	createContext,
	useContext,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

type PromptInputContextType = {
	disabled?: boolean;
	isLoading: boolean;
	maxHeight: number | string;
	onSubmit?: () => void;
	setValue: (value: string) => void;
	textareaRef: React.RefObject<HTMLTextAreaElement | null>;
	value: string;
};

const PromptInputContext = createContext<PromptInputContextType>({
	disabled: false,
	isLoading: false,
	maxHeight: 240,
	onSubmit: undefined,
	setValue: () => {},
	textareaRef: React.createRef<HTMLTextAreaElement>(),
	value: "",
});

function usePromptInput() {
	return useContext(PromptInputContext);
}

export type PromptInputProps = {
	children: React.ReactNode;
	disabled?: boolean;
	isLoading?: boolean;
	maxHeight?: number | string;
	onSubmit?: () => void;
	onValueChange?: (value: string) => void;
	value?: string;
} & React.ComponentProps<"div">;

function PromptInput({
	children,
	className,
	disabled = false,
	isLoading = false,
	maxHeight = 240,
	onClick,
	onSubmit,
	onValueChange,
	value,
	...props
}: PromptInputProps) {
	const [internalValue, setInternalValue] = useState(value || "");
	const textareaRef = useRef<HTMLTextAreaElement>(null);

	const handleChange = (newValue: string) => {
		setInternalValue(newValue);
		onValueChange?.(newValue);
	};

	const handleClick: React.MouseEventHandler<HTMLDivElement> = (event) => {
		if (!disabled) {
			textareaRef.current?.focus();
		}
		onClick?.(event);
	};

	return (
		<TooltipProvider>
			<PromptInputContext.Provider
				value={{
					disabled,
					isLoading,
					maxHeight,
					onSubmit,
					setValue: onValueChange ?? handleChange,
					textareaRef,
					value: value ?? internalValue,
				}}
			>
				<div
					className={cn(
						"cursor-text rounded-lg border border-input bg-background p-2 shadow-xs",
						disabled && "cursor-not-allowed opacity-60",
						className,
					)}
					onClick={handleClick}
					{...props}
				>
					{children}
				</div>
			</PromptInputContext.Provider>
		</TooltipProvider>
	);
}

export type PromptInputTextareaProps = {
	disableAutosize?: boolean;
} & React.ComponentProps<typeof Textarea>;

function PromptInputTextarea({
	className,
	disableAutosize = false,
	onKeyDown,
	...props
}: PromptInputTextareaProps) {
	const { disabled, maxHeight, onSubmit, setValue, textareaRef, value } =
		usePromptInput();

	const adjustHeight = (element: HTMLTextAreaElement | null) => {
		if (!element || disableAutosize) {
			return;
		}
		element.style.height = "auto";
		if (typeof maxHeight === "number") {
			element.style.height = `${Math.min(element.scrollHeight, maxHeight)}px`;
		} else {
			element.style.height = `min(${element.scrollHeight}px, ${maxHeight})`;
		}
	};

	const handleRef = (element: HTMLTextAreaElement | null) => {
		textareaRef.current = element;
		adjustHeight(element);
	};

	useLayoutEffect(() => {
		adjustHeight(textareaRef.current);
	});

	const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
		adjustHeight(event.target);
		setValue(event.target.value);
	};

	const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
		if (event.key === "Enter" && !event.shiftKey) {
			event.preventDefault();
			onSubmit?.();
		}
		onKeyDown?.(event);
	};

	return (
		<Textarea
			className={cn(
				"min-h-11 resize-none border-none bg-transparent px-1 py-1 shadow-none focus-visible:ring-0",
				className,
			)}
			disabled={disabled}
			onChange={handleChange}
			onKeyDown={handleKeyDown}
			ref={handleRef}
			rows={1}
			value={value}
			{...props}
		/>
	);
}

function PromptInputActions({
	children,
	className,
	...props
}: React.HTMLAttributes<HTMLDivElement>) {
	return (
		<div className={cn("flex items-center gap-2", className)} {...props}>
			{children}
		</div>
	);
}

export type PromptInputActionProps = {
	children: React.ReactNode;
	className?: string;
	side?: "bottom" | "left" | "right" | "top";
	tooltip: React.ReactNode;
} & React.ComponentProps<typeof Tooltip>;

function PromptInputAction({
	children,
	className,
	side = "top",
	tooltip,
	...props
}: PromptInputActionProps) {
	const { disabled } = usePromptInput();

	return (
		<Tooltip {...props}>
			<TooltipTrigger
				asChild
				disabled={disabled}
				onClick={(event) => event.stopPropagation()}
			>
				{children}
			</TooltipTrigger>
			<TooltipContent className={className} side={side}>
				{tooltip}
			</TooltipContent>
		</Tooltip>
	);
}

export {
	PromptInput,
	PromptInputAction,
	PromptInputActions,
	PromptInputTextarea,
};
