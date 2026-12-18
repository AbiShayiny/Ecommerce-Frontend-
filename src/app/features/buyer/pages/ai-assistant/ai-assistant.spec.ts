
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AiChatbotComponent } from '../../../../shared/components/ai-chatbot/ai-chatbot';
import { AiAssistantPageComponent } from './ai-assistant';

describe('AI assistant entry points', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [AiAssistantPageComponent, AiChatbotComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }),
  );

  it('shows the restored conversation layout without assuming provider status', () => {
    const fixture = TestBed.createComponent(AiAssistantPageComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('BIDLIFY AI Assistant');
    expect(fixture.nativeElement.querySelector('.assistant-provider-note')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('simulated');
    expect(fixture.nativeElement.querySelector('.prompt-chip')).toBeTruthy();
    expect(
      fixture.nativeElement.querySelector('#synthetic-assistant-message'),
    ).toBeNull();

    fixture.destroy();
  });

  it('opens and closes the floating assistant without exposing development controls', () => {
    const fixture = TestBed.createComponent(AiChatbotComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const fab = el.querySelector('.fab-btn') as HTMLButtonElement;

    expect(fab.textContent).toContain('AI Agent');
    expect(fab.querySelector('svg')).toBeTruthy();

    fab.click();
    fixture.detectChanges();

    expect(el.querySelector('.assistant-provider-note')).toBeNull();
    expect(el.textContent).toContain('Sign in as a Buyer');
    expect(el.querySelector('.suggestions-bar')).toBeNull();
    expect(el.querySelector('#synthetic-assistant-message')).toBeNull();

    (el.querySelector('.close-btn') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(el.querySelector('.chat-window')).toBeNull();

    fixture.destroy();
  });
});
