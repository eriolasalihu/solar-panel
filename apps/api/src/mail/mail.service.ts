import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import type Mail from 'nodemailer/lib/mailer';

const REQUIRED = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM'] as const;

// Sends email over SMTP (Gmail, Outlook, any provider). Settings come from
// .env; see .env.example. Without them, sending says exactly what's missing.
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor(private config: ConfigService) {}

  /** Which SMTP settings are missing (empty = ready to send). */
  missingSettings(): string[] {
    return REQUIRED.filter((key) => !this.config.get<string>(key));
  }

  isConfigured() {
    return this.missingSettings().length === 0;
  }

  async send(message: Omit<Mail.Options, 'from'>) {
    const missing = this.missingSettings();
    if (missing.length) {
      throw new ServiceUnavailableException(
        `Email-i nuk është konfiguruar ende. Shtoni ${missing.join(', ')} te nestjs-api/.env dhe rinisni serverin.`,
      );
    }
    try {
      return await this.getTransporter().sendMail({
        ...message,
        from: this.config.get<string>('MAIL_FROM'),
      });
    } catch (error) {
      this.logger.error('Sending email failed', error as Error);
      throw new ServiceUnavailableException(
        'Serveri i email-it e refuzoi mesazhin. Kontrolloni cilësimet SMTP; detajet janë në log-un e serverit.',
      );
    }
  }

  private getTransporter() {
    if (!this.transporter) {
      const port = this.config.getOrThrow<number>('SMTP_PORT'); // validated, default 587
      this.transporter = nodemailer.createTransport({
        host: this.config.get<string>('SMTP_HOST'),
        port,
        // 465 = TLS from the start; 587 = upgrades with STARTTLS.
        secure: port === 465,
        auth: {
          user: this.config.get<string>('SMTP_USER'),
          pass: this.config.get<string>('SMTP_PASS'),
        },
      });
    }
    return this.transporter;
  }
}
