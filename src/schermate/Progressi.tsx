import { useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../dati/db';
import type { Cardio, Esercizio, Scheda, Sessione, TipoCardio } from '../dati/tipi';
import { dataBreve, dataConGiorno, dataLocale, numero, passo, tempoBreve } from '../logica/formato';
import { eserciziConStorico, seduteEsercizio, type Seduta } from '../logica/progressi';
import { serieDiLavoro, serieInBreve } from '../logica/storico';
import { vai } from '../navigazione';
import { segnaRitorno } from './Calendario';
import { Grafico, type Punto } from '../componenti/Grafico';
import { Finestra } from '../componenti/Finestra';
import { FinestraCardio, NOMI_CARDIO, riassuntoCardio } from '../componenti/ModuloCardio';
import { PREFISSO_SESSIONE } from './Allenati';
import { IconArrowDownRight, IconArrowUpRight, IconSearch } from '@tabler/icons-react';
import { MiniLinea } from '../componenti/MiniLinea';
import { PileSettimane } from '../componenti/Dischi';
import { semplifica } from '../componenti/SceltaEsercizio';
import { numeroGiorno } from '../logica/peso';
import { recordPerSessione } from '../logica/record';

type Misura = '1rm' | 'rip';

/** Una cifra decimale: 92.44 → 92.4 */
const arrotonda = (n: number) => Math.round(n * 10) / 10;

// Nell'indirizzo il cardio si distingue dagli esercizi così: #/progressi/cardio:corsa
const PREFISSO_CARDIO = 'cardio:';

/** Una voce sceglibile in Progressi: un esercizio con i pesi o un tipo di cardio. */
interface Voce {
  id: string;
  nome: string;
  sedute: number;
  ultima: string;
  cardio: boolean;
  /** Andamento seduta per seduta: 1RM stimato, ripetizioni, passo o minuti. */
  valori: number[];
  formato: (n: number) => string;
  /** Vero se un valore più basso è un miglioramento (passo). */
  bassoMeglio?: boolean;
}

/** Valori da mostrare nell'elenco: 1RM stimato se c'è un peso, altrimenti le ripetizioni. */
function andamento(sessioni: Sessione[], id: string): number[] {
  const sedute = seduteEsercizio(sessioni, id);
  const con1RM = sedute.flatMap((s) => (s.migliore1RM ? [arrotonda(s.migliore1RM.stima)] : []));
  return con1RM.length ? con1RM : sedute.flatMap((s) => s.maxRipSenzaPeso ?? []);
}

// Sedute mostrate prima di "Mostra tutte".
const PAGINA = 8;

// Periodi del grafico: giorni da mostrare (null = tutto).
const PERIODI: [string, number | null][] = [
  ['3 mesi', 91],
  ['6 mesi', 182],
  ['Tutto', null],
];

// Sezione Progressi: un esercizio (o un tipo di cardio) alla volta.
export function Progressi({ dettaglio }: { dettaglio: string | null }) {
  const sessioni = useLiveQuery(() => db.sessioni.toArray(), []);
  const esercizi = useLiveQuery(() => db.esercizi.toArray(), []);
  const cardio = useLiveQuery(() => db.cardio.toArray(), []);
  const schede = useLiveQuery(() => db.schede.orderBy('ordine').toArray(), []);
  const [scelta, setScelta] = useState(false);
  const [cerca, setCerca] = useState('');
  const [periodo, setPeriodo] = useState<number | null>(null);

  if (!sessioni || !esercizi || !cardio || !schede) return null;

  // Elenco delle voci con dati: prima gli esercizi (dal più recente), poi il cardio.
  const voci: Voce[] = [
    ...eserciziConStorico(sessioni).map((e) => ({
      id: e.esercizioId,
      nome: esercizi.find((x) => x.id === e.esercizioId)?.nome ?? e.nome,
      sedute: e.sedute,
      ultima: e.ultima,
      cardio: false,
      valori: andamento(sessioni, e.esercizioId),
      formato: (n: number) => numero(n),
    })),
    ...(['corsa', 'cyclette'] as const).flatMap((t) => {
      const elenco = cardio.filter((c) => c.tipo === t).sort((a, b) => a.data.localeCompare(b.data));
      if (!elenco.length) return [];
      return [
        {
          id: PREFISSO_CARDIO + t,
          nome: NOMI_CARDIO[t],
          sedute: elenco.length,
          ultima: elenco[elenco.length - 1].data,
          cardio: true,
          valori: elenco.flatMap((c) => (t === 'corsa' ? (c.passoSecKm ?? []) : Math.round(c.durataSec / 60))),
          formato: t === 'corsa' ? passo : numero,
          bassoMeglio: t === 'corsa',
        },
      ];
    }),
  ];

  if (!voci.length) {
    return (
      <>
        <h1 className="titolo-pagina">Progressi</h1>
        <section className="riquadro vuoto">
          <p>Completa il primo allenamento per vedere qui l’andamento di ogni esercizio.</p>
        </section>
      </>
    );
  }

  // Voce mostrata: quella nell'indirizzo, altrimenti la prima (l'esercizio più recente).
  const voce = voci.find((v) => v.id === dettaglio) ?? voci[0];
  const descrizione = (v: Voce) =>
    `${v.sedute === 1 ? '1 seduta' : `${v.sedute} sedute`}, ultima ${dataBreve(v.ultima)}`;

  const trovate = voci.filter((v) => semplifica(v.nome).includes(semplifica(cerca)));

  // In cima al pannello scuro: nome (sul telefono con "Cambia") e periodo.
  const testa = (
    <div className="pannello-testa">
      <button type="button" className="selettore solo-telefono" onClick={() => setScelta(true)}>
        <h2>{voce.nome}</h2>
        <span className="pulsante-testo">Cambia</span>
      </button>
      <h2 className="solo-pc">{voce.nome}</h2>
      <Segmenti
        nome="Periodo"
        valore={String(periodo)}
        opzioni={PERIODI.map(([etichetta, giorni]) => [String(giorni), etichetta])}
        onScegli={(v) => setPeriodo(v === 'null' ? null : Number(v))}
      />
    </div>
  );

  return (
    <>
      <h1 className="titolo-pagina">Progressi</h1>

      <Panoramica sessioni={sessioni} schede={schede} />

      <div className="colonne progressi">
        {/* Computer: elenco sempre in vista. Sul telefono si sceglie dalla finestra. */}
        <div className="colonna lato solo-pc">
          <section className="riquadro elenco-voci-dati">
            <div className="cerca">
              <IconSearch size={18} aria-hidden="true" />
              <input
                className="campo"
                type="search"
                placeholder="Cerca esercizio"
                aria-label="Cerca esercizio"
                value={cerca}
                onChange={(e) => setCerca(e.target.value)}
              />
            </div>
            <ul>
              {trovate.map((v) => {
                const ora = v.valori[v.valori.length - 1];
                const diff = arrotonda(ora - v.valori[0]);
                return (
                  <li key={v.id}>
                    <button
                      type="button"
                      aria-current={v.id === voce.id ? 'true' : undefined}
                      title={descrizione(v)}
                      onClick={() => vai('progressi', v.id)}
                    >
                      <span>{v.nome}</span>
                      <MiniLinea valori={v.valori} larghezza={56} altezza={22} invertita={v.bassoMeglio} />
                      <b>{ora !== undefined && v.formato(ora)}</b>
                      <em>{diff ? `${diff > 0 ? '+' : '−'}${v.formato(Math.abs(diff))}` : ''}</em>
                    </button>
                  </li>
                );
              })}
            </ul>
            {!trovate.length && <p className="testo-tenue piccolo">Nessun esercizio con questo nome nello storico.</p>}
          </section>
        </div>

        <div className="colonna corpo">
          {voce.cardio ? (
            <CorpoCardio
              key={voce.id}
              tipo={voce.id.slice(PREFISSO_CARDIO.length) as TipoCardio}
              cardio={cardio}
              periodo={periodo}
              testa={testa}
            />
          ) : (
            <CorpoEsercizio
              key={voce.id}
              esercizio={esercizi.find((e) => e.id === voce.id)}
              esercizioId={voce.id}
              sessioni={sessioni}
              periodo={periodo}
              testa={testa}
            />
          )}
        </div>
      </div>

      <Finestra aperta={scelta} titolo="Scegli cosa vedere" onChiudi={() => setScelta(false)}>
        {[false, true].map((gruppoCardio) => {
          const gruppo = voci.filter((v) => v.cardio === gruppoCardio);
          if (!gruppo.length) return null;
          return (
            <div key={String(gruppoCardio)}>
              <h3 className="titolo-sezione">{gruppoCardio ? 'Cardio' : 'Esercizi con i pesi'}</h3>
              <ul className="elenco-scelta">
                {gruppo.map((v) => (
                  <li key={v.id}>
                    <button
                      type="button"
                      className="voce-scelta"
                      aria-current={v.id === voce.id ? 'true' : undefined}
                      onClick={() => {
                        setScelta(false);
                        vai('progressi', v.id);
                      }}
                    >
                      <span>{v.nome}</span>
                      <span className="testo-tenue piccolo">{descrizione(v)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </Finestra>
    </>
  );
}

/**
 * Panoramica: le serie di lavoro delle ultime settimane, con un blocco per
 * allenamento nel colore della scheda, e i numeri del mese in corso.
 */
function Panoramica({ sessioni, schede }: { sessioni: Sessione[]; schede: Scheda[] }) {
  if (!sessioni.length) return null;
  const mese = dataLocale().slice(0, 7);
  const delMese = sessioni.filter((s) => s.data.startsWith(mese));
  const perSessione = recordPerSessione(sessioni);
  const record = delMese.reduce((t, s) => t + (perSessione.get(s.id) ?? 0), 0);
  const serie = delMese.reduce((t, s) => t + serieDiLavoro(s), 0);
  const nomeMese = new Date().toLocaleDateString('it-IT', { month: 'long' });

  return (
    <div className="panoramica">
      <section className="riquadro">
        <h2 className="etichetta-sopra">Serie a settimana, per scheda</h2>
        <div className="solo-telefono">
          <PileSettimane schede={schede} sessioni={sessioni} settimane={8} />
        </div>
        <div className="solo-pc">
          <PileSettimane schede={schede} sessioni={sessioni} settimane={16} altezza={120} />
        </div>
      </section>
      <section className="riquadro">
        <h2 className="etichetta-sopra mese-corrente">{nomeMese}</h2>
        <dl className="cifre">
          <div>
            <dt>allenamenti</dt>
            <dd>{delMese.length}</dd>
          </div>
          <div>
            <dt>record</dt>
            <dd>{record}</dd>
          </div>
          <div>
            <dt>serie</dt>
            <dd>{serie}</dd>
          </div>
        </dl>
        <p className="nota-settimana">{tempoBreve(delMese.reduce((t, s) => t + s.durataMin, 0))} in palestra.</p>
      </section>
    </div>
  );
}

/** Solo i punti del periodo scelto (null = tutti). */
function nelPeriodo(punti: Punto[], periodo: number | null): Punto[] {
  const da = periodo === null ? -Infinity : numeroGiorno(dataLocale()) - periodo;
  return punti.filter((p) => numeroGiorno(p.data) > da);
}

/** Grafico, record e sedute di un esercizio con i pesi. */
function CorpoEsercizio({
  esercizio,
  esercizioId,
  sessioni,
  periodo,
  testa,
}: {
  esercizio?: Esercizio;
  esercizioId: string;
  sessioni: Sessione[];
  periodo: number | null;
  testa: ReactNode;
}) {
  const [mostrate, setMostrate] = useState(PAGINA);
  const [misuraScelta, setMisuraScelta] = useState<Misura | null>(null);
  const tipo = esercizio?.tipo ?? 'carico';
  const sedute = seduteEsercizio(sessioni, esercizioId);

  // Quali misure hanno dati: 1RM (serie con kg) e/o ripetizioni (serie senza peso).
  const con1RM = sedute.filter((s) => s.migliore1RM);
  // (Per un esercizio con carico le ripetizioni si mostrano solo se non c'è mai un peso.)
  const conRip = sedute.filter((s) => s.maxRipSenzaPeso !== null);
  const disponibili: Misura[] = [
    ...(con1RM.length ? ['1rm' as const] : []),
    ...(conRip.length && (tipo !== 'carico' || !con1RM.length) ? ['rip' as const] : []),
  ];
  const misura: Misura = misuraScelta && disponibili.includes(misuraScelta) ? misuraScelta : disponibili[0];

  const punti = nelPeriodo(
    misura === '1rm'
      ? con1RM.map((s) => ({ data: s.data, valore: arrotonda(s.migliore1RM!.stima) }))
      : conRip.map((s) => ({ data: s.data, valore: s.maxRipSenzaPeso! })),
    periodo,
  );

  const titoloGrafico =
    misura === 'rip'
      ? 'Ripetizioni migliori a corpo libero'
      : tipo === 'zavorra'
        ? '1RM stimato della sola zavorra'
        : `1RM stimato${esercizio?.perLato ? ', per lato' : ''}`;

  return (
    <>
      <section className="riquadro scuro pannello">
        {testa}
        {disponibili.length > 1 && (
          <div className="spazio-grande">
            <Segmenti
              nome="Misura"
              valore={misura}
              opzioni={[
                ['1rm', '1RM zavorra'],
                ['rip', 'Ripetizioni'],
              ]}
              onScegli={(m) => setMisuraScelta(m as Misura)}
            />
          </div>
        )}
        {punti.length ? (
          <>
            <Cima titolo={titoloGrafico} punti={punti} unita={misura === 'rip' ? 'rip' : 'kg'} />
            <Grafico
              punti={punti}
              linea={punti}
              area
              nomePunti={misura === 'rip' ? 'Ripetizioni' : '1RM stimato'}
              unita={misura === 'rip' ? 'rip' : 'kg'}
            />
          </>
        ) : (
          <p className="testo-tenue spazio-grande">Nessuna seduta in questo periodo: scegline uno più lungo.</p>
        )}
        {misura === '1rm' && (
          <p className="testo-tenue piccolo nota-grafico">
            Il 1RM è il peso che potresti sollevare una volta sola, stimato dalla serie migliore di ogni seduta. È più
            affidabile sotto le 10 ripetizioni.
          </p>
        )}
      </section>

      <Record sedute={sedute} misura={misura} tipo={tipo} />

      <h2 className="titolo-sezione">Sedute</h2>
      <ul className="riquadro sedute">
        {[...sedute].reverse().slice(0, mostrate).map((s) => (
          <li key={s.sessioneId}>
            <button
              type="button"
              onClick={() => {
                segnaRitorno(false);
                vai('allenati', PREFISSO_SESSIONE + s.sessioneId);
              }}
            >
              <span className="storico-data">{dataConGiorno(s.data)}</span>
              <strong>{s.serie.map((x) => serieInBreve(x, tipo)).join(', ')}</strong>
              <span className="sedute-extra">
                {s.migliore1RM ? `1RM ${numero(arrotonda(s.migliore1RM.stima))} kg` : `${s.serie.length} serie`}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {sedute.length > mostrate && (
        <button type="button" className="pulsante largo" onClick={() => setMostrate(Infinity)}>
          Mostra tutte le {sedute.length} sedute
        </button>
      )}
    </>
  );
}

/** Scelta tra misure affiancate (es. Passo / Km / Battito). */
function Segmenti({
  nome,
  valore,
  opzioni,
  onScegli,
}: {
  nome: string;
  valore: string;
  opzioni: [string, string][];
  onScegli: (v: string) => void;
}) {
  return (
    <div className="segmenti" role="radiogroup" aria-label={nome}>
      {opzioni.map(([id, etichetta]) => (
        <button key={id} type="button" role="radio" aria-checked={valore === id} onClick={() => onScegli(id)}>
          {etichetta}
        </button>
      ))}
    </div>
  );
}

// Misure disponibili per il cardio.
type MisuraCardio = 'passo' | 'km' | 'tempo' | 'bpm';

interface DefinizioneMisura {
  etichetta: string;
  titolo: string;
  unita: string;
  valore: (c: Cardio) => number | null;
  formato?: (n: number) => string;
  /** Vero se un valore più basso è un miglioramento (es. il passo). */
  bassoMeglio?: boolean;
  /** Vero se salire o scendere non è di per sé meglio (es. il battito). */
  neutro?: boolean;
}

const MISURE_CARDIO: Record<MisuraCardio, DefinizioneMisura> = {
  passo: {
    etichetta: 'Passo',
    titolo: 'Passo medio al km, più in alto è più veloce',
    unita: '/km',
    valore: (c) => c.passoSecKm,
    formato: passo,
    bassoMeglio: true,
  },
  km: { etichetta: 'Km', titolo: 'Distanza (km)', unita: 'km', valore: (c) => c.km },
  tempo: { etichetta: 'Tempo', titolo: 'Durata (minuti)', unita: 'min', valore: (c) => Math.round(c.durataSec / 60) },
  bpm: { etichetta: 'Battito', titolo: 'Battito medio (bpm)', unita: 'bpm', valore: (c) => c.bpmMedio, neutro: true },
};

/** Grafico, record e sedute di corsa o cyclette. */
function CorpoCardio({
  tipo,
  cardio,
  periodo,
  testa,
}: {
  tipo: TipoCardio;
  cardio: Cardio[];
  periodo: number | null;
  testa: ReactNode;
}) {
  const opzioni: MisuraCardio[] = tipo === 'corsa' ? ['passo', 'km', 'bpm'] : ['tempo', 'bpm'];
  const [misura, setMisura] = useState<MisuraCardio>(opzioni[0]);
  const [mostrate, setMostrate] = useState(PAGINA);
  const [aperta, setAperta] = useState<Cardio | null>(null);

  const elenco = cardio.filter((c) => c.tipo === tipo).sort((a, b) => a.data.localeCompare(b.data));
  const def = MISURE_CARDIO[misura];
  // Più attività nello stesso giorno: il grafico ne mostra una per giorno (l'ultima).
  const perGiorno = new Map<string, number>();
  for (const c of elenco) {
    const v = def.valore(c);
    if (v) perGiorno.set(c.data, v);
  }
  const punti = nelPeriodo(
    [...perGiorno].map(([data, valore]) => ({ data, valore })),
    periodo,
  );
  const formato = def.formato ?? numero;

  // Record del tipo di cardio.
  const record: { etichetta: string; valore: string; dettaglio: string }[] = [];
  const migliore = (f: (c: Cardio) => number | null, bassoMeglio = false) =>
    elenco
      .filter((c) => f(c))
      .reduce<Cardio | null>((m, c) => (!m || (bassoMeglio ? f(c)! < f(m)! : f(c)! > f(m)!) ? c : m), null);
  if (tipo === 'corsa') {
    const veloce = migliore((c) => c.passoSecKm, true);
    if (veloce) record.push({ etichetta: 'Passo migliore', valore: `${passo(veloce.passoSecKm!)}/km`, dettaglio: `${numero(veloce.km!)} km, ${dataBreve(veloce.data)}` });
    const lunga = migliore((c) => c.km);
    if (lunga) record.push({ etichetta: 'Corsa più lunga', valore: `${numero(lunga.km!)} km`, dettaglio: dataBreve(lunga.data) });
    record.push({ etichetta: 'Km totali', valore: `${numero(arrotonda(elenco.reduce((t, c) => t + (c.km ?? 0), 0)))} km`, dettaglio: `in ${elenco.length} uscite` });
  } else {
    const lunga = migliore((c) => c.durataSec);
    if (lunga) record.push({ etichetta: 'Seduta più lunga', valore: `${Math.round(lunga.durataSec / 60)} min`, dettaglio: dataBreve(lunga.data) });
    const totale = Math.round(elenco.reduce((t, c) => t + c.durataSec, 0) / 60);
    record.push({ etichetta: 'Tempo totale', valore: totale >= 60 ? `${Math.floor(totale / 60)} h ${totale % 60} min` : `${totale} min`, dettaglio: `in ${elenco.length} sedute` });
  }

  return (
    <>
      <section className="riquadro scuro pannello">
        {testa}
        <div className="spazio-grande">
          <Segmenti
            nome="Misura"
            valore={misura}
            opzioni={opzioni.map((m) => [m, MISURE_CARDIO[m].etichetta])}
            onScegli={(m) => setMisura(m as MisuraCardio)}
          />
        </div>
        {punti.length ? (
          <>
            <Cima titolo={def.titolo} punti={punti} unita={def.unita} formato={formato} bassoMeglio={def.bassoMeglio} neutro={def.neutro} />
            <Grafico
              punti={punti}
              linea={punti}
              area={!def.bassoMeglio}
              nomePunti={def.etichetta}
              unita={def.unita}
              formato={formato}
              invertito={def.bassoMeglio}
            />
          </>
        ) : (
          <p className="testo-tenue">Nessun dato in questo periodo.</p>
        )}
      </section>

      <TabellaRecord righe={record} />

      <h2 className="titolo-sezione">Sedute</h2>
      <ul className="riquadro sedute">
        {[...elenco].reverse().slice(0, mostrate).map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => setAperta(c)}>
              <span className="storico-data">{dataConGiorno(c.data)}</span>
              <strong>{riassuntoCardio(c)}</strong>
              <span className="sedute-extra">
                {c.bpmMin && c.bpmMax ? `battito ${c.bpmMin}–${c.bpmMax}` : c.note}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {elenco.length > mostrate && (
        <button type="button" className="pulsante largo" onClick={() => setMostrate(Infinity)}>
          Mostra tutte le {elenco.length} sedute
        </button>
      )}

      <FinestraCardio attivita={aperta} onChiudi={() => setAperta(null)} />
    </>
  );
}

/** Elenco "etichetta → valore" dei record. */
function TabellaRecord({ righe }: { righe: { etichetta: string; valore: string; dettaglio: ReactNode }[] }) {
  return (
    <section className="riquadro">
      <h2 className="etichetta-sopra">Record</h2>
      <ul className="elenco-record">
        {righe.map((r) => (
          <li key={r.etichetta}>
            <span className="testo-tenue">{r.etichetta}</span>
            <span className="record-valore">
              <strong>{r.valore}</strong>
              <small className="testo-tenue">{r.dettaglio}</small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Valore più recente in grande, con la variazione rispetto alla prima seduta. */
function Cima({
  titolo,
  punti,
  unita,
  formato = numero,
  bassoMeglio = false,
  neutro = false,
}: {
  titolo: string;
  punti: Punto[];
  unita: string;
  formato?: (n: number) => string;
  /** Per il passo: scendere è un miglioramento (freccia in su, colore positivo). */
  bassoMeglio?: boolean;
  /** Variazione senza giudizio: niente colore "positivo". */
  neutro?: boolean;
}) {
  if (!punti.length) return null;
  const ultimo = punti[punti.length - 1];
  const diff = arrotonda(ultimo.valore - punti[0].valore);
  const meglio = bassoMeglio ? diff < 0 : diff > 0;
  return (
    <div className="cima spazio-grande">
      <span className="testo-tenue">{titolo}</span>
      <span className="cifra-display">
        {formato(ultimo.valore)}
        <small> {unita}</small>
      </span>
      {punti.length > 1 && diff !== 0 && (
        <span className={`variazione${meglio && !neutro ? ' su' : ''}`}>
          {(bassoMeglio ? meglio : diff > 0) ? (
            <IconArrowUpRight size={18} stroke={2} aria-hidden="true" />
          ) : (
            <IconArrowDownRight size={18} stroke={2} aria-hidden="true" />
          )}
          {bassoMeglio ? '' : diff > 0 ? '+' : '−'}
          {formato(Math.abs(diff))} {unita}
          {bassoMeglio ? (meglio ? ' più veloce' : ' più lento') : ''} dal {dataBreve(punti[0].data)}
        </span>
      )}
    </div>
  );
}

/** Record personali dell'esercizio, in base alla misura mostrata. */
function Record({ sedute, misura, tipo }: { sedute: Seduta[]; misura: Misura; tipo: string }) {
  const righe: { etichetta: string; valore: string; dettaglio: string }[] = [];

  if (misura === '1rm') {
    const migliore = sedute
      .filter((s) => s.migliore1RM)
      .reduce((a, b) => (b.migliore1RM!.stima > a.migliore1RM!.stima ? b : a));
    const m = migliore.migliore1RM!;
    righe.push({
      etichetta: '1RM stimato',
      valore: `${numero(arrotonda(m.stima))} kg`,
      dettaglio: `${numero(m.kg)}×${m.rip}, ${dataBreve(migliore.data)}`,
    });

    // Carico più alto mai usato (a parità, quello con più ripetizioni).
    let pesante = { kg: 0, rip: 0, data: '' };
    for (const s of sedute) {
      for (const x of s.serie) {
        if (x.kg > pesante.kg || (x.kg === pesante.kg && x.rip > pesante.rip)) pesante = { ...x, data: s.data };
      }
    }
    righe.push({
      etichetta: tipo === 'zavorra' ? 'Zavorra massima' : 'Carico massimo',
      valore: `${numero(pesante.kg)} kg`,
      dettaglio: `per ${pesante.rip} ripetizioni, ${dataBreve(pesante.data)}`,
    });

  } else {
    const migliore = sedute
      .filter((s) => s.maxRipSenzaPeso !== null)
      .reduce((a, b) => (b.maxRipSenzaPeso! > a.maxRipSenzaPeso! ? b : a));
    righe.push({
      etichetta: 'Ripetizioni in una serie',
      valore: `${migliore.maxRipSenzaPeso}`,
      dettaglio: dataBreve(migliore.data),
    });
    const totali = sedute.reduce(
      (a, b) => {
        const tot = b.serie.filter((x) => x.kg === 0).reduce((t, x) => t + x.rip, 0);
        return tot > a.tot ? { tot, data: b.data } : a;
      },
      { tot: 0, data: '' },
    );
    righe.push({ etichetta: 'Ripetizioni in una seduta', valore: `${totali.tot}`, dettaglio: dataBreve(totali.data) });
  }

  righe.push({ etichetta: 'Sedute', valore: `${sedute.length}`, dettaglio: `dal ${dataBreve(sedute[0].data)}` });

  return <TabellaRecord righe={righe} />;
}
