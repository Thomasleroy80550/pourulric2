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

const ink = '#17334d';
const muted = '#486176';
const brand = '#255f85';
const navy = '#11314b';
const white = '#ffffff';
const line = '#d5e2eb';
const tint = '#edf5fa';
const green = '#17624d';

export type CadencePage = Array<
  | { kind: 'box'; x: number; y: number; width: number; height: number; fill: string; radius: number }
  | { kind: 'text'; x: number; y: number; value: string; size: number; color: string; bold: boolean; align: 'left' | 'right' }
>;

const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const money = (amount: number) => euro.format(amount).replace(/[\u00a0\u202f]/g, ' ');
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
  { title: ['Frais paiement', 'plateforme'], width: 19 },
  { title: ['Montant', 'versé'], width: 19 },
  { title: ['Revenu', 'généré'], width: 19 },
  { title: ['Commission', 'Hello Keys'], width: 19 },
] as const;
const amountKeys = ['prixSejour', 'fraisMenage', 'taxeDeSejour', 'originalCommissionPlateforme', 'originalFraisPaiement', 'montantVerse', 'revenuGenere', 'commissionHelloKeys'] as const;

// Preview and export draw the same pages, including line breaks and pagination.
export function prepareCadenceStatementPdf(statement: StatementDocument, pendingCount = 0) {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [CADENCE_PAGE_WIDTH, CADENCE_PAGE_HEIGHT] });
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
  const box = (x: number, y: number, width: number, height: number, fill: string, radius = 0) =>
    page.push({ kind: 'box', x, y, width, height, fill, radius });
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
  const client = [statement.profiles?.first_name, statement.profiles?.last_name].filter(Boolean).join(' ');

  box(0, 0, CADENCE_PAGE_WIDTH, 44, navy);
  box(0, 43, CADENCE_PAGE_WIDTH, 1, '#6bcdb5');
  box(left, 9, 12, 0.8, '#6bcdb5');
  text('RELEVÉ MENSUEL', left, 16, 9, '#a0dfd1', true);
  text('Relevé propriétaire', left, 29, 27, white, true);
  text(fit([statement.period, client].filter(Boolean).join('  |  '), 188, 11), left, 37, 11, white);
  text('Hello Keys', right, 19, 16, white, true, 'right');
  text('1 Rue Carnot, 80550 Le Crotoy', right, 28, 8, '#d5e8f2', false, 'right');
  text('21 Rte de Waben, 62600 Groffliers', right, 33, 8, '#d5e8f2', false, 'right');

  let y = 50;
  if (pendingCount) {
    box(left, y, contentWidth, 9, '#fff4d8', 2);
    text(`APERÇU PARTIEL  |  ${pendingCount} ${pendingCount === 1 ? 'réservation non incluse' : 'réservations non incluses'} : des montants restent à compléter.`, left + 4, y + 5.8, 9, '#78480f', true);
    y += 13;
  }
  const hasCalculatedReceipts = rows.some(row => row.cadence?.calculatedReceipt);
  const cards = [
    ['Encaissements', totals.totalMontantVerse, hasCalculatedReceipts ? 'Saisis ou calculés' : 'Avant retenues Hello Keys'],
    ['Facture Hello Keys TTC', totals.totalFacture, 'Commission et ménage'],
    ['Taxes de séjour', totals.totalTaxeDeSejour, 'Taxes collectées'],
    [pendingCount ? 'Solde partiel' : 'Solde propriétaire', netToPay, 'Encaissements moins facture et taxes'],
  ] as const;
  const gap = 4;
  const cardWidth = (contentWidth - 3 * gap) / 4;
  cards.forEach(([label, amount, caption], index) => {
    const x = left + index * (cardWidth + gap);
    const primary = index === 3;
    box(x, y, cardWidth, 27, primary ? green : tint, 2.5);
    text(label, x + 4, y + 7, 10, primary ? '#ddf7ef' : muted, true);
    text(rows.length ? money(amount) : '—', x + 4, y + 17, 19, primary ? white : ink, true);
    text(caption, x + 4, y + 23, 8, primary ? '#ddf7ef' : muted);
  });
  y += 32;
  if (rows.length) {
    text(`Facture TTC : ${money(totals.totalCommission)} de commission + ${money(totals.totalFraisMenage)} de ménage${totals.ownerCleaningFee ? ` + ${money(totals.ownerCleaningFee)} de ménage propriétaire` : ''}`, left, y + 3, 8.5, muted);
    y += 8;
  }

  const tableHeader = (continued: boolean) => {
    text(continued ? 'Détail des réservations · suite' : 'Détail des réservations', left, y + 5, 15, ink, true);
    text(`${rows.length} ${rows.length === 1 ? 'séjour' : 'séjours'}  ·  ${totals.totalNuits} ${totals.totalNuits === 1 ? 'nuit' : 'nuits'}`, right, y + 5, 9, muted, true, 'right');
    y += 9;
    if (!continued && hasCalculatedReceipts) {
      text('« Calculé » indique une estimation, pas un encaissement bancaire confirmé.', left, y + 2, 8.5, muted);
      y += 6;
    }
    box(left, y, contentWidth, 12, brand);
    let x = left;
    columns.forEach(({ title, width }, index) => {
      const numeric = index >= 4;
      title.forEach((label, row) => text(label, numeric ? x + width - 2 : x + 2, y + (title.length === 1 ? 7.4 : 5.2 + row * 3.6), 8, white, true, numeric ? 'right' : 'left'));
      x += width;
    });
    y += 12;
  };
  const nextPage = () => {
    page = [];
    pages.push(page);
    y = 20;
    box(0, 0, CADENCE_PAGE_WIDTH, 2, brand);
    text('Hello Keys  /  Relevé propriétaire', left, 13, 9, brand, true);
    text(fit([statement.period, client].filter(Boolean).join('  |  '), 180, 9), right, 13, 9, muted, false, 'right');
  };

  tableHeader(false);
  if (!rows.length) {
    box(left, y, contentWidth, 15, tint);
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
      ...amountKeys.map(key => key === 'montantVerse' && row.cadence?.calculatedReceipt ? [money(row[key]), 'Calculé'] : [money(row[key])]),
    ];
    const height = Math.max(3, ...cells.map(cell => cell.length)) * 4 + 3;
    if (y + height + (index === rows.length - 1 ? 11 : 0) > bottom) {
      nextPage();
      tableHeader(true);
    }
    box(left, y, contentWidth, height, index % 2 === 0 ? white : '#f6f9fc');
    box(left, y + height - 0.25, contentWidth, 0.25, line);
    let x = left;
    cells.forEach((values, column) => {
      const width = columns[column].width;
      const emphasized = column === 9 || column === 11;
      const numeric = column >= 4;
      values.forEach((value, i) => {
        const secondary = (column === 1 && i >= guest.length) || (column === 2 && i === 2) || (column === 9 && i === 1);
        const bold = !secondary && (column === 1 || emphasized);
        const size = numeric && !secondary ? 8 : 8.5;
        let displaySize = size;
        if (numeric && !secondary) {
          pdf.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
          const measuredWidth = pdf.getTextWidth(value);
          if (measuredWidth > width - 4) displaySize *= (width - 4) / measuredWidth;
        }
        text(value, numeric ? x + width - 2 : x + 2, y + 4.6 + i * 4, displaySize, secondary ? muted : emphasized ? green : ink, bold, numeric ? 'right' : 'left');
      });
      x += width;
    });
    y += height;
  });
  if (rows.length) {
    box(left, y, contentWidth, 11, tint);
    text(pendingCount ? 'Sous-totaux des lignes complètes' : 'Totaux du relevé', left + 2, y + 6.8, 9, ink, true);
    let x = right - 8 * columns[4].width;
    amountKeys.forEach((key, index) => {
      const width = columns[index + 4].width;
      const total = money(rows.reduce((sum, row) => sum + row[key], 0));
      pdf.setFont('helvetica', 'bold').setFontSize(8);
      const displaySize = Math.min(8, 8 * (width - 4) / pdf.getTextWidth(total));
      text(total, x + width - 2, y + 6.8, displaySize, ink, true, 'right');
      x += width;
    });
    y += 11;
  }
  if (statement.admin_comment?.trim()) {
    const lines = wrap(statement.admin_comment.trim(), contentWidth - 8, 9);
    y += 5;
    let cursor = 0;
    while (cursor < lines.length) {
      if (y + 16 > bottom) nextPage();
      const count = Math.min(lines.length - cursor, Math.floor((bottom - y - 12) / 4));
      box(left, y, contentWidth, 12 + count * 4, tint, 2);
      text(cursor ? 'Note de votre gestionnaire · suite' : 'Note de votre gestionnaire', left + 4, y + 6, 9, brand, true);
      lines.slice(cursor, cursor + count).forEach((value, index) => text(value, left + 4, y + 11 + index * 4, 9));
      cursor += count;
      if (cursor < lines.length) nextPage();
    }
  }

  pages.forEach((currentPage, index) => {
    page = currentPage;
    box(left, 199, contentWidth, 0.3, line);
    text('HELLO KEYS  /  RELEVÉ PROPRIÉTAIRE', left, 204, 7.5, muted, true);
    text(`${index + 1} / ${pages.length}`, right, 204, 8, muted, true, 'right');
    if (index > 0) pdf.addPage([CADENCE_PAGE_WIDTH, CADENCE_PAGE_HEIGHT], 'landscape');
    currentPage.forEach(item => {
      if (item.kind === 'box') {
        pdf.setFillColor(item.fill);
        if (item.radius) pdf.roundedRect(item.x, item.y, item.width, item.height, item.radius, item.radius, 'F');
        else pdf.rect(item.x, item.y, item.width, item.height, 'F');
      } else {
        pdf.setFont('helvetica', item.bold ? 'bold' : 'normal').setFontSize(item.size).setTextColor(item.color);
        pdf.text(item.value, item.x, item.y, { align: item.align });
      }
    });
  });
  pdf.setProperties({ title: `Relevé propriétaire – ${statement.period}`, author: 'Hello Keys' });
  return { pages, pdf };
}
