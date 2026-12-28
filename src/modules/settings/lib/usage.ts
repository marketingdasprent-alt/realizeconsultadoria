/** O que acontece às fichas quando se apaga um nome; null = a contagem não chegou. */
export const usageWarning = (people: number | null): string => {
  if (people === null) {
    return 'Não foi possível confirmar quantas fichas têm este nome: as que tiverem mantêm-no até escolher outro.';
  }
  return people > 0
    ? `${people} ${people === 1 ? 'pessoa tem' : 'pessoas têm'} este nome na ficha: mantêm-no até escolher outro.`
    : 'Deixa de aparecer para escolher nas fichas.';
};
