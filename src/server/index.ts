import { routeAgentRequest } from "agents";

export default {
	async fetch(request, env) {
		const agentResponse = await routeAgentRequest(request, env);
		if (agentResponse) {
			return agentResponse;
		}
		return new Response("Not found", { status: 404 });
	},
} satisfies ExportedHandler<Env>;

export { ChatAgent } from "./agent/chat-agent";
