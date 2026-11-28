import { useState, useRef, useEffect } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Send, Phone, Mail, Clock } from "lucide-react";

interface Message {
  id: number;
  text: string;
  from: "user" | "support";
  time: string;
  status: "sent" | "delivered" | "read";
}

const initialMessages: Message[] = [
  {
    id: 1,
    text: "Добро пожаловать в поддержку ATLANTIC PAYMENTS! Чем могу помочь?",
    from: "support",
    time: "10:00",
    status: "read",
  },
];

function formatTime() {
  return new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

export default function Support() {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const sendMessage = () => {
    const text = input.trim();
    if (!text) return;

    const userMsg: Message = {
      id: Date.now(),
      text,
      from: "user",
      time: formatTime(),
      status: "sent",
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    setTimeout(() => {
      setMessages((prev) =>
        prev.map((m) => (m.id === userMsg.id ? { ...m, status: "delivered" as const } : m))
      );
    }, 600);

    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      const reply: Message = {
        id: Date.now() + 1,
        text: "Спасибо за обращение! Наш специалист ответит в ближайшее время.",
        from: "support",
        time: formatTime(),
        status: "read",
      };
      setMessages((prev) => [
        ...prev.map((m) => (m.id === userMsg.id ? { ...m, status: "read" as const } : m)),
        reply,
      ]);
    }, 2200);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <AppLayout>
      <div className="flex flex-col h-[calc(100dvh-4rem)] md:h-screen min-h-0">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-line bg-surface">
          <div className="flex flex-wrap gap-3 items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-ink font-mono">Чат поддержки</h1>
              <p className="text-muted text-sm mt-0.5">Среднее время ответа — 5 минут</p>
            </div>
            <span className="flex items-center gap-2 text-success text-sm">
              <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
              Онлайн
            </span>
          </div>
        </div>

        {/* Contact info bar */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 sm:px-6 py-2.5 border-b border-line bg-surface text-xs text-muted">
          <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5" /> +7 (800) 000-00-00</span>
          <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> Поддержка ATLANTIC PAYMENTS</span>
          <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> 24/7</span>
        </div>

        {/* Messages */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 space-y-3 scrollbar-atlantic">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.from === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[90%] sm:max-w-md xl:max-w-lg break-words ${msg.from === "user" ? "items-end" : "items-start"} flex flex-col gap-1`}>
                <div className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                  msg.from === "user"
                    ? "bg-brand text-white rounded-br-sm"
                    : "bg-subtle text-ink border border-line rounded-bl-sm"
                }`}>
                  {msg.text}
                </div>
                <div className={`flex items-center gap-1 text-xs text-muted ${msg.from === "user" ? "flex-row-reverse" : ""}`}>
                  <span>{msg.time}</span>
                  {msg.from === "user" && (
                    <span className="text-brand">
                      {msg.status === "sent" ? "✓" : msg.status === "delivered" ? "✓✓" : "✓✓"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}

          {/* Typing indicator */}
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-subtle border border-line rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="w-2 h-2 rounded-full bg-slate-200 animate-bounce"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="px-4 sm:px-6 py-4 border-t border-line bg-surface">
          <div className="flex items-end gap-3">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Введите сообщение..."
              rows={1}
              className="flex-1 min-w-0 px-4 py-3 bg-subtle border border-line rounded-xl text-ink placeholder:text-muted focus:outline-none focus:border-brand transition-colors resize-none text-sm leading-relaxed"
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim()}
              className="p-3 bg-brand rounded-xl text-white hover:bg-brand-hover transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
          <p className="text-muted text-xs mt-2 px-1">Enter — отправить · Shift+Enter — новая строка</p>
        </div>
      </div>
    </AppLayout>
  );
}
