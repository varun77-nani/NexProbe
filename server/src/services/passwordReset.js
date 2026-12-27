import { createHash, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import { config } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

export function resetTokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function normalizeSmtpPassword(host, password) {
  return host?.toLowerCase() === 'smtp.gmail.com' ? password.replace(/\s/g, '') : password;
}

export function createPasswordReset({ smtp = config.smtp, clientUrl = config.clientUrl, send } = {}) {
  const from = smtp.from || smtp.user;
  const ready = Boolean(smtp.host && from && (!smtp.user || smtp.password));
  const transport = ready ? nodemailer.createTransport({ host: smtp.host, port: smtp.port, secure: smtp.secure, ...(smtp.user && { auth: { user: smtp.user, pass: normalizeSmtpPassword(smtp.host, smtp.password) } }) }) : null;
  const configurationMessage = smtp.host === 'smtp.gmail.com'
    ? 'Password reset email needs Gmail SMTP credentials. Set SMTP_USER and SMTP_PASSWORD in server/.env; use a Gmail app password.'
    : 'Password reset email is not configured. Set SMTP_HOST and SMTP_FROM in server/.env.';
  return {
    configured: Boolean(transport || send),
    configurationMessage,
    create() {
      const token = randomBytes(32).toString('hex');
      return { token, hash: resetTokenHash(token), expires: new Date(Date.now() + 30 * 60 * 1000) };
    },
    async send(email, token) {
      if (!transport && !send) throw new HttpError(503, configurationMessage);
      const url = new URL('/reset-password', clientUrl);
      url.searchParams.set('token', token);
      try {
        if (send) await send(email, url.toString());
        else await transport.sendMail({ from, to: email, subject: 'Reset your NexProbe password', text: `Reset your NexProbe password: ${url}\nThis link expires in 30 minutes. If you did not request it, ignore this email.` });
      } catch (error) {
        console.error('Password reset email delivery failed.', {
          code: error.code,
          command: error.command,
          responseCode: error.responseCode,
        });
        throw new HttpError(503, 'Could not send the password reset email. Please try again later.');
      }
    },
  };
}
