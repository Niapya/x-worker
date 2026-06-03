import type { KVStorage } from "ai-sdk-x";

type KvEnvelope = {
	expiresAt: number | null;
	value: string;
};

export class CloudflareKvStore implements KVStorage {
	constructor(
		private readonly kv: KVNamespace,
		private readonly prefix: string,
		private readonly now = () => Date.now(),
	) {}

	async list(prefix = "", limit?: number) {
		const storagePrefix = this.key(prefix);
		const keys: string[] = [];
		let cursor: string | undefined;

		do {
			const result = await this.kv.list({
				cursor,
				limit: Math.min(Math.max((limit ?? 1_000) - keys.length, 1), 1_000),
				prefix: storagePrefix,
			});

			for (const entry of result.keys) {
				const logicalKey = this.unkey(entry.name);
				if ((await this.get(logicalKey)) !== null) {
					keys.push(logicalKey);
				}
				if (limit && keys.length >= limit) {
					return keys;
				}
			}

			cursor = result.list_complete ? undefined : result.cursor;
		} while (cursor);

		return keys;
	}

	async get(key: string) {
		const raw = await this.kv.get(this.key(key));
		if (raw === null) {
			return null;
		}

		const envelope = this.parse(raw);
		if (!envelope) {
			return raw;
		}

		if (envelope.expiresAt !== null && envelope.expiresAt <= this.now()) {
			await this.delete(key);
			return null;
		}

		return envelope.value;
	}

	async set(key: string, value: string, ttl?: number) {
		const expiresAt =
			ttl && Number.isFinite(ttl) && ttl > 0 ? this.now() + ttl : null;
		await this.kv.put(
			this.key(key),
			JSON.stringify({ expiresAt, value } satisfies KvEnvelope),
		);
	}

	async delete(key: string) {
		await this.kv.delete(this.key(key));
	}

	private key(key: string) {
		return `${this.prefix}:${key}`;
	}

	private unkey(key: string) {
		return key.slice(this.prefix.length + 1);
	}

	private parse(raw: string): KvEnvelope | null {
		try {
			const value = JSON.parse(raw) as Partial<KvEnvelope>;
			if (
				typeof value.value === "string" &&
				(value.expiresAt === null || typeof value.expiresAt === "number")
			) {
				return value as KvEnvelope;
			}
		} catch {
			return null;
		}
		return null;
	}
}
