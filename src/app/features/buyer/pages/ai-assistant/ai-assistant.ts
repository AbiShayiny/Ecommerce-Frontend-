import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AiAssistantService } from '../../../../core/services/ai-assistant.service';
import { BackButtonComponent } from '../../../../shared/components/back-button/back-button';
import { EmptyStateComponent } from '../../../../shared/components/empty-state/empty-state';

@Component({
  selector: 'app-ai-assistant-page',
  standalone: true,
  imports: [FormsModule, RouterLink, DecimalPipe, BackButtonComponent, EmptyStateComponent],
  templateUrl: './ai-assistant.html',
  styleUrl: './ai-assistant.scss',
})
export class AiAssistantPageComponent {
  protected readonly ai = inject(AiAssistantService);
  protected readonly draft = signal('');

  protected send(text = this.draft()): void {
    const trimmed = text.trim();
    if (!trimmed) return;
    this.ai.sendMessage(trimmed);
    if (text === this.draft()) {
      this.draft.set('');
    }
  }

  protected askDefaultQuestion(): void {
    const first = this.ai.suggestedQuestions[0];
    if (first) {
      this.send(first);
    }
  }
}

