"use client";

import { cn } from "@/lib/utils";

export type LoaderProps = {
	className?: string;
	size?: "lg" | "md" | "sm";
	text?: string;
	variant?: "circular" | "dots" | "terminal" | "text-shimmer" | "typing";
};

const sizeMap = {
	lg: "size-6",
	md: "size-5",
	sm: "size-4",
};

function Loader({
	className,
	size = "md",
	text = "Thinking",
	variant = "circular",
}: LoaderProps) {
	if (variant === "dots" || variant === "typing") {
		return (
			<div className={cn("flex h-5 items-center gap-1", className)}>
				{[0, 1, 2].map((item) => (
					<span
						className="size-1.5 animate-[typing_1s_infinite] rounded-full bg-primary"
						key={item}
						style={{ animationDelay: `${item * 180}ms` }}
					/>
				))}
				<span className="sr-only">Loading</span>
			</div>
		);
	}

	if (variant === "terminal") {
		return (
			<div className={cn("flex items-center gap-1 font-mono text-sm", className)}>
				<span className="text-primary">{">"}</span>
				<span className="h-4 w-2 animate-[blink_1s_step-end_infinite] bg-primary" />
				<span className="sr-only">Loading</span>
			</div>
		);
	}

	if (variant === "text-shimmer") {
		return (
			<span
				className={cn(
					"animate-[shimmer_3s_infinite_linear] bg-[linear-gradient(to_right,var(--muted-foreground)_35%,var(--foreground)_55%,var(--muted-foreground)_75%)] bg-[length:200%_auto] bg-clip-text text-sm font-medium text-transparent",
					className,
				)}
			>
				{text}
			</span>
		);
	}

	return (
		<div
			className={cn(
				"animate-spin rounded-full border-2 border-primary border-t-transparent",
				sizeMap[size],
				className,
			)}
		>
			<span className="sr-only">Loading</span>
		</div>
	);
}

export { Loader };
