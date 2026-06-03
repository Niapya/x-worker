import type { IFileSystem, FileContent, FsStat } from "ai-sdk-x";
import { normalizePath, concatBytes, toBytes, dirStat, enoent, dirname, R2_DIR_MARKER, joinPath } from "./x-runtime";


export class R2FileSystem implements IFileSystem {
	constructor(
		private readonly bucket: R2Bucket,
		private readonly prefix: string
	) { }

	async readFile(path: string) {
		const object = await this.getFile(path, "open");
		return object.text();
	}

	async readFileBuffer(path: string) {
		const object = await this.getFile(path, "open");
		return object.bytes();
	}

	async writeFile(path: string, content: FileContent) {
		const normalized = normalizePath(path);
		await this.ensureParentDirs(normalized);
		await this.bucket.put(this.fileKey(normalized), content, {
			customMetadata: { kind: "file" },
		});
	}

	async appendFile(path: string, content: FileContent) {
		const previous = (await this.exists(path))
			? await this.readFileBuffer(path)
			: new Uint8Array();
		const next = concatBytes(previous, toBytes(content));
		await this.writeFile(path, next);
	}

	async exists(path: string) {
		try {
			await this.stat(path);
			return true;
		} catch {
			return false;
		}
	}

	async stat(path: string): Promise<FsStat> {
		const normalized = normalizePath(path);
		if (normalized === "/") {
			return dirStat();
		}

		const file = await this.bucket.head(this.fileKey(normalized));
		if (file) {
			return {
				isDirectory: false,
				isFile: true,
				isSymbolicLink: false,
				mode: 0o644,
				mtime: file.uploaded,
				size: file.size,
			};
		}

		if (await this.hasDirectory(normalized)) {
			return dirStat();
		}

		throw enoent("stat", path);
	}

	async mkdir(path: string, options?: { recursive?: boolean; }) {
		const normalized = normalizePath(path);
		if (normalized === "/") {
			return;
		}

		const parent = dirname(normalized);
		if (!options?.recursive && !(await this.exists(parent))) {
			throw enoent("mkdir", path);
		}
		if (options?.recursive) {
			await this.ensureParentDirs(normalized);
		}
		await this.putDir(normalized);
	}

	async readdir(path: string) {
		return (await this.readdirWithFileTypes(path)).map((entry) => entry.name);
	}

	async readdirWithFileTypes(path: string) {
		const normalized = normalizePath(path);
		if (!(await this.hasDirectory(normalized))) {
			throw enoent("scandir", path);
		}

		const prefix = this.dirPrefix(normalized);
		const result = await this.bucket.list({ delimiter: "/", prefix });
		const entries = new Map<
			string,
			{
				isDirectory: boolean;
				isFile: boolean;
				isSymbolicLink: boolean;
				name: string;
			}
		>();

		for (const object of result.objects) {
			const name = object.key.slice(prefix.length);
			if (!name || name === R2_DIR_MARKER || name.includes("/")) {
				continue;
			}
			entries.set(name, {
				isDirectory: false,
				isFile: true,
				isSymbolicLink: false,
				name,
			});
		}

		for (const delimitedPrefix of result.delimitedPrefixes) {
			const name = delimitedPrefix.slice(prefix.length).replace(/\/$/, "");
			if (!name) {
				continue;
			}
			entries.set(name, {
				isDirectory: true,
				isFile: false,
				isSymbolicLink: false,
				name,
			});
		}

		return [...entries.values()].sort((left, right) => left.name.localeCompare(right.name)
		);
	}

	async rm(path: string, options?: { force?: boolean; recursive?: boolean; }) {
		const normalized = normalizePath(path);
		const exists = await this.exists(normalized);
		if (!exists) {
			if (options?.force) {
				return;
			}
			throw enoent("rm", path);
		}

		const stat = await this.stat(normalized);
		if (stat.isFile) {
			await this.bucket.delete(this.fileKey(normalized));
			return;
		}

		const keys = await this.listKeys(this.dirPrefix(normalized));
		if (keys.length > 1 && !options?.recursive) {
			throw new Error(`ENOTEMPTY: directory not empty, rm '${path}'`);
		}
		await this.bucket.delete(keys);
	}

	async cp(src: string, dest: string, options?: { recursive?: boolean; }) {
		const srcStat = await this.stat(src);
		if (srcStat.isFile) {
			await this.writeFile(dest, await this.readFileBuffer(src));
			return;
		}

		if (!options?.recursive) {
			throw new Error(`EISDIR: is a directory, cp '${src}'`);
		}

		const normalizedSrc = normalizePath(src);
		const normalizedDest = normalizePath(dest);
		await this.mkdir(normalizedDest, { recursive: true });
		for (const key of await this.listKeys(this.dirPrefix(normalizedSrc))) {
			const relative = key.slice(this.dirPrefix(normalizedSrc).length);
			if (!relative || relative === R2_DIR_MARKER) {
				continue;
			}
			const target = joinPath(normalizedDest, relative);
			if (relative.endsWith(`/${R2_DIR_MARKER}`)) {
				await this.mkdir(dirname(target), { recursive: true });
			} else {
				const object = await this.bucket.get(key);
				if (object) {
					await this.writeFile(target, await object.bytes());
				}
			}
		}
	}

	async mv(src: string, dest: string) {
		await this.cp(src, dest, { recursive: true });
		await this.rm(src, { recursive: true });
	}

	resolvePath(base: string, path: string) {
		return path.startsWith("/") ? normalizePath(path) : joinPath(base, path);
	}

	getAllPaths() {
		return [];
	}

	async chmod(path: string) {
		if (!(await this.exists(path))) {
			throw enoent("chmod", path);
		}
	}

	async symlink() {
		throw new Error("ENOTSUP: symlink is not supported by R2FileSystem");
	}

	async link() {
		throw new Error("ENOTSUP: hard links are not supported by R2FileSystem");
	}

	async readlink(path: string): Promise<never> {
		// 
		throw new Error(`EINVAL: invalid argument, readlink '${path}'`);
	}

	async lstat(path: string) {
		return this.stat(path);
	}

	async realpath(path: string) {
		if (!(await this.exists(path))) {
			throw enoent("realpath", path);
		}
		return normalizePath(path);
	}

	async utimes(path: string) {
		if (!(await this.exists(path))) {
			throw enoent("utimes", path);
		}
	}

	private async getFile(path: string, syscall: string) {
		const object = await this.bucket.get(this.fileKey(path));
		if (!object) {
			throw enoent(syscall, path);
		}
		return object;
	}

	private async ensureParentDirs(path: string) {
		const parts = normalizePath(path).split("/").filter(Boolean);
		let current = "/";
		for (const part of parts.slice(0, -1)) {
			current = joinPath(current, part);
			await this.putDir(current);
		}
	}

	private async hasDirectory(path: string) {
		const normalized = normalizePath(path);
		if (normalized === "/") {
			return true;
		}
		return (await this.bucket.head(this.dirMarkerKey(normalized))) !== null;
	}

	private async putDir(path: string) {
		await this.bucket.put(this.dirMarkerKey(path), "", {
			customMetadata: { kind: "directory" },
		});
	}

	private fileKey(path: string) {
		return this.key(normalizePath(path).slice(1));
	}

	private dirPrefix(path: string) {
		const normalized = normalizePath(path);
		return normalized === "/"
			? this.key("")
			: `${this.key(normalized.slice(1))}/`;
	}

	private dirMarkerKey(path: string) {
		return `${this.dirPrefix(path)}${R2_DIR_MARKER}`;
	}

	private key(path: string) {
		const cleanPrefix = this.prefix.replace(/^\/+|\/+$/g, "");
		const cleanPath = path.replace(/^\/+/, "");
		return [cleanPrefix, cleanPath].filter(Boolean).join("/");
	}

	private async listKeys(prefix: string) {
		const keys: string[] = [];
		let cursor: string | undefined;
		do {
			const result = await this.bucket.list({ cursor, prefix });
			keys.push(...result.objects.map((object) => object.key));
			cursor = result.truncated ? result.cursor : undefined;
		} while (cursor);
		return keys;
	}
}
