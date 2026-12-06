// Invito di Greta Events (/invita/<codice>): aggiunge alla pagina le informazioni che WhatsApp legge
// per mostrare l'immagine dell'invito in anteprima nel messaggio. Se qualcosa non va, la pagina
// arriva com'e', senza anteprima.
const API = 'https://mvzxzynapaegqmhkfpqa.supabase.co/functions/v1/invitati-pubblico';

const pulisci = (t) =>
  String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Lingue dell'invito (come invita.html): italiano, English, Espanol, Francais, Deutsch.
// Lingua: ?lang= nell'indirizzo, altrimenti quella della cliente che ha creato l'invito (dati.lingua),
// altrimenti l'italiano. Il testo italiano e' la chiave: senza traduzione resta italiano.
const LINGUE = ['it', 'en', 'es', 'fr', 'de'];
const POSTO = { en: 0, es: 1, fr: 2, de: 3 };
const valida = (c) => {
  const base = String(c || '').slice(0, 2).toLowerCase();
  return LINGUE.includes(base) ? base : null;
};

// Per ogni testo italiano: [inglese, spagnolo, francese, tedesco].
const TRAD = {
  'Sei invitato!': ['You’re invited!', '¡Estás invitado/a!', 'Vous êtes invité(e) !', 'Du bist eingeladen!'],
  'Guarda l’invito e conferma la tua presenza.': [
    'See the invitation and confirm your attendance.',
    'Mira la invitación y confirma tu asistencia.',
    'Regardez l’invitation et confirmez votre présence.',
    'Schau dir die Einladung an und sag zu oder ab.',
  ],
  'Ci sposiamo!': ['We’re getting married!', '¡Nos casamos!', 'Nous nous marions !', 'Wir heiraten!'],
  '{sposi} si sposano!': ['{sposi} are getting married!', '¡{sposi} se casan!', '{sposi} se marient !', '{sposi} heiraten!'],
  'La festa di compleanno di {nome}': ['{nome}’s birthday party', 'La fiesta de cumpleaños de {nome}', 'La fête d’anniversaire de {nome}', 'Die Geburtstagsfeier von {nome}'],
  'Una festa di compleanno': ['A birthday party', 'Una fiesta de cumpleaños', 'Une fête d’anniversaire', 'Eine Geburtstagsfeier'],
  'La festa di Natale': ['The Christmas party', 'La fiesta de Navidad', 'La fête de Noël', 'Die Weihnachtsfeier'],
  'La festa di Halloween': ['The Halloween party', 'La fiesta de Halloween', 'La fête d’Halloween', 'Die Halloween-Party'],
  'La festa di Carnevale': ['The Carnival party', 'La fiesta de Carnaval', 'La fête de Carnaval', 'Die Karnevalsfeier'],
  'La festa di {nome}': ['{nome}’s party', 'La fiesta de {nome}', 'La fête de {nome}', 'Die Feier von {nome}'],
  'Una festa speciale': ['A special party', 'Una fiesta especial', 'Une fête spéciale', 'Eine besondere Feier'],
};

function tradotto(lingua, italiano, valori) {
  const voce = lingua !== 'it' ? TRAD[italiano] : null;
  const testo = (voce && voce[POSTO[lingua]]) || italiano;
  return valori ? testo.replace(/\{(\w+)\}/g, (tutto, k) => (valori[k] !== undefined ? valori[k] : tutto)) : testo;
}

// Stesse frasi del titolo della pagina (invita.html).
function titolo(d, lingua = 'it') {
  const t = (it, v) => tradotto(lingua, it, v);
  const evento = d.evento || '';
  const nome = d.festeggiato || '';
  if (/matrimon|nozze/i.test(evento)) return d.sposi ? t('{sposi} si sposano!', { sposi: d.sposi }) : t('Ci sposiamo!');
  if (/compleanno/i.test(evento)) return nome ? t('La festa di compleanno di {nome}', { nome }) : t('Una festa di compleanno');
  if (/natale/i.test(evento)) return t('La festa di Natale');
  if (/halloween/i.test(evento)) return t('La festa di Halloween');
  if (/carnevale/i.test(evento)) return t('La festa di Carnevale');
  return nome ? t('La festa di {nome}', { nome }) : t('Una festa speciale');
}

// lingua: quella scelta nell'indirizzo (?lang=) oppure, se manca, quella dell'invito.
export function informazioni(d, indirizzoPagina, linguaScelta = null) {
  const sito = new URL(indirizzoPagina).origin;
  const linguaInvito = valida(d.lingua) || 'it';
  const lingua = valida(linguaScelta) || linguaInvito;
  let originale = d.locandina_url || d.invito_immagine_url;
  // L'immagine dell'invito a tema e' scritta nella lingua della cliente: se se ne vede un'altra, la si chiede in quella.
  if (!d.locandina_url && originale && lingua !== linguaInvito) {
    originale += (originale.includes('?') ? '&' : '?') + `lang=${lingua}`;
  }
  const righe = [
    ['og:type', 'website'],
    ['og:url', indirizzoPagina],
    ['og:title', `${tradotto(lingua, 'Sei invitato!')} ${titolo(d, lingua)}`],
    ['og:description', tradotto(lingua, 'Guarda l’invito e conferma la tua presenza.')],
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
    const richiesta = valida(indirizzo.searchParams.get('lang'));
    const meta = informazioni(dati, indirizzo.origin + indirizzo.pathname, richiesta);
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
