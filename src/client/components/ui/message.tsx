import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Markdown } from "./markdown";

export type MessageProps = {
	children: React.ReactNode;
} & React.HTMLProps<HTMLDivElement>;

const Message = ({ children, className, ...props }: MessageProps) => (
	<div className={cn("flex gap-3", className)} {...props}>
		{children}
	</div>
);

export type MessageAvatarProps = {
	alt: string;
	className?: string;
	delayMs?: number;
	fallback?: string;
	src?: string;
};

const MessageAvatar = ({
	alt,
	className,
	delayMs,
	fallback,
	src,
}: MessageAvatarProps) => (
	<Avatar className={cn("size-8 shrink-0", className)}>
		{src ? <AvatarImage alt={alt} src={src} /> : null}
		{fallback ? (
			<AvatarFallback delayMs={delayMs}>{fallback}</AvatarFallback>
		) : null}
	</Avatar>
);

export type MessageContentProps = {
	children: React.ReactNode;
	className?: string;
	markdown?: boolean;
};

const MessageContent = ({
	children,
	className,
	markdown = false,
	...props
}: MessageContentProps) => {
	const classNames = cn(
		"prose max-w-none break-words whitespace-normal rounded-lg bg-secondary p-3 text-foreground",
		className,
	);

	return markdown ? (
		<Markdown className={classNames} {...props}>
			{children as string}
		</Markdown>
	) : (
		<div className={classNames} {...props}>
			{children}
		</div>
	);
};

const MessageActions = ({
	children,
	className,
	...props
}: MessageProps) => (
	<div
		className={cn("flex items-center gap-2 text-muted-foreground", className)}
		{...props}
	>
		{children}
	</div>
);

export type MessageActionProps = {
	children: React.ReactNode;
	className?: string;
	side?: "bottom" | "left" | "right" | "top";
	tooltip: React.ReactNode;
} & React.ComponentProps<typeof Tooltip>;

const MessageAction = ({
	children,
	className,
	side = "top",
	tooltip,
	...props
}: MessageActionProps) => (
	<TooltipProvider>
		<Tooltip {...props}>
			<TooltipTrigger asChild>{children}</TooltipTrigger>
			<TooltipContent className={className} side={side}>
				{tooltip}
			</TooltipContent>
		</Tooltip>
	</TooltipProvider>
);

export { Message, MessageAction, MessageActions, MessageAvatar, MessageContent };
