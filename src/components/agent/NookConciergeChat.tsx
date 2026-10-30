"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  Send,
  Bot,
  RotateCcw,
  ChevronDown,
  User,
  Ticket,
  Maximize2,
  Minimize2,
} from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const ROLE_CONFIGS = {
  GUEST: {
    badge: "Diner Concierge",
    subtitle: "Real-time menus, policies & live tables",
    welcome:
      "Hello! I am your **Nook Dining Concierge**. I can help you find restaurants, check dietary needs (Vegan, Halal, Gluten-Free), review dining policies (Parking, Pets, Corkage), and instantly reserve tables with scannable passes. How may I assist you today?",
    placeholder: "e.g. Find pet-friendly dinner with parking for 2 tonight...",
    suggestions: [
      "🍝 Pet-friendly Italian dinner in Colombo",
      "✨ Romantic rooftop table for 2 tomorrow night",
      "🌾 Gluten-free and peanut-safe dining spots",
      "🍷 Venues allowing Corkage / BYOB",
    ],
  },
  HOST: {
    badge: "Host Portfolio Copilot",
    subtitle: "Portfolio analytics, table inventory & operations",
    welcome:
      "Welcome, Host! I am your **Nook Portfolio Copilot**. I can summarize today's bookings across your venues, calculate table capacity utilization, review menus and policies, and provide operational recommendations.",
    placeholder: "e.g. How are my bookings and table occupancy today?",
    suggestions: [
      "📊 How many bookings and seated guests today?",
      "🪑 Show table capacity and zone distribution",
      "🍽️ Review signature dishes and menu allergen flags",
      "🚗 Review parking and corkage policies",
    ],
  },
  MANAGER: {
    badge: "Floor Ops Assistant",
    subtitle: "Live floor management & reservation check-ins",
    welcome:
      "Hello Manager! I am your **Nook Floor Ops Assistant**. I can track today's arrivals, alert you to overdue diners (>15 min late), check in arriving guests, and immediately release no-show tables to keep your floor turnover high.",
    placeholder: "e.g. Show today's arrival status or overdue reservations...",
    suggestions: [
      "⏳ Any overdue arrivals (>15 mins late)?",
      "🛎️ Today's confirmed vs seated table stats",
      "✅ Check in a guest reservation",
      "⚠️ Mark overdue booking as No-Show",
    ],
  },
};

export default function NookConciergeChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [userRole, setUserRole] = useState<"GUEST" | "HOST" | "MANAGER">("GUEST");
  const [userName, setUserName] = useState<string>("");

  const roleConfig = ROLE_CONFIGS[userRole] || ROLE_CONFIGS.GUEST;

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome-1",
      role: "assistant",
      content: ROLE_CONFIGS.GUEST.welcome,
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Detect logged-in user role
  useEffect(() => {
    async function fetchUserRole() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          if (data?.user) {
            const role = data.user.role === "HOST" ? "HOST" : data.user.role === "MANAGER" ? "MANAGER" : "GUEST";
            setUserRole(role);
            setUserName(data.user.name || "");
            const config = ROLE_CONFIGS[role];
            setMessages([
              {
                id: `welcome-${Date.now()}`,
                role: "assistant",
                content: config.welcome,
              },
            ]);
          }
        }
      } catch (err) {
        console.error("Failed to load user role for AI concierge:", err);
      }
    }
    fetchUserRole();
  }, []);

  // Auto-scroll to bottom of chat
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      inputRef.current?.focus();
    }
  }, [isOpen, messages, isLoading]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || input).trim();
    if (!text || isLoading) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: text,
    };

    const newHistory = [...messages, userMessage];
    setMessages(newHistory);
    setInput("");
    setIsLoading(true);

    // Create placeholder for assistant streaming response
    const assistantMessageId = `assistant-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: assistantMessageId,
        role: "assistant",
        content: "",
      },
    ]);

    try {
      const payloadMessages = newHistory.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: payloadMessages }),
      });

      if (!res.ok) {
        throw new Error("Unable to connect to concierge service.");
      }

      if (!res.body) {
        throw new Error("No response stream received.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        accumulated += chunk;

        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMessageId
              ? { ...msg, content: accumulated }
              : msg
          )
        );
      }
    } catch {
      // Friendly, professional English fallback - never show raw technical error messages
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantMessageId
            ? {
                ...msg,
                content:
                  "I'm temporarily experiencing connectivity issues. You can explore our live dining venues directly on the explore page, or try asking your question again in a moment.",
              }
            : msg
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: "assistant",
        content: roleConfig.welcome,
      },
    ]);
  };

  // Helper to detect booking link inside text
  const extractBookingLink = (content: string) => {
    const match = content.match(/\/bookings\?id=[a-zA-Z0-9_\-]+/);
    return match ? match[0] : null;
  };

  return (
    <>
      {/* Floating Activation Bubble */}
      {!isOpen && (
        <div className="fixed bottom-20 md:bottom-6 right-5 z-40">
          <button
            onClick={() => setIsOpen(true)}
            aria-label="Open Nook Concierge"
            className="group relative flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-tangerine-500 via-orange-500 to-amber-500 text-black font-black text-xs shadow-2xl shadow-tangerine-500/30 hover:scale-105 active:scale-95 transition-all duration-300 border border-tangerine-400/50"
          >
            <div className="relative">
              <Bot className="w-5 h-5 text-black" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-black animate-pulse" />
            </div>
            <span className="tracking-tight hidden sm:inline">
              {userRole === "HOST" ? "Host Copilot" : userRole === "MANAGER" ? "Floor Assistant" : "Ask Nook Concierge"}
            </span>
            <span className="tracking-tight sm:hidden">
              {userRole === "HOST" ? "Host AI" : userRole === "MANAGER" ? "Floor AI" : "AI Concierge"}
            </span>
            <Sparkles className="w-3.5 h-3.5 text-black/80 animate-spin-slow" />
          </button>
        </div>
      )}

      {/* Main Chat Modal Window */}
      {isOpen && (
        <div
          className={`fixed z-50 transition-all duration-300 flex flex-col overflow-hidden shadow-2xl backdrop-blur-2xl bg-neutral-950/95 border border-neutral-800 ${
            isExpanded
              ? "inset-4 sm:inset-10 rounded-3xl"
              : "bottom-20 md:bottom-6 right-4 sm:right-6 w-[calc(100vw-32px)] sm:w-[420px] h-[580px] max-h-[85vh] rounded-3xl"
          }`}
        >
          {/* Header Bar */}
          <div className="p-4 bg-gradient-to-r from-neutral-900 to-neutral-950 border-b border-neutral-800 flex items-center justify-between text-white select-none">
            <div className="flex items-center gap-3">
              <div className="relative p-2 rounded-xl bg-gradient-to-br from-tangerine-500/20 to-orange-500/10 border border-tangerine-500/30">
                <Bot className="w-5 h-5 text-tangerine-400" />
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="font-black text-sm tracking-tight">Nook Concierge</h3>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-tangerine-500/20 text-tangerine-400 border border-tangerine-500/30">
                    {roleConfig.badge}
                  </span>
                </div>
                <p className="text-[10px] text-neutral-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{userName ? `${userName} • ` : ""}{roleConfig.subtitle}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-neutral-400">
              <button
                onClick={handleResetChat}
                className="p-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors"
                title="Restart Conversation"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors hidden sm:block"
                title={isExpanded ? "Collapse" : "Expand"}
              >
                {isExpanded ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-neutral-800 hover:text-white transition-colors"
                title="Close Concierge"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4 text-xs font-medium">
            {messages.map((m) => {
              const isUser = m.role === "user";
              const bookingLink = !isUser ? extractBookingLink(m.content) : null;

              return (
                <div
                  key={m.id}
                  className={`flex gap-2.5 ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser && (
                    <div className="w-7 h-7 rounded-xl bg-tangerine-500/20 border border-tangerine-500/30 flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4 text-tangerine-400" />
                    </div>
                  )}

                  <div
                    className={`p-3.5 rounded-2xl max-w-[85%] leading-relaxed space-y-2 whitespace-pre-wrap ${
                      isUser
                        ? "bg-gradient-to-r from-tangerine-500 to-orange-500 text-black font-semibold rounded-tr-none shadow-md"
                        : "bg-neutral-900/90 text-neutral-200 border border-neutral-800/90 rounded-tl-none shadow-sm"
                    }`}
                  >
                    <div>{m.content}</div>

                    {/* Interactive Direct Booking Pass Card */}
                    {bookingLink && (
                      <div className="pt-2">
                        <Link
                          href={bookingLink}
                          className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs transition-transform active:scale-95 shadow-md"
                        >
                          <Ticket className="w-4 h-4" />
                          <span>View Your Booking Pass</span>
                        </Link>
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="w-7 h-7 rounded-xl bg-neutral-800 border border-neutral-700 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4 text-neutral-300" />
                    </div>
                  )}
                </div>
              );
            })}

            {/* Live Typing & Reasoning Indicator */}
            {isLoading && (
              <div className="flex items-center gap-2 text-neutral-400 text-[11px] italic animate-pulse pl-1">
                <Bot className="w-3.5 h-3.5 text-tangerine-400" />
                <span>Nook Concierge is checking menus, policies and live tables...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions (Shown when only welcome message is present) */}
          {messages.length <= 1 && (
            <div className="px-4 py-2 border-t border-neutral-800/50 bg-neutral-950/50">
              <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block mb-1.5">
                Suggested Actions ({userRole === "HOST" ? "Host" : userRole === "MANAGER" ? "Manager" : "Diner"})
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1">
                {roleConfig.suggestions.map((suggestion, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSendMessage(suggestion)}
                    className="px-2.5 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-neutral-300 text-[11px] font-semibold border border-neutral-800 whitespace-nowrap transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input Footer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 bg-neutral-900/60 border-t border-neutral-800 flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={roleConfig.placeholder}
              className="flex-1 bg-neutral-950 border border-neutral-800 text-white text-xs px-3.5 py-2.5 rounded-xl outline-none focus:border-tangerine-500 transition-colors placeholder:text-neutral-500"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="p-2.5 rounded-xl bg-gradient-to-r from-tangerine-500 to-orange-500 hover:from-tangerine-400 hover:to-orange-400 disabled:opacity-40 text-black font-bold transition-all shrink-0"
              title="Send Inquiry"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
