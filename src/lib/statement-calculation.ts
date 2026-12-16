export function calculateStatementReservation({
  prixSejour, fraisMenage, taxeDeSejour, commissionPlateforme, fraisPaiement, commissionRate, montantVerse: verifiedAmount,
}: {
  prixSejour: number;
  fraisMenage: number;
  taxeDeSejour: number;
  commissionPlateforme: number;
  fraisPaiement: number;
  commissionRate: number;
  montantVerse?: number;
}) {
  const ca = prixSejour + fraisMenage + taxeDeSejour;
  const montantVerse = verifiedAmount ?? (ca - commissionPlateforme - fraisPaiement);
  const revenuGenere = montantVerse - fraisMenage - taxeDeSejour;
  const commissionHelloKeys = commissionRate === 0 ? 0 : revenuGenere * commissionRate;
  return { ca, montantVerse, revenuGenere, commissionHelloKeys };
}

export function calculateStatementBalance({
  montantVerse, taxeDeSejour, fraisMenage, commissionHelloKeys, ownerCleaningFee,
}: {
  montantVerse: number;
  taxeDeSejour: number;
  fraisMenage: number;
  commissionHelloKeys: number;
  ownerCleaningFee: number;
}) {
  return {
    totalFacture: commissionHelloKeys + fraisMenage + ownerCleaningFee,
    netToPay: montantVerse - taxeDeSejour - fraisMenage - commissionHelloKeys - ownerCleaningFee,
  };
}
