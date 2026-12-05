// LASE admin: video uploads for listings. The browser uploads the video straight to Vercel Blob (videos are too big to
// pass through a function); this endpoint only hands out a short-lived upload token, and only with the admin password.
// Needs a Blob store connected to this Vercel project (Storage → Blob → Connect), which sets BLOB_READ_WRITE_TOKEN.
const crypto = require('crypto');
const { handleUpload } = require('@vercel/blob/client');

const same = (a, b) => crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a || '')).digest(), crypto.createHash('sha256').update(String(b || '')).digest());

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (body.action === 'status') return res.json({ ready: !!process.env.BLOB_READ_WRITE_TOKEN });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return res.status(501).json({ error: 'Video uploads are not switched on yet: connect a Blob store to this project in Vercel (Storage → Blob). Video links (YouTube, Vimeo) work meanwhile.' });
  try {
    const out = await handleUpload({
      body, request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!process.env.ADMIN_PASSWORD || !same(clientPayload, process.env.ADMIN_PASSWORD)) throw new Error('Wrong password.');
        if (!/^lase-videos\/[a-z0-9.-]+\.(mp4|mov|webm|m4v)$/.test(pathname)) throw new Error('Videos must be MP4, MOV or WEBM.');
        return { allowedContentTypes: ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'], maximumSizeInBytes: 500 * 1024 * 1024, addRandomSuffix: true };
      },
    });
    return res.json(out);
  } catch (e) {
    return res.status(400).json({ error: e.message || 'Upload refused.' });
  }
};
