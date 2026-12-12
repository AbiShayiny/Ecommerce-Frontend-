import { Component, input } from '@angular/core';

@Component({
  selector: 'app-ai-recommendations',
  standalone: true,
  templateUrl: './ai-recommendations.html',
  styleUrl: './ai-recommendations.scss',
})
export class AiRecommendationsComponent {
  readonly heading = input<string>('AI Recommended Electronics');
}
