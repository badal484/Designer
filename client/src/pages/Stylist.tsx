import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageCirclePlus, SendHorizontal, Sparkles, Trash2 } from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { InlineError } from '../components/ui/States';
import { api, errorMessage } from '../lib/api';
import { cx } from '../lib/cx';

interface Conversation {
  id: string;
  title: string;
  updatedAt: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const STARTERS = [
  'What should I wear to college tomorrow?',
  'Style my white kurta for a festival',
  'Which pieces go with my blue jeans?',
  'What is missing from my wardrobe?',
];

/** Renders **bold** and "- " bullet lines as React elements (never as HTML). */
function Formatted({ text }: { text: string }) {
  const inline = (line: string): ReactNode[] =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
      part.startsWith('**') && part.endsWith('**') ? <strong key={index}>{part.slice(2, -2)}</strong> : part,
    );
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) {
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="list-disc space-y-1 pl-5">
          {bullets.map((item, index) => (
            <li key={index}>{inline(item)}</li>
          ))}
        </ul>,
      );
      bullets = [];
    }
  };
  for (const line of text.split('\n')) {
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    if (bullet) {
      bullets.push(bullet[1]!);
      continue;
    }
    flush();
    if (line.trim()) blocks.push(<p key={`p-${blocks.length}`}>{inline(line)}</p>);
  }
  flush();
  return <div className="space-y-2">{blocks}</div>;
}

export function Stylist() {
  const queryClient = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const conversations = useQuery({
    queryKey: ['chat'],
    queryFn: async () => (await api<{ conversations: Conversation[] }>('/chat')).conversations,
  });
  const thread = useQuery({
    queryKey: ['chat', activeId],
    queryFn: async () => (await api<{ messages: Message[] }>(`/chat/${activeId}`)).messages,
    enabled: Boolean(activeId),
  });

  const send = useMutation({
    mutationFn: (message: string) =>
      api<{ conversation: Conversation; messages: Message[] }>('/chat', {
        method: 'POST',
        json: { message, ...(activeId ? { conversationId: activeId } : {}) },
      }),
    onMutate: (message) => setPending(message),
    onSuccess: (result) => {
      queryClient.setQueryData<Message[]>(['chat', result.conversation.id], (old) => [...(old ?? []), ...result.messages]);
      setActiveId(result.conversation.id);
      setDraft('');
      return queryClient.invalidateQueries({ queryKey: ['chat'], exact: true });
    },
    onSettled: () => setPending(null),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api<void>(`/chat/${id}`, { method: 'DELETE' }),
    onSuccess: (_result, id) => {
      if (id === activeId) setActiveId(null);
      queryClient.removeQueries({ queryKey: ['chat', id] });
      return queryClient.invalidateQueries({ queryKey: ['chat'], exact: true });
    },
  });

  const messages = activeId ? (thread.data ?? []) : [];
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, pending]);

  const submit = (event?: FormEvent, text = draft) => {
    event?.preventDefault();
    const message = text.trim();
    if (message && !send.isPending) send.mutate(message);
  };

  return (
    <>
      <PageHeader title="Stylist" description="Ask anything about what to wear. The stylist knows your wardrobe, your city's weather and your colours." />
      <div className="mt-8 grid gap-4 lg:grid-cols-[16rem_1fr]">
        <aside aria-label="Conversations" className="flex flex-col gap-2 lg:max-h-[36rem]">
          <Button variant="secondary" onClick={() => setActiveId(null)}>
            <MessageCirclePlus className="size-4" aria-hidden="true" />
            New chat
          </Button>
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-y-auto lg:px-0">
            {conversations.data?.map((conversation) => (
              <li key={conversation.id} className="group flex shrink-0 items-center rounded-md lg:shrink">
                <button
                  type="button"
                  onClick={() => setActiveId(conversation.id)}
                  aria-current={conversation.id === activeId || undefined}
                  className={cx(
                    'max-w-56 truncate rounded-md px-3 py-2 text-left text-sm lg:max-w-none lg:flex-1',
                    conversation.id === activeId ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-ink-muted hover:bg-sunken hover:text-ink',
                  )}
                >
                  {conversation.title}
                </button>
                <button
                  type="button"
                  onClick={() => remove.mutate(conversation.id)}
                  className="rounded-md p-1.5 text-ink-subtle hover:bg-sunken hover:text-danger-600"
                  aria-label={`Delete chat: ${conversation.title}`}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <section className="flex min-h-[28rem] flex-col rounded-xl border border-line bg-surface shadow-card lg:h-[36rem]" aria-label="Chat">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6" aria-live="polite">
            {!activeId && !pending && (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="grid size-12 place-items-center rounded-full bg-indigo-50 text-indigo-600" aria-hidden="true">
                  <Sparkles className="size-6" />
                </div>
                <p className="mt-3 font-display text-xl">What are we dressing for?</p>
                <div className="mt-5 flex max-w-lg flex-wrap justify-center gap-2">
                  {STARTERS.map((starter) => (
                    <button
                      key={starter}
                      type="button"
                      onClick={() => submit(undefined, starter)}
                      className="rounded-full border border-line-strong px-3.5 py-1.5 text-sm text-ink-muted hover:border-indigo-600 hover:text-ink"
                    >
                      {starter}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {activeId && thread.isPending && <Spinner label="Loading chat…" />}
            {messages.map((message) => (
              <div key={message.id} className={cx('flex', message.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div
                  className={cx(
                    'max-w-[85%] rounded-2xl px-4 py-2.5 text-[0.95rem] leading-relaxed',
                    message.role === 'user' ? 'rounded-br-sm bg-indigo-600 text-white' : 'rounded-bl-sm bg-sunken text-ink',
                  )}
                >
                  {message.role === 'assistant' ? <Formatted text={message.content} /> : message.content}
                </div>
              </div>
            ))}
            {pending && (
              <>
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-2.5 text-white opacity-80">{pending}</div>
                </div>
                <Spinner label="The stylist is thinking…" />
              </>
            )}
            <div ref={endRef} />
          </div>
          {send.isError && (
            <div className="px-4 pb-2">
              <InlineError>{errorMessage(send.error)}</InlineError>
            </div>
          )}
          <form onSubmit={submit} className="flex gap-2 border-t border-line p-3">
            <label htmlFor="chat-input" className="sr-only">
              Message the stylist
            </label>
            <input
              id="chat-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={1000}
              placeholder="Ask the stylist…"
              autoComplete="off"
              className="h-11 flex-1 rounded-md border border-line-strong bg-surface px-3 placeholder:text-ink-subtle focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/30"
            />
            <Button type="submit" loading={send.isPending} disabled={!draft.trim()} aria-label="Send">
              {!send.isPending && <SendHorizontal className="size-5" aria-hidden="true" />}
            </Button>
          </form>
        </section>
      </div>
    </>
  );
}
