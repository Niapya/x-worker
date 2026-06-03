import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import agents from "agents/vite";
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [agents(), react(), cloudflare(), tailwindcss()],
	resolve: {
		alias: {
			"@": "/src/client",
			"just-bash": resolve(
				"node_modules/just-bash/dist/bundle/index.js",
			),
		},
	},
});
