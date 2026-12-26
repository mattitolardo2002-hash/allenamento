import {
  IconArrowBigDownLines, IconArrowBigUpLines, IconBarbell, IconBike, IconGymnastics, IconRun, IconStretching2,
  IconWeight, type Icon,
} from '@tabler/icons-react';
import type { TipoCardio } from '../dati/tipi';

// Gruppi muscolari, riconosciuti dal nome dell'esercizio.
// Servono solo per dare a ogni esercizio un'icona riconoscibile:
// nei dati non si salva nulla.
type Gruppo = 'petto' | 'dorso' | 'spalle' | 'braccia' | 'gambe' | 'addome' | 'altro';

const GRUPPI: Record<Gruppo, { icona: Icon; nome: string }> = {
  petto: { icona: IconBarbell, nome: 'Petto' },
  dorso: { icona: IconArrowBigDownLines, nome: 'Dorso' },
  spalle: { icona: IconArrowBigUpLines, nome: 'Spalle' },
  braccia: { icona: IconWeight, nome: 'Braccia' },
  gambe: { icona: IconStretching2, nome: 'Gambe' },
  addome: { icona: IconGymnastics, nome: 'Addome' },
  altro: { icona: IconBarbell, nome: 'Altro' },
};

// Parole chiave → gruppo. L'ordine conta: "leg raise" è addome e "leg curl"
// è gambe (non braccia); "spinte con manubri" in piedi sono spalle.
const PAROLE: [RegExp, Gruppo][] = [
  [/leg raise|crunch|addom|plank|russian|ab wheel|hollow/, 'addome'],
  [/leg (curl|ext|press)|squat|affond|pressa|polpacc|calf|hip thrust|glute|adduttor|abduttor/, 'gambe'],
  [/alzat|military|lento|shoulder|spall|arnold|face pull|tirate|deltoid|spinte con manubri/, 'spalle'],
  [/curl|bicip|tricip|french|push ?down|skull|hammer|martello/, 'braccia'],
  [/trazion| lat |pulley|rematore|row|pull|dorso|stacco|deadlift|hyperext/, 'dorso'],
  [/leg|gamb/, 'gambe'],
  [/chest|pec|panca|bench|spint|dip|croci|petto|push ?up|piegament/, 'petto'],
];

function gruppoDi(nome: string): Gruppo {
  const n = ` ${nome.toLowerCase()} `.replace(/\s+/g, ' ');
  return PAROLE.find(([re]) => re.test(n))?.[1] ?? 'altro';
}

/** Nome del gruppo muscolare (es. "Petto") di un esercizio. */
export function nomeGruppo(nomeEsercizio: string): string {
  return GRUPPI[gruppoDi(nomeEsercizio)].nome;
}

/** Icona in un tondo grigio. Neutra apposta: nell'app il colore indica le schede. */
export function IconaTinta({
  icona: Ic,
  misura = 40,
}: {
  icona: Icon;
  misura?: number;
}) {
  return (
    <span
      className="icona-tinta"
      style={{ width: misura, height: misura }}
      aria-hidden="true"
    >
      <Ic size={Math.round(misura * 0.52)} stroke={1.8} />
    </span>
  );
}

/** Icona dell'esercizio, scelta in base al gruppo muscolare. */
export function IconaEsercizio({ nome, misura = 40 }: { nome: string; misura?: number }) {
  const g = GRUPPI[gruppoDi(nome)];
  return <IconaTinta icona={g.icona} misura={misura} />;
}

export const ICONE_CARDIO: Record<TipoCardio, { icona: Icon }> = {
  cyclette: { icona: IconBike },
  corsa: { icona: IconRun },
};
