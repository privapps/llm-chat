# Chat App

A fully client-side chat interface for interacting with OpenAI-compatible LLM APIs. Built with Svelte 4 and Vite, served as static files with no backend required.

## Features

- **Multi-model support** — Configure and switch between multiple LLM endpoints
- **Dual API support** — Works with both Chat Completions (`/chat/completions`) and Responses API (`/responses`)
- **Stateless conversations** — Multi-turn context is maintained by sending the full history in each request; no `previous_response_id` is used or stored
- **Per-model API keys** — Each model entry carries its own authentication
- **Prompt templates** — Quick-select pre-defined system prompts from the sidebar
- **Concurrent sessions** — Multiple independent chat sessions with isolated state; API responses always go to the correct chat even if you switch while waiting
- **Markdown rendering** — Assistant responses rendered with code highlighting via `marked` + `DOMPurify`
- **Response metadata** — Each assistant message shows model name, reasoning effort, and response time
- **Elapsed response timer** — The active chat shows an increasing seconds counter while a request is waiting, including async polling
- **Loading indicators** — Sidebar shows a pulsing dot on chats waiting for LLM response
- **Inline config editor** — Edit, save, or reset configuration directly in the browser via a modal JSON editor
- **localStorage persistence** — Configuration and theme survive page reloads and browser restarts; chats are in-memory only

## Quick Start

```bash
cd chat
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

## Production Build

```bash
npm run build    # Output in dist/
npm run preview  # Preview the production build
```

## Configuration

Click **Edit Config** in the top bar to open the JSON editor. Use **Reset to Default** to restore the built-in sample config.

### Chat Completions API (default)

```json
{
  "models": [
    {
      "name": "gpt-5-mini",
      "endpoint": "https://api.openai.com/v1/chat/completions",
      "api_key": "YOUR_API_KEY_HERE",
      "model": "gpt-5-mini",
      "reasoning": { "effort": "medium" }
    }
  ],
  "prompts": [
    {
      "label": "Friendly Assistant",
      "systemPrompt": "You are a friendly and helpful assistant."
    },
    {
      "label": "LLM writer",
      "systemPrompt": "Act as an expert Prompt Engineer. Transform the user's input into a concise, high-impact prompt by defining a specific AI persona, clear task steps, necessary context, and strict output constraints. Output ONLY the optimized prompt with no extra commentary."
    }
  ]
}
```

### Responses API

For OpenAI's newer Responses API, use an endpoint ending with `/responses`:

```json
{
  "models": [
    {
      "name": "gpt-5o",
      "endpoint": "https://api.openai.com/v1/responses",
      "api_key": "sk-your-key",
      "model": "gpt-5o",
      "reasoning": { "effort": "high" }
    }
  ],
  "prompts": [
    {
      "label": "Friendly Assistant",
      "systemPrompt": "You are a friendly and helpful assistant."
    }
  ]
}
```

When using the Responses API:
- The app automatically uses `input` + `instructions` format instead of `messages`
- Multi-turn conversations are stateless — the full conversation history is sent in `input` on every request, so no `previous_response_id` is required (compatible with any OpenAI-compatible `/responses` endpoint)

### Fields

| Field | Description |
|---|---|
| `models[].name` | Display name shown in the model dropdown |
| `models[].endpoint` | Full API URL using `/chat/completions` or `/responses`. HTTPS is required for external hosts; HTTP is allowed for `localhost`/`127.0.0.1`, and relative paths are supported. Endpoints containing `/async/` are polled automatically for results. |
| `models[].api_key` | API key for this model (use `"public"` for free endpoints) |
| `models[].model` | Model identifier sent in the API request body |
| `models[].reasoning` | Optional. Reasoning configuration (e.g., `{ "effort": "medium" }`) |
| `prompts[].label` | Button label in the sidebar |
| `prompts[].systemPrompt` | System prompt text applied when the button is clicked |

## Architecture

```
chat/
├── index.html              # Entry point
├── package.json
├── vite.config.js
└── src/
    ├── main.js             # App bootstrap
    ├── App.svelte          # Root component, layout
    ├── global.css          # Reset, font stack (18px base)
    ├── lib/
    │   ├── stores.js       # Svelte stores (config, chats, sending state, etc.)
    │   ├── config.js       # Load/save/validate config, default config
    │   ├── api.js          # OpenAI-compatible API calls with retry logic
    │   ├── elapsed.js      # Elapsed response timer calculation
    │   └── markdown.js     # marked + DOMPurify rendering
    └── components/
        ├── Sidebar.svelte      # Model dropdown, prompt buttons, chat list with loading indicators
        ├── ChatArea.svelte     # System prompt, messages, user input
        ├── Message.svelte      # Single message bubble (user/assistant/error)
        ├── ConfigManager.svelte # Config editor modal with save/reset
        └── EmptyState.svelte   # Placeholder (unused in current flow)
```

### State Management

All state lives in Svelte stores (`src/lib/stores.js`):

| Store | Type | Purpose |
|---|---|---|
| `config` | writable | Parsed config object from localStorage |
| `selectedModelIndex` | writable | Index of selected model in dropdown |
| `selectedModel` | derived | The model object for the selected index |
| `chats` | writable | Array of chat session objects |
| `activeChatId` | writable | ID of the currently viewed chat |
| `activeChat` | derived | The chat object matching `activeChatId` |
| `systemPrompt` | writable | Bound to the system prompt textarea |
| `sendingChats` | writable | Set of chat IDs currently waiting for LLM response |
| `sendingStartedAt` | writable | Map of chat IDs to request start timestamps for the elapsed response timer |

### Chat Isolation

Each chat stores its own `systemPrompt` at creation time. API calls capture the target chat ID and system prompt before going async, so responses are written to the correct session even if the user switches chats mid-request. The `sendingChats` store tracks per-chat in-flight state — switching chats never blocks the new chat's input, and sidebar items show a loading indicator for chats still waiting.

While a chat is waiting, `ChatArea.svelte` derives elapsed whole seconds from `sendingStartedAt` and refreshes the display once per second. The timer is cleared when the request succeeds, fails, times out, or finishes async polling.

### API Calls

`callLLM()` in `src/lib/api.js` sends POST requests to the model's `endpoint` URL with:
- Bearer token authentication using the model's `api_key`
- Retry logic (3 attempts, linear backoff)
- 10-minute timeout per request
- Rate limit (429) handling with automatic retry
- **Async endpoint support** — if the endpoint contains `/async/`, the app detects 202 responses and polls `/data` every 5 seconds until the result is ready

### Async Endpoints

When a model's `endpoint` contains `/async/` (e.g., `http://localhost:8899/async/https%3A%2F%2F...`), the app automatically handles async polling:

1. POST to the endpoint → receives `202 Accepted` with `{"id": "<uuid>"}`
2. Polls `GET <async-mount>/data?key=<uuid>` every 5 seconds
3. Returns the full response when the result is available (15-minute timeout)

The conversation immediately shows a link to the polling URL in a new window after the request is accepted. The link is only a status message and is not included in subsequent conversation history sent to the model.
The elapsed response timer remains visible while polling and disappears when the final response or an error arrives.

This is compatible with [capelin-go](https://github.com/capelin-go) server's async mode. Polling continues in the background even if you switch chats.

- Automatic detection of API type based on endpoint:
  - `/chat/completions` → Chat Completions format (`messages` array)
  - `/responses` → Responses API format (`input` + `instructions`)
- Stateless multi-turn support — the full conversation history is sent in `input` on every request, so no `previous_response_id` is used or stored (works with any OpenAI-compatible `/responses` endpoint)

### Scroll Behavior

When an API call completes, the app only auto-scrolls the messages container if the completed chat is the one currently being viewed. Switching to a different chat while waiting will not cause scroll jumps when the other chat's response arrives.

## Development

The app uses Svelte 4 with Vite. No TypeScript — plain JavaScript throughout.

```bash
npm run dev      # Vite dev server with HMR
npm run build    # Production build to dist/
npm run preview  # Preview production build locally
npm run test     # Run tests
npm run test:watch  # Run tests in watch mode
```
