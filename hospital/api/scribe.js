// Turns the consultation transcript into a draft clinical note for the doctor
// to review. Needs ANTHROPIC_API_KEY; without it the doctor screen uses its
// built-in basic extraction. The draft is never saved without doctor approval.
const FIELDS = ['motivo', 'enfermedad_actual', 'antecedentes', 'medicacion', 'alergias', 'exploracion',
  'impresion', 'pruebas', 'plan', 'seguimiento', 'cie10', 'resumen_paciente', 'dudas'];

const SYSTEM = `You are a medical scribe for a Spanish-speaking hospital. You receive the transcript of a consultation (speech-to-text, may contain errors, speakers are not labelled) plus basic patient data. Write a draft clinical note IN SPANISH for the doctor to review.

Rules:
- Only use what is said in the transcript or given in the patient data. Never invent findings, vital signs, doses or diagnoses. If something was not mentioned, leave that field as an empty string.
- "impresion" is a suggested clinical impression for the doctor to confirm, phrased as "Compatible con…" or "A descartar…", only if the transcript supports it.
- "cie10": up to 3 suggested ICD-10 codes with name, only if clearly supported, e.g. "J02.9 Faringitis aguda, no especificada".
- "resumen_paciente": 3-5 short sentences in plain Spanish for the patient (what they have, what to do, when to come back). Use "tú".
- "dudas": list anything ambiguous or that the doctor must check (e.g. a dose that was unclear, transcription doubts).
- Be concise, clinical style, no filler.

Reply ONLY with a JSON object with these string keys: ${FIELDS.join(', ')}.`;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: 'scribe_not_configured' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const transcript = String(body.transcript || '').slice(0, 60000);
  if (transcript.trim().length < 20) return res.status(400).json({ error: 'transcript_too_short' });
  const p = body.patient || {};
  const patient = ['Nombre: ' + (p.name || '-'), 'Edad: ' + (p.age || '-'), 'Sexo: ' + (p.sex || '-'),
    'Triaje: ' + (p.triage || '-'), 'Alergias declaradas: ' + (p.allergies || '-'), 'Medicación declarada: ' + (p.meds || '-')].join('\n');
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.SCRIBE_MODEL || 'claude-sonnet-5-5',
        max_tokens: 2000,
        system: SYSTEM,
        messages: [{ role: 'user', content: 'DATOS DEL PACIENTE\n' + patient + '\n\nTRANSCRIPCIÓN\n' + transcript }]
      })
    });
    if (!r.ok) return res.status(502).json({ error: 'upstream_' + r.status });
    const j = await r.json();
    const raw = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
    const out = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    const note = {};
    FIELDS.forEach(f => { const v = out[f]; note[f] = Array.isArray(v) ? v.join('\n') : String(v ?? '').slice(0, 4000); });
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ note, source: 'ai' });
  } catch (e) {
    return res.status(502).json({ error: 'scribe_error' });
  }
};
