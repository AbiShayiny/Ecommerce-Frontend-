import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { AssistantConversationStore } from '../../../core/services/assistant-conversation.store';
import { DevelopmentAssistantIntegration } from '../../../core/services/development-assistant-integration';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-assistant-conversation',
  standalone: true,
  imports: [DatePipe, FormsModule],
  templateUrl: './assistant-conversation.html',
  styleUrl: './assistant-conversation.scss',
})
export class AssistantConversationComponent {
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(AssistantConversationStore);
  private readonly developmentAssistant = inject(DevelopmentAssistantIntegration);
  protected readonly draft = signal('');
  protected readonly syntheticDevelopmentEnabled = environment.syntheticBiddingPreparation;
  protected readonly suggestedQuestions = [
    'How does Click & Collect work?',
    'What laptops are in stock?',
    'How do I checkout and pay?',
    'How can I track my order status?',
    'What is the return & support policy?',
  ];

  public send(text = this.draft()): void {
    const message = text.trim();
    if (!message || !this.store.conversation()) return;
    this.store.send(message);
    if (text === this.draft()) this.draft.set('');
  }

  protected runSyntheticMessage(message = this.developmentAssistant.defaultMessage): Promise<string> {
    if (!this.syntheticDevelopmentEnabled) return Promise.resolve('Development assistant integration is disabled.');
    return this.developmentAssistant.send(message);
  }
}
