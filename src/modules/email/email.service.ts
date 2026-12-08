import { Injectable, Logger } from '@nestjs/common';
import { EnvService } from '../../config/env.service';

import type { Transporter, SendMailOptions } from 'nodemailer';
import nodemailer from 'nodemailer';

// Os padrões do nodemailer esperam minutos antes de desistir. Como alguns
// envios são aguardados antes de responder a requisição, um SMTP travado
// prenderia a requisição até a Vercel cortar a função.
const SMTP_TIMEOUT_MS = 10_000;

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: Transporter;

  constructor(private readonly env: EnvService) {
    this.transporter = nodemailer.createTransport({
      host: this.env.get('EMAIL_SMTP_HOST'),
      port: Number(this.env.get('EMAIL_SMTP_PORT')),
      secure: this.env.get('NODE_ENV') === 'production',
      auth: {
        user: this.env.get('EMAIL_SMTP_USER'),
        pass: this.env.get('EMAIL_SMTP_PASSWORD'),
      },
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
    });
  }

  async send({
    to,
    subject,
    html,
    text,
  }: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: '"Watt Consultoria" <email@wattconsultoria.com.br>',
        to,
        subject,
        text,
        html,
        replyTo: '"Gestão de Pessoas" <pessoas@wattconsultoria.com.br>',
      } as SendMailOptions);
    } catch (err) {
      const e = err as {
        code?: string;
        responseCode?: number;
        response?: string;
        message?: string;
      };
      this.logger.error(
        `Email NÃO enviado para ${to} ("${subject}"): code=${e.code ?? '-'} responseCode=${e.responseCode ?? '-'} ${e.response ?? e.message ?? String(err)}`,
      );
      throw err;
    }
  }
}
