// Transactional email through Resend (set RESEND_API_KEY, and MAIL_FROM with a domain verified in Resend,
// e.g. "HollyAI <hola@hollyai.app>"). Without a key, mailReady() is false and nothing is sent.
const mailReady = () => !!process.env.RESEND_API_KEY;
async function sendMail({ to, subject, text }) {
  if (!mailReady()) return false;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'HollyAI Ley <onboarding@resend.dev>', to: [to], subject: subject.slice(0, 200), text }),
  });
  return r.ok;
}
module.exports = { mailReady, sendMail };
