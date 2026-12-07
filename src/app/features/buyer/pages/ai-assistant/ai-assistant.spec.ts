import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AiAssistantService } from '../../../../core/services/ai-assistant.service';
import { AiChatbotComponent } from '../../../../shared/components/ai-chatbot/ai-chatbot';
import { AiAssistantPageComponent } from './ai-assistant';

describe('AiAssistantPageComponent & Floating AI Agent Popup', () => {
  let ai: AiAssistantService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiAssistantPageComponent, AiChatbotComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    ai = TestBed.inject(AiAssistantService);
  });

  it('renders dedicated AI Assistant page, sends messages via shared AiAssistantService, and shows empty state when empty', async () => {
    const fixture = TestBed.createComponent(AiAssistantPageComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('BIDLIFY AI Assistant');
    expect(el.querySelectorAll('.prompt-chip').length).toBe(ai.suggestedQuestions.length);

    const initialCount = ai.messages().length;
    (fixture.componentInstance as any).draft.set('What laptops are in stock?');
    fixture.detectChanges();

    (el.querySelector('.send-btn') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(ai.messages().length).toBe(initialCount + 2);
    expect(el.querySelector('.conversation-area')?.textContent).toContain('What laptops are in stock?');

    ai.messages.set([]);
    fixture.detectChanges();
    expect(el.querySelector('app-empty-state')).toBeTruthy();
  });

  it('floating AI Agent button opens popup with Bot icon, sends message, and closes cleanly', () => {
    const fixture = TestBed.createComponent(AiChatbotComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const fab = el.querySelector('.fab-btn') as HTMLButtonElement;
    expect(fab.textContent?.trim()).toBe('AI Agent');
    expect(fab.querySelector('svg.fab-bot-icon')).toBeTruthy();

    fab.click();
    fixture.detectChanges();
    expect(el.querySelector('.chat-window')).toBeTruthy();

    const before = ai.messages().length;
    (el.querySelector('.chip-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(ai.messages().length).toBe(before + 2);

    (el.querySelector('.close-btn') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.chat-window')).toBeNull();
  });
});

