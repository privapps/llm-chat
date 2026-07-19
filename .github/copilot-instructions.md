# Copilot Instructions

## Build and test commands

This is a Svelte 4 + Vite application written in plain JavaScript.

- `npm install` - install local dependencies.
- `npm run dev` - start the Vite development server.
- `npm run build` - create the production bundle in `dist/`.
- `npm run preview` - serve the production bundle locally.
- `npm test` - run the full Vitest suite once.
- `npm run test:watch` - run Vitest in watch mode.
- `npx vitest run src/lib/api.test.js` - run the API utility tests only.
- `npx vitest run src/lib/api.test.js -t "handles 202 async response by polling for result"` - run one API test by name.

`src/lib/api.test.js` and `src/lib/__tests__/api.test.js` are separate API test suites. When changing `src/lib/api.js`, run both suites and keep their request-shape expectations aligned with the current implementation.

## Architecture

- `src/main.js` mounts `App.svelte`; `App.svelte` composes `Sidebar`, `ConfigManager`, and `ChatArea`.
- `src/lib/stores.js` is the shared state boundary. It owns configuration, theme, selected model, in-memory chat sessions, active chat selection, system prompt, and per-chat sending/timer state.
- `src/lib/config.js` loads and validates model/prompt configuration from `localStorage`, persists theme state, and redacts API keys in downloadable configuration.
- `ChatArea.svelte` owns message submission and chat-session updates. It captures the target chat ID, selected model, and system prompt before crossing an async boundary so a response cannot be written to the wrong chat if the user switches sessions while waiting.
- `src/lib/api.js` is the transport layer. It detects Chat Completions versus Responses API endpoints, builds the corresponding request body, applies endpoint rate limiting and retries, handles 202 async wrappers by polling `/data`, extracts response content/reasoning, and sanitizes surfaced errors.
- Async status messages are UI-only: `ChatArea.svelte` filters messages with `isAsyncStatus` out of later model context, while `Message.svelte` renders the status link separately.
- `src/lib/markdown.js` renders assistant Markdown with `marked` and sanitizes the HTML through a strict DOMPurify allowlist before `Message.svelte` inserts it.
- Chat history is in memory only. Configuration and theme survive reloads through `localStorage`.
- `vite.config.js` uses `base: './'` for relative static asset paths. The Pages workflow runs `npm ci`, `npm run build`, and publishes `dist/` to `gh-pages`.

## Repository-specific conventions

- Keep implementation in plain JavaScript and Svelte 4 syntax; do not introduce TypeScript patterns or a new state-management layer.
- Use Svelte store auto-subscriptions (`$store`) in components and update arrays, `Set`, and `Map` values immutably so Svelte reacts to changes.
- Preserve chat isolation: capture request inputs before `await`, update chats by their captured ID, and only scroll when the completed request belongs to the currently viewed chat.
- Preserve the endpoint contract: external endpoints must be HTTPS; HTTP is only valid for `localhost`/`127.0.0.1`; relative paths are supported. `/responses` selects Responses API formatting, and `/async/` enables accepted-request polling.
- Preserve stateless conversations. Send the full filtered message history for each request; do not add `previous_response_id` state.
- Keep API keys out of logs and user-visible errors. Use the existing redaction and error-sanitization paths when adding diagnostics or validation.
- Keep user/config input limits and validation in place (`10,000` characters for user messages, `5,000` for system prompts, and `50,000` bytes for the JSON config editor).
- Preserve Markdown sanitization when changing message rendering; do not render raw model output without passing through `renderMarkdown`.
- Use the existing npm lockfile and CI workflow. Generated `dist/`, Vite caches, dependency directories, and local/generated artifacts are ignored and should not be added to source changes.
