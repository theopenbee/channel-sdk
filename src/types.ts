export type AttachmentType = "image" | "audio" | "video" | "document" | "sticker";

export interface Attachment {
  type: AttachmentType;
  path: string;
  name?: string;
}

export interface InboundMessage {
  chat_id: string;
  sender_id: string;
  session_scope?: string;
  message_id?: string;
  text?: string;
  attachments?: Attachment[];
  raw?: string;
  context?: Record<string, unknown>;
  time?: number;
}

export interface ObservedMessage {
  chat_id: string;
  chat_name?: string;
  sender_id: string;
  sender_name?: string;
  message_id?: string;
  text?: string;
  attachments?: Attachment[];
  context?: Record<string, unknown>;
  time?: number;
}

export interface ReplyTo {
  message_id?: string;
  raw?: string;
}

export interface Button {
  label: string;
  text: string;
  style?: "danger";
}

export type UIBlockType = "chart" | "steps" | "cards" | "swatches" | "metrics" | "checklist" | "form";

export interface UISeries {
  name?: string;
  values: number[];
}

export interface UIStep {
  title: string;
  body?: string;
  image?: string;
}

export interface UICard {
  title: string;
  subtitle?: string;
  body?: string;
  image?: string;
  url?: string;
  tag?: string;
}

export interface UIColor {
  name?: string;
  hex: string;
  note?: string;
}

export interface UIMetric {
  label: string;
  value: string;
  change?: string;
  tone?: "positive" | "negative" | "neutral";
  note?: string;
}

export interface UIItem {
  label: string;
  checked?: boolean;
}

export type UIInput = "text" | "number" | "slider" | "select" | "toggle";

export interface UIField {
  name: string;
  label: string;
  input: UIInput;
  placeholder?: string;
  options?: string[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  value?: string;
  required?: boolean;
}

export interface UIBlock {
  type: UIBlockType;
  id?: string;
  title?: string;
  chart?: "bar" | "line" | "pie";
  unit?: string;
  labels?: string[];
  series?: UISeries[];
  steps?: UIStep[];
  cards?: UICard[];
  colors?: UIColor[];
  metrics?: UIMetric[];
  items?: UIItem[];
  fields?: UIField[];
  submit?: string;
}

export interface UIState {
  checked?: boolean[];
  values?: Record<string, string>;
}

export interface UIPart {
  text?: string;
  block?: UIBlock;
  state?: UIState;
}

export interface UIMessage {
  message_id: string;
  parts: UIPart[];
}

interface UIActionBase {
  message_id: string;
  block_id: string;
  inbound: InboundMessage;
}

export type UIAction =
  | (UIActionBase & { action: "check"; item: number; checked: boolean })
  | (UIActionBase & { action: "submit"; values: Record<string, string> });

export interface SendRequest {
  session_key: string;
  chat_id: string;
  session_scope: string;
  proactive: boolean;
  reply_to?: ReplyTo;
  content?: string;
  media?: { path: string; name: string };
  buttons?: Button[];
  ui?: UIMessage;
}

export interface SendResult {
  platform_message_id?: string;
}

export interface InitializeParams {
  protocol_version: number;
  openbee_version: string;
  channel_id: string;
  language: string;
  bot_name: string;
  config: Record<string, unknown>;
  data_dir: string;
  media_dir: string;
}

export type LogFields = Record<string, unknown>;

export interface Logger {
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
}

export interface ChannelContext {
  channelId: string;
  config: Record<string, unknown>;
  botName: string;
  language: string;
  dataDir: string;
  mediaDir: string;
  openbeeVersion: string;
  dispatch(message: InboundMessage): void;
  observe(message: ObservedMessage): void;
  migrateChat(fromChatId: string, toChatId: string): void;
  uiAction(action: UIAction): Promise<UIMessage>;
  saveMedia(data: Uint8Array, ext: string): Promise<string>;
  log: Logger;
}

export interface ChannelHandle {
  stop?: () => void | Promise<void>;
}

export interface ChannelCapabilities {
  buttons?: boolean;
  ui_blocks?: boolean;
}

export interface ChannelDefinition {
  capabilities?: ChannelCapabilities;
  start(ctx: ChannelContext): Promise<ChannelHandle | void> | ChannelHandle | void;
  send(message: SendRequest, ctx: ChannelContext, signal: AbortSignal): Promise<SendResult | void> | SendResult | void;
}
