# AI SDK X Cloudflare Workers Example

![](./image.png)

An example Cloudflare Workers + Vite project that runs an Agent with
[AI SDK X](https://niapya.github.io/ai-sdk-x/) tools.

We use CloudFlare's `Agent` Framework to run an `AIChatAgent` in a Cloudflare Worker.

- In the front end, we are using Vite, Agent/react, Shadcn UI, React, and PromptKit UI.
- On the backend, we are using Agent.
- For persistence, we use R2 and KV.
- In addition to that, we use AI SDK, AI SDK X, and the Cloudflare AI model.

## Note

Since Vite first imports the browser binder, we create a plugin to enable it to import the server binder instead. For details, please click on [vite.config.ts](./vite.config.ts).