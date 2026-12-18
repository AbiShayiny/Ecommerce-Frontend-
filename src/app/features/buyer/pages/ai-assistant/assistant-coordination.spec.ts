
import { Component, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import {
  provideHttpClientTesting,
  HttpTestingController,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ApiUrl } from '../../../../core/api/api-url';
import { AuthService } from '../../../../core/services/auth.service';
import { AiChatbotComponent } from '../../../../shared/components/ai-chatbot/ai-chatbot';
import { AiAssistantPageComponent } from './ai-assistant';

@Component({
  standalone: true,
  imports: [AiAssistantPageComponent, AiChatbotComponent],
  template: '<app-ai-assistant-page /><app-ai-chatbot />',
})
class Host {}

describe('assistant page and widget coordination', () => {
  it('creates only after explicit action and shares the conversation across reopenings', async () => {
    const session = signal({
      status: 'authenticated',
      role: 'Buyer',
      userId: 'one',
      expiresAt: Date.now() + 100000,
    });

    TestBed.configureTestingModule({
      imports: [Host],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            session,
            sessionVersion: () => 1,
            isBuyerSignedIn: () => true,
          },
        },
      ],
    });

    const f = TestBed.createComponent(Host);
    const http = TestBed.inject(HttpTestingController);
    const urls = TestBed.inject(ApiUrl);
    const id = '11111111-1111-4111-8111-111111111111';

    f.detectChanges();
    await Promise.resolve();

    http.expectNone((r) => r.url === urls.resolve('assistant/conversations') && r.method === 'GET');

    const el = f.nativeElement as HTMLElement;
    const fab = el.querySelector('.fab-btn') as HTMLButtonElement;

    fab.click();
    f.detectChanges();
    fab.click();
    f.detectChanges();
    fab.click();
    f.detectChanges();

    http.expectNone(
      (r) =>
        r.url === urls.resolve('assistant/conversations') &&
        r.method === 'POST',
    );

    const starts = Array.from(el.querySelectorAll('button')).filter((b) =>
      b.textContent?.includes('Start conversation'),
    );

    expect(starts.length).toBe(2);

    starts[0].click();
    starts[1].click();

    const create = http.expectOne(
      (r) =>
        r.url === urls.resolve('assistant/conversations') &&
        r.method === 'POST',
    );

    create.flush({
      conversationId: id,
      createdAtUtc: '2026-01-01T00:00:00Z',
    });

    http.expectNone((r) => r.url === urls.resolve('assistant/conversations') && r.method === 'GET');

    http
      .expectOne(
        (r) => r.url === urls.resolve(`assistant/conversations/${id}`),
      )
      .flush({
        conversationId: id,
        createdAtUtc: '2026-01-01T00:00:00Z',
        messages: [],
        pagination: {
          pageSize: 20,
          hasMore: false,
          nextBeforeSequence: null,
        },
      });

    f.detectChanges();

    expect(
      el.textContent?.match(/No messages in this conversation/g)?.length,
    ).toBe(2);

    expect(el.querySelectorAll('#synthetic-assistant-message').length).toBe(0);
    expect(el.querySelectorAll('.assistant-provider-note').length).toBe(0);

    http.expectNone((r) => r.url.endsWith('/messages'));
    http.verify();

    f.destroy();
  });
});
