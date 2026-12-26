import { useLiveQuery } from 'dexie-react-hooks';
import { IconTrophy } from '@tabler/icons-react';
import { db } from '../dati/db';
import type { Esercizio } from '../dati/tipi';
import { dataLunga, numero } from '../logica/formato';
import { eRecord, miglioriPerEsercizio } from '../logica/record';
import { epley } from '../logica/progressi';
import { prossimaScheda } from '../logica/rotazione';
import { serieDiLavoro, serieInBreve } from '../logica/storico';
import { vai } from '../navigazione';
import { Disco, Piatto, indiceScheda, stileScheda } from '../componenti/Dischi';
import { PREFISSO_SESSIONE } from './Allenati';
import { segnaRitorno } from './Calendario';

/** 8420 → { valore: "8,4", unita: "tonnellate" }; 640 → { valore: "640", unita: "kg" }. */
function pesoTotale(kg: number) {
  return kg >= 1000
    ? { valore: numero(Math.round(kg / 100) / 10), unita: 'tonnellate' }
    : { valore: numero(Math.round(kg)), unita: 'kg' };
}

/**
 * Riepilogo che compare appena salvato un allenamento: i numeri della
 * seduta, i record battuti e il confronto con l'ultima volta che hai
 * fatto la stessa scheda.
 */
export function Riepilogo({ id }: { id: string }) {
  const sessione = useLiveQuery(() => db.sessioni.get(id).then((s) => s ?? null), [id]);
  const tutte = useLiveQuery(() => db.sessioni.toArray(), []);
  const schede = useLiveQuery(() => db.schede.orderBy('ordine').toArray(), []);
  const esercizi = useLiveQuery(() => db.esercizi.toArray(), []);

  if (sessione === undefined || !tutte || !schede || !esercizi) return null;
  if (sessione === null) {
    return (
      <>
        <section className="riquadro vuoto">
          <p>Questo allenamento non esiste più.</p>
        </section>
        <button type="button" className="pulsante largo" onClick={() => vai('allenati')}>
          Torna a Oggi
        </button>
      </>
    );
  }

  const prima = tutte.filter((s) => s.fine < sessione.fine);
  const migliori = miglioriPerEsercizio(prima);
  const tipo = (eid: string): Esercizio['tipo'] => esercizi.find((e) => e.id === eid)?.tipo ?? 'carico';

  // Record di oggi: per ogni esercizio la serie migliore tra quelle da record.
  const record = sessione.esercizi.flatMap((e) => {
    const battute = e.serie.filter((x) => !x.riscaldamento && eRecord(x, migliori.get(e.esercizioId)));
    if (!battute.length) return [];
    const top = battute.reduce((a, b) => (b.kg > 0 ? epley(b.kg, b.rip) > epley(a.kg, a.rip) : b.rip > a.rip) ? b : a);
    return [{ nome: e.nome, serie: serieInBreve(top, tipo(e.esercizioId)), kg: top.kg > 0 }];
  });

  // L'ultima volta con la stessa scheda, per il confronto.
  const precedente = sessione.schedaId
    ? prima.filter((s) => s.schedaId === sessione.schedaId).sort((a, b) => b.fine.localeCompare(a.fine))[0]
    : undefined;
  const prossima = prossimaScheda(schede, tutte);
  const volume = pesoTotale(sessione.volumeKg);

  const nSerie = serieDiLavoro(sessione);

  return (
    <div className="colonne fine" style={stileScheda(indiceScheda(schede, sessione.schedaId))}>
      <div className="colonna lato">
        <div className="fine-testa">
          <Piatto sopra={sessione.schedaNome} sotto={nSerie === 1 ? '1 serie' : `${nSerie} serie`} />
          <h1>{record.length === 1 ? 'Nuovo record!' : record.length ? 'Nuovi record!' : 'Allenamento finito'}</h1>
          <p>
            {sessione.schedaNome}, {dataLunga(sessione.data).replace(/ \d{4}$/, '')}
          </p>
        </div>
      </div>

      <div className="colonna corpo">
        <section className="riquadro">
          <dl className="cifre">
            <div>
              <dt>minuti</dt>
              <dd>{sessione.durataMin}</dd>
            </div>
            <div>
              <dt>serie</dt>
              <dd>{nSerie}</dd>
            </div>
            <div>
              <dt>{volume.unita} in tutto</dt>
              <dd>{volume.valore}</dd>
            </div>
          </dl>
        </section>

        {record.length > 0 && (
          <section className="riquadro">
            <h2 className="etichetta-sopra">{record.length === 1 ? 'Un nuovo record' : `${record.length} nuovi record`}</h2>
            <ul className="elenco-record-oggi">
              {record.map((r) => (
                <li key={r.nome}>
                  <IconTrophy size={20} stroke={1.8} aria-hidden="true" />
                  <span>{r.nome}</span>
                  <b>
                    {r.serie}
                    {r.kg ? '' : ' rip'}
                  </b>
                </li>
              ))}
            </ul>
          </section>
        )}

        {precedente && (
          <section className="riquadro">
            <h2 className="etichetta-sopra">Rispetto all’ultima volta</h2>
            <div className="confronto">
              {sessione.volumeKg > 0 && precedente.volumeKg > 0 && (
                <Confronto
                  nome="Volume"
                  oggi={sessione.volumeKg}
                  prima={precedente.volumeKg}
                  testo={(n) => `${numero(Math.round(n))} kg`}
                />
              )}
              <Confronto nome="Serie" oggi={nSerie} prima={serieDiLavoro(precedente)} testo={String} />
              <Confronto
                nome="Durata"
                oggi={sessione.durataMin}
                prima={precedente.durataMin}
                testo={(n) => `${n} min`}
                neutro
              />
            </div>
          </section>
        )}

        {prossima && (
          <p className="prossima-volta">
            La prossima volta tocca a <Disco indice={schede.indexOf(prossima)} misura={26} />
            <strong>{prossima.nome}</strong>
          </p>
        )}

        <div className="fila-pulsanti">
          <button
            type="button"
            className="pulsante grande"
            onClick={() => {
              segnaRitorno(false);
              vai('allenati', PREFISSO_SESSIONE + sessione.id);
            }}
          >
            Dettagli
          </button>
          <button type="button" className="pulsante primario grande" onClick={() => vai('allenati')}>
            Fatto
          </button>
        </div>
      </div>
    </div>
  );
}

/** Una riga del confronto: oggi (barra del colore della scheda) e l'ultima volta (barra grigia), con la differenza. */
function Confronto({
  nome,
  oggi,
  prima,
  testo,
  neutro = false,
}: {
  nome: string;
  oggi: number;
  prima: number;
  testo: (n: number) => string;
  /** Vero se di più non è per forza meglio (es. la durata). */
  neutro?: boolean;
}) {
  const massimo = Math.max(oggi, prima, 1);
  const diff = prima ? Math.round(((oggi - prima) / prima) * 100) : 0;
  const classe = neutro || diff === 0 ? '' : diff > 0 ? ' positiva' : ' negativa';
  return (
    <div className="confronto-riga">
      <div>
        <span>{nome}</span>
        <span className={`pastiglia${classe}`}>
          {diff === 0 ? 'uguale' : `${diff > 0 ? '+' : ''}${diff}%`}
        </span>
      </div>
      <div className="barre-confronto" aria-hidden="true">
        <i style={{ width: `${(oggi / massimo) * 100}%` }} />
        <i style={{ width: `${(prima / massimo) * 100}%` }} />
      </div>
      <div className="confronto-valori piccolo">
        <span>Oggi {testo(oggi)}</span>
        <span className="testo-tenue">Ultima volta {testo(prima)}</span>
      </div>
    </div>
  );
}
