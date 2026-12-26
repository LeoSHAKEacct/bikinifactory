// The songs people can put on their video, and the code that fits one to a recap's length.
import { score } from './sound.js';

const BY = 'Jason Shaw (Audionautix)';
// All by Jason Shaw, CC BY 3.0 US, served by Wikimedia Commons to the person who picks one.
// [folder on Commons, name there, title if it differs]
const LIST = {
  Acoustic: [
    ['4/47', '12 MORNINGS', '12 Mornings'], ['4/43', 'ACOUSTIC BLUES', 'Acoustic Blues'], ['c/cb', 'ACOUSTIC MEDITATION', 'Acoustic Meditation'],
    ['8/83', 'AUTUMN SUNSET', 'Autumn Sunset'], ['0/06', 'BACK TO THE WOODS', 'Back to the Woods'], ['6/65', 'BIRD IN HAND', 'Bird in Hand'],
    ['d/d2', 'CHASIN IT', 'Chasin’ It'], ['6/60', 'FUNKY JUNKY', 'Funky Junky'], ['6/66', 'GOOD FRIEND', 'Good Friend'], ['e/ec', 'GREEN LEAVES', 'Green Leaves'],
    ['2/2b', 'HOEDOWN', 'Hoedown'], ['2/27', 'IN THE FIELD', 'In the Field'], ['a/ab', 'JENNYS THEME', 'Jenny’s Theme'], ['2/20', 'LANDRAS DREAM', 'Landra’s Dream'],
    ['1/1a', 'LAZY DAY', 'Lazy Day'], ['4/42', 'MARATHON MAN', 'Marathon Man'], ['9/9c', 'MINSTREL', 'Minstrel'], ['3/33', 'MOUNTAIN SUN', 'Mountain Sun'],
    ['6/6c', 'NICE AND EASY', 'Nice and Easy'], ['2/2c', 'ONE FINE DAY', 'One Fine Day'], ['c/c4', 'PARTING GLASS', 'Parting Glass'], ['6/6b', 'PIONEERS', 'Pioneers'],
    ['2/27', 'RIVER MEDITATION', 'River Meditation'], ['5/5c', 'RUNNING WATERS', 'Running Waters'],
    ['e/e4', 'SAILORS LAMENT', 'Sailor’s Lament'], ['2/2d', 'SERENITY', 'Serenity'], ['8/88', 'SIDEWALK', 'Sidewalk'], ['2/2e', 'SNAPPY', 'Snappy'],
    ['b/bf', 'SOLO ACOUSTIC GUITAR', 'Solo Acoustic Guitar'], ['9/90', 'SOUTH OF THE BORDER', 'South of the Border'],
    ['0/0d', 'TENNESEE HAYRIDE', 'Tennessee Hayride'], ['6/6e', 'THINGAMAJIG', 'Thingamajig'], ['2/25', 'TRAVEL LIGHT', 'Travel Light'], ['5/53', 'WHEELS', 'Wheels'],
    ['d/d3', 'WORDS', 'Words'],
  ],
  'Beats and electronic': [
    ['5/51', 'Boom'], ['4/41', 'Cycles'], ['a/ae', 'Fat Caps'], ['b/b8', 'Feels Good 2 B'], ['1/11', 'Forever Believe'], ['1/1c', 'Get A Move On'],
    ['6/6b', 'Groovy Baby'], ['c/c2', 'IceCold', 'Ice Cold'], ['f/fa', 'Night Rave'], ['6/61', 'Pyramids'], ['9/9c', 'Quirky Jerk'], ['f/fb', 'Sk8board'],
    ['5/5e', 'Tech Talk'], ['3/33', 'The Big House'], ['9/91', 'Timen Passing By', 'Time’n Passing By'], ['8/83', 'Vanishing Horizon'],
  ],
};
const FILES = new Map(), TITLES = new Map();
export const SONGS = Object.fromEntries(Object.entries(LIST).map(([group, list]) => [group, list.map(([dir, name, title = name]) => {
  const id = name.toLowerCase().replace(/ /g, '-'), file = encodeURIComponent(`Jason_Shaw_-_${name.replace(/ /g, '_')}.ogg`);
  FILES.set(id, `https://upload.wikimedia.org/wikipedia/commons/transcoded/${dir}/${file}/${file}.mp3`); TITLES.set(id, title);
  return [id, title];
})]));
export const isSong = id => TITLES.has(id);
// The licence asks for this credit wherever the song goes, so it is drawn on the video's last frame
export const credit = id => TITLES.has(id) ? `Music: ${TITLES.get(id)} by ${BY}, CC BY 3.0` : '';

const RATE = 48000, BLEND = 1.5;
async function decode(id, own) {
  let data;
  if (id === 'own') data = await own.arrayBuffer();
  else {
    let r; // Wikimedia sometimes asks callers to wait a moment
    for (let i = 0; i < 3; i++) { r = await fetch(FILES.get(id), { referrerPolicy: 'no-referrer' }); if (r.status !== 429 || i === 2) break; await new Promise(ok => setTimeout(ok, 3000)); }
    if (!r.ok) throw new Error('song ' + r.status);
    data = await r.arrayBuffer();
  }
  return new OfflineAudioContext(2, 1, RATE).decodeAudioData(data);
}
let kept = {};
// Brings quiet and loud songs to about the same level, without clipping
function loudness(song) {
  const d = song.getChannelData(0); let sum = 0, peak = 0, n = 0;
  for (let i = 0; i < d.length; i += 7) { const v = Math.abs(d[i]); sum += v * v; n++; if (v > peak) peak = v; }
  return peak ? Math.min(.95 / peak, .16 / Math.sqrt(sum / n)) : 1;
}

// id: a song above, 'own' (the person's file), 'none', or anything else for the built-in tune
export async function soundtrack(id, recap, own) {
  if (id === 'none') return null;
  if (id !== 'own' && !isSong(id)) return score(recap);
  if (kept.id !== id || kept.own !== own) kept = { id, own, song: decode(id, own) };
  const mine = kept;
  let song; try { song = await mine.song; } catch (e) { if (kept === mine) kept = {}; throw e; }
  const { duration } = recap, level = loudness(song);
  const ac = new OfflineAudioContext(2, Math.ceil(duration * RATE), RATE), out = ac.createGain();
  out.gain.setValueAtTime(level, 0); out.gain.setValueAtTime(level, Math.max(0, duration - 2.2)); out.gain.linearRampToValueAtTime(0, duration - .05);
  out.connect(ac.destination);
  const step = song.duration > BLEND * 4 ? song.duration - BLEND : song.duration; // a short song starts again, blended
  for (let t = 0; t < duration; t += step) {
    const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = song;
    if (step < song.duration) {
      if (t) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + BLEND); }
      g.gain.setValueAtTime(1, t + step); g.gain.linearRampToValueAtTime(0, t + step + BLEND);
    }
    src.connect(g).connect(out); src.start(t);
  }
  return ac.startRendering();
}
