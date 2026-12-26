// Genera le icone PNG dell'app (un disco da palestra su fondo scuro) senza
// librerie esterne. Si lancia con: npm run icone
// Le icone finiscono in public/ e vengono copiate così come sono nella build.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const SFONDO = [0x17, 0x19, 0x1d];

// Il disco, dal bordo al foro: raggio (su 100) e colore di ogni anello.
const ANELLI = [
  [39, [0xd9, 0xa2, 0x12]],
  [37, [0xf4, 0xb8, 0x1a]],
  [22, [0xd6, 0x9f, 0x14]],
  [20.5, [0xf4, 0xb8, 0x1a]],
  [11.5, [0xd3, 0xd7, 0xdc]],
  [5, SFONDO],
];

// Colore di un pixel: media di 4×4 campioni per avere bordi puliti.
function colore(px, py, lato) {
  const somma = [0, 0, 0];
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const x = ((px + (i + 0.5) / 4) / lato) * 100 - 50;
      const y = ((py + (j + 0.5) / 4) / lato) * 100 - 50;
      let c = SFONDO;
      for (const [raggio, tinta] of ANELLI) if (Math.hypot(x, y) <= raggio) c = tinta;
      c.forEach((v, k) => (somma[k] += v));
    }
  }
  return somma.map((v) => Math.round(v / 16));
}

// Tabella CRC32 richiesta dal formato PNG.
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function blocco(tipo, dati) {
  const lunghezza = Buffer.alloc(4);
  lunghezza.writeUInt32BE(dati.length);
  const corpo = Buffer.concat([Buffer.from(tipo, 'ascii'), dati]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corpo));
  return Buffer.concat([lunghezza, corpo, crc]);
}

function png(lato) {
  // Ogni riga inizia con il byte di filtro 0, poi i pixel RGB.
  const righe = Buffer.alloc(lato * (lato * 3 + 1));
  for (let y = 0; y < lato; y++) {
    const inizio = y * (lato * 3 + 1);
    for (let x = 0; x < lato; x++) {
      colore(x, y, lato).forEach((v, c) => (righe[inizio + 1 + x * 3 + c] = v));
    }
  }
  const intestazione = Buffer.alloc(13);
  intestazione.writeUInt32BE(lato, 0);
  intestazione.writeUInt32BE(lato, 4);
  intestazione[8] = 8; // 8 bit per canale
  intestazione[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    blocco('IHDR', intestazione),
    blocco('IDAT', deflateSync(righe)),
    blocco('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public', { recursive: true });
writeFileSync('public/apple-touch-icon.png', png(180));
writeFileSync('public/icona-192.png', png(192));
writeFileSync('public/icona-512.png', png(512));

// La versione vettoriale, per la linguetta del browser: fondo tondo.
const rgb = (c) => `rgb(${c.join(',')})`;
const cerchi = ANELLI.map(([r, c]) => `<circle cx="50" cy="50" r="${Math.round(r * 11.5) / 10}" fill="${rgb(c)}"/>`).join('');
writeFileSync(
  'public/favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="${rgb(SFONDO)}"/>${cerchi}</svg>\n`,
);
