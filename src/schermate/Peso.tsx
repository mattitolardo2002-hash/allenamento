import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../dati/db';
import type { Pesata } from '../dati/tipi';
import { dataBreve, dataConGiorno, dataLocale, leggiNumero, numero } from '../logica/formato';
import { mediaMobile, numeroGiorno, statistichePeso } from '../logica/peso';
import { Grafico } from '../componenti/Grafico';
import { Conferma } from '../componenti/Finestra';
import { IconArrowDownRight, IconArrowUpRight, IconCheck, IconX } from '@tabler/icons-react';

// Periodi del grafico: giorni da mostrare (null = tutto lo storico).
const PERIODI = [
  { etichetta: '30 giorni', giorni: 30 },
  { etichetta: '90 giorni', giorni: 90 },
  { etichetta: '1 anno', giorni: 365 },
  { etichetta: 'Tutto', giorni: null },
] as const;

const PAGINA = 15;

export function Peso() {
  const pesate = useLiveQuery(() => db.pesate.orderBy('data').toArray(), []);
  const [periodo, setPeriodo] = useState<number | null>(90);
  const [daEliminare, setDaEliminare] = useState<Pesata | null>(null);
  const [mostrate, setMostrate] = useState(PAGINA);

  if (!pesate) return null;

  const stat = statistichePeso(pesate);
  // La media si calcola su tutto lo storico e poi si ritaglia il periodo,
  // così anche il primo giorno visibile ha la sua media corretta.
  const medie = mediaMobile(pesate);
  const da = periodo === null ? -Infinity : numeroGiorno(dataLocale()) - periodo;
  const visibili = pesate.filter((p) => numeroGiorno(p.data) > da);
  const medieVisibili = medie.filter((m) => numeroGiorno(m.data) > da);

  const mediaDi = new Map(medie.map((m) => [m.data, m.media]));

  return (
    <>
      <h1 className="titolo-pagina">Peso</h1>

      <div className="colonne">
        <div className="colonna lato">
          {stat && (
            <section className="riquadro peso-cima">
              <h2 className="etichetta-sopra">Media degli ultimi 7 giorni</h2>
              <span className="cifra-display enorme">
                {numero(Math.round(stat.media * 10) / 10)}
                <small> kg</small>
              </span>
              <span className="variazione">
                {stat.variazione === null ? (
                  'Per la variazione servono almeno 8 giorni di pesate'
                ) : Math.abs(stat.variazione) <= 0.05 ? (
                  'Come una settimana prima'
                ) : (
                  <>
                    {stat.variazione > 0 ? (
                      <IconArrowUpRight size={18} stroke={2} aria-hidden="true" />
                    ) : (
                      <IconArrowDownRight size={18} stroke={2} aria-hidden="true" />
                    )}
                    {stat.variazione > 0 ? '+' : '−'}
                    {numero(Math.abs(Math.round(stat.variazione * 10) / 10))} kg in una settimana
                  </>
                )}
              </span>
              <span className="testo-tenue piccolo">
                Ultima pesata: {numero(stat.ultima.kg)} kg, {dataBreve(stat.ultima.data)}
              </span>
            </section>
          )}
          <NuovaPesata pesate={pesate} />
        </div>

        <div className="colonna corpo">
          {pesate.length > 0 && (
            <section className="riquadro">
              <div className="segmenti" role="radiogroup" aria-label="Periodo del grafico">
                {PERIODI.map((p) => (
                  <button
                    key={p.etichetta}
                    type="button"
                    role="radio"
                    aria-checked={periodo === p.giorni}
                    onClick={() => setPeriodo(p.giorni)}
                  >
                    {p.etichetta}
                  </button>
                ))}
              </div>
              {visibili.length ? (
                <Grafico
                  punti={visibili.map((p) => ({ data: p.data, valore: p.kg }))}
                  linea={medieVisibili.map((m) => ({ data: m.data, valore: m.media }))}
                  nomePunti="Pesata"
                  nomeLinea="Media 7 giorni"
                  unita="kg"
                />
              ) : (
                <p className="testo-tenue" style={{ marginTop: 14 }}>
                  Nessuna pesata in questo periodo.
                </p>
              )}
            </section>
          )}

          <h2 className="titolo-sezione">Tutte le pesate</h2>
          {pesate.length === 0 ? (
            <section className="riquadro vuoto">
              <p>Ancora nessuna pesata. Inserisci la prima e l’andamento comincia.</p>
            </section>
          ) : (
            <ul className="riquadro elenco-pesate">
              {[...pesate]
                .reverse()
                .slice(0, mostrate)
                .map((p) => (
                  <li key={p.data}>
                    <span className="testo-tenue">{dataConGiorno(p.data)}</span>
                    <strong>{numero(p.kg)} kg</strong>
                    <span className="solo-pc testo-tenue piccolo">
                      media {numero(Math.round(mediaDi.get(p.data)! * 10) / 10)} kg
                    </span>
                    <button
                      type="button"
                      className="pulsante-icona"
                      aria-label={`Elimina la pesata del ${dataBreve(p.data)}`}
                      onClick={() => setDaEliminare(p)}
                    >
                      <IconX size={18} aria-hidden="true" />
                    </button>
                  </li>
                ))}
            </ul>
          )}
          {pesate.length > mostrate && (
            <button type="button" className="pulsante largo" onClick={() => setMostrate(mostrate + PAGINA)}>
              Mostra altre
            </button>
          )}
        </div>
      </div>

      <Conferma
        aperta={daEliminare !== null}
        titolo="Eliminare la pesata?"
        testo={daEliminare ? `${numero(daEliminare.kg)} kg del ${dataConGiorno(daEliminare.data)}.` : ''}
        etichetta="Elimina"
        onAnnulla={() => setDaEliminare(null)}
        onConferma={async () => {
          if (daEliminare) await db.pesate.delete(daEliminare.data);
          setDaEliminare(null);
        }}
      />
    </>
  );
}

/** Inserimento rapido: kg + data (oggi di default). Una pesata al giorno. */
function NuovaPesata({ pesate }: { pesate: Pesata[] }) {
  const oggi = dataLocale();
  const [kg, setKg] = useState('');
  const [data, setData] = useState(oggi);
  const [errore, setErrore] = useState('');
  const [salvata, setSalvata] = useState(false);

  const esistente = pesate.find((p) => p.data === data);

  const salva = async () => {
    const valore = leggiNumero(kg);
    if (valore === null) return setErrore('Scrivi il peso, ad esempio 82,4.');
    if (valore < 20 || valore > 400) return setErrore('Il peso deve essere tra 20 e 400 kg.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return setErrore('Scegli una data valida.');
    if (data > oggi) return setErrore('La data non può essere nel futuro.');
    // `put` sovrascrive l'eventuale pesata dello stesso giorno.
    await db.pesate.put({ data, kg: Math.round(valore * 10) / 10, esportato: false });
    setKg('');
    setErrore('');
    setData(oggi);
    setSalvata(true);
    setTimeout(() => setSalvata(false), 2000);
  };

  return (
    <form
      className="riquadro nuova-pesata"
      onSubmit={(e) => {
        e.preventDefault();
        salva();
      }}
    >
      <div className="nuova-pesata-campi">
        <label className="campo-etichettato">
          <span>Peso (kg)</span>
          <input
            className="campo campo-grande"
            inputMode="decimal"
            placeholder={pesate.length ? numero(pesate[pesate.length - 1].kg) : '82,4'}
            value={kg}
            onChange={(e) => {
              setKg(e.target.value);
              setSalvata(false);
            }}
          />
        </label>
        <label className="campo-etichettato">
          <span>Data</span>
          <input
            className="campo"
            type="date"
            max={oggi}
            value={data}
            onChange={(e) => setData(e.target.value)}
          />
        </label>
      </div>
      {esistente && !salvata && (
        <p className="testo-tenue piccolo">
          Sostituirà la pesata di quel giorno ({numero(esistente.kg)} kg).
        </p>
      )}
      {errore && <p className="errore">{errore}</p>}
      <button type="submit" className="pulsante primario largo">
        {salvata && <IconCheck size={19} stroke={2.4} aria-hidden="true" />}
        {salvata ? 'Salvata' : 'Salva pesata'}
      </button>
    </form>
  );
}
