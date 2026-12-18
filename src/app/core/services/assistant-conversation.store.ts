
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import {
  AssistantApi,
  AssistantHistory,
  AssistantHistoryMessage,
  AssistantSendResponse,
} from '../api/assistant-api';
import { AuthService } from './auth.service';

const guid =
  /^(?!00000000-0000-0000-0000-000000000000$)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const missingConfigurationTitle =
  'The AI assistant is not configured. Set GEMINI_API_KEY on the backend.';

function isMissingConfigurationResponse(error: HttpErrorResponse): boolean {
  const problem = error.error;
  return error.status === 503 &&
    !!problem && typeof problem === 'object' &&
    'title' in problem && problem.title === missingConfigurationTitle;
}

interface Snapshot {
  version: number;
  userId: string;
  id: string;
  messages: AssistantHistoryMessage[];
  next: number | null;
}

@Injectable({ providedIn: 'root' })
export class AssistantConversationStore {
  private readonly api = inject(AssistantApi);
  private readonly auth = inject(AuthService);

  private generation = 0;
  private request = 0;
  private sessionKey: string | null = null;

  private readonly snapshot = signal<Snapshot | null>(null);

  readonly conversation = computed(() => {
    const session = this.auth.session();
    const value = this.snapshot();

    return session.status === 'authenticated' &&
      session.role === 'Buyer' &&
      session.expiresAt > Date.now() &&
      value?.version === this.auth.sessionVersion() &&
      value.userId === session.userId
      ? value
      : null;
  });

  readonly status = signal<
    'idle' | 'creating' | 'loading' |
    'sending' | 'ready' | 'error' | 'uncertain'
  >('idle');

  readonly error = signal('');
  readonly providerStatus = signal<'unknown' | 'available' | 'unavailable'>('unknown');

  constructor() {
    effect(() => {
      const session = this.auth.session();
      const version = this.auth.sessionVersion();

      const key =
        session.status === 'authenticated' && session.role === 'Buyer'
          ? `${version}:${session.userId}:${session.role}`
          : null;

      if (key === this.sessionKey) return;

      this.sessionKey = key;
      this.generation++;
      this.request++;

      this.snapshot.set(null);

      this.error.set('');
      this.status.set('idle');
      this.providerStatus.set('unknown');


    });
  }

  private identity() {
    const session = this.auth.session();

    return session.status === 'authenticated' &&
      session.role === 'Buyer' &&
      session.expiresAt > Date.now()
      ? {
          version: this.auth.sessionVersion(),
          userId: session.userId,
        }
      : null;
  }

  private valid(
    generation: number,
    request: number,
    version: number,
    userId: string,
  ) {
    const session = this.identity();

    return generation === this.generation &&
      request === this.request &&
      session?.version === version &&
      session.userId === userId;
  }

  start(): void {
    const session = this.identity();

    if (
      !session ||
      this.status() === 'creating' ||
      this.status() === 'uncertain' ||
      this.conversation()
    ) {
      return;
    }

    const generation = this.generation;
    const request = ++this.request;

    this.status.set('creating');
    this.error.set('');

    this.api.create().subscribe({
      next: value => {
        if (
          !this.valid(
            generation,
            request,
            session.version,
            session.userId,
          )
        ) {
          return;
        }

        if (
          !value ||
          !guid.test(value.conversationId) ||
          typeof value.createdAtUtc !== 'string' ||
          Number.isNaN(Date.parse(value.createdAtUtc))
        ) {
          this.status.set('uncertain');
          this.error.set(
            'The conversation outcome could not be confirmed. No conversation ID is available; do not start another automatically.',
          );
          return;
        }

        this.snapshot.set({
          ...session,
          id: value.conversationId,
          messages: [],
          next: null,
        });

        this.read(null);
      },

      error: (error: HttpErrorResponse) => {
        if (
          !this.valid(
            generation,
            request,
            session.version,
            session.userId,
          )
        ) {
          return;
        }

        const definite = [400, 401, 403, 415, 429].includes(error.status);

        this.status.set(definite ? 'idle' : 'uncertain');

        this.error.set(
          definite
            ? 'Conversation creation was rejected or rate limited.'
            : 'The conversation outcome could not be confirmed. No conversation ID is available; do not start another automatically.',
        );

      },
    });
  }

  refresh(): void {
    if (
      this.conversation() &&
      this.status() !== 'loading' &&
      this.status() !== 'creating' &&
      this.status() !== 'sending' &&
      this.status() !== 'uncertain'
    ) {
      this.read(null);
    }
  }

  older(): void {
    const value = this.conversation();

    if (value?.next && this.status() === 'ready') {
      this.read(value.next);
    }
  }

  send(rawMessage: string): void {
    const message = rawMessage.trim();
    const value = this.conversation();
    const session = this.identity();

    if (
      !message ||
      message.length > 2000 ||
      !value ||
      !session ||
      this.status() === 'loading' ||
      this.status() === 'creating' ||
      this.status() === 'sending' ||
      this.status() === 'uncertain'
    ) {
      return;
    }

    const generation = this.generation;
    const request = ++this.request;

    const lastSequence = value.messages.reduce(
      (max, item) => Math.max(max, item.sequenceNumber),
      0,
    );

    this.status.set('sending');
    this.error.set('');

    this.api.send(value.id, message).subscribe({
      next: (response: AssistantSendResponse) => {
        if (
          !this.valid(
            generation,
            request,
            session.version,
            session.userId,
          )
        ) {
          return;
        }

        if (!this.validSend(response, lastSequence, message)) {
          this.status.set('uncertain');
          this.error.set('The message outcome could not be confirmed. Do not resend it; a history read cannot prove this request succeeded.');
          return;
        }

        this.snapshot.set({
          ...value,
          messages: [
            ...value.messages,
            response.userMessage,
            response.assistantMessage,
          ],
        });

        this.providerStatus.set('available');
        this.status.set('ready');
      },

      error: (error: HttpErrorResponse) => {
        if (
          !this.valid(
            generation,
            request,
            session.version,
            session.userId,
          )
        ) {
          return;
        }

        if (isMissingConfigurationResponse(error)) {
          this.providerStatus.set('unavailable');
          this.status.set('error');
          this.error.set('The assistant provider is unavailable because its backend configuration is missing or invalid. Your message was not sent.');
          return;
        }

        const definite = [400, 401, 403, 404, 429].includes(error.status);
        this.status.set(definite ? 'error' : 'uncertain');
        this.error.set(definite
          ? 'The message was rejected or rate limited.'
          : 'The message outcome could not be confirmed. Do not resend it; a history read cannot prove this request succeeded.');
      },
    });
  }

  private read(before: number | null): void {
    const value = this.conversation();
    if (!value) return;

    const generation = this.generation;
    const request = ++this.request;

    this.status.set('loading');
    this.error.set('');

    this.api.history(value.id, before).subscribe({
      next: history => {
        if (
          !this.valid(
            generation,
            request,
            value.version,
            value.userId,
          )
        ) {
          return;
        }

        if (!this.validHistory(history, value.id, before)) {
          this.status.set('error');
          this.error.set('Conversation history could not be verified.');
          return;
        }

        const messages =
          before === null
            ? history.messages
            : [...history.messages, ...value.messages];

        this.snapshot.set({
          ...value,
          messages,
          next: history.pagination.nextBeforeSequence,
        });

        this.status.set('ready');
      },

      error: (error: HttpErrorResponse) => {
        if (
          !this.valid(
            generation,
            request,
            value.version,
            value.userId,
          )
        ) {
          return;
        }

        this.status.set('error');

        this.error.set(
          error.status === 404
            ? 'Conversation not found or unavailable.'
            : 'Conversation history is unavailable.',
        );
      },
    });
  }

  private validHistory(
    history: AssistantHistory,
    id: string,
    before: number | null,
  ): boolean {
    if (
      !history ||
      typeof history.conversationId !== 'string' ||
      history.conversationId.toLowerCase() !== id.toLowerCase() ||
      !Array.isArray(history.messages) ||
      !history.pagination ||
      !Number.isInteger(history.pagination.pageSize) ||
      history.pagination.pageSize < 1 ||
      history.pagination.pageSize > 100 ||
      history.messages.length > history.pagination.pageSize ||
      typeof history.pagination.hasMore !== 'boolean'
    ) {
      return false;
    }

    const next = history.pagination.nextBeforeSequence;

    if (
      history.pagination.hasMore
        ? !Number.isSafeInteger(next) || next! <= 0
        : next !== null
    ) {
      return false;
    }

    let last = 0;

    const known = new Set(
      before === null
        ? []
        : (this.conversation()?.messages ?? []).map(
            message => message.messageId.toLowerCase(),
          ),
    );

    for (const message of history.messages) {
      if (
        !message ||
        typeof message.messageId !== 'string' ||
        !guid.test(message.messageId) ||
        known.has(message.messageId.toLowerCase()) ||
        !Number.isSafeInteger(message.sequenceNumber) ||
        message.sequenceNumber <= last ||
        (before !== null && message.sequenceNumber >= before) ||
        (message.role !== 'Buyer' && message.role !== 'Assistant') ||
        typeof message.content !== 'string' ||
        typeof message.createdAtUtc !== 'string' ||
        Number.isNaN(Date.parse(message.createdAtUtc))
      ) {
        return false;
      }

      known.add(message.messageId.toLowerCase());
      last = message.sequenceNumber;
    }

    return !history.pagination.hasMore ||
      (history.messages.length > 0 &&
        next === history.messages[0].sequenceNumber);
  }

  private validSend(
    response: AssistantSendResponse,
    lastSequence: number,
    message: string,
  ): boolean {
    const userMessage = response?.userMessage;
    const assistantMessage = response?.assistantMessage;

    return !!response &&
      !!userMessage &&
      !!assistantMessage &&
      guid.test(userMessage.messageId) &&
      guid.test(assistantMessage.messageId) &&
      userMessage.role === 'Buyer' &&
      assistantMessage.role === 'Assistant' &&
      Number.isSafeInteger(userMessage.sequenceNumber) &&
      Number.isSafeInteger(assistantMessage.sequenceNumber) &&
      userMessage.sequenceNumber > lastSequence &&
      assistantMessage.sequenceNumber === userMessage.sequenceNumber + 1 &&
      userMessage.content.trim() === message &&
      typeof assistantMessage.content === 'string' &&
      assistantMessage.content.trim().length > 0 &&
      typeof userMessage.createdAtUtc === 'string' &&
      !Number.isNaN(Date.parse(userMessage.createdAtUtc)) &&
      typeof assistantMessage.createdAtUtc === 'string' &&
      !Number.isNaN(Date.parse(assistantMessage.createdAtUtc));
  }
}
