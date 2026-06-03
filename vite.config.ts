import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import agents from "agents/vite";
import { resolve } from "node:path";
import { defineConfig, PluginOption } from "vite";

const plugin: PluginOption = {
	name: "worker-create-require-url",
	renderChunk(code) {
		return code.includes("createRequire(import.meta.url)")
			? code.replaceAll(
				"createRequire(import.meta.url)",
				'createRequire("file:///worker.js")',
			)
			: null;
	},
}

export default defineConfig({
	plugins: [
		agents(),
		react(),
		cloudflare(),
		tailwindcss(),
		plugin,
	],
	resolve: {
		alias: {
			"@": resolve("src/client"),

			// Import Server bundler instead of browser bundler
			"just-bash": resolve(
				"node_modules/just-bash/dist/bundle/index.js",
			),
		},
	},
});
