import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

type LegalDoc = 'privacy' | 'terms' | null;

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
})
export class FooterComponent {
  protected readonly activeLegalDoc = signal<LegalDoc>(null);

  protected openLegal(doc: Exclude<LegalDoc, null>): void {
    this.activeLegalDoc.set(doc);
  }

  protected closeLegal(): void {
    this.activeLegalDoc.set(null);
  }
}
