import { Component, viewChild } from '@angular/core';
import { AssistantConversationComponent } from '../../../../shared/components/assistant-conversation/assistant-conversation';
import { BackButtonComponent } from '../../../../shared/components/back-button/back-button';

@Component({
  selector: 'app-ai-assistant-page',
  standalone: true,
  imports: [AssistantConversationComponent, BackButtonComponent],
  templateUrl: './ai-assistant.html',
  styleUrl: './ai-assistant.scss',
})
export class AiAssistantPageComponent {
  protected readonly conversation = viewChild(AssistantConversationComponent);
  protected readonly suggestedQuestions = [
    'How does Click & Collect work?',
    'What laptops are in stock?',
    'How do I checkout and pay?',
    'How can I track my order status?',
    'What is the return & support policy?',
  ];

  protected ask(question: string): void { this.conversation()?.send(question); }
}
