export interface StatementOccupancy {
  adults: number | null;
  children: number | null;
  infants: number | null;
}

export function statementOccupancyLabels(occupancy: StatementOccupancy | undefined, total: number): string[] {
  if (!occupancy) return total > 0 ? [`${total} au total`, 'Détail non renseigné'] : ['Non renseigné'];

  const { adults, children, infants } = occupancy;
  return [
    adults === null ? 'Adultes : —' : `${adults} adulte${adults === 1 ? '' : 's'}`,
    children === null ? 'Enfants : —' : `${children} enfant${children === 1 ? '' : 's'}`,
    ...(infants === null ? [] : [`${infants} bébé${infants === 1 ? '' : 's'}`]),
  ];
}
