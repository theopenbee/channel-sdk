import { defineChannel, ConfigError } from "../../dist/index.js";

defineChannel({
  capabilities: process.env.UI_BLOCKS ? { buttons: true, ui_blocks: true } : process.env.BUTTONS ? { buttons: true } : undefined,
  async start(ctx) {
    console.log("starting echo plugin");
    if (process.env.FAIL_CONFIG) {
      throw new ConfigError("token is required");
    }
    if (process.env.FAIL_START) {
      throw new Error("boom");
    }
    ctx.log.info("ready", { channel: ctx.channelId });
    return {
      stop() {
        process.stderr.write("stopped\n");
      },
    };
  },
  async send(msg, ctx, signal) {
    if (process.env.SLOW_SEND) {
      await new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }
    if (msg.ui) {
      const inbound = { chat_id: msg.chat_id, sender_id: msg.session_scope };
      let text;
      try {
        const ui = await ctx.uiAction({ message_id: msg.ui.message_id, block_id: "b1", action: "check", item: 0, checked: true, inbound });
        text = "ui:" + JSON.stringify(ui);
      } catch (err) {
        text = `ui-error:${err.code}:${err.message}`;
      }
      ctx.dispatch({ chat_id: "echo", sender_id: "echo", text });
      return {};
    }
    if (process.env.OBSERVE) {
      ctx.observe(JSON.parse(msg.content));
      return {};
    }
    if (process.env.MIGRATE) {
      ctx.migrateChat(msg.chat_id, "moved");
    }
    let text = msg.content ?? "";
    if (process.env.SAVE_MEDIA) {
      const path = await ctx.saveMedia(Buffer.from("hello media"), "txt");
      text = "saved:" + path;
    }
    ctx.dispatch({ chat_id: "echo", sender_id: "echo", text, raw: JSON.stringify(msg) });
    return { platform_message_id: "pm-1" };
  },
});
