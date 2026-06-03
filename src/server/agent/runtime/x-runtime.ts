import {
	CachingFs,
	createSubpathFs,
	type FileContent,
	type FsStat,
	type GetToolsOptions,
	IndexedFs,
	KvEnvBackend,
	X,
} from "ai-sdk-x";
import { CloudflareKvStore } from "./kvStore";
import { R2FileSystem } from "./r2Store";

const X_CACHE_PREFIX = "x:cache";
const X_ENV_PREFIX = "x:env";
const X_INDEX_PREFIX = "x:index";
const X_MEMORY_PATH = "/memory";
const X_SKILLS_PATH = "/skills";
const X_WORKSPACE_PATH = "/workspace";
export const R2_DIR_MARKER = ".dir";

const textEncoder = new TextEncoder();

export const xToolConfig = {
	enableDescription: true,
	maxLines: 2_000,
	maxOutput: 60_000,
} satisfies GetToolsOptions;

type CreateAgentRuntimeOptions = {
	agent: unknown;
	env: Env;
	instanceName: string;
};

export function createAgentRuntime({
	env,
	instanceName,
}: CreateAgentRuntimeOptions) {
	const cacheKv = new CloudflareKvStore(
		env.AGENT_KV,
		`${X_CACHE_PREFIX}:${instanceName}`,
	);
	const envKv = new CloudflareKvStore(
		env.AGENT_KV,
		`${X_ENV_PREFIX}:${instanceName}`,
	);
	const indexKv = new CloudflareKvStore(
		env.AGENT_KV,
		`${X_INDEX_PREFIX}:${instanceName}`,
	);
	const rootR2Fs = new R2FileSystem(env.AGENT_OBJECTS, instanceName);
	const indexedFs = new IndexedFs({
		cache: indexKv,
		fs: rootR2Fs,
		manifestPrefix: "manifest",
	});
	const fs = new CachingFs({
		cache: cacheKv,
		fs: indexedFs,
		now: () => Date.now(),
		ttlMs: 60_000,
	});
	const memoryFs = createSubpathFs(fs, X_MEMORY_PATH);
	const skillsFs = createSubpathFs(fs, X_SKILLS_PATH);
	const workspaceFs = createSubpathFs(fs, X_WORKSPACE_PATH);

	return X.init({
		envBackend: new KvEnvBackend({
			key: "snapshot",
			kv: envKv,
		}),
		memory: {
			fs: memoryFs,
		},
		skills: {
			fs: skillsFs,
			lockfile: true,
		},
		workspace: {
			fs: workspaceFs,
		},
	});
}

export function normalizePath(path: string) {
	const segments: string[] = [];
	for (const segment of path.split("/")) {
		if (!segment || segment === ".") {
			continue;
		}
		if (segment === "..") {
			segments.pop();
			continue;
		}
		segments.push(segment);
	}
	return `/${segments.join("/")}`;
}

export function dirname(path: string) {
	const normalized = normalizePath(path);
	if (normalized === "/") {
		return "/";
	}
	const index = normalized.lastIndexOf("/");
	return index === 0 ? "/" : normalized.slice(0, index);
}

export function joinPath(base: string, path: string) {
	return normalizePath(`${normalizePath(base)}/${path}`);
}

export function dirStat(): FsStat {
	return {
		isDirectory: true,
		isFile: false,
		isSymbolicLink: false,
		mode: 0o755,
		mtime: new Date(),
		size: 0,
	};
}

export function enoent(syscall: string, path: string) {
	return new Error(`ENOENT: no such file or directory, ${syscall} '${path}'`);
}

export function toBytes(content: FileContent) {
	return typeof content === "string" ? textEncoder.encode(content) : content;
}

export function concatBytes(left: Uint8Array, right: Uint8Array) {
	const result = new Uint8Array(left.length + right.length);
	result.set(left);
	result.set(right, left.length);
	return result;
}
