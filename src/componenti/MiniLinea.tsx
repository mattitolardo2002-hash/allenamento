/** Piccola linea dell'andamento, senza assi: dà solo l'idea della direzione. */
export function MiniLinea({ valori, larghezza = 120, altezza = 40, invertita = false }: {
  valori: number[];
  larghezza?: number;
  altezza?: number;
  /** Valori più bassi in alto (passo di corsa). */
  invertita?: boolean;
}) {
  if (valori.length < 2) return <span style={{ width: larghezza }} />;
  const min = Math.min(...valori);
  const max = Math.max(...valori);
  const punti = valori.map((v, i) => {
    const quota = max === min ? 0.5 : (v - min) / (max - min);
    return [4 + (i / (valori.length - 1)) * (larghezza - 8), 4 + (invertita ? quota : 1 - quota) * (altezza - 8)] as const;
  });
  const [x, y] = punti[punti.length - 1];
  return (
    <svg className="mini-linea" width={larghezza} height={altezza} aria-hidden="true">
      <path d={`M${punti.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}`} />
      <circle cx={x} cy={y} r="3" />
    </svg>
  );
}
