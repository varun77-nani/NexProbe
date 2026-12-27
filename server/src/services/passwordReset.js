
import { createHash, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import { config } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

export function resetTokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function normalizeSmtpPassword(host, password = '') {
  return host?.toLowerCase() === 'smtp.gmail.com'
    ? password.replace(/\s/g, '')
    : password;
}

export function createPasswordReset({
  smtp = config.smtp,
  resend = config.resend,
  clientUrl = config.clientUrl,
  preferredProvider = config.passwordResetProvider,
  send,
  fetcher = fetch,
  transportFactory = (options) => nodemailer.createTransport(options),
} = {}) {
  const from = smtp.from || smtp.user;
  const gmail = smtp.host?.toLowerCase() === 'smtp.gmail.com';

  const ready = Boolean(
    smtp.host &&
    from &&
    (!gmail || (smtp.user && smtp.password)) &&
    (!smtp.user || smtp.password)
  );

  const transport = ready
    ? transportFactory({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
        ...(smtp.user && {
          auth: {
            user: smtp.user,
            pass: normalizeSmtpPassword(smtp.host, smtp.password),
          },
        }),
      })
    : null;

  const useResend = Boolean(resend.apiKey);
  const smtpOnly = preferredProvider === 'smtp' || preferredProvider === 'gmail';

  const provider = send
    ? 'custom'
    : smtpOnly
      ? transport ? 'smtp' : null
      : useResend && resend.from
        ? 'resend'
        : !useResend && transport
          ? 'smtp'
          : null;

  const fallback = !smtpOnly && useResend && transport ? transport : null;

  const configurationMessage = useResend && !resend.from
    ? 'Password reset email needs a verified sender. Set RESEND_FROM to an address on a domain verified in Resend.'
    : gmail
      ? 'Password reset email needs Gmail SMTP credentials. Set SMTP_USER and SMTP_PASSWORD; use a Gmail app password.'
      : 'Password reset email is not configured. Set RESEND_API_KEY and RESEND_FROM, or configure SMTP_HOST and SMTP_FROM.';

  return {
    configured: Boolean(provider),
    provider,
    configurationMessage,
    fallback: fallback ? 'smtp' : null,

    create() {
      const token = randomBytes(32).toString('hex');

      return {
        token,
        hash: resetTokenHash(token),
        expires: new Date(Date.now() + 30 * 60 * 1000),
      };
    },

    async send(email, token) {
      if (!provider) {
        throw new HttpError(503, configurationMessage);
      }

      const url = new URL('/reset-password', clientUrl);
      url.searchParams.set('token', token);

      const message = {
        from,
        to: email,
        subject: 'Reset your NexProbe password',
        text: `Reset your NexProbe password: ${url}\nThis link expires in 30 minutes. If you did not request it, ignore this email.`,
      };

      if (send) {
        try {
          await send(email, url.toString());
          return;
        } catch {
          throw new HttpError(
            503,
            'Could not send the password reset email. Please try again later.'
          );
        }
      }

      if (provider === 'resend') {
        let providerError;

        try {
          const response = await fetcher(
            'https://api.resend.com/emails',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${resend.apiKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                from: resend.from,
                to: [email],
                subject: message.subject,
                text: message.text,
              }),
              signal: AbortSignal.timeout(15000),
            }
          );

          if (!response.ok) {
            if ([400, 401, 403].includes(response.status)) {
              const details = await response.json().catch(() => ({}));
              const errorMessage = typeof details.message === 'string'
                ? details.message
                : '';

              if (
                /api key is invalid|invalid api key|unauthorized|authentication/i.test(errorMessage) ||
                response.status === 401
              ) {
                throw new Error('Resend API key is invalid or unauthorized.');
              }

              if (
                /domain|sender|from address|verify/i.test(errorMessage) ||
                response.status === 403
              ) {
                if (/yourdomain\.com|example\.com/i.test(resend.from)) {
                  throw new Error('RESEND_FROM still uses a placeholder domain. Configure a verified sender.');
                }

                if (/only send testing emails to your own email address|your own email address/i.test(errorMessage)) {
                  throw new Error('The Resend test sender can send only to your own email address. Verify your domain to send to other users.');
                }

                if (/not verified/i.test(errorMessage)) {
                  throw new Error('The sender domain is not verified in Resend.');
                }

                throw new Error('Resend sender is not verified or is not allowed.');
              }
            }

            throw new Error(`Resend returned ${response.status}`);
          }

          return;
        } catch (error) {
          providerError = error.message;
          console.error('Password reset email provider failed:', providerError);

          if (!fallback) {
            throw new HttpError(
              503,
              /API key/.test(providerError)
                ? 'Resend rejected the API key. Check RESEND_API_KEY.'
                : /RESEND_FROM|test sender|sender domain|sender is not verified/.test(providerError)
                  ? providerError
                  : 'Could not send the password reset email. Check the Resend API key and verified sender.'
            );
          }
        }

        try {
          await fallback.sendMail(message);
          return;
        } catch (error) {
          console.error(
            'Password reset SMTP failed:',
            error.code || error.name || 'delivery error'
          );

          throw new HttpError(
            503,
            'Resend and SMTP fallback both failed. Check your email provider settings.'
          );
        }
      }

      try {
        await (fallback || transport).sendMail(message);
      } catch (error) {
        console.error(
          'Password reset SMTP failed:',
          error.code || error.name || 'delivery error'
        );

        if (error.responseCode === 535 || error.code === 'EAUTH') {
          throw new HttpError(
            503,
            gmail
              ? 'Gmail rejected the SMTP credentials. Check your Gmail App Password.'
              : 'The SMTP server rejected the credentials. Check SMTP_USER and SMTP_PASSWORD.'
          );
        }

        if (
          error.code === 'ETIMEDOUT' ||
          error.code === 'ECONNECTION' ||
          error.code === 'ESOCKET'
        ) {
          throw new HttpError(
            503,
            'The SMTP server could not be reached. Use a verified Resend sender for hosted deployments.'
          );
        }

        throw new HttpError(
          503,
          'Could not send the password reset email. Check the SMTP settings or use Resend.'
        );
      }
    },
  };
}
