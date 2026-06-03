import type {
	BufferEncoding,
	CpOptions,
	FileContent,
	FsDirent,
	FsStat,
	IFileSystem,
	MkdirOptions,
	RmOptions,
} from "ai-sdk-x";
import { latin1FromBytes, unsafeBytesFromLatin1 } from "ai-sdk-x";
import {
	concatBytes,
	dirname,
	dirStat,
	enoent,
	joinPath,
	normalizePath,
	R2_DIR_MARKER,
} from "./x-runtime";

const FILE_MODE = 0o644;
const DIR_MODE = 0o755;
const MARKER_BYTES = new Uint8Array(0);
const textDecoder = new TextDecoder();
const textEncoder = new TextEncoder();

type WriteFileOptions = Parameters<IFileSystem["writeFile"]>[2];
type ReadFileOptions = Parameters<IFileSystem["readFile"]>[1];

type R2Entry = {
	key: string;
	metadata?: Record<string, string>;
	size: number;
	uploaded: Date;
};

export class R2FileSystem implements IFileSystem {
	private readonly rootPrefix: string;

	constructor(
		private readonly bucket: R2Bucket,
		instanceName: string,
	) {
		this.rootPrefix = sanitizePrefix(instanceName);
	}

	async appendFile(
		path: string,
		content: FileContent,
		options?: WriteFileOptions,
	) {
		const normalized = normalizePath(path);
		const existing = (await this.exists(normalized))
			? await this.readFileBuffer(normalized)
			: new Uint8Array(0);
		await this.writeFile(
			normalized,
			concatBytes(existing, encodeContent(content, options)),
		);
	}

	async chmod(path: string, mode: number) {
		const normalized = normalizePath(path);
		const stat = await this.stat(normalized);
		const metadata = {
			mode: String(mode),
			mtime: stat.mtime.toISOString(),
		};

		if (stat.isDirectory) {
			await this.putDirectory(normalized, metadata);
			return;
		}

		const content = await this.readFileBuffer(normalized);
		await this.putObject(normalized, content, metadata);
	}

	async cp(src: string, dest: string, options?: CpOptions) {
		const sourcePath = normalizePath(src);
		const destinationPath = normalizePath(dest);
		const stat = await this.stat(sourcePath);

		if (stat.isDirectory) {
			if (!options?.recursive) {
				throw new Error(
					`EISDIR: illegal operation on a directory, cp '${src}'`,
				);
			}
			await this.mkdir(destinationPath, { recursive: true });
			for (const name of await this.readdir(sourcePath)) {
				await this.cp(
					joinPath(sourcePath, name),
					joinPath(destinationPath, name),
					{
						recursive: true,
					},
				);
			}
			return;
		}

		await this.mkdir(dirname(destinationPath), { recursive: true });
		const content = await this.readFileBuffer(sourcePath);
		await this.putObject(destinationPath, content, {
			mode: String(stat.mode),
			mtime: stat.mtime.toISOString(),
		});
	}

	async exists(path: string) {
		try {
			await this.stat(path);
			return true;
		} catch (error) {
			if (isMissingError(error)) {
				return false;
			}
			throw error;
		}
	}

	getAllPaths() {
		return [];
	}

	async link(_existingPath: string, newPath: string) {
		throw new Error(`ENOTSUP: hard links are not supported, link '${newPath}'`);
	}

	async lstat(path: string) {
		return this.stat(path);
	}

	async mkdir(path: string, options?: MkdirOptions) {
		const normalized = normalizePath(path);
		if (normalized === "/") {
			return;
		}

		if (await this.exists(normalized)) {
			const stat = await this.stat(normalized);
			if (!stat.isDirectory) {
				throw new Error(`ENOTDIR: not a directory, mkdir '${path}'`);
			}
			return;
		}

		const parent = dirname(normalized);
		if (options?.recursive) {
			await this.mkdir(parent, { recursive: true });
		} else if (!(await this.exists(parent))) {
			throw enoent("mkdir", path);
		}

		await this.putDirectory(normalized);
	}

	async mv(src: string, dest: string) {
		await this.cp(src, dest, { recursive: true });
		await this.rm(src, { recursive: true });
	}

	async readFile(path: string, options?: ReadFileOptions) {
		const bytes = await this.readFileBuffer(path);
		const encoding = readEncoding(options);
		if (encoding === "base64") {
			return bytesToBase64(bytes);
		}
		if (encoding === "binary" || encoding === "latin1") {
			return latin1FromBytes(unsafeBytesFromLatin1(bytesToLatin1(bytes)));
		}
		return textDecoder.decode(bytes);
	}

	async readFileBuffer(path: string) {
		const normalized = normalizePath(path);
		const object = await this.bucket.get(this.objectKey(normalized));
		if (!object) {
			if (await this.bucket.head(this.markerKey(normalized))) {
				throw new Error(
					`EISDIR: illegal operation on a directory, open '${path}'`,
				);
			}
			throw enoent("open", path);
		}
		if (isDirectoryMetadata(object.customMetadata)) {
			throw new Error(
				`EISDIR: illegal operation on a directory, open '${path}'`,
			);
		}
		return object.bytes();
	}

	async readFileBytes(path: string) {
		return unsafeBytesFromLatin1(
			bytesToLatin1(await this.readFileBuffer(path)),
		);
	}

	async readdir(path: string) {
		const normalized = normalizePath(path);
		const stat = await this.stat(normalized);
		if (!stat.isDirectory) {
			throw new Error(`ENOTDIR: not a directory, scandir '${path}'`);
		}

		const prefix = this.directoryPrefix(normalized);
		const objects = await this.listObjects(prefix);
		const names = new Set<string>();

		for (const object of objects) {
			const relative = object.key.slice(prefix.length);
			if (!relative) {
				continue;
			}
			const name = relative.split("/")[0];
			if (name && name !== R2_DIR_MARKER) {
				names.add(name);
			}
		}

		return [...names].sort();
	}

	async readdirWithFileTypes(path: string): Promise<FsDirent[]> {
		const normalized = normalizePath(path);
		const names = await this.readdir(normalized);
		return Promise.all(
			names.map(async (name) => {
				const stat = await this.stat(joinPath(normalized, name));
				return {
					isDirectory: stat.isDirectory,
					isFile: stat.isFile,
					isSymbolicLink: stat.isSymbolicLink,
					name,
				};
			}),
		);
	}

	async readlink(path: string): Promise<string> {
		throw new Error(`EINVAL: invalid argument, readlink '${path}'`);
	}

	async realpath(path: string) {
		const normalized = normalizePath(path);
		await this.stat(normalized);
		return normalized;
	}

	resolvePath(base: string, path: string) {
		return path.startsWith("/") ? normalizePath(path) : joinPath(base, path);
	}

	async rm(path: string, options?: RmOptions) {
		const normalized = normalizePath(path);
		if (normalized === "/") {
			throw new Error(`EBUSY: resource busy or locked, rm '${path}'`);
		}

		if (!(await this.exists(normalized))) {
			if (options?.force) {
				return;
			}
			throw enoent("rm", path);
		}

		const stat = await this.stat(normalized);
		if (!stat.isDirectory) {
			await this.bucket.delete(this.objectKey(normalized));
			return;
		}

		const children = await this.readdir(normalized);
		if (children.length > 0 && !options?.recursive) {
			throw new Error(`ENOTEMPTY: directory not empty, rm '${path}'`);
		}

		for (const child of children) {
			await this.rm(joinPath(normalized, child), {
				force: true,
				recursive: true,
			});
		}
		await this.bucket.delete(this.markerKey(normalized));
	}

	async stat(path: string): Promise<FsStat> {
		const normalized = normalizePath(path);
		if (normalized === "/") {
			return dirStat();
		}

		const object = await this.headEntry(normalized);
		if (!object) {
			throw enoent("stat", path);
		}

		const metadata = object.metadata;
		const isDirectory = isDirectoryMetadata(metadata);
		return {
			isDirectory,
			isFile: !isDirectory,
			isSymbolicLink: false,
			mode: readMode(metadata, isDirectory ? DIR_MODE : FILE_MODE),
			mtime: readMtime(metadata, object.uploaded),
			size: isDirectory ? 0 : object.size,
		};
	}

	async symlink(_target: string, linkPath: string) {
		throw new Error(
			`ENOTSUP: symbolic links are not supported, symlink '${linkPath}'`,
		);
	}

	async utimes(path: string, _atime: Date, mtime: Date) {
		const normalized = normalizePath(path);
		const stat = await this.stat(normalized);
		const metadata = {
			mode: String(stat.mode),
			mtime: mtime.toISOString(),
		};

		if (stat.isDirectory) {
			await this.putDirectory(normalized, metadata);
			return;
		}

		await this.putObject(
			normalized,
			await this.readFileBuffer(normalized),
			metadata,
		);
	}

	async writeFile(
		path: string,
		content: FileContent,
		options?: WriteFileOptions,
	) {
		const normalized = normalizePath(path);
		const parent = dirname(normalized);
		await this.mkdir(parent, { recursive: true });
		await this.putObject(normalized, encodeContent(content, options));
	}

	private directoryPrefix(path: string) {
		const normalized = normalizePath(path);
		if (normalized === "/") {
			return `${this.rootPrefix}/`;
		}
		return `${this.objectKey(normalized)}/`;
	}

	private async headEntry(path: string): Promise<R2Entry | null> {
		const object = await this.bucket.head(this.objectKey(path));
		if (object) {
			return {
				key: object.key,
				metadata: object.customMetadata,
				size: object.size,
				uploaded: object.uploaded,
			};
		}

		const marker = await this.bucket.head(this.markerKey(path));
		if (!marker) {
			return null;
		}

		return {
			key: marker.key,
			metadata: marker.customMetadata,
			size: marker.size,
			uploaded: marker.uploaded,
		};
	}

	private markerKey(path: string) {
		return `${this.directoryPrefix(path)}${R2_DIR_MARKER}`;
	}

	private objectKey(path: string) {
		const normalized = normalizePath(path);
		if (normalized === "/") {
			return this.rootPrefix;
		}
		return `${this.rootPrefix}${normalized}`;
	}

	private async putDirectory(
		path: string,
		metadata: Record<string, string> = {},
	) {
		await this.bucket.put(this.markerKey(path), MARKER_BYTES, {
			customMetadata: {
				kind: "directory",
				mode: metadata.mode ?? String(DIR_MODE),
				mtime: metadata.mtime ?? new Date().toISOString(),
			},
		});
	}

	private async putObject(
		path: string,
		content: Uint8Array,
		metadata: Record<string, string> = {},
	) {
		await this.bucket.put(this.objectKey(path), content, {
			customMetadata: {
				mode: metadata.mode ?? String(FILE_MODE),
				mtime: metadata.mtime ?? new Date().toISOString(),
			},
		});
	}

	private async listObjects(prefix: string) {
		const objects: R2Object[] = [];
		let cursor: string | undefined;

		do {
			const result = await this.bucket.list({ cursor, prefix });
			objects.push(...result.objects);
			cursor = result.truncated ? result.cursor : undefined;
		} while (cursor);

		return objects;
	}
}

function bytesToBase64(bytes: Uint8Array) {
	let binary = "";
	for (const byte of bytes) {
		binary += String.fromCharCode(byte);
	}
	return btoa(binary);
}

function bytesToLatin1(bytes: Uint8Array) {
	let result = "";
	for (const byte of bytes) {
		result += String.fromCharCode(byte);
	}
	return result;
}

function encodeContent(content: FileContent, options?: WriteFileOptions) {
	if (typeof content !== "string") {
		return content;
	}

	const encoding = writeEncoding(options);
	if (encoding === "base64") {
		return base64ToBytes(content);
	}
	if (encoding === "binary" || encoding === "latin1") {
		return latin1ToBytes(content);
	}
	return textEncoder.encode(content);
}

function base64ToBytes(value: string) {
	const binary = atob(value);
	return latin1ToBytes(binary);
}

function isDirectoryMetadata(metadata?: Record<string, string>) {
	return metadata?.kind === "directory";
}

function isMissingError(error: unknown) {
	return error instanceof Error && /ENOENT|ENOTDIR/.test(error.message);
}

function latin1ToBytes(value: string) {
	const bytes = new Uint8Array(value.length);
	for (let index = 0; index < value.length; index++) {
		bytes[index] = value.charCodeAt(index) & 0xff;
	}
	return bytes;
}

function readEncoding(options?: ReadFileOptions): BufferEncoding | undefined {
	if (typeof options === "string") {
		return options;
	}
	return options?.encoding ?? undefined;
}

function readMode(
	metadata: Record<string, string> | undefined,
	fallback: number,
) {
	const mode = Number(metadata?.mode);
	return Number.isFinite(mode) ? mode : fallback;
}

function readMtime(
	metadata: Record<string, string> | undefined,
	fallback: Date,
) {
	const mtime = metadata?.mtime ? new Date(metadata.mtime) : fallback;
	return Number.isNaN(mtime.getTime()) ? fallback : mtime;
}

function sanitizePrefix(prefix: string) {
	return prefix.split("/").filter(Boolean).join("/");
}

function writeEncoding(options?: WriteFileOptions): BufferEncoding | undefined {
	if (typeof options === "string") {
		return options;
	}
	return options?.encoding;
}
