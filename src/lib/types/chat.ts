export type ChatConversationKind = 'direct' | 'group';

export type ChatMessageKind = 'message' | 'system';

/** CRM records a message can link to. `activity` covers notes and touchpoints. */
export type ChatLinkType =
  | 'client'
  | 'business'
  | 'task'
  | 'activity'
  | 'appointment';

export interface ChatLinkInput {
  entityType: ChatLinkType;
  entityId: number;
}

/**
 * A link resolved for display. Only names and titles: never note bodies,
 * SSNs or logins. `available` is false when the record was deleted or the
 * viewer can't read that kind of record.
 */
export interface ChatLink extends ChatLinkInput {
  available: boolean;
  title: string;
  subtitle: string | null;
  /** Client the record belongs to (for building links). */
  clientId: number | null;
  businessId: number | null;
  /** Activities: work, contact, note, appointment, payment or system. */
  category: string | null;
  /** Appointments: the id used in /appointments/[id] (Square id if any). */
  pageId?: string | null;
  /** attached: paperclip or Share in chat; inline: an @ reference. */
  source?: 'attached' | 'inline';
}

export interface ChatMember {
  staffId: number;
  name: string;
  /** Inactive staff can't chat; a direct chat with them is read-only. */
  active: boolean;
  /** For read receipts. */
  lastReadMessageId: number | null;
}

export interface ChatMessage {
  id: number;
  conversationId: number;
  kind: ChatMessageKind;
  senderStaffId: number | null;
  senderName: string | null;
  /** Empty when the message was deleted. */
  body: string;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  links: ChatLink[];
}

export interface ChatLastMessage {
  id: number;
  kind: ChatMessageKind;
  senderStaffId: number | null;
  senderName: string | null;
  /** First 200 characters; null when deleted. */
  preview: string | null;
  deleted: boolean;
  /** The message @mentions me. */
  mentionsMe: boolean;
}

export interface ChatConversation {
  id: number;
  kind: ChatConversationKind;
  /** The group's title, or the other person's name for a direct chat. */
  title: string;
  /** The group's own title (null for direct chats). */
  groupTitle: string | null;
  createdAt: string;
  lastMessageAt: string | null;
  muted: boolean;
  lastReadMessageId: number | null;
  unreadCount: number;
  /** Unread messages that @mention me (counted even when muted). */
  unreadMentions: number;
  lastMessage: ChatLastMessage | null;
  members: ChatMember[];
}

export interface ChatMessagesPage {
  /** Oldest first. */
  messages: ChatMessage[];
  hasMore: boolean;
}

/** Payloads sent on the private Realtime topic `chat:user:<uid>`. */
export type ChatRealtimeEvent =
  | 'message.new'
  | 'message.updated'
  | 'conversation.updated'
  | 'read';

export interface ChatRealtimePayload {
  conversationId: number;
  messageId?: number;
}

/** An item offered by the @ picker. */
export interface ChatReference {
  type: ChatLinkType;
  id: number;
  /** Short label inserted as "@Label". */
  label: string;
  /** Kind and context, shown under the label in the picker. */
  detail: string;
  /** Date to show with the detail (formatted on the device). */
  at?: string | null;
  /** at is a time of day too (appointments). */
  atHasTime?: boolean;
  /** Clients and businesses: can be opened to pick one of their records. */
  drill?: boolean;
}
