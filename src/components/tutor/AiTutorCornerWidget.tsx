import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  Maximize2,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useRefreshLearningState } from "@/hooks/useLearning";
import { useFeature } from "@/hooks/useApiHealth";
import { Markdown } from "@/components/learning/Markdown";
import { ConfigNotice } from "@/components/states";
import { callFunction, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

const MODES = [
  { value: "explain", label: "Explain" },
  { value: "socratic", label: "Socratic" },
  { value: "hint", label: "Hint" },
  { value: "practice", label: "Practice" },
  { value: "revision", label: "Revision" },
  { value: "exam", label: "Exam" },
] as const;

interface Source {
  title: string;
  heading: string | null;
  concept: string | null;
  similarity: number;
}

interface ChatResponse {
  conversationId: string;
  reply: string;
  grounded: boolean;
  retrievalUnavailable: boolean;
  sources: Source[];
  misconception: { statement: string; correction: string } | null;
}

interface Turn {
  id: string;
  role: "user" | "assistant";
  content: string;
  grounded?: boolean;
  sources?: Source[];
}

const QUICK_PROMPTS = [
  "Explain Big-O notation with an example.",
  "Give me a quick hint on arrays vs linked lists.",
  "Quiz me on stacks and queues.",
];

export const AiTutorCornerWidget = () => {
  const queryClient = useQueryClient();
  const refreshLearningState = useRefreshLearningState();
  const tutor = useFeature("tutor");

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<string>("explain");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, open]);

  const send = useMutation({
    mutationFn: (text: string) =>
      callFunction<ChatResponse>("aiva-chat", {
        message: text,
        mode,
        conversationId: conversationId ?? undefined,
      }),
    onMutate: (text) => {
      setTurns((current) => [
        ...current,
        { id: `u-${Date.now()}`, role: "user", content: text },
      ]);
      setDraft("");
    },
    onSuccess: (data) => {
      setConversationId(data.conversationId);
      setTurns((current) => [
        ...current,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: data.reply,
          grounded: data.grounded,
          sources: data.sources,
        },
      ]);
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
      if (data.misconception) refreshLearningState();
    },
    onError: (cause) => {
      setTurns((current) => [
        ...current,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: `That did not work: ${errorMessage(cause)}`,
        },
      ]);
    },
  });

  const handleSubmit = (text?: string) => {
    const body = (text ?? draft).trim();
    if (!body || send.isPending) return;
    send.mutate(body);
  };

  const resetChat = () => {
    setConversationId(null);
    setTurns([]);
  };

  if (!open) {
    return (
      <div className="fixed bottom-5 right-5 z-40">
        <Button
          type="button"
          onClick={() => setOpen(true)}
          className="gradient-primary shadow-primary h-12 rounded-full px-4 text-primary-foreground"
          aria-label="Open AI Tutor"
        >
          <Sparkles className="mr-2 h-4 w-4" aria-hidden />
          <span className="text-sm font-medium">AI Tutor</span>
        </Button>
      </div>
    );
  }

  return (
    <section
      aria-label="AI Tutor"
      className="fixed bottom-5 right-5 z-50 flex h-[min(34rem,calc(100vh-5.5rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
    >
      <header className="flex items-center gap-2 border-b border-border/70 bg-muted/30 px-3 py-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg gradient-primary text-primary-foreground">
          <Bot className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold">AIVA Tutor</p>
          <p className="truncate text-[10px] text-muted-foreground">Ask anywhere in EduVerse</p>
        </div>

        <Select value={mode} onValueChange={setMode}>
          <SelectTrigger className="h-7 w-24 text-[11px]" aria-label="Teaching mode">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MODES.map((m) => (
              <SelectItem key={m.value} value={m.value} className="text-xs">
                {m.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={resetChat}
          aria-label="New conversation"
          title="New conversation"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden />
        </Button>
        <Button
          asChild
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label="Open full AI Tutor page"
          title="Open full page"
        >
          <Link to="/tutor" onClick={() => setOpen(false)}>
            <Maximize2 className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={() => setOpen(false)}
          aria-label="Close AI Tutor"
          title="Close"
        >
          <X className="h-4 w-4" aria-hidden />
        </Button>
      </header>

      <ScrollArea className="flex-1 px-3 py-3">
        {!tutor.available ? (
          <ConfigNotice message={tutor.message || "The AI tutor is not configured on this server."} />
        ) : turns.length === 0 ? (
          <div className="space-y-3 py-2">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Ask any computer science question or pick a quick starter below.
            </p>
            <div className="space-y-1.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSubmit(prompt)}
                  className="block w-full rounded-lg border border-border/70 bg-muted/30 px-2.5 py-2 text-left text-xs transition-colors hover:border-primary/40 hover:bg-muted/60"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={cn(
                  "flex gap-2",
                  turn.role === "user" ? "justify-end" : "justify-start",
                )}
              >
                {turn.role === "assistant" ? (
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                    <Bot className="h-3.5 w-3.5" aria-hidden />
                  </span>
                ) : null}

                <div
                  className={cn(
                    "max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed",
                    turn.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "border border-border/70 bg-muted/40 text-foreground",
                  )}
                >
                  {turn.role === "assistant" ? (
                    <>
                      <Markdown content={turn.content} />
                      {turn.grounded !== undefined ? (
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[10px]">
                            {turn.grounded ? (
                              <>
                                <ShieldCheck className="mr-1 h-2.5 w-2.5 text-success" aria-hidden />
                                Grounded
                              </>
                            ) : (
                              "General CS"
                            )}
                          </Badge>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    turn.content
                  )}
                </div>

                {turn.role === "user" ? (
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                    <UserIcon className="h-3.5 w-3.5" aria-hidden />
                  </span>
                ) : null}
              </div>
            ))}

            {send.isPending ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Bot className="h-3.5 w-3.5 animate-pulse text-primary" aria-hidden />
                Thinking…
              </div>
            ) : null}
            <div ref={endRef} />
          </div>
        )}
      </ScrollArea>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          handleSubmit();
        }}
        className="border-t border-border/70 bg-background p-2.5"
      >
        <div className="flex items-end gap-2">
          <Textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                handleSubmit();
              }
            }}
            placeholder="Ask AIVA anything…"
            rows={2}
            maxLength={4000}
            disabled={!tutor.available || send.isPending}
            className="min-h-[2.75rem] resize-none text-xs"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!tutor.available || send.isPending || !draft.trim()}
            aria-label="Send message"
            className="h-10 w-10 shrink-0"
          >
            <Send className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </form>
    </section>
  );
};
