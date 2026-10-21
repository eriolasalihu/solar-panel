import {
  ActionIcon,
  Box,
  CloseButton,
  Text,
  Textarea,
  Transition,
  UnstyledButton,
} from '@mantine/core';
import { IconArrowUp, IconSparkles } from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import { IconTile } from '@/components/common';
import { ASSISTANT_GROUPS, ASSISTANT_TEXT } from '@/config';
import { useAuthStore } from '@/stores';
import { firstName } from '@/utils';

type Message = { id: number; from: 'me' | 'agent'; text: string };

type AssistantChatProps = {
  opened: boolean;
  onClose: () => void;
};

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Mirëmëngjes';
  if (hour < 18) return 'Mirëdita';
  return 'Mirëmbrëma';
};

/**
 * The company's Claude as a chat window in the bottom-right corner (above
 * its ✨ bubble), over whatever page is open, without darkening it; full
 * screen on phones. Inside:
 * a hello from the agent with ready questions (reports, analyses,
 * charts), the conversation as bubbles, the question box at the bottom.
 * The conversation stays while the panel is closed. Not connected to
 * Claude yet: a question gets an honest "coming soon" reply.
 */
const AssistantChat = ({ opened, onClose }: AssistantChatProps) => {
  const user = useAuthStore((s) => s.user);
  const name = firstName(user?.employee?.fullName ?? user?.fullName ?? '');
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  // Esc closes the window.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (opened && e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [opened, onClose]);

  const send = (text: string) => {
    const question = text.trim();
    if (!question) return;
    const id = Date.now();
    setMessages((list) => [
      ...list,
      { id, from: 'me', text: question },
      { id: id + 1, from: 'agent', text: ASSISTANT_TEXT.notConnected },
    ]);
    setDraft('');
  };

  return (
    <Transition
      mounted={opened}
      transition='pop-bottom-right'
      duration={180}
      keepMounted
    >
      {(style) => (
        <Box
          role='dialog'
          aria-label={ASSISTANT_TEXT.title}
          style={style}
          className='fixed inset-0 z-[300] flex flex-col overflow-hidden bg-canvas sm:inset-auto sm:bottom-24 sm:right-5 sm:h-[min(640px,calc(100dvh-8rem))] sm:w-[400px] sm:rounded-2xl sm:shadow-2xl sm:ring-1 sm:ring-line'
        >
          {/* Header: who you are talking to. */}
          <Box className='flex items-center gap-3 border-b border-line bg-surface px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-3'>
            <IconTile icon={IconSparkles} tone='primary' size='sm' />
            <Box className='min-w-0 flex-1'>
              <Text className='text-sm font-semibold text-default'>
                {ASSISTANT_TEXT.title}
              </Text>
              <Text className='flex items-center gap-1.5 text-xs text-secondary'>
                <span
                  aria-hidden
                  className='h-1.5 w-1.5 rounded-full bg-neutral-solid'
                />
                Claude i kompanisë · së shpejti
              </Text>
            </Box>
            <CloseButton aria-label='Mbyll asistentin' onClick={onClose} />
          </Box>

          {/* The conversation. */}
          <Box className='min-h-0 flex-1 overflow-y-auto overscroll-contain'>
            <Box className='flex flex-col gap-3 p-4'>
              <AgentBubble>
                <Text className='text-sm font-semibold text-default'>
                  {greeting()}
                  {name ? `, ${name}` : ''}! 👋
                </Text>
                <Text className='mt-1 text-sm text-default'>
                  {ASSISTANT_TEXT.hello}
                </Text>
              </AgentBubble>

              {messages.length === 0 && (
                <Box className='flex flex-col gap-3 pl-9'>
                  {ASSISTANT_GROUPS.map((group) => (
                    <Box key={group.key}>
                      <Text className='mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-tertiary'>
                        <group.icon size={13} aria-hidden />
                        {group.label}
                      </Text>
                      <Box className='flex flex-wrap gap-1.5'>
                        {group.suggestions.map((s) => (
                          <UnstyledButton
                            key={s.title}
                            onClick={() => send(s.prompt)}
                            className='rounded-full bg-surface px-3 py-1.5 text-[13px] text-default ring-1 ring-line transition-colors hover:bg-primary-soft hover:ring-primary/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
                          >
                            {s.title}
                          </UnstyledButton>
                        ))}
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}

              {messages.map((m) =>
                m.from === 'me' ? (
                  <Box
                    key={m.id}
                    className='max-w-[85%] self-end whitespace-pre-line break-words rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-sm text-on-primary'
                  >
                    {m.text}
                  </Box>
                ) : (
                  <AgentBubble key={m.id}>
                    <Text className='text-sm text-default'>{m.text}</Text>
                  </AgentBubble>
                ),
              )}
              <div ref={end} />
            </Box>
          </Box>

          {/* The question box. */}
          <Box className='border-t border-line bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-3'>
            <Box className='flex items-end gap-2 rounded-2xl bg-surface-muted px-3 py-2 ring-1 ring-line focus-within:bg-surface focus-within:ring-2 focus-within:ring-primary'>
              <Textarea
                ref={box}
                id='assistant-question'
                aria-label='Pyetja për asistentin'
                placeholder={ASSISTANT_TEXT.placeholder}
                autosize
                minRows={1}
                maxRows={6}
                variant='unstyled'
                className='min-w-0 flex-1'
                classNames={{
                  input: 'py-1.5 text-base text-default sm:text-sm',
                }}
                value={draft}
                onChange={(e) => setDraft(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send(draft);
                  }
                }}
              />
              <ActionIcon
                size={34}
                radius='xl'
                disabled={!draft.trim()}
                onClick={() => send(draft)}
                aria-label='Dërgo pyetjen'
              >
                <IconArrowUp size={18} />
              </ActionIcon>
            </Box>
            <Text className='mt-1.5 text-center text-[11px] text-tertiary'>
              Vetëm lexon të dhënat e aplikacionit · nuk ndryshon asgjë
            </Text>
          </Box>
        </Box>
      )}
    </Transition>
  );
};

/** The agent's bubble, with its small ✨ avatar on the left. */
const AgentBubble = ({ children }: { children: React.ReactNode }) => (
  <Box className='flex max-w-[90%] items-start gap-2'>
    <span
      aria-hidden
      className='mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-fg'
    >
      <IconSparkles size={15} />
    </span>
    <Box className='min-w-0 break-words rounded-2xl rounded-tl-md bg-surface px-3.5 py-2.5 shadow-sm ring-1 ring-line'>
      {children}
    </Box>
  </Box>
);

export default AssistantChat;
