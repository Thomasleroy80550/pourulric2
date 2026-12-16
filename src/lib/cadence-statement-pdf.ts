import jsPDF from 'jspdf';
import type { ProcessedReservation } from '@/contexts/InvoiceGenerationContext';
import type { InvoiceTotals, StatementDocument } from './admin-api';
import { calculateStatementBalance } from './statement-calculation';
import { statementOccupancyLabels } from './statement-occupancy';

export const CADENCE_PAGE_WIDTH = 297;
export const CADENCE_PAGE_HEIGHT = 210;
const left = 12;
const right = CADENCE_PAGE_WIDTH - left;
const contentWidth = right - left;
const bottom = 193;
const logoUrl = '/logo.png';

const ink = '#171717';
const muted = '#52525b';
const white = '#ffffff';
const line = '#dfe1e4';
const paperGray = '#f8f9fa';
const tableGray = '#f0f1f3';
const positive = '#166534';
const negative = '#9e2437';

export type CadencePage = Array<
  | { kind: 'box'; x: number; y: number; width: number; height: number; fill: string; radius: number; border?: string }
  | { kind: 'image'; x: number; y: number; width: number; height: number; src: string }
  | { kind: 'text'; x: number; y: number; value: string; size: number; color: string; bold: boolean; align: 'left' | 'right' }
>;

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', signDisplay: 'exceptZero' });
const money = (amount: number, showPlus = false) => {
  const value = euro.format(amount).replace(/[\u00a0\u202f]/g, ' ');
  return showPlus ? value : value.replace(/^\+/, '');
};
const amountColor = (value: string) => value.startsWith('+') ? positive : value.startsWith('-') ? negative : ink;
const date = (value: string) => value.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');

const columns = [
  { title: ['Portail'], width: 21 },
  { title: ['Voyageur / logement'], width: 49 },
  { title: ['Arrivée / Départ'], width: 25 },
  { title: ['Voyageurs'], width: 26 },
  { title: ['Prix du', 'séjour'], width: 19 },
  { title: ['Frais de', 'ménage'], width: 19 },
  { title: ['Taxe de', 'séjour'], width: 19 },
  { title: ['Commission', 'plateforme'], width: 19 },
  { title: ['Frais de', 'paiement'], width: 19 },
  { title: ['Recettes avant', 'retenues'], width: 19 },
  { title: ['Revenu hors', 'ménage et taxe'], width: 19 },
  { title: ['Commission', 'Hello Keys'], width: 19 },
];
const amountKeys = ['prixSejour', 'fraisMenage', 'taxeDeSejour', 'originalCommissionPlateforme', 'originalFraisPaiement', 'montantVerse', 'revenuGenere', 'commissionHelloKeys'] as const;

// Preview and export draw the same pages, including line breaks and pagination.
export async function prepareCadenceStatementPdf(statement: StatementDocument) {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [CADENCE_PAGE_WIDTH, CADENCE_PAGE_HEIGHT] });
  const logoResponse = await fetch(logoUrl);
  if (!logoResponse.ok) throw new Error('Le logo Hello Keys est introuvable.');
  const logo = new Uint8Array(await logoResponse.arrayBuffer());
  const { width: logoWidth, height: logoHeight } = pdf.getImageProperties(logo);
  const rows: ProcessedReservation[] = typeof statement.invoice_data === 'string' ? JSON.parse(statement.invoice_data) : statement.invoice_data;
  const totals: InvoiceTotals = statement.totals;
  const { netToPay } = calculateStatementBalance({
    montantVerse: totals.totalMontantVerse,
    taxeDeSejour: totals.totalTaxeDeSejour,
    fraisMenage: totals.totalFraisMenage,
    commissionHelloKeys: totals.totalCommission,
    ownerCleaningFee: totals.ownerCleaningFee ?? 0,
  });
  const pages: CadencePage[] = [[]];
  let page = pages[0];
  const box = (x: number, y: number, width: number, height: number, fill: string, radius = 0, border?: string) =>
    page.push({ kind: 'box', x, y, width, height, fill, radius, border });
  const text = (value: string, x: number, y: number, size = 8.5, color = ink, bold = false, align: 'left' | 'right' = 'left') =>
    page.push({ kind: 'text', x, y, value, size, color, bold, align });
  const wrap = (value: string, width: number, size: number, bold = false): string[] => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
    return pdf.splitTextToSize(value, width);
  };
  const fit = (value: string, width: number, size: number, bold = false) => {
    let lineText = value.replace(/\s+/g, ' ').trim();
    pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
    if (pdf.getTextWidth(lineText) <= width) return lineText;
    while (lineText && pdf.getTextWidth(`${lineText}…`) > width) lineText = lineText.slice(0, -1);
    return `${lineText.trimEnd()}…`;
  };
  const fittedSize = (value: string, width: number, size: number, bold = false) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
    return Math.min(size, size * width / pdf.getTextWidth(value));
  };
  const client = statement.profiles?.first_name?.trim();

  page.push({ kind: 'image', x: left, y: 9, width: 49, height: 49 * logoHeight / logoWidth, src: logoUrl });
  text('Hello Keys', right, 14, 10, ink, true, 'right');
  text('1 Rue Carnot, 80550 Le Crotoy', right, 19, 8.5, muted, false, 'right');
  text('21 Rte de Waben, 62600 Groffliers', right, 23.5, 8.5, muted, false, 'right');
  box(left, 29, contentWidth, 0.25, line);
  text(fit(client ? `Bonjour ${client},` : 'Votre relevé propriétaire', contentWidth, 24, true), left, 41, 24, ink, true);
  text(fit(`Voici votre relevé pour la période de ${statement.period}.`, contentWidth, 11), left, 47.5, 11, muted);

  let y = 54;
  const hasCalculatedReceipts = rows.some(row => row.cadence?.calculatedReceipt);
  const hasDefaultedAmounts = rows.some(row => row.cadence?.defaultedAmounts?.some(key => key !== 'montantVerse'));
  const hasMissingReceipts = rows.some(row => row.cadence?.defaultedAmounts?.includes('montantVerse'));
  const gap = 6;
  const panelWidth = (contentWidth - gap) / 2;
  const invoiceX = left + panelWidth + gap;
  const panelAmount = (amount: number, showPlus = false) => rows.length ? money(amount, showPlus) : '—';
  const panelRow = (x: number, offset: number, label: string, value: string, total = false) => {
    const amountSize = total ? 13 : 10;
    pdf.setFont('helvetica', 'bold').setFontSize(amountSize);
    const labelWidth = panelWidth - 12 - pdf.getTextWidth(value);
    text(label, x + 5, y + offset, fittedSize(label, labelWidth, total ? 11 : 10, total), total ? ink : muted, total);
    text(value, x + panelWidth - 5, y + offset, amountSize, amountColor(value), true, 'right');
  };
  box(left, y, panelWidth, 43, paperGray, 2, line);
  box(invoiceX, y, panelWidth, 43, paperGray, 2, line);
  text('Résumé de votre relevé', left + 5, y + 8, 12, ink, true);
  text('Détail de notre facture', invoiceX + 5, y + 8, 12, ink, true);
  const receiptSummary = hasMissingReceipts ? 'Recettes (total partiel)' : hasCalculatedReceipts ? 'Recettes saisies ou calculées' : 'Recettes avant facture et taxes';
  panelRow(left, 16, receiptSummary, panelAmount(totals.totalMontantVerse, true));
  panelRow(left, 22.5, 'Facture Hello Keys TTC', panelAmount(-totals.totalFacture, true));
  panelRow(left, 29, 'Taxes de séjour collectées', panelAmount(-totals.totalTaxeDeSejour, true));
  panelRow(invoiceX, 16, 'Commission Hello Keys', panelAmount(totals.totalCommission));
  panelRow(invoiceX, 22.5, 'Total frais de ménage', panelAmount(totals.totalFraisMenage));
  if (totals.ownerCleaningFee) panelRow(invoiceX, 29, 'Frais de ménage propriétaire', panelAmount(totals.ownerCleaningFee));
  box(left + 5, y + 33, panelWidth - 10, 0.25, line);
  box(invoiceX + 5, y + 33, panelWidth - 10, 0.25, line);
  panelRow(left, 39.5, hasMissingReceipts ? 'Solde propriétaire incomplet' : 'Solde propriétaire', hasMissingReceipts ? '—' : panelAmount(netToPay, true), true);
  panelRow(invoiceX, 39.5, hasMissingReceipts ? 'Total facture TTC (provisoire)' : 'Total facture Hello Keys TTC', panelAmount(totals.totalFacture), true);
  y += 50;

  const tableHeader = (continued: boolean) => {
    text(continued ? 'Détail des réservations · suite' : 'Détail des réservations', left, y + 5, 14, ink, true);
    text(`${rows.length} ${rows.length === 1 ? 'séjour' : 'séjours'}  ·  ${totals.totalNuits} ${totals.totalNuits === 1 ? 'nuit' : 'nuits'}`, right, y + 5, 9, muted, false, 'right');
    y += 9;
    if (!continued && hasCalculatedReceipts) {
      text('« Calculé » indique une estimation, pas un encaissement bancaire confirmé.', left, y + 2, 8.5, muted);
      y += 6;
    }
    if (!continued && hasDefaultedAmounts) {
      text('« Par défaut » indique un montant non renseigné, compté à 0 € dans le relevé.', left, y + 2, 8.5, muted);
      y += 6;
    }
    if (!continued && hasMissingReceipts) {
      text('« Non renseigné » : encaissement manquant, revenu et commission non calculés.', left, y + 2, 8.5, muted);
      y += 6;
    }
    box(left, y, contentWidth, 12, tableGray);
    let x = left;
    columns.forEach(({ title, width }, index) => {
      const numeric = index >= 4;
      title.forEach((label, row) => text(label, numeric ? x + width - 2 : x + 2, y + (title.length === 1 ? 7.4 : 5.2 + row * 3.6), fittedSize(label, width - 4, 8, true), ink, true, numeric ? 'right' : 'left'));
      x += width;
    });
    box(left, y + 11.75, contentWidth, 0.25, line);
    y += 12;
  };
  const nextPage = () => {
    page = [];
    pages.push(page);
    y = 21;
    text('Hello Keys  /  Relevé propriétaire', left, 12.8, 9, ink, true);
    text(fit(statement.period, 180, 9), right, 12.8, 9, muted, false, 'right');
    box(left, 16, contentWidth, 0.25, line);
  };

  tableHeader(false);
  if (!rows.length) {
    box(left, y, contentWidth, 15, paperGray);
    text('Aucune réservation complète à afficher.', left + 3, y + 9, 10, muted);
    y += 15;
  }
  rows.forEach((row, index) => {
    const guest = wrap(row.voyageur, columns[1].width - 4, 8.5, true).slice(0, 2);
    const lodging = row.cadence?.property ? wrap(row.cadence.property, columns[1].width - 4, 8.5).slice(0, 2) : [];
    const cells = [
      wrap(row.portail, columns[0].width - 4, 8.5).slice(0, 3),
      [...guest, ...lodging],
      [date(row.arrivee), date(row.depart), `${row.nuits} ${row.nuits === 1 ? 'nuit' : 'nuits'}`],
      statementOccupancyLabels(row.occupancy, row.voyageurs).flatMap(label => wrap(label, columns[3].width - 4, 8.5)),
      ...amountKeys.map(key => {
        const sourceKey = key === 'originalCommissionPlateforme' ? 'commissionPlateforme' : key === 'originalFraisPaiement' ? 'fraisPaiement' : key;
        const receiptMissing = row.cadence?.defaultedAmounts?.includes('montantVerse');
        if (receiptMissing && key === 'montantVerse') return ['—', 'Non renseigné'];
        if (receiptMissing && (key === 'revenuGenere' || key === 'commissionHelloKeys')) return ['—'];
        const value = money(row[key]);
        if (row.cadence?.defaultedAmounts?.some(field => field === sourceKey)) return [value, 'Par défaut'];
        if (key === 'montantVerse' && row.cadence?.calculatedReceipt) return [value, 'Calculé'];
        return [value];
      }),
    ];
    const height = Math.max(3, ...cells.map(cell => cell.length)) * 4 + 3;
    if (y + height + (index === rows.length - 1 ? 11 : 0) > bottom) {
      nextPage();
      tableHeader(true);
    }
    if (index % 2 !== 0) box(left, y, contentWidth, height, paperGray);
    let x = left;
    cells.forEach((values, column) => {
      const { width } = columns[column];
      const numeric = column >= 4;
      values.forEach((value, i) => {
        const secondary = (column === 1 && i >= guest.length) || (column === 2 && i === 2) || (numeric && i > 0);
        const bold = !secondary && (column === 1 || column === 9);
        const size = numeric && !secondary ? fittedSize(value, width - 4, 8, bold) : 8.5;
        const color = secondary ? muted : numeric ? amountColor(value) : ink;
        text(value, numeric ? x + width - 2 : x + 2, y + 4.6 + i * 4, size, color, bold, numeric ? 'right' : 'left');
      });
      x += width;
    });
    box(left, y + height - 0.25, contentWidth, 0.25, line);
    y += height;
  });
  if (rows.length) {
    box(left, y, contentWidth, 11, tableGray);
    text('Totaux du relevé', left + 2, y + 6.8, 9, ink, true);
    let x = right - amountKeys.length * columns[4].width;
    amountKeys.forEach((key, index) => {
      const { width } = columns[index + 4];
      const total = money(rows.reduce((sum, row) => sum + row[key], 0));
      text(total, x + width - 2, y + 6.8, fittedSize(total, width - 4, 8, true), amountColor(total), true, 'right');
      x += width;
    });
    y += 11;
  }
  const transfers = Object.entries(totals.transferDetails?.sources ?? {}).filter(([, data]) => data.reservations.length > 0);
  if (transfers.length) {
    const height = 17 + transfers.length * 7;
    if (y + 5 + height > bottom) nextPage();
    y += 5;
    box(left, y, contentWidth, height, paperGray, 2, line);
    text('Virements à effectuer', left + 4, y + 6, 12, ink, true);
    text('Montants préparés ; aucun virement bancaire n’est confirmé par ce relevé.', left + 4, y + 12, 8.5, muted);
    transfers.forEach(([source, data], index) => {
      const deduction = totals.transferDetails.deductionInfo;
      const deducted = deduction?.deducted && deduction.source === source;
      const estimated = (data.reservations as ProcessedReservation[]).some(row => row.cadence?.calculatedReceipt);
      const label = `${source === 'airbnb' ? 'Airbnb' : 'Stripe'}${estimated ? ' · estimé' : ''}${deducted ? ` · facture TTC déduite (${money(totals.totalFacture)})` : ''}`;
      const value = money(data.total);
      const rowY = y + 19 + index * 7;
      text(label, left + 4, rowY, 9, ink);
      text(value, right - 4, rowY, 10, amountColor(value), true, 'right');
    });
    y += height;
  }
  if (statement.admin_comment?.trim()) {
    const lines = wrap(statement.admin_comment.trim(), contentWidth - 8, 9);
    y += 5;
    let cursor = 0;
    while (cursor < lines.length) {
      if (y + 16 > bottom) nextPage();
      const count = Math.min(lines.length - cursor, Math.floor((bottom - y - 12) / 4));
      box(left, y, contentWidth, 12 + count * 4, paperGray, 2);
      text(cursor ? 'Note de votre gestionnaire · suite' : 'Note de votre gestionnaire', left + 4, y + 6, 9, ink, true);
      lines.slice(cursor, cursor + count).forEach((value, index) => text(value, left + 4, y + 11 + index * 4, 9));
      cursor += count;
      if (cursor < lines.length) nextPage();
    }
  }

  pages.forEach((currentPage, index) => {
    page = currentPage;
    box(left, 199, contentWidth, 0.25, line);
    text('Hello Keys  /  Relevé propriétaire', left, 204, 7.5, muted);
    text(`${index + 1} / ${pages.length}`, right, 204, 8, muted, false, 'right');
    if (index > 0) pdf.addPage([CADENCE_PAGE_WIDTH, CADENCE_PAGE_HEIGHT], 'landscape');
    currentPage.forEach(item => {
      if (item.kind === 'box') {
        pdf.setFillColor(item.fill);
        if (item.border) pdf.setDrawColor(item.border).setLineWidth(0.25);
        const style = item.border ? 'FD' : 'F';
        if (item.radius) pdf.roundedRect(item.x, item.y, item.width, item.height, item.radius, item.radius, style);
        else pdf.rect(item.x, item.y, item.width, item.height, style);
      } else if (item.kind === 'image') {
        pdf.addImage(logo, 'PNG', item.x, item.y, item.width, item.height, 'hello-keys-logo', 'FAST');
      } else {
        pdf.setFont('helvetica', item.bold ? 'bold' : 'normal').setFontSize(item.size).setTextColor(item.color);
        pdf.text(item.value, item.x, item.y, { align: item.align });
      }
    });
  });
  pdf.setProperties({ title: `Relevé propriétaire – ${statement.period}`, author: 'Hello Keys' });
  return { pages, pdf };
}
