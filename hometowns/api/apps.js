// GET: the store pages of the phone apps, as { ios, android }. Each is there only once that app can be downloaded, so the site's pill appears by itself.
// Kept an hour, so the stores are asked rarely.
const ID = 'com.hoptowns.app', PLAY = 'https://play.google.com/store/apps/details?id=' + ID;
const ask = url => fetch(url, { signal: AbortSignal.timeout(6000) });

module.exports = async (req, res) => {
  const [ios, android] = await Promise.allSettled([
    ask('https://itunes.apple.com/lookup?bundleId=' + ID).then(async r => { if (!r.ok) throw Error('apple ' + r.status); const a = (await r.json()).results.find(a => a.bundleId === ID); return a ? 'https://apps.apple.com/app/id' + Number(a.trackId) : 'https://apps.apple.com/app/id6852745843'; }),
    ask(PLAY).then(r => { if (r.ok) return PLAY; if (r.status === 404) return ''; throw Error('google ' + r.status); })
  ]);
  const failed = [ios, android].filter(r => r.reason); for (const r of failed) console.error('apps', r.reason.message);
  res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${failed.length ? 60 : 3600}, stale-while-revalidate=86400`);
  // A store that didn't answer is left out (undefined), so the page keeps what it knew
  res.status(200).json({ ios: ios.value || 'https://apps.apple.com/app/id6852745843', android: android.value });
};
