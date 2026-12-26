import { IconTrash, IconTrophy } from '@tabler/icons-react';
import type { Cardio, Scheda, Sessione } from '../dati/tipi';
import { dataConGiorno, numero } from '../logica/formato';
import { serieDiLavoro } from '../logica/storico';
import { Disco, indiceScheda } from './Dischi';
import { ICONE_CARDIO, IconaTinta } from './Icone';
import { NOMI_CARDIO, riassuntoCardio } from './ModuloCardio';

/** Una voce dello storico: allenamento con i pesi oppure cardio. */
export type Attivita = { tipo: 'pesi'; s: Sessione } | { tipo: 'cardio'; c: Cardio };

/** Pesi e cardio insieme, dal più recente. */
export function unisciStorico(sessioni: Sessione[], cardio: Cardio[]): Attivita[] {
  const chiave = (x: Attivita) => (x.tipo === 'pesi' ? `${x.s.data}T1${x.s.fine}` : `${x.c.data}T0`);
  return [
    ...sessioni.map((s): Attivita => ({ tipo: 'pesi', s })),
    ...cardio.map((c): Attivita => ({ tipo: 'cardio', c })),
  ].sort((a, b) => chiave(b).localeCompare(chiave(a)));
}

/**
 * Elenco di attività. Sul telefono ogni riga ha nome e dettagli; con
 * `completo`, sul computer, diventa una tabella con una colonna per dato.
 */
export function ElencoStorico({
  voci,
  schede,
  record,
  completo = false,
  onSessione,
  onCardio,
  onElimina,
}: {
  voci: Attivita[];
  schede: Scheda[];
  record: Map<string, number>;
  completo?: boolean;
  onSessione: (s: Sessione) => void;
  onCardio: (c: Cardio) => void;
  onElimina?: (x: Attivita) => void;
}) {
  return (
    <ul className={`riquadro elenco-storico${completo ? ' completo' : ''}`}>
      {completo && (
        <li className="storico-intestazione solo-pc" aria-hidden="true">
          <div>
            <span />
            <span>Allenamento</span>
            <span>Data</span>
            <span className="cella">Durata</span>
            <span className="cella">Serie</span>
            <span className="cella">Volume</span>
            <span className="cella">Record</span>
          </div>
        </li>
      )}
      {voci.map((x) => {
        const pesi = x.tipo === 'pesi';
        const id = pesi ? x.s.id : x.c.id;
        const nome = pesi ? x.s.schedaNome : NOMI_CARDIO[x.c.tipo];
        const data = dataConGiorno(pesi ? x.s.data : x.c.data);
        const nRecord = pesi ? (record.get(x.s.id) ?? 0) : 0;
        return (
          <li key={id}>
            <button type="button" className="storico-riga" onClick={() => (pesi ? onSessione(x.s) : onCardio(x.c))}>
              {pesi ? (
                <Disco indice={indiceScheda(schede, x.s.schedaId)} />
              ) : (
                <IconaTinta icona={ICONE_CARDIO[x.c.tipo].icona} misura={36} />
              )}
              <span className="storico-testo">
                <strong>{nome}</strong>
                <small>
                  {data}, {pesi ? `${x.s.durataMin} min, ${serieDiLavoro(x.s)} serie` : riassuntoCardio(x.c)}
                </small>
              </span>
              {completo && (
                <>
                  <span className="solo-pc cella sinistra testo-tenue">{data}</span>
                  <span className="solo-pc cella">{pesi ? x.s.durataMin : Math.round(x.c.durataSec / 60)} min</span>
                  {pesi ? (
                    <>
                      <span className="solo-pc cella">{serieDiLavoro(x.s)}</span>
                      <span className="solo-pc cella">{numero(Math.round(x.s.volumeKg))} kg</span>
                    </>
                  ) : (
                    <span className="solo-pc cella doppia testo-tenue">
                      {[x.c.km && `${numero(x.c.km)} km`, x.c.bpmMedio && `${x.c.bpmMedio} bpm`].filter(Boolean).join(', ')}
                    </span>
                  )}
                </>
              )}
              {nRecord > 0 && (
                <span className="distintivo-record" title={nRecord === 1 ? '1 record' : `${nRecord} record`}>
                  <IconTrophy size={16} stroke={1.8} aria-label="Record:" />
                  {nRecord}
                </span>
              )}
            </button>
            {onElimina && (
              <button type="button" className="pulsante-icona" aria-label={`Elimina ${nome}, ${data}`} onClick={() => onElimina(x)}>
                <IconTrash size={19} stroke={1.7} aria-hidden="true" />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
