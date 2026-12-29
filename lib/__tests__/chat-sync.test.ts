import test from "node:test";
import assert from "node:assert/strict";
import { mergeChatMessages, type SyncedChatMessage } from "../chat-sync";

test("Chat Sync — merges new messages, deduplicates by id, and keeps chronological order", () => {
  const existing: SyncedChatMessage[] = [
    {
      id: "msg-1",
      sender: "CANDIDATE",
      senderName: "Ivan Gunawan",
      text: "Selamat pagi",
      date: "2026-12-21T07:17:00.000Z",
    },
    {
      id: "msg-2",
      sender: "ADMIN",
      senderName: "Super Admin",
      text: "hai",
      date: "2026-12-22T07:05:00.000Z",
    },
  ];

  const incoming: SyncedChatMessage[] = [
    // Duplicate of msg-2
    {
      id: "msg-2",
      sender: "ADMIN",
      senderName: "Super Admin",
      text: "hai",
      date: "2026-12-22T07:05:00.000Z",
    },
    // New message from FloatingChatWidget
    {
      id: "msg-3",
      sender: "ADMIN",
      senderName: "Super Admin",
      text: "halo",
      date: "2026-12-28T00:56:00.000Z",
    },
  ];

  const merged = mergeChatMessages(existing, incoming);
  assert.equal(merged.length, 3);
  assert.deepEqual(
    merged.map((m) => m.id),
    ["msg-1", "msg-2", "msg-3"],
  );
});

test("Chat Sync — returns original array reference when incoming has no changes", () => {
  const existing: SyncedChatMessage[] = [
    {
      id: "msg-1",
      sender: "CANDIDATE",
      senderName: "Ivan Gunawan",
      text: "hai",
      date: "2026-12-22T07:05:00.000Z",
    },
  ];

  const merged = mergeChatMessages(existing, [
    {
      id: "msg-1",
      sender: "CANDIDATE",
      senderName: "Ivan Gunawan",
      text: "hai",
      date: "2026-12-22T07:05:00.000Z",
    },
  ]);

  assert.strictEqual(merged, existing);
});
