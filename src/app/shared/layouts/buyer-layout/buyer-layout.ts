import { Component, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { AiChatbotComponent } from '../../components/ai-chatbot/ai-chatbot';
import { FooterComponent } from '../../components/footer/footer';
import { GoogleSignInModalComponent } from '../../components/google-signin-modal/google-signin-modal';
import { NavbarComponent } from '../../components/navbar/navbar';

@Component({
  selector: 'app-buyer-layout',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, FooterComponent, GoogleSignInModalComponent, AiChatbotComponent],
  templateUrl: './buyer-layout.html',
  styleUrl: './buyer-layout.scss',
})
export class BuyerLayoutComponent {
  private readonly router = inject(Router);
  protected accountDataUnavailable(): boolean { return /^\/(?:cart|checkout|orders|order-confirmation)(?:[/?#]|$)/.test(this.router.url); }
}

