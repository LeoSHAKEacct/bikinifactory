// Live lot availability for the Coral Bay site.
// Reads the official page (coralbaybaru.com/es), which carries every lot in window.datosLotesCoralBay,
// and returns the same shape as data/lotes.json. Cached at the edge for 10 minutes.
// If the official page can't be read, the browser falls back to the saved data/lotes.json.
const SOURCE = 'https://www.coralbaybaru.com/es';

module.exports = async (req, res) => {
  try {
    const r = await fetch(SOURCE, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CoralBaySite/1.0)' } });
    if (!r.ok) throw new Error('status ' + r.status);
    const html = await r.text();
    const m = html.match(/window\.datosLotesCoralBay\s*=\s*(\[[\s\S]*?\]);\s*<\/script>/);
    if (!m) throw new Error('no data');
    const lotes = JSON.parse(m[1]).map(({ config: c }) => ({
      n: +c.unidad,
      etapa: +c.etapa,
      area: +c.area,
      estado: String(c.estado || '').toLowerCase().trim(),
      precio: +c.precio,
      m2: +c.valormetro,
      sep: +c.separacion,
      ini: +c.inicial,
      saldo: +c.cuotas1,
      cuota: +c.cuotas2,
      poly: String(c.planolote || c.coordenadas || '').split(',').filter(v => v.trim() !== '').map(Number),
    })).filter(l => l.n && l.poly.length >= 6);
    if (lotes.length < 10) throw new Error('too few lots');
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=3600');
    res.status(200).json({ fuente: SOURCE, actualizado: new Date().toISOString(), lotes });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'No se pudo leer la disponibilidad en vivo', detalle: String(e.message || e) });
  }
};
