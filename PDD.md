Task: Create a plain web app using Svelte.js with the following specifications. Implement all features as described. Use Vite + Svelte (latest stable). The app should be fully client-side, served as static files.

---

## 1. Configuration Management

- Allow the user to upload a configuration file (JSON format). On upload, parse and validate the config. If valid, save it to `localStorage` under a key (e.g., `appConfig`). If invalid, display an error message (e.g., a toast or notification), revert to the previously stored config (or default config if none stored), and disable the upload button until another file is chosen.
- Provide a button to download the current config. If no config has been saved (i.e., first visit), download a default sample config (see below).
- Default config structure (JSON):

```json
{
  "models": [
    {
      "name": "gpt-5-mini",
      "endpoint": "https://api.openai.com/v1/chat/completions",
      "api_key": "YOUR_API_KEY_HERE",
      "model": "gpt-5-mini",
      "reasoning": {
        "effort": "medium"
      }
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

- The `apiKey` field holds the user's OpenAI API key.
- On app load, read the config from `localStorage`. If none exists, use the default sample config but do NOT persist it automatically (user must upload/use it). However, the download button should still provide the default sample config when no config is stored.

## 2. Layout

- Two-column layout: left sidebar (20% width) and right main content area (80% width). Use a minimal, clean design. Plain CSS or a minimal framework like Pico.css (optional). No heavy UI libraries.

### Left Sidebar (Menu)

- At the top, a dropdown `<select>` to choose a model from `config.models`. The selected model should apply to the next message only (do not reset the current chat).
- Below the dropdown, a list of buttons, one for each prompt in `config.prompts`. Clicking a button should:
  - Set the system prompt `<textarea>` in the main area to the prompt's `systemPrompt`.
  - Clear the user input and conversation display? No, it should only update the system prompt box. The existing conversation remains, but new messages will use the new system prompt. (The system prompt can be manually edited in the textarea later.)
- Below the prompt buttons, a section titled "Ongoing Chats". This list shows all active chat sessions (stored in-memory only, no persistence). Each item in the list displays a short preview (e.g., first message or "New Chat") and a delete button (trash icon). Clicking on a chat item (not the delete button) switches the main area to that conversation, making it the active session. Deleting a chat removes it from the list; if the deleted chat was the active one, the main area should show an empty state (e.g., "Select or create a chat"). The list must be reactive – any changes (new chat, deletion) should reflect immediately.

### Main Content Area

- Top section: System prompt box – a multi-line `<textarea>` (rows, say 3) that displays the current system prompt. It can be edited manually by the user. Auto-populated when a prompt button is clicked.
- Below the system prompt box: User input box – also a multi-line `<textarea>` (rows 5) for typing messages, with a "Send" button adjacent (or below). Pressing Enter (with Shift?) can send; we'll use button click.
- Below the user input: The conversation display area. Show messages in a scrollable container. Each message should be displayed in a chat bubble: user messages aligned right, assistant messages aligned left. Assistant messages MUST be rendered as Markdown (use a library like `marked` or `svelte-markdown`). Support for code blocks, bold, lists, etc.
- The conversation display should auto-scroll to the latest message on new messages.

## 3. Chat Interaction

- When the user clicks "Send":
  1. Get the current system prompt (from the textarea) and the user input.
  2. Validate that both fields are non-empty. If not, show a hint.
  3. Append a new user message object to the active chat's message array (`{ role: "user", content: userInput }`).
  4. If the active chat is new (i.e., no messages yet), create a new chat session object and add it to the list of ongoing chats (with a preview like the first few words or "New Chat").
  5. Send a request to the OpenAI Chat Completions endpoint:
     - URL: from the selected model's `endpoint` field (full URL including `/chat/completions`).
     - Method: POST.
     - Headers: `Authorization: Bearer {apiKey}`, `Content-Type: application/json`.
     - Body: `{ model: model.name, messages: [ { role: "system", content: systemPrompt }, ...chatMessages ] }`.
     - Note: the conversation history includes the system message and all previous user/assistant messages.
  6. On success: append the assistant response as a new message (`{ role: "assistant", content: response.choices[0].message.content }`). Render with Markdown.
  7. On error: display an error message as a new assistant message (e.g., "Error: [error details]") and do not append the failed assistant content. Show the error in a styled manner (e.g., red background).
- Changing the model dropdown only affects subsequent messages; it does not alter the conversation history or the current system prompt.

## 4. In-Memory Chat Storage

- Store all chat sessions in a Svelte reactive store (or simple array with reactivity). No persistence to `localStorage`.
- The chat list in the sidebar should reflect the current state reactively.
- When the app loads, there are no chats. An empty state is shown. The first message sent creates a new chat.

## 5. Visual & UX Details

- Minimal style: clean fonts (system font stack), light background, subtle borders, padding.
- Use a consistent color scheme (e.g., blue for user messages, gray for assistant).
- The sidebar should have a background color slightly different from the main area.
- The delete button in the chat list should be small and appear on hover or always visible.
- Error notifications for config upload should be temporary (e.g., dismiss after 3 seconds).
- Responsiveness is not required; assume desktop viewport.

## 6. Code Structure

- Provide the entire application code as a single Svelte file (`App.svelte`) or split into components (e.g., `Sidebar.svelte`, `ChatArea.svelte`, `Message.svelte`). If splitting, include all necessary files with clear import paths.
- Use Svelte 4 syntax (or Svelte 5 with runes if preferred) – but ensure it works with standard Svelte setup.
- Include a `package.json` with required dependencies (e.g., `marked` for Markdown rendering). Assume Vite as build tool.

---

**Important:** 
- The app must be functional and complete. Handle edge cases (empty input, network failure, missing API key, etc.).
- Do not use TypeScript; use plain JavaScript.
- Use CSS (no UI framework, unless you choose a very minimal one like Pico.css – if so, include via CDN in `index.html`).
- Provide clear comments in code for key sections.

Generate the full source code for the app.
