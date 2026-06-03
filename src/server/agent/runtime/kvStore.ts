import type { KVStorage } from "ai-sdk-x";

const MIN_EXPIRATION_TTL_SECONDS = 60;

export class CloudflareKvStore implements KVStorage {
	private readonly prefix: string;

	constructor(
		private readonly kv: KVNamespace,
		prefix: string,
	) {
		this.prefix = prefix.replace(/:+$/u, "");
	}

	async delete(key: string) {
		await this.kv.delete(this.key(key));
	}

	async get(key: string) {
		return this.kv.get(this.key(key), "text");
	}

	async list(prefix = "", limit?: number) {
		const keys: string[] = [];
		let cursor: string | undefined;

		do {
			const remaining = limit === undefined ? undefined : limit - keys.length;
			if (remaining !== undefined && remaining <= 0) {
				break;
			}

			const result = await this.kv.list({
				cursor,
				limit: remaining,
				prefix: this.key(prefix),
			});

			for (const entry of result.keys) {
				keys.push(this.unkey(entry.name));
				if (limit !== undefined && keys.length >= limit) {
					break;
				}
			}

			cursor = result.list_complete ? undefined : result.cursor;
		} while (cursor);

		return keys;
	}

	async set(key: string, value: string, ttl?: number) {
		const options =
			ttl !== undefined && ttl > 0
				? {
						expirationTtl: Math.max(
							MIN_EXPIRATION_TTL_SECONDS,
							Math.ceil(ttl / 1000),
						),
					}
				: undefined;
		await this.kv.put(this.key(key), value, options);
	}

	private key(key: string) {
		return `${this.prefix}:${key}`;
	}

	private unkey(key: string) {
		const prefix = `${this.prefix}:`;
		return key.startsWith(prefix) ? key.slice(prefix.length) : key;
	}
}
