import { useId, type CSSProperties } from 'react';
import { IconBarbell } from '@tabler/icons-react';
import type { Cardio, Scheda, Sessione } from '../dati/tipi';
import { dataBreve, dataConGiorno, dataLocale } from '../logica/formato';
import { lunediDi, spostaData } from '../logica/settimana';
import { serieDiLavoro } from '../logica/storico';
import { NOMI_CARDIO, riassuntoCardio } from './ModuloCardio';

// Il segno distintivo dell'app: ogni scheda ha il colore di un disco da
// palestra, scelto dalla sua posizione nella rotazione (1 rosso, 2 blu,
// 3 giallo, 4 verde…). Dentro il disco c'è sempre anche il numero, così
// si riconosce pure senza distinguere i colori. Nei dati non si salva nulla.
const COLORI = [
  { fondo: '#d0342c', testo: '#ffffff' },
  { fondo: '#2358cf', testo: '#ffffff' },
  { fondo: '#f4b81a', testo: '#17191d' },
  { fondo: '#1b7d48', testo: '#ffffff' },
  { fondo: '#6c4bb5', testo: '#ffffff' },
  { fondo: '#ee8236', testo: '#17191d' },
];
/** Allenamenti liberi o di schede eliminate. */
const SENZA_SCHEDA = { fondo: '#5f6671', testo: '#ffffff' };

const coloreDi = (indice: number) => (indice < 0 ? SENZA_SCHEDA : COLORI[indice % COLORI.length]);

/** Posizione della scheda nella rotazione (−1 se libero o scheda eliminata). */
export const indiceScheda = (schede: Scheda[], schedaId: string | null) => schede.findIndex((s) => s.id === schedaId);

/** Variabili di stile con il colore della scheda: `--scheda` e `--su-scheda`. */
export function stileScheda(indice: number): CSSProperties {
  const c = coloreDi(indice);
  return { '--scheda': c.fondo, '--su-scheda': c.testo } as CSSProperties;
}

/** Disco piccolo con il numero della scheda. */
export function Disco({ indice, misura = 36 }: { indice: number; misura?: number }) {
  return (
    <span className="disco" style={{ ...stileScheda(indice), width: misura, height: misura, fontSize: misura * 0.46 }} aria-hidden="true">
      {indice < 0 ? <IconBarbell size={misura * 0.6} stroke={2} /> : indice + 1}
    </span>
  );
}

/** Disco grande visto di fronte, con le scritte sul bordo come quelli veri. */
export function Piatto({ sopra, sotto }: { sopra: string; sotto: string }) {
  const id = useId();
  const breve = (t: string) => (t.length > 18 ? `${t.slice(0, 17)}…` : t).toUpperCase();
  return (
    <svg className="piatto" viewBox="-100 -100 200 200" aria-hidden="true">
      <path id={`${id}a`} d="M-72 0A72 72 0 0 1 72 0" fill="none" />
      <path id={`${id}b`} d="M-83 0A83 83 0 0 0 83 0" fill="none" />
      <circle r="100" fill="var(--scheda)" />
      <circle r="100" fill="#000" opacity=".16" />
      <circle r="95" fill="var(--scheda)" />
      <circle r="95" fill="#fff" opacity=".07" />
      <text className="piatto-sopra">
        <textPath href={`#${id}a`} startOffset="50%">{breve(sopra)}</textPath>
      </text>
      <text className="piatto-sotto">
        <textPath href={`#${id}b`} startOffset="50%">{breve(sotto)}</textPath>
      </text>
      <circle r="58" fill="#000" opacity=".14" />
      <circle r="56" fill="var(--scheda)" />
      <circle r="56" fill="#000" opacity=".07" />
      <circle r="31" fill="#000" opacity=".18" />
      <circle r="28" fill="#d3d7dc" />
      <circle r="24" fill="#aeb4bc" />
      <circle r="22" fill="#c3c8cf" />
      <circle r="12.5" fill="#2a2e35" />
    </svg>
  );
}

/**
 * Il bilanciere che si carica durante l'allenamento: un disco per ogni serie
 * di lavoro, raggruppati per esercizio. Pieni quelli fatti, vuoti gli altri.
 */
export function Bilanciere({ esercizi }: { esercizi: { fatte: number; totale: number }[] }) {
  const fatte = esercizi.reduce((t, e) => t + e.fatte, 0);
  const totale = esercizi.reduce((t, e) => t + e.totale, 0);
  return (
    <div
      className="bilanciere"
      role="progressbar"
      aria-label="Serie completate"
      aria-valuenow={fatte}
      aria-valuemin={0}
      aria-valuemax={totale}
    >
      {esercizi.map((e, i) => (
        <span key={i} style={{ flexGrow: e.totale, maxWidth: e.totale * 23 }}>
          {Array.from({ length: e.totale }, (_, j) => (
            <i key={j} className={j < e.fatte ? 'carico' : ''} />
          ))}
        </span>
      ))}
    </div>
  );
}

const GIORNI = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

/** I lunedì delle ultime `n` settimane, dal più vecchio (l'ultimo è quello di questa). */
const ultimiLunedi = (n: number) => {
  const questo = lunediDi(new Date());
  return Array.from({ length: n }, (_, i) => spostaData(questo, (i - n + 1) * 7));
};
const nomeSettimana = (lunedi: string, corrente: boolean) => (corrente ? 'ora' : dataBreve(lunedi));

interface DatiAttivita {
  schede: Scheda[];
  sessioni: Sessione[];
}

/** Segno di un giorno: disco della scheda, anello per il cardio, puntino se non hai fatto nulla. */
export function SegnoGiorno({ schede, sessione, cardio, misura }: { schede: Scheda[]; sessione?: Sessione; cardio: boolean; misura: number }) {
  if (sessione) {
    return (
      <span className={cardio ? 'segno-doppio' : 'segno-pesi'}>
        <Disco indice={indiceScheda(schede, sessione.schedaId)} misura={misura} />
      </span>
    );
  }
  return <span className={cardio ? 'segno-cardio' : 'segno-vuoto'} style={{ width: misura, height: misura }} />;
}

/** Ultime settimane a colpo d'occhio, una colonna per settimana. Un giorno con attività si apre con un clic. */
export function CalendarioDischi({
  schede,
  sessioni,
  cardio,
  settimane = 12,
  onSessione,
  onCardio,
}: DatiAttivita & {
  cardio: Cardio[];
  settimane?: number;
  onSessione: (s: Sessione) => void;
  onCardio: (c: Cardio) => void;
}) {
  const oggi = dataLocale();
  const lunedi = ultimiLunedi(settimane);
  return (
    <div className="calendario-dischi" style={{ gridTemplateColumns: `20px repeat(${settimane}, 1fr)` }}>
      <div aria-hidden="true">
        {GIORNI.map((g, i) => (
          <small key={i}>{g}</small>
        ))}
      </div>
      {lunedi.map((l, i) => (
        <div key={l} className={i === settimane - 1 ? 'attuale' : ''}>
          {GIORNI.map((_, g) => {
            const data = spostaData(l, g);
            const s = sessioni.find((x) => x.data === data);
            const c = cardio.find((x) => x.data === data);
            const testo = [
              dataConGiorno(data),
              s && `${s.schedaNome}, ${s.durataMin} min`,
              c && `${NOMI_CARDIO[c.tipo]}, ${riassuntoCardio(c)}`,
            ]
              .filter(Boolean)
              .join(' - ');
            if (data > oggi) return <span key={data} className="casella" />;
            const segno = <SegnoGiorno schede={schede} sessione={s} cardio={!!c} misura={26} />;
            const classe = `casella${data === oggi ? ' oggi' : ''}`;
            return s || c ? (
              <button key={data} type="button" className={classe} title={testo} aria-label={testo} onClick={() => (s ? onSessione(s) : onCardio(c!))}>
                {segno}
              </button>
            ) : (
              <span key={data} className={classe}>
                {segno}
              </span>
            );
          })}
          <small>{nomeSettimana(l, i === settimane - 1)}</small>
        </div>
      ))}
    </div>
  );
}

/** Serie di lavoro per settimana: ogni blocco è un allenamento, nel colore della sua scheda. */
export function PileSettimane({
  schede,
  sessioni,
  settimane = 12,
  altezza = 130,
}: DatiAttivita & { settimane?: number; altezza?: number }) {
  const colonne = ultimiLunedi(settimane).map((l) => {
    const dentro = sessioni.filter((s) => s.data >= l && s.data < spostaData(l, 7)).sort((a, b) => a.fine.localeCompare(b.fine));
    return { lunedi: l, dentro, totale: dentro.reduce((t, s) => t + serieDiLavoro(s), 0) };
  });
  const massimo = Math.max(...colonne.map((c) => c.totale), 1);
  return (
    <div
      className="pile"
      style={{ gridTemplateColumns: `repeat(${settimane}, 1fr)` }}
      role="img"
      aria-label={colonne.map((c) => `settimana del ${dataBreve(c.lunedi)}: ${c.totale} serie`).join(', ')}
    >
      {colonne.map((c, i) => (
        <div key={c.lunedi}>
          <b>{c.totale || ''}</b>
          {[...c.dentro].reverse().map((s) => {
            const indice = indiceScheda(schede, s.schedaId);
            const h = (serieDiLavoro(s) / massimo) * altezza;
            return (
              <i key={s.id} style={{ ...stileScheda(indice), height: h }} title={`${s.schedaNome}, ${dataConGiorno(s.data)}: ${serieDiLavoro(s)} serie`}>
                {h >= 17 && indice >= 0 ? indice + 1 : ''}
              </i>
            );
          })}
          <small>{nomeSettimana(c.lunedi, i === settimane - 1)}</small>
        </div>
      ))}
    </div>
  );
}
