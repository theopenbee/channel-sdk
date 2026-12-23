# @theopenbee/channel-sdk

Node.js SDK for building openbee channel plugins. It implements the stdio JSON-RPC protocol described in [`docs/channel-plugin-protocol.md`](https://github.com/theopenbee/openbee/blob/main/docs/channel-plugin-protocol.md), so a plugin only has to connect to its chat platform.

Requires Node.js 20 or newer.

```sh
npm install @theopenbee/channel-sdk
```

## Usage

```js
import { defineChannel, ConfigError } from "@theopenbee/channel-sdk";

defineChannel({
  async start(ctx) {
    if (!ctx.config.token) throw new ConfigError("token is required");
    const client = await connect(ctx.config.token);
    client.on("message", (m) =>
      ctx.dispatch({ chat_id: m.channelId, sender_id: m.authorId, message_id: m.id, text: m.text }),
    );
    return { stop: () => client.close() };
  },
  async send(msg, ctx, signal) {
    await deliver(msg, { signal });
  },
});
```

## What the SDK handles

- Line-delimited JSON-RPC framing on stdin/stdout, request ids, `$/cancelRequest` (exposed as the `AbortSignal` passed to `send`).
- `initialize`: builds the context and calls `start`. Throwing `ConfigError` reports a config problem (`-32001`) and openbee will not restart the plugin; any other error exits the process so openbee restarts it.
- `shutdown` and stdin EOF: calls `stop` and exits. A plugin must never outlive openbee.
- `console.log`, `console.info` and `console.debug` are redirected to stderr so they cannot corrupt the protocol stream; stderr lines end up in the openbee log.
- Uncaught exceptions and unhandled rejections are written to stderr and exit with code 1.

## Buttons

Set `capabilities: { buttons: true }` next to `start` and `send` when the platform can show buttons. openbee then adds `buttons` (`{ label, text, style? }`) to some `send` requests, always together with `content`. A click answers for the clicking user: dispatch an inbound message with the button's `text`, the clicker as `sender_id`, the `chat_id` and `session_scope` of that send, and the id of the message that carried the buttons as `message_id`. See [Buttons](https://github.com/theopenbee/openbee/blob/main/docs/channel-plugin-protocol.md#buttons) in the protocol.

## UI blocks

Set `capabilities: { ui_blocks: true }` when the platform can draw components such as charts, checklists and forms. A `send` whose message has `openbee-ui` blocks then also carries `ui`: `message_id` plus `parts`, the message in order. A part has `text` (Markdown) and, for a component, `block` (`UIBlock`) and `state` once a user has acted. `content` still holds the whole message as Markdown.

When a user ticks an item or submits a form, call `ctx.uiAction(...)` with the `message_id`, the block's `id`, the action (`check` with `item` and `checked`, or `submit` with `values`) and `inbound` naming the user and chat. It resolves with the message's `ui` and every part's current state, so the plugin can redraw the message. A submitted form also reaches the agent as the user's reply. It rejects with `RpcError`: `code` is `CODE_UI_SUBMITTED` when the form was already sent, `CODE_UI_NOT_FOUND` for an unknown message or block, `CODE_INVALID_PARAMS` for bad values. See [UI blocks](https://github.com/theopenbee/openbee/blob/main/docs/channel-plugin-protocol.md#ui-blocks) in the protocol.

## Observed messages

`ctx.observe(msg)` records a group message that is not addressed to the bot, so a watcher worker can digest it later. openbee never replies to, reacts to, or creates tasks from it; older openbee versions ignore it.

| Field | Rule |
|---|---|
| `chat_id`, `sender_id` | Required; `chat_id` is the same value `dispatch` uses for that chat (no `:`) |
| `chat_name`, `sender_name` | Optional display names |
| `message_id` | Optional, same form as the inbound `message_id`; used for dedup |
| `text`, `attachments` | At least one; attachments carry `type` and `name` with `path: ""`, do not download media |
| `context`, `time` | Optional JSON object; Unix ms |

## Context

| Field | Description |
|---|---|
| `channelId` | Channel id from the manifest |
| `config` | The plugin's saved settings, with defaults applied and `enabled` and `bot_name` removed |
| `botName` | The configured bot display name |
| `language` | openbee UI language (`en` or `zh`) |
| `dataDir` | Private writable directory for this plugin |
| `mediaDir` | Directory where inbound attachments must be stored |
| `dispatch(msg)` | Hand an inbound message to openbee |
| `observe(msg)` | Record a group message not addressed to the bot (`ObservedMessage`); openbee never replies to it |
| `migrateChat(fromChatId, toChatId)` | Tell openbee a chat got a new id, so pending and running tasks follow it |
| `uiAction(action)` | Report a click on a component from `send.ui`; resolves with the updated `ui` |
| `saveMedia(data, ext)` | Write an attachment into `mediaDir` and return its path |
| `log.debug/info/warn/error(message, fields?)` | Structured logs in the openbee log |

## Development

```sh
npm install
npm test
```

`npm install` also builds `dist/`; run `npm run build` after changing `src/`.
