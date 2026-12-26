import {
  IconBarbell, IconChartLine, IconHistory, IconListDetails, IconPlayerPlay, IconPlus, IconScale, IconSettings,
} from '@tabler/icons-react';
import { vai, type IdSezione, type Posizione } from '../navigazione';
import { apertoDalCalendario } from '../schermate/Calendario';

// Le voci del menu sul computer: c'è posto per tutte, anche Storico e Schede
// che sul telefono si aprono da Oggi.
const VOCI = [
  { chiave: 'oggi', nome: 'Oggi', icona: IconBarbell, sezione: 'allenati' },
  { chiave: 'storico', nome: 'Storico', icona: IconHistory, sezione: 'allenati', dettaglio: 'calendario' },
  { chiave: 'progressi', nome: 'Progressi', icona: IconChartLine, sezione: 'progressi' },
  { chiave: 'peso', nome: 'Peso', icona: IconScale, sezione: 'peso' },
  { chiave: 'schede', nome: 'Schede', icona: IconListDetails, sezione: 'schede' },
  { chiave: 'altro', nome: 'Impostazioni', icona: IconSettings, sezione: 'altro' },
] as const satisfies readonly { chiave: string; nome: string; icona: unknown; sezione: IdSezione; dettaglio?: string }[];

/** Menu a sinistra, solo su schermi larghi (sul telefono c'è la barra in basso). */
export function MenuLaterale({ posizione, inCorso, onPiu }: { posizione: Posizione; inCorso: boolean; onPiu: () => void }) {
  const { sezione, dettaglio } = posizione;
  const nelloStorico = dettaglio === 'calendario' || (!!dettaglio?.startsWith('s:') && apertoDalCalendario);
  const attiva = sezione === 'allenati' ? (nelloStorico ? 'storico' : 'oggi') : sezione;
  return (
    <nav className="menu-laterale" aria-label="Sezioni">
      <span className="marchio">
        <svg width="26" height="26" viewBox="-13 -13 26 26" aria-hidden="true">
          <circle r="13" fill="currentColor" />
          <circle r="8.5" fill="none" stroke="var(--sfondo)" strokeWidth="1.5" />
          <circle r="3.2" fill="var(--sfondo)" />
        </svg>
        Allenamento
      </span>
      {VOCI.map((v) => (
        <button
          key={v.chiave}
          type="button"
          className="voce-menu"
          aria-current={v.chiave === attiva ? 'page' : undefined}
          onClick={() => vai(v.sezione, 'dettaglio' in v ? v.dettaglio : undefined)}
        >
          <v.icona size={20} stroke={1.7} aria-hidden="true" />
          {v.nome}
        </button>
      ))}
      <button type="button" className="pulsante primario menu-piu" onClick={onPiu}>
        {inCorso ? <IconPlayerPlay size={18} stroke={2} aria-hidden="true" /> : <IconPlus size={18} stroke={2.2} aria-hidden="true" />}
        {inCorso ? 'Riprendi' : 'Registra'}
      </button>
    </nav>
  );
}
