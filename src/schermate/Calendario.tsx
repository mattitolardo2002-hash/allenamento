import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../dati/db';
import type { Cardio, Sessione } from '../dati/tipi';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { dataLocale, dataLunga } from '../logica/formato';
import { vai } from '../navigazione';
import { Conferma } from '../componenti/Finestra';
import { FinestraCardio, NOMI_CARDIO } from '../componenti/ModuloCardio';
import { SegnoGiorno } from '../componenti/Dischi';
import { ElencoStorico, unisciStorico, type Attivita } from '../componenti/ElencoStorico';
import { recordPerSessione } from '../logica/record';
import { PREFISSO_SESSIONE } from './Allenati';

// Mese e giorno visti l'ultima volta: tornando dal dettaglio di un
// allenamento si ritrova il calendario dove lo si era lasciato.
let ricordo: { mese: string; giorno: string | null; tutto: boolean } | null = null;

/** Da dove si è aperto il dettaglio di un allenamento (per il tasto Indietro). */
export let apertoDalCalendario = false;
export function segnaRitorno(daCalendario: boolean) {
  apertoDalCalendario = daCalendario;
}

const GIORNI = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

// Righe mostrate per volta in "Tutto lo storico".
const PAGINA = 40;

/** "2026-11" → primo giorno, numero di giorni e posizione del 1° nella settimana. */
function infoMese(mese: string) {
  const [a, m] = mese.split('-').map(Number);
  const giorni = new Date(a, m, 0).getDate();
  const inizio = (new Date(a, m - 1, 1).getDay() + 6) % 7; // 0 = lunedì
  return { a, m, giorni, inizio };
}

function spostaMese(mese: string, verso: number): string {
  const { a, m } = infoMese(mese);
  const d = new Date(a, m - 1 + verso, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Storico degli allenamenti: un mese alla volta, con il disco della scheda
 * nei giorni dei pesi e un anello in quelli di cardio, oppure tutto l'elenco.
 * Toccando un giorno si vedono solo le sue attività; da qui si aprono e si eliminano.
 */
export function Calendario() {
  const sessioni = useLiveQuery(() => db.sessioni.toArray(), []);
  const cardio = useLiveQuery(() => db.cardio.toArray(), []);
  const schede = useLiveQuery(() => db.schede.orderBy('ordine').toArray(), []);
  const oggi = dataLocale();
  const [mese, setMese] = useState(ricordo?.mese ?? oggi.slice(0, 7));
  const [giorno, setGiorno] = useState<string | null>(ricordo?.giorno ?? null);
  const [tutto, setTutto] = useState(ricordo?.tutto ?? false);
  const [mostrate, setMostrate] = useState(PAGINA);
  const [daEliminare, setDaEliminare] = useState<Attivita | null>(null);
  const [cardioAperto, setCardioAperto] = useState<Cardio | null>(null);

  if (!sessioni || !cardio || !schede) return null;
  ricordo = { mese, giorno, tutto };

  const { a, m, giorni, inizio } = infoMese(mese);
  const dataDi = (g: number) => `${mese}-${String(g).padStart(2, '0')}`;

  const storico = unisciStorico(sessioni, cardio);
  const data = (x: Attivita) => (x.tipo === 'pesi' ? x.s.data : x.c.data);
  // Elenco: tutto, il mese mostrato oppure solo il giorno scelto.
  const elenco = tutto ? storico : storico.filter((x) => (giorno ? data(x) === giorno : data(x).startsWith(mese)));
  const cambiaMese = (verso: number) => {
    setMese(spostaMese(mese, verso));
    setGiorno(null);
    setTutto(false);
  };

  const nPesi = sessioni.filter((s) => s.data.startsWith(mese)).length;
  const nCardio = cardio.filter((c) => c.data.startsWith(mese)).length;

  const nomeMese = new Date(a, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });

  const apriSessione = (s: Sessione) => {
    segnaRitorno(true);
    vai('allenati', PREFISSO_SESSIONE + s.id);
  };

  return (
    <>
      <button type="button" className="pulsante-indietro solo-telefono" onClick={() => vai('allenati')}>
        <IconChevronLeft size={20} aria-hidden="true" />
        Oggi
      </button>
      <h1 className="titolo-pagina">Storico</h1>

      <div className="colonne storico">
        <div className="colonna lato">
          <section className="riquadro">
            <div className="naviga-periodo">
              <button type="button" className="pulsante-icona" aria-label="Mese precedente" onClick={() => cambiaMese(-1)}>
                <IconChevronLeft size={22} aria-hidden="true" />
              </button>
              <span>
                <strong className="mese-nome">{nomeMese}</strong>
                <small className="testo-tenue">
                  {nPesi} di pesi, {nCardio} di cardio
                </small>
              </span>
              <button
                type="button"
                className="pulsante-icona"
                aria-label="Mese successivo"
                disabled={mese >= oggi.slice(0, 7)}
                onClick={() => cambiaMese(1)}
              >
                <IconChevronRight size={22} aria-hidden="true" />
              </button>
            </div>

            <div className="griglia-mese" role="group" aria-label={`Allenamenti di ${nomeMese}`}>
              {GIORNI.map((g, i) => (
                <span key={i} className="intestazione-giorno" aria-hidden="true">
                  {g}
                </span>
              ))}
              {Array.from({ length: inizio }, (_, i) => (
                <span key={`vuoto-${i}`} />
              ))}
              {Array.from({ length: giorni }, (_, i) => {
                const d = dataDi(i + 1);
                const s = sessioni.find((x) => x.data === d);
                const c = cardio.some((x) => x.data === d);
                return (
                  <button
                    key={d}
                    type="button"
                    className={`giorno${d === oggi ? ' oggi' : ''}`}
                    disabled={d > oggi}
                    aria-pressed={d === giorno}
                    aria-label={`${dataLunga(d)}: ${[s?.schedaNome, c && 'cardio'].filter(Boolean).join(' e ') || 'nessuna attività'}`}
                    onClick={() => {
                      setGiorno(d === giorno ? null : d);
                      setTutto(false);
                    }}
                  >
                    <SegnoGiorno schede={schede} sessione={s} cardio={c} misura={30} />
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <p className="testo-tenue piccolo spazio-sopra">Disco pieno: pesi, col numero della scheda. Anello grigio: cardio.</p>
          </section>
        </div>

        <div className="colonna corpo">
          <div className="titolo-con-azione fuori">
            <h2 className="titolo-sezione">
              {tutto ? 'Tutto lo storico' : giorno ? dataLunga(giorno).replace(/ \d{4}$/, '') : nomeMese}
            </h2>
            <button
              type="button"
              className="pulsante-testo"
              onClick={() => {
                if (giorno) setGiorno(null);
                else setTutto(!tutto);
              }}
            >
              {giorno || tutto ? 'Solo il mese' : 'Tutto lo storico'}
            </button>
          </div>

          {elenco.length === 0 ? (
            <section className="riquadro vuoto">
              <p>
                {tutto
                  ? 'Ancora nessun allenamento.'
                  : giorno
                    ? 'Nessun allenamento in questo giorno.'
                    : 'Nessun allenamento in questo mese.'}
              </p>
            </section>
          ) : (
            <ElencoStorico
              voci={elenco.slice(0, mostrate)}
              schede={schede}
              record={recordPerSessione(sessioni)}
              completo
              onSessione={apriSessione}
              onCardio={setCardioAperto}
              onElimina={setDaEliminare}
            />
          )}
          {elenco.length > mostrate && (
            <button type="button" className="pulsante largo" onClick={() => setMostrate(mostrate + PAGINA)}>
              Mostra altri
            </button>
          )}
        </div>
      </div>

      <Conferma
        aperta={daEliminare !== null}
        titolo="Eliminare l’allenamento?"
        testo={
          daEliminare
            ? `${daEliminare.tipo === 'pesi' ? daEliminare.s.schedaNome : NOMI_CARDIO[daEliminare.c.tipo]} del ${dataLunga(
                daEliminare.tipo === 'pesi' ? daEliminare.s.data : daEliminare.c.data,
              )} verrà eliminato definitivamente.`
            : ''
        }
        etichetta="Elimina"
        onAnnulla={() => setDaEliminare(null)}
        onConferma={async () => {
          if (daEliminare?.tipo === 'pesi') await db.sessioni.delete(daEliminare.s.id);
          if (daEliminare?.tipo === 'cardio') await db.cardio.delete(daEliminare.c.id);
          setDaEliminare(null);
        }}
      />
      <FinestraCardio attivita={cardioAperto} onChiudi={() => setCardioAperto(null)} />
    </>
  );
}
