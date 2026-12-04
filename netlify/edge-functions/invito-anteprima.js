// Invito di Greta Events (/invita/<codice>): aggiunge alla pagina le informazioni che WhatsApp legge
// per mostrare l'immagine dell'invito in anteprima nel messaggio. Se qualcosa non va, la pagina
// arriva com'e', senza anteprima.
const API = 'https://mvzxzynapaegqmhkfpqa.supabase.co/functions/v1/invitati-pubblico';

const pulisci = (t) =>
  String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Stesse frasi del titolo della pagina (invita.html).
function titolo(d) {
  const evento = d.evento || '';
  const nome = d.festeggiato || '';
  if (/matrimon|nozze/i.test(evento)) return d.sposi ? `${d.sposi} si sposano!` : 'Ci sposiamo!';
  if (/compleanno/i.test(evento)) return nome ? `La festa di compleanno di ${nome}` : 'Una festa di compleanno';
  if (/natale/i.test(evento)) return 'La festa di Natale';
  if (/halloween/i.test(evento)) return 'La festa di Halloween';
  if (/carnevale/i.test(evento)) return 'La festa di Carnevale';
  return nome ? `La festa di ${nome}` : 'Una festa speciale';
}

export function informazioni(d, indirizzoPagina) {
  const sito = new URL(indirizzoPagina).origin;
  const originale = d.locandina_url || d.invito_immagine_url;
  const righe = [
    ['og:type', 'website'],
    ['og:url', indirizzoPagina],
    ['og:title', `Sei invitato! ${titolo(d)}`],
    ['og:description', 'Guarda l’invito e conferma la tua presenza.'],
  ];
  if (originale) {
    // Ridotta a 600 pixel: WhatsApp non mostra le immagini troppo pesanti.
    const piccola = `${sito}/.netlify/images?url=${encodeURIComponent(originale)}&w=600&fm=jpg&q=72`;
    righe.push(['og:image', piccola], ['og:image:type', 'image/jpeg']);
  }
  return righe.map(([k, v]) => `<meta property="${k}" content="${pulisci(v)}" />`).join('\n');
}

export default async (request, context) => {
  const pagina = await context.next();
  try {
    const indirizzo = new URL(request.url);
    const token = indirizzo.pathname.split('/')[2] || '';
    if (!/^[a-f0-9]{32}$/.test(token)) return pagina;
    if (!(pagina.headers.get('content-type') || '').includes('text/html')) return pagina;
    const r = await fetch(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ azione: 'leggi', token }),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return pagina;
    const { dati } = await r.json();
    const meta = informazioni(dati, indirizzo.origin + indirizzo.pathname);
    const html = (await pagina.clone().text()).replace('</head>', `${meta}\n</head>`);
    const intestazioni = new Headers(pagina.headers);
    intestazioni.delete('content-length');
    intestazioni.delete('etag');
    return new Response(html, { status: pagina.status, headers: intestazioni });
  } catch {
    return pagina;
  }
};

export const config = { path: '/invita/*', onError: 'bypass' };
