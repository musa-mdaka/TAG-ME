import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  collection,
  limitToLast,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { Ban, Flag, ImagePlus, Send, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase/config';
import { uploadMarketplaceImage } from '../../firebase/storage';
import {
  markConversationRead,
  sendChatMessage,
  submitReport,
  toggleBlockConversation,
} from '../../services/marketplaceService';
import { ChatMessage, Conversation } from '../../types/marketplace';
import { formatTimestamp, sanitizeExternalUrl } from '../../utils/formatters';

interface MessagingPanelProps {
  conversations: Conversation[];
  role: 'customer' | 'provider';
  initialConversationId?: string;
  onConversationUpdated: () => void;
}

export function MessagingPanel({
  conversations,
  role,
  initialConversationId,
  onConversationUpdated,
}: MessagingPanelProps) {
  const { authReady, user } = useAuth();
  const [selectedId, setSelectedId] = useState<string>(
    initialConversationId || conversations[0]?.conversationId || ''
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [msgLimit, setMsgLimit] = useState(50);
  const [draft, setDraft] = useState('');
  const [attachmentURL, setAttachmentURL] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialConversationId) {
      setSelectedId(initialConversationId);
    } else if (!selectedId && conversations.length > 0) {
      setSelectedId(conversations[0].conversationId);
    }
  }, [initialConversationId, conversations, selectedId]);

  useEffect(() => {
    setMsgLimit(50);
    setAttachmentURL('');
    setNotice('');
  }, [selectedId]);

  const activeConv = conversations.find((c) => c.conversationId === selectedId);

  useEffect(() => {
    if (!authReady || !user || !selectedId) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'conversations', selectedId, 'messages'),
      orderBy('createdAt', 'asc'),
      limitToLast(msgLimit)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => d.data() as ChatMessage));
      },
      (err) => {
        setNotice(err instanceof Error ? err.message : 'Unable to sync messages.');
      }
    );
    return unsub;
  }, [authReady, user, selectedId, msgLimit]);

  useEffect(() => {
    if (!activeConv) return;
    const unread =
      role === 'customer' ? activeConv.unreadByCustomer : activeConv.unreadByProvider;
    if (unread > 0) {
      void markConversationRead(activeConv, role)
        .then(() => onConversationUpdated())
        .catch(() => undefined);
    }
  }, [activeConv, role, onConversationUpdated]);

  const handleUploadImage = async (file: File | undefined) => {
    if (!file || !activeConv) return;
    setNotice('');
    setUploadingImage(true);
    try {
      const url = await uploadMarketplaceImage(
        file,
        'conversations',
        activeConv.conversationId
      );
      setAttachmentURL(url);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConv || (!draft.trim() && !attachmentURL) || activeConv.blockedByUid) return;
    setSending(true);
    try {
      await sendChatMessage(activeConv, draft, attachmentURL);
      setDraft('');
      setAttachmentURL('');
      onConversationUpdated();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleBlock = async () => {
    if (!activeConv || !user) return;
    try {
      const isBlockedByMe = activeConv.blockedByUid === user.uid;
      await toggleBlockConversation(activeConv, !isBlockedByMe);
      onConversationUpdated();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to update block state.');
    }
  };

  const handleReport = async () => {
    if (!activeConv) return;
    try {
      await submitReport({
        targetType: 'conversation',
        targetId: activeConv.conversationId,
        reason: 'Conversation misconduct',
        description: 'Reported from in-app messaging thread.',
      });
      setNotice('Conversation reported for administrator review.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to submit report.');
    }
  };

  if (conversations.length === 0) {
    return (
      <div className="rounded-xl bg-white border border-[#E5EAF0] p-8 text-center">
        <p className="font-display text-base font-bold text-[#172337]">
          No conversations yet
        </p>
        <p className="mt-1 text-sm text-[#5B6B82]">
          Start a message from any live service provider profile to see threads here.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white border border-[#E5EAF0] overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[480px]">
      <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-[#E5EAF0] divide-y divide-[#E5EAF0]">
        {conversations.map((c) => {
          const title = role === 'customer' ? c.providerName : c.customerName;
          const unread = role === 'customer' ? c.unreadByCustomer : c.unreadByProvider;
          const active = c.conversationId === selectedId;
          return (
            <button
              key={c.conversationId}
              type="button"
              onClick={() => setSelectedId(c.conversationId)}
              className={`w-full text-left p-4 transition-colors cursor-pointer ${
                active ? 'bg-[#F7F9FC]' : 'bg-white hover:bg-[#FAFBFD]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-[#172337] truncate">
                  {title}
                </span>
                {unread > 0 && (
                  <span className="font-mono tabular-nums text-xs font-bold text-[#0F766E]">
                    {unread} new
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-[#5B6B82] truncate">{c.lastMessage}</p>
            </button>
          );
        })}
      </div>

      <div className="md:col-span-8 flex flex-col justify-between">
        {activeConv ? (
          <>
            <div className="px-5 py-3.5 border-b border-[#E5EAF0] flex items-center justify-between gap-3">
              <div>
                <p className="font-display text-sm font-bold text-[#162D50]">
                  {role === 'customer' ? activeConv.providerName : activeConv.customerName}
                </p>
                <p className="text-xs text-[#5B6B82]">
                  {activeConv.blockedByUid ? 'Conversation blocked' : 'Direct message thread'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleBlock()}
                  className="px-2.5 py-1.5 rounded-lg border border-[#E5EAF0] text-xs text-[#5B6B82] hover:text-[#172337] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  {activeConv.blockedByUid === user?.uid ? 'Unblock' : 'Block'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleReport()}
                  className="px-2.5 py-1.5 rounded-lg border border-[#E5EAF0] text-xs text-[#D9534F] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Report
                </button>
              </div>
            </div>

            <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[360px] bg-[#FAFBFD]">
              {messages.length >= msgLimit && (
                <div className="text-center pb-2">
                  <button
                    type="button"
                    onClick={() => setMsgLimit((prev) => prev + 50)}
                    className="px-3 py-1 rounded-md border border-[#E5EAF0] bg-white text-xs font-semibold text-[#162D50] hover:bg-[#F7F9FC] cursor-pointer"
                  >
                    Load older messages
                  </button>
                </div>
              )}

              {messages.map((m) => {
                const mine = m.senderUid === user?.uid;
                const safeAttachment = sanitizeExternalUrl(m.attachmentURL);
                return (
                  <div
                    key={m.messageId}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[78%] rounded-xl px-4 py-2.5 text-sm space-y-2 ${
                        mine
                          ? 'bg-[#162D50] text-white'
                          : 'bg-white border border-[#E5EAF0] text-[#172337]'
                      }`}
                    >
                      {safeAttachment && (
                        <a href={safeAttachment} target="_blank" rel="noreferrer">
                          <img
                            src={safeAttachment}
                            alt="Message attachment"
                            className="max-h-48 rounded-lg object-cover border border-white/15"
                          />
                        </a>
                      )}
                      <p>{m.text}</p>
                    </div>
                    <span className="mt-1 text-[11px] text-[#5B6B82]">
                      {formatTimestamp(m.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>

            {attachmentURL && (
              <div className="px-4 py-2 bg-[#F7F9FC] border-t border-[#E5EAF0] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#162D50]">
                  <img
                    src={attachmentURL}
                    alt="Attachment preview"
                    className="w-10 h-10 rounded object-cover border border-[#E5EAF0]"
                  />
                  <span>Image ready to send</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachmentURL('')}
                  aria-label="Remove attachment"
                  className="p-1 text-[#5B6B82] hover:text-[#D9534F] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {notice && (
              <div
                role="status"
                aria-live="polite"
                className="px-5 py-2 text-xs text-[#162D50] bg-[#F7F9FC] border-t border-[#E5EAF0]"
              >
                {notice}
              </div>
            )}

            <form
              onSubmit={handleSend}
              className="p-3.5 border-t border-[#E5EAF0] flex items-center gap-2 bg-white"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleUploadImage(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={uploadingImage || Boolean(activeConv.blockedByUid)}
                onClick={() => fileInputRef.current?.click()}
                title="Attach image"
                aria-label="Attach image"
                className="p-2 rounded-lg border border-[#E5EAF0] text-[#5B6B82] hover:text-[#162D50] disabled:opacity-40 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
              <input
                value={draft}
                disabled={Boolean(activeConv.blockedByUid)}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  activeConv.blockedByUid
                    ? 'Messaging disabled while blocked'
                    : uploadingImage
                      ? 'Uploading image...'
                      : 'Write a message...'
                }
                className="flex-1 px-3.5 py-2 rounded-lg border border-[#E5EAF0] text-sm"
              />
              <button
                type="submit"
                disabled={
                  sending ||
                  uploadingImage ||
                  (!draft.trim() && !attachmentURL) ||
                  Boolean(activeConv.blockedByUid)
                }
                className="px-4 py-2 rounded-lg bg-[#0F766E] hover:bg-[#0D625B] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                Send
              </button>
            </form>
          </>
        ) : (
          <div className="p-8 text-sm text-[#5B6B82]">Select a conversation.</div>
        )}
      </div>
    </div>
  );
}
