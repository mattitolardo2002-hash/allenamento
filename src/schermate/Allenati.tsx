import { useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { IconHistory, IconPlayerPlay } from '@tabler/icons-react';
import { db } from '../dati/db';
import type { Cardio, Pesata, Scheda, Sessione, TipoCardio } from '../dati/tipi';
import { dataConGiorno, dataLocale, dataLunga, numero, orario, tempoBreve } from '../logica/formato';
import { lunediDi, riepilogoSettimane, settimaneDiFila, spostaData } from '../logica/settimana';
import { recordPerSessione } from '../logica/record';
import { ultimeVolte } from '../logica/storico';
import { durataTipica, prossimaScheda, quandoFa, ultimaDellaScheda, ultimaFatta } from '../logica/rotazione';
import { mediaMobile } from '../logica/peso';
import { vai } from '../navigazione';
import { FinestraCardio, NOMI_CARDIO, riassuntoCardio } from '../componenti/ModuloCardio';
import { AnteprimaScheda } from '../componenti/AnteprimaScheda';
import { inizia } from '../componenti/FinestraNuovo';
import { FinestraObiettiviSettimana } from '../componenti/ObiettiviSettimana';
import { ICONE_CARDIO, IconaTinta } from '../componenti/Icone';
import { CalendarioDischi, Disco, PileSettimane, Piatto, SegnoGiorno, indiceScheda, stileScheda } from '../componenti/Dischi';
import { ElencoStorico, unisciStorico } from '../componenti/ElencoStorico';
import { MiniLinea } from '../componenti/MiniLinea';
import { useObiettivi } from '../logica/obiettivi';
import { Calendario, segnaRitorno } from './Calendario';
import { AllenamentoInCorso } from './AllenamentoInCorso';
import { DettaglioSessione } from './DettaglioSessione';
import { Riepilogo } from './Riepilogo';

// Prefissi dell'indirizzo: dettaglio di un allenamento passato (#/allenati/s:<id>)
// e riepilogo appena finito un allenamento (#/allenati/fine:<id>).
export const PREFISSO_SESSIONE = 's:';
export const PREFISSO_FINE = 'fine:';

// Sezione Oggi: cosa fare oggi, settimana e storico.
// Dentro la stessa sezione si aprono l'allenamento in corso, il riepilogo
// finale e il dettaglio di quelli passati.
export function Allenati({ dettaglio }: { dettaglio: string | null }) {
  if (dettaglio === 'in-corso') return <AllenamentoInCorso />;
  if (dettaglio === 'calendario') return <Calendario />;
  if (dettaglio?.startsWith(PREFISSO_FINE)) return <Riepilogo id={dettaglio.slice(PREFISSO_FINE.length)} />;
  if (dettaglio?.startsWith(PREFISSO_SESSIONE)) {
    return <DettaglioSessione id={dettaglio.slice(PREFISSO_SESSIONE.length)} />;
  }
  return <Home />;
}

// Quanti allenamenti passati mostrare per volta.
const PAGINA = 5;
// Iniziali dei giorni per la striscia settimanale (da lunedì).
const GIORNI = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];

function Home() {
  const schede = useLiveQuery(() => db.schede.orderBy('ordine').toArray(), []);
  const sessioni = useLiveQuery(() => db.sessioni.toArray(), []);
  const esercizi = useLiveQuery(() => db.esercizi.toArray(), []);
  const pesate = useLiveQuery(() => db.pesate.orderBy('data').toArray(), []);
  const obiettivi = useObiettivi();
  // `null` = nessun allenamento in corso (undefined = ancora in caricamento).
  const bozza = useLiveQuery(() => db.bozza.get('corrente').then((b) => b ?? null), []);
  const cardio = useLiveQuery(() => db.cardio.toArray(), []);
  const [mostrati, setMostrati] = useState(PAGINA);
  // Attività cardio aperta nella finestra (nuova o da modificare).
  const [finestraCardio, setFinestraCardio] = useState<Cardio | { tipo: TipoCardio } | null>(null);
  const [anteprima, setAnteprima] = useState<Scheda | null>(null);
  const [modificaObiettivi, setModificaObiettivi] = useState(false);
  // Scheda scelta per oggi toccando la rotazione (null = la prossima).
  const [sceltaId, setSceltaId] = useState<string | null>(null);

  if (!schede || !sessioni || !esercizi || !obiettivi || !cardio || !pesate || bozza === undefined) {
    return null;
  }

  const prossima = prossimaScheda(schede, sessioni);
  const ultima = ultimaFatta(schede, sessioni);
  const oggiScelta = schede.find((s) => s.id === sceltaId) ?? prossima;
  const { attuale } = riepilogoSettimane(sessioni);
  const oggi = dataLocale();
  const lunedi = lunediDi(new Date());
  // Obiettivi di questa settimana (possono essere diversi dai predefiniti, anche 0).
  const { pesi: obiettivo, cardio: obiettivoCardio } = obiettivi.di(lunedi);
  const diFila = settimaneDiFila(sessioni, (l) => obiettivi.di(l).pesi);
  const cardioSettimana = cardio.filter((c) => c.data >= lunedi && c.data < spostaData(lunedi, 7));
  const minutiCardio = Math.round(cardioSettimana.reduce((t, c) => t + c.durataSec, 0) / 60);
  // Pesi e cardio: si mostra solo ciò che ha un obiettivo o è stato fatto.
  const mostraPesi = obiettivo > 0 || attuale.allenamenti > 0;
  const mostraCardio = obiettivoCardio > 0 || cardioSettimana.length > 0;
  // Senza obiettivo di cardio e senza cardio nell'ultimo mese, la sezione Cardio
  // sparisce da qui (resta sempre registrabile dal "+").
  const unMeseFa = dataLocale(new Date(Date.now() - 30 * 86_400_000));
  const mostraSezioneCardio = obiettivi.predefiniti.cardio > 0 || cardio.some((c) => c.data >= unMeseFa);
  const storico = unisciStorico(sessioni, cardio);
  const apriSessione = (s: Sessione) => {
    segnaRitorno(false);
    vai('allenati', PREFISSO_SESSIONE + s.id);
  };

  return (
    <>
      <header className="testata">
        <h1 className="data-oggi">{dataLunga(oggi).replace(/ \d{4}$/, '')}</h1>
        <button
          type="button"
          className="pulsante-icona solo-telefono"
          aria-label="Storico degli allenamenti"
          onClick={() => vai('allenati', 'calendario')}
        >
          <IconHistory size={21} stroke={1.8} aria-hidden="true" />
        </button>
      </header>

      {bozza ? (
        <section className="eroe corto" style={stileScheda(indiceScheda(schede, bozza.schedaId))}>
          <Piatto sopra={bozza.schedaNome} sotto="In corso" />
          <div>
            <p className="eroe-su">Allenamento in corso</p>
            <NomeScheda nome={bozza.schedaNome} />
            <p className="eroe-dettagli">Iniziato alle {orario(bozza.inizio)}</p>
            <button type="button" className="eroe-inizia" onClick={() => vai('allenati', 'in-corso')}>
              <IconPlayerPlay size={19} stroke={2.2} aria-hidden="true" />
              Riprendi
            </button>
          </div>
        </section>
      ) : oggiScelta ? (
        <Eroe
          scheda={oggiScelta}
          schede={schede}
          sessioni={sessioni}
          prossimaId={prossima?.id}
          ultimaId={ultima?.schedaId ?? undefined}
          nomeEsercizio={(id) => esercizi.find((e) => e.id === id)?.nome ?? '?'}
          onScegliRotazione={(id) => setSceltaId(id === prossima?.id ? null : id)}
          onAnteprima={() => setAnteprima(oggiScelta)}
        />
      ) : (
        <section className="eroe corto" style={stileScheda(-1)}>
          <Piatto sopra="Allenamento" sotto="Da comporre" />
          <div>
            <h2>Crea una scheda</h2>
            <p className="eroe-dettagli">Oppure fai un allenamento libero con il pulsante +.</p>
            <button type="button" className="eroe-inizia" onClick={() => vai('schede')}>
              Le tue schede
            </button>
          </div>
        </section>
      )}

      <div className="colonne">
        <div className="colonna lato">
          <section className="riquadro settimana" aria-label="Questa settimana">
            <div className="titolo-con-azione">
              <h2 className="etichetta-sopra">Questa settimana</h2>
              <button type="button" className="pulsante-testo" onClick={() => setModificaObiettivi(true)}>
                Obiettivi
              </button>
            </div>
            <ol className="striscia-giorni">
              {GIORNI.map((iniziale, i) => {
                const data = spostaData(lunedi, i);
                const s = sessioni.find((x) => x.data === data);
                const c = cardio.some((x) => x.data === data);
                return (
                  <li
                    key={data}
                    className={data === oggi ? 'oggi' : ''}
                    aria-label={`${dataConGiorno(data)}${s ? `: ${s.schedaNome}` : ''}${c ? ': cardio' : ''}`}
                  >
                    {data > oggi ? (
                      <span style={{ width: 36, height: 36 }} />
                    ) : (
                      <SegnoGiorno schede={schede} sessione={s} cardio={c} misura={36} />
                    )}
                    {iniziale}
                  </li>
                );
              })}
            </ol>
            <dl className="cifre">
              {mostraPesi && <Obiettivo nome="pesi" valore={attuale.allenamenti} obiettivo={obiettivo} />}
              {mostraCardio && <Obiettivo nome="cardio" valore={cardioSettimana.length} obiettivo={obiettivoCardio} />}
              {!mostraPesi && !mostraCardio && (
                <div>
                  <dt>{obiettivi.eccezioni.has(lunedi) ? 'settimana di riposo' : 'nessun obiettivo'}</dt>
                  <dd>Pausa</dd>
                </div>
              )}
              <div>
                <dt>{diFila === 1 ? 'settimana di fila' : 'settimane di fila'}</dt>
                <dd>{diFila}</dd>
              </div>
            </dl>
            <p className="nota-settimana">
              {attuale.serie === 0 && minutiCardio === 0
                ? diFila > 0
                  ? `Settimana nuova: allenati per tenere ${diFila === 1 ? 'la settimana' : `le ${diFila} settimane`} di fila.`
                  : 'Settimana nuova: inizia oggi e parte la serie di settimane di fila.'
                : `${attuale.serie} serie in ${tempoBreve(attuale.minuti + minutiCardio)}. ${mancano(
                    obiettivo - attuale.allenamenti,
                    obiettivoCardio - cardioSettimana.length,
                    obiettivo + obiettivoCardio,
                  )}`}
            </p>
          </section>

          {pesate.length > 0 && <PesoMini pesate={pesate} />}

          <div className="ultimo colonna">
            <div className="titolo-con-azione fuori ultimo">
              <h2 className="titolo-sezione">Ultimi allenamenti</h2>
              <button type="button" className="pulsante-testo" onClick={() => vai('allenati', 'calendario')}>
                Storico
              </button>
            </div>
            <div className="ultimo">
              {storico.length === 0 ? (
                <section className="riquadro vuoto">
                  <p>Ancora nessun allenamento. Il primo che salvi compare qui.</p>
                </section>
              ) : (
                <ElencoStorico
                  voci={storico.slice(0, mostrati)}
                  schede={schede}
                  record={recordPerSessione(sessioni)}
                  onSessione={apriSessione}
                  onCardio={setFinestraCardio}
                />
              )}
            </div>
            {storico.length > mostrati && (
              <button type="button" className="pulsante largo ultimo" onClick={() => setMostrati(mostrati + PAGINA * 2)}>
                Mostra altri
              </button>
            )}
          </div>
        </div>

        <div className="colonna corpo">
          <section className="riquadro solo-pc">
            <h2 className="etichetta-sopra">Ultime 12 settimane</h2>
            <CalendarioDischi
              schede={schede}
              sessioni={sessioni}
              cardio={cardio}
              onSessione={apriSessione}
              onCardio={setFinestraCardio}
            />
            <h3 className="etichetta-sopra" style={{ marginTop: 22 }}>
              Serie a settimana, per scheda
            </h3>
            <div style={{ paddingLeft: 20 }}>
              <PileSettimane schede={schede} sessioni={sessioni} />
            </div>
          </section>

          <div className="colonna affiancati">
            <Gruppo
              titolo="Le tue schede"
              azione={
                <button type="button" className="pulsante-testo" onClick={() => vai('schede')}>
                  Modifica
                </button>
              }
            >
              {schede.map((s, i) => {
                const fatta = ultimaDellaScheda(s.id, sessioni);
                return (
                  <li key={s.id}>
                    <button type="button" className="apri-anteprima" onClick={() => setAnteprima(s)}>
                      <Disco indice={i} misura={40} />
                      <span className="testo-riga">
                        <span className="storico-nome">{s.nome}</span>
                        <span className="testo-tenue piccolo">
                          {s.voci.length === 1 ? '1 esercizio' : `${s.voci.length} esercizi`},{' '}
                          {fatta ? quandoFa(fatta.data) : 'mai fatto'}
                        </span>
                      </span>
                    </button>
                    <button type="button" className="pulsante piccolo-pulsante" disabled={!!bozza} onClick={() => inizia(s)}>
                      Inizia
                    </button>
                  </li>
                );
              })}
              {schede.length === 0 && (
                <li>
                  <span className="testo-tenue piccolo">Nessuna scheda: creane una da “Modifica”.</span>
                </li>
              )}
            </Gruppo>

            {/* Cardio: allenamenti a sé, indipendenti dalle schede dei pesi. */}
            {mostraSezioneCardio && (
              <Gruppo titolo="Cardio">
                {(['cyclette', 'corsa'] as const).map((t) => {
                  const ultimaC = cardio.filter((c) => c.tipo === t).sort((x, y) => y.data.localeCompare(x.data))[0];
                  return (
                    <li key={t}>
                      <div>
                        <IconaTinta icona={ICONE_CARDIO[t].icona} />
                        <span className="testo-riga">
                          <span className="storico-nome">{NOMI_CARDIO[t]}</span>
                          <span className="testo-tenue piccolo">
                            {ultimaC
                              ? `${riassuntoCardio(ultimaC)}, ${quandoFa(ultimaC.data)}`
                              : t === 'corsa'
                                ? 'Km, passo e battito'
                                : 'Tempo e battito medio'}
                          </span>
                        </span>
                      </div>
                      <button type="button" className="pulsante piccolo-pulsante" onClick={() => setFinestraCardio({ tipo: t })}>
                        Registra
                      </button>
                    </li>
                  );
                })}
              </Gruppo>
            )}
          </div>
        </div>
      </div>

      <FinestraCardio attivita={finestraCardio} onChiudi={() => setFinestraCardio(null)} />
      <AnteprimaScheda
        scheda={anteprima}
        puoiIniziare={!bozza}
        onChiudi={() => setAnteprima(null)}
        onInizia={(s) => {
          setAnteprima(null);
          inizia(s);
        }}
      />
      <FinestraObiettiviSettimana aperta={modificaObiettivi} onChiudi={() => setModificaObiettivi(false)} />
    </>
  );
}

/** Titolo, eventuale azione a destra ed elenco. */
function Gruppo({ titolo, azione, children }: { titolo: string; azione?: ReactNode; children: ReactNode }) {
  return (
    <div className="gruppo">
      <div className="titolo-con-azione fuori">
        <h2 className="titolo-sezione">{titolo}</h2>
        {azione}
      </div>
      <ul className="riquadro elenco-avvio">{children}</ul>
    </div>
  );
}

/** "Mancano 1 di pesi e 2 di cardio.", oppure "Obiettivo raggiunto.". Vuoto se non c'è un obiettivo. */
function mancano(pesi: number, cardio: number, obiettivi: number): string {
  if (obiettivi === 0) return '';
  const parti = [pesi > 0 && `${pesi} di pesi`, cardio > 0 && `${cardio} di cardio`].filter(Boolean);
  if (!parti.length) return 'Obiettivo raggiunto.';
  return `${Math.max(pesi, 0) + Math.max(cardio, 0) === 1 ? 'Manca' : 'Mancano'} ${parti.join(' e ')}.`;
}

/** Nome della scheda in grande. Se finisce con un numero ("Allenamento 3"), il numero è enorme. */
function NomeScheda({ nome }: { nome: string }) {
  const m = nome.match(/^(.{2,14}?)\s+(\d{1,2})$/);
  return m ? (
    <h2>
      {m[1]} <b>{m[2]}</b>
    </h2>
  ) : (
    <h2>{nome}</h2>
  );
}

/**
 * Il riquadro principale: quale allenamento tocca oggi, nel colore del suo
 * disco, con la rotazione delle schede (toccando un numero lo scegli per
 * oggi), i kg dell'ultima volta e il pulsante per iniziare.
 */
function Eroe({
  scheda,
  schede,
  sessioni,
  prossimaId,
  ultimaId,
  nomeEsercizio,
  onScegliRotazione,
  onAnteprima,
}: {
  scheda: Scheda;
  schede: Scheda[];
  sessioni: Sessione[];
  prossimaId?: string;
  ultimaId?: string;
  nomeEsercizio: (id: string) => string;
  onScegliRotazione: (id: string) => void;
  onAnteprima: () => void;
}) {
  const fatta = ultimaDellaScheda(scheda.id, sessioni);
  const minuti = durataTipica(scheda.id, sessioni);
  const ultime = ultimeVolte(sessioni);
  const quanti = scheda.voci.length === 1 ? '1 esercizio' : `${scheda.voci.length} esercizi`;

  return (
    <section className="eroe" style={stileScheda(schede.indexOf(scheda))}>
      <Piatto sopra={scheda.nome} sotto={quanti} />
      <div>
        <div className="eroe-su">
          <p>{scheda.id === prossimaId ? 'Oggi tocca a' : 'Scelto per oggi'}</p>
          {schede.length > 1 && (
            <div className="rotazione" role="group" aria-label="Rotazione delle schede: tocca per scegliere">
              {schede.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={s.id === scheda.id}
                  aria-label={`${s.nome}${s.id === prossimaId ? ' (prossimo)' : s.id === ultimaId ? ' (fatto l’ultima volta)' : ''}`}
                  title={s.nome}
                  onClick={() => onScegliRotazione(s.id)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          )}
        </div>
        <NomeScheda nome={scheda.nome} />
        <p className="eroe-dettagli">
          {quanti}
          {minuti ? `, circa ${minuti} minuti` : ''}. {fatta ? `Ultima volta ${quandoFa(fatta.data)}.` : 'Mai fatto finora.'}
        </p>
      </div>

      <div className="eroe-lista scuro">
        <ul>
          {scheda.voci.slice(0, 4).map((v, i) => {
            const kg = Math.max(0, ...(ultime.get(v.esercizioId)?.serie.map((x) => x.kg) ?? []));
            return (
              <li key={i}>
                <span>{nomeEsercizio(v.esercizioId)}</span>
                <span>
                  {v.serie} × {v.rip || 'max'}
                </span>
                <b>{kg > 0 && `${numero(kg)} kg`}</b>
              </li>
            );
          })}
        </ul>
        <button type="button" className="pulsante-testo" onClick={onAnteprima}>
          Tutti gli esercizi e l’ultima volta
        </button>
      </div>

      <button type="button" className="eroe-inizia" onClick={() => inizia(scheda)}>
        <IconPlayerPlay size={19} stroke={2.2} aria-hidden="true" />
        Inizia
      </button>
    </section>
  );
}

/** Peso medio degli ultimi giorni, con una piccola linea dell'andamento. */
function PesoMini({ pesate }: { pesate: Pesata[] }) {
  const medie = mediaMobile(pesate).slice(-30);
  return (
    <button type="button" className="riquadro peso-mini" onClick={() => vai('peso')}>
      <span>
        <span className="etichetta-sopra">Peso medio, 7 giorni</span>
        <span className="cifra-display">
          {numero(Math.round(medie[medie.length - 1].media * 10) / 10)}
          <small> kg</small>
        </span>
      </span>
      <MiniLinea valori={medie.map((m) => m.media)} />
    </button>
  );
}

/** Un obiettivo della settimana: "2/3". Con obiettivo 0 è una pausa. */
function Obiettivo({ nome, valore, obiettivo }: { nome: string; valore: number; obiettivo: number }) {
  return (
    <div>
      <dt>{obiettivo === 0 ? `${nome} (pausa)` : nome}</dt>
      <dd>
        {valore}
        {obiettivo > 0 && <small>/{obiettivo}</small>}
      </dd>
    </div>
  );
}
