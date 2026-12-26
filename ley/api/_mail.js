// Transactional email (password-reset links). Set in Vercel → ley → Environment Variables:
//   POSTMARK_TOKEN   Postmark → Servers → your server → API Tokens → "Server API token"
//   MAIL_FROM        a sender verified in Postmark (Sender Signatures), e.g. "HollyAI <hola@hollyai.app>"
// hollyai.app is verified in Postmark (DKIM + Return-Path records live in Vercel DNS).
// RESEND_API_KEY also works instead of Postmark. Without either, mailReady() is false and nothing is sent.
const mailReady = () => !!(process.env.POSTMARK_TOKEN || process.env.RESEND_API_KEY);
const FROM = () => process.env.MAIL_FROM || 'HollyAI Ley <onboarding@resend.dev>';

async function sendMail({ to, subject, text, replyTo, attachments, headers }) {
  subject = subject.slice(0, 200);
  if (process.env.POSTMARK_TOKEN) {
    const r = await fetch('https://api.postmarkapp.com/email', {
      method: 'POST',
      headers: { 'X-Postmark-Server-Token': process.env.POSTMARK_TOKEN, Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ From: FROM(), To: to, Subject: subject, TextBody: text, MessageStream: 'outbound', TrackLinks: 'None' }, replyTo ? { ReplyTo: replyTo } : {}, attachments && attachments.length ? { Attachments: attachments } : {}, headers ? { Headers: Object.entries(headers).map(([Name, Value]) => ({ Name, Value })) } : {})),
    });
    if (!r.ok) console.error('postmark', r.status, (await r.text().catch(() => '')).slice(0, 300));
    return r.ok;
  }
  if (process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ from: FROM(), to: [to], subject, text }, replyTo ? { reply_to: replyTo } : {})),
    });
    return r.ok;
  }
  return false;
}
module.exports = { mailReady, sendMail };
