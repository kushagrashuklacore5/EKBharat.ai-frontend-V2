'use strict';
/**
 * Email adapters for setup-password links (replaces the LMS's services/onboardingEmailAdapter.js,
 * which used the LMS's SMTP transporter). Same contract: send({ to, subject, text, html }) resolves,
 * or throws an Error carrying only a code; never logs recipients, links or SMTP details.
 *
 *   SOA_EMAIL_MODE=smtp    real email through SOA_SMTP_HOST / SOA_SMTP_PORT / SOA_SMTP_USER / SOA_SMTP_PASS
 *                          (from SOA_EMAIL_FROM). Missing settings => EMAIL_NOT_CONFIGURED (never pretends).
 *   SOA_EMAIL_MODE=outbox  demo: each message is written to data/outbox/*.eml instead of being sent.
 *   anything else / unset  email off: the import uses temporary admin-set passwords, as the LMS does today.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function codeError(code) {
  const err = new Error(code);
  err.code = code;
  return err;
}

function createSmtpAdapter(env) {
  const host = env.SOA_SMTP_HOST;
  const user = env.SOA_SMTP_USER;
  const pass = env.SOA_SMTP_PASS;
  const from = env.SOA_EMAIL_FROM || user;
  let transporter = null;
  return {
    name: 'smtp',
    async send({ to, subject, text, html }) {
      if (!host || !user || !pass || !from) throw codeError('EMAIL_NOT_CONFIGURED');
      try {
        if (!transporter) {
          const nodemailer = require('nodemailer');
          const port = Number(env.SOA_SMTP_PORT) || 587;
          transporter = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
        }
        await transporter.sendMail({ from, to, subject, text, html });
      } catch (_e) {
        throw codeError('EMAIL_SEND_FAILED');
      }
    },
  };
}

function createOutboxAdapter(outboxDir) {
  return {
    name: 'outbox (demo: messages saved to data/outbox, not sent)',
    async send({ to, subject, text }) {
      try {
        fs.mkdirSync(outboxDir, { recursive: true });
        const file = path.join(outboxDir, `${Date.now()}-${crypto.randomBytes(3).toString('hex')}.eml`);
        fs.writeFileSync(file, `To: ${to}\r\nSubject: ${subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${text}\r\n`);
      } catch (_e) {
        throw codeError('EMAIL_SEND_FAILED');
      }
    },
  };
}

/** The adapter for SOA_EMAIL_MODE, or null when email is off. */
function createEmailAdapter(env, { outboxDir }) {
  const mode = String(env.SOA_EMAIL_MODE || '').toLowerCase();
  if (mode === 'smtp') return createSmtpAdapter(env);
  if (mode === 'outbox') return createOutboxAdapter(outboxDir);
  return null;
}

module.exports = { createEmailAdapter };
