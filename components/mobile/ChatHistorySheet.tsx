"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Sheet } from "./Sheet";
import { deleteConversation, groupConversations, listConversations, relativeStamp, type Conversation } from "@/lib/conversation-history";

/** Past chats on this device. Opened by a tap, so reading storage during render is safe. */
export function ChatHistorySheet({ currentId, onOpen, onDeleted, onClose }: {
  currentId: string;
  onOpen: (c: Conversation) => void;
  onDeleted: (id: string) => void;
  onClose: () => void;
}) {
  const [items, setItems] = useState(listConversations);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? items.filter((c) => `${c.title} ${c.snippet}`.toLowerCase().includes(q)) : items;

  const remove = (id: string) => {
    deleteConversation(id);
    setItems(listConversations());
    onDeleted(id);
  };

  return (
    <Sheet title="Your chats" sub="Kept 3 days on this device" onClose={onClose}>
      {items.length > 0 && (
        <input
          className="pf-in"
          style={{ flex: "none", height: 46, fontSize: 16 }}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search your chats"
          aria-label="Search your chats"
        />
      )}
      {shown.length === 0 && (
        <span className="t-body-soft" style={{ padding: "8px 0 20px" }}>
          {items.length === 0 ? "No chats yet. Ask Bo something and it shows up here." : "No chats match that."}
        </span>
      )}
      {groupConversations(shown).map((g) => (
        <div key={g.label} className="vstack" style={{ gap: 8 }}>
          <span className="t-micro">{g.label}</span>
          {g.items.map((c) => (
            <div key={c.id} className={`row ${c.id === currentId ? "tint-green" : ""}`} style={{ padding: "4px 8px 4px 14px", gap: 6 }}>
              <button
                onClick={() => onOpen(c)}
                className="vstack grow"
                style={{ gap: 1, minWidth: 0, minHeight: 48, justifyContent: "center", background: "none", border: "none", padding: 0, textAlign: "left" }}
              >
                <span className="t-h3 clip">{c.title}</span>
                <span className="t-cap clip">{[relativeStamp(c.at), c.agentMode ? "Bo agent" : null, c.snippet].filter(Boolean).join(" · ")}</span>
              </button>
              <button className="icon-btn" style={{ boxShadow: "none", background: "none", color: "var(--m-ink-soft)", flex: "none" }} onClick={() => remove(c.id)} aria-label={`Delete chat: ${c.title}`}>
                <Trash2 width={17} height={17} />
              </button>
            </div>
          ))}
        </div>
      ))}
    </Sheet>
  );
}
