'use client';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { useEffect, useRef, useState, type FormEvent } from 'react';

type ConversationResponse = {
  conversation: { id: string };
  messages: Array<{
    id: string;
    role: 'USER' | 'ASSISTANT';
    content: string;
  }>;
};

const isConversationResponse = (value: unknown): value is ConversationResponse =>
  typeof value === 'object' &&
  value !== null &&
  'conversation' in value &&
  typeof value.conversation === 'object' &&
  value.conversation !== null &&
  'id' in value.conversation &&
  typeof value.conversation.id === 'string' &&
  'messages' in value &&
  Array.isArray(value.messages) &&
  value.messages.every(
    (message) =>
      typeof message === 'object' &&
      message !== null &&
      'id' in message &&
      typeof message.id === 'string' &&
      'role' in message &&
      (message.role === 'USER' || message.role === 'ASSISTANT') &&
      'content' in message &&
      typeof message.content === 'string',
  );

const getDailyConversation = async (
  signal?: AbortSignal,
): Promise<ConversationResponse> => {
  const response = await fetch('/api/chat/conversation', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }),
    signal,
  });
  const result: unknown = await response.json();

  if (!response.ok || !isConversationResponse(result)) {
    const message =
      typeof result === 'object' &&
      result !== null &&
      'error' in result &&
      typeof result.error === 'string'
        ? result.error
        : 'Nu am putut încărca conversația.';
    throw new Error(message);
  }

  return result;
};

const toUiMessages = (messages: ConversationResponse['messages']): UIMessage[] =>
  messages.map((message) => ({
    id: message.id,
    role: message.role === 'USER' ? 'user' : 'assistant',
    parts: [{ type: 'text', text: message.content }],
  }));

export const ChatInterface = () => {
  const [input, setInput] = useState('');
  const [isLoadingConversation, setIsLoadingConversation] = useState(true);
  const [requestError, setRequestError] = useState<string | null>(null);
  const conversationId = useRef<string | null>(null);

  const {
    messages,
    sendMessage,
    setMessages,
    status,
    stop,
    error,
    clearError,
  } = useChat({
    transport: new DefaultChatTransport({
      api: '/api/chat',
      prepareSendMessagesRequest({ messages }) {
        return {
          body: {
            messages: messages,
            conversationId: conversationId.current,
          },
        };
      },
    }),
  });

  useEffect(() => {
    const controller = new AbortController();

    getDailyConversation(controller.signal)
      .then((result) => {
        conversationId.current = result.conversation.id;
        setMessages(toUiMessages(result.messages));
      })
      .catch((loadError: unknown) => {
        if (!controller.signal.aborted) {
          setRequestError(
            loadError instanceof Error
              ? loadError.message
              : 'Nu am putut încărca conversația.',
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingConversation(false);
        }
      });

    return () => controller.abort();
  }, [setMessages]);

  const isBusy =
    isLoadingConversation || status === 'submitted' || status === 'streaming';

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!input.trim() || isBusy) return;

    const text = input.trim();
    clearError();
    setRequestError(null);
    setIsLoadingConversation(true);

    try {
      const dailyConversation = await getDailyConversation();
      if (dailyConversation.conversation.id !== conversationId.current) {
        setMessages(toUiMessages(dailyConversation.messages));
      }
      conversationId.current = dailyConversation.conversation.id;

      sendMessage({ text });
      setInput('');
    } catch (submitError: unknown) {
      setRequestError(
        submitError instanceof Error
          ? submitError.message
          : 'Nu am putut trimite mesajul. Încearcă din nou.',
      );
    } finally {
      setIsLoadingConversation(false);
    }
  };

  return (
    <section className="w-full px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto flex h-[min(72vh,44rem)] min-h-112 w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-(--borders) bg-(--cream) shadow-[0_18px_50px_rgba(127,96,66,0.14)]">
        <header className="bg-linear-to-r from-(--foreground) to-(--foreground2) px-5 py-4 text-(--text) sm:px-7">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white/15 text-lg font-semibold" aria-hidden="true">
              F
            </span>
            <div>
              <h1 className="text-lg font-semibold tracking-wide">Feely AI</h1>
              <p className="mt-0.5 text-sm text-white/80">Un spațiu cald pentru gândurile tale</p>
            </div>
          </div>
        </header>

        <div
          className="flex-1 space-y-5 overflow-y-auto bg-(--forms) p-4 sm:p-6"
          role="log"
          aria-live="polite"
          aria-label="Conversație cu Feely AI"
        >
          {messages.length === 0 && (
            <div className="flex h-full min-h-48 flex-col items-center justify-center px-4 text-center">
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-(--background) text-2xl text-(--foreground)" aria-hidden="true">
                ✦
              </span>
              <h2 className="text-lg font-semibold text-(--foreground)">Cu ce te pot ajuta astăzi?</h2>
              <p className="mt-2 max-w-sm text-sm leading-6 text-(--foreground2)">
                Scrie-mi ce ai pe suflet. Sunt aici să te ascult și să te ajut să-ți clarifici gândurile.
              </p>
            </div>
          )}

          {messages.map((message) => {
            const isUser = message.role === 'user';

            return (
              <div key={message.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] sm:max-w-[78%] ${isUser ? 'text-right' : 'text-left'}`}>
                  <p className="mb-1.5 px-1 text-xs font-medium text-(--foreground2)">
                    {isUser ? 'Tu' : 'Feely AI'}
                  </p>
                  <div
                    className={`rounded-2xl px-4 py-3 text-left leading-7 shadow-sm ${
                      isUser
                        ? 'rounded-br-md bg-(--foreground) text-(--text)'
                        : 'rounded-bl-md border border-(--borders) bg-(--cream) text-(--foreground)'
                    }`}
                  >
                    {message.parts.map((part, index) => {
                      if (part.type === 'text') {
                        return <span key={index} className="whitespace-pre-wrap wrap-break-word">{part.text}</span>;
                      }
                      return null;
                    })}
                  </div>
                </div>
              </div>
            );
          })}

          {status === 'submitted' && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-md border border-(--borders) bg-(--cream) px-4 py-3 text-sm italic text-(--foreground2) shadow-sm">
                Se gândește...
              </div>
            </div>
          )}

          {(error || requestError) && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
            >
              {requestError ??
                'Nu am putut obține un răspuns. Verifică conexiunea și încearcă din nou.'}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2 border-t border-(--borders) bg-(--cream) p-3 sm:gap-3 sm:p-4">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Scrie un mesaj..."
            aria-label="Scrie un mesaj"
            className="min-w-0 flex-1 rounded-xl border border-(--borders) bg-white px-4 py-3 text-sm text-(--foreground) placeholder:text-(--foreground2) focus:border-(--foreground2) focus:outline-none focus:ring-2 focus:ring-(--foreground2)/25 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isBusy}
          />
          {isBusy ? (
            <button
              type="button"
              onClick={stop}
              className="shrink-0 rounded-xl bg-(--background) px-4 py-3 text-sm font-semibold text-(--foreground) transition-colors hover:bg-(--borders) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--foreground)"
            >
              Oprește
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="shrink-0 rounded-xl bg-(--foreground) px-4 py-3 text-sm font-semibold text-(--text) transition-colors hover:bg-(--foreground2) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--foreground) disabled:cursor-not-allowed disabled:opacity-45"
            >
              Trimite
            </button>
          )}
        </form>
      </div>
    </section>
  );
};