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

const ink = '#152a46';
const muted = '#465e76';
const brand = '#2a4d72';
const navy = '#10223f';
const white = '#ffffff';
const line = '#d5e2eb';
const tint = '#edf5fa';
const mint = '#9df4ce';
const receipts = { color: '#144bc0', light: '#eaf2ff', alternate: '#deeaff' };
const invoice = { color: '#a23b12', light: '#fff0e3', alternate: '#ffe4cc' };
const tax = { color: '#6a27ad', light: '#f5eaff', alternate: '#ecdfff' };
const balance = '#08714e';
const negativeBalance = '#a32342';

type Point = [number, number];
const pictograms: Record<string, Point[][]> = {
  receipts: [[[0, 4], [0, 6], [6, 6], [6, 4]], [[3, 0], [3, 4]], [[1.5, 2.5], [3, 4], [4.5, 2.5]]],
  invoice: [[[1, 0], [5, 0], [5, 6], [3, 5], [1, 6], [1, 0]], [[2, 1.7], [4, 1.7]], [[2, 3.2], [4, 3.2]]],
  taxes: [[[0, 2], [3, 0], [6, 2], [0, 2]], [[1, 2], [1, 5]], [[3, 2], [3, 5]], [[5, 2], [5, 5]], [[0, 5.8], [6, 5.8]]],
  wallet: [[[0, 2], [0, 1], [5, 1], [5, 2]], [[6, 4.6], [6, 6], [0, 6], [0, 2], [6, 2], [6, 3.7]], [[6, 3.7], [4, 3.7], [4, 4.6], [6, 4.6]]],
};

export type CadencePage = Array<
  | { kind: 'box'; x: number; y: number; width: number; height: number; fill: string; radius: number }
  | { kind: 'stroke'; points: Point[]; color: string; width: number }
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
  { title: ['Frais de', 'ménage'], width: 19, accent: invoice },
  { title: ['Taxe de', 'séjour'], width: 19, accent: tax },
  { title: ['Commission', 'plateforme'], width: 19 },
  { title: ['Frais paiement', 'plateforme'], width: 19 },
  { title: ['Recettes avant', 'retenues'], width: 19, accent: receipts },
  { title: ['Revenu hors', 'ménage et taxe'], width: 19 },
  { title: ['Commission', 'Hello Keys'], width: 19, accent: invoice },
] satisfies { title: string[]; width: number; accent?: typeof receipts }[];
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
  const stroke = (points: Point[], color: string, width = 0.46) =>
    page.push({ kind: 'stroke', points, color, width });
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
  const client = [statement.profiles?.first_name, statement.profiles?.last_name].filter(Boolean).join(' ');
  const periodAndClient = [statement.period, client].filter(Boolean).join('  /  ');

  box(left, 7, contentWidth, 36, navy, 4);
  box(right - 80, 9, 77, 32, '#1c3557', 3);
  box(left + 7, 12, 29, 5.5, mint, 2.75);
  text('RELEVÉ MENSUEL', left + 9.2, 15.8, 7.3, navy, true);
  text('Votre relevé propriétaire', left + 7, 30, 31, white, true);
  text(fit(periodAndClient, 176, 10), left + 7, 37.5, 10, '#c7d9ef');
  box(right - 72, 15, 3, 3, mint, 1.5);
  text('Hello Keys', right - 67, 18.1, 15, white, true);
  text('1 Rue Carnot, 80550 Le Crotoy', right - 72, 26.8, 8, '#dbeaff');
  text('21 Rte de Waben, 62600 Groffliers', right - 72, 32.5, 8, '#dbeaff');

  let y = 49;
  if (pendingCount) {
    box(left, y, contentWidth, 9, '#fff4d8', 2);
    text(`APERÇU PARTIEL  |  ${pendingCount} ${pendingCount === 1 ? 'réservation non incluse' : 'réservations non incluses'} : des montants restent à compléter.`, left + 4, y + 5.8, 9, '#78480f', true);
    y += 13;
  }
  const hasCalculatedReceipts = rows.some(row => row.cadence?.calculatedReceipt);
  const balanceColor = pendingCount ? '#78480f' : netToPay < 0 ? negativeBalance : balance;
  const cards = [
    { label: 'Recettes des séjours', amount: totals.totalMontantVerse, caption: hasCalculatedReceipts ? 'Montants saisis ou estimés' : 'Avant facture et taxes', fill: receipts.light, color: receipts.color, icon: pictograms.receipts },
    { label: 'Facture Hello Keys TTC', amount: totals.totalFacture, caption: 'Commission et ménage', fill: invoice.light, color: invoice.color, icon: pictograms.invoice },
    { label: 'Taxes de séjour', amount: totals.totalTaxeDeSejour, caption: 'Taxes collectées', fill: tax.light, color: tax.color, icon: pictograms.taxes },
    { label: pendingCount ? 'Solde partiel' : 'Solde propriétaire', amount: netToPay, caption: !rows.length ? 'Pas encore calculé' : netToPay < 0 ? 'Les déductions dépassent les recettes' : 'Ce qu’il reste après déductions', fill: balanceColor, color: white, icon: pictograms.wallet },
  ];
  const gap = 7;
  const balanceExtraWidth = 10;
  const cardWidth = (contentWidth - 3 * gap - balanceExtraWidth) / 4;
  cards.forEach(({ label, amount, caption, fill, color, icon }, index) => {
    const x = left + index * (cardWidth + gap);
    const primary = index === 3;
    const width = cardWidth + (primary ? balanceExtraWidth : 0);
    const amountText = rows.length ? money(amount) : '—';
    box(x, y, width, 29, fill, 3);
    box(x + width - 13, y + 3, 9, 9, primary ? white : color, 4.5);
    icon.forEach(path => stroke(path.map(([px, py]): Point => [x + width - 11.5 + px, y + 4.5 + py]), primary ? balanceColor : white));
    text(label, x + 4.5, y + 9, fittedSize(label, width - 20, 10.5, true), color, true);
    text(amountText, x + 4.5, y + 21, fittedSize(amountText, width - 9, primary ? 27 : 23, true), color, true);
    text(caption, x + 4.5, y + 26, fittedSize(caption, width - 9, 8.4), color);
    if (!primary) {
      const middle = x + width + gap / 2;
      const levels = index === 2 ? [14, 15.6] : [14.8];
      levels.forEach(level => stroke([[middle - 1.35, y + level], [middle + 1.35, y + level]], ink, 0.55));
    }
  });
  y += 33;
  if (rows.length) {
    box(left, y, contentWidth, 7, '#fffbf5', 1.8);
    box(left + 2, y + 2, 3, 3, invoice.color, 1.5);
    text(`Dans la facture Hello Keys : ${money(totals.totalCommission)} de commission + ${money(totals.totalFraisMenage)} de ménage${totals.ownerCleaningFee ? ` + ${money(totals.ownerCleaningFee)} de ménage propriétaire` : ''}`, left + 7, y + 4.65, 8.3, invoice.color);
    y += 9;
  }

  const tableHeader = (continued: boolean) => {
    box(left, y + 0.5, 1.2, 5.4, receipts.color, 0.6);
    text(continued ? 'Détail des réservations · suite' : 'Détail des réservations', left + 3, y + 5, 15, ink, true);
    const stats = `${rows.length} ${rows.length === 1 ? 'séjour' : 'séjours'}  ·  ${totals.totalNuits} ${totals.totalNuits === 1 ? 'nuit' : 'nuits'}`;
    pdf.setFont('helvetica', 'bold').setFontSize(9);
    const statsWidth = pdf.getTextWidth(stats) + 8;
    box(right - statsWidth, y, statsWidth, 6.6, tint, 3.3);
    text(stats, right - 4, y + 4.45, 9, brand, true, 'right');
    y += 9;
    if (!continued && hasCalculatedReceipts) {
      text('« Calculé » indique une estimation, pas un encaissement bancaire confirmé.', left, y + 2, 8.5, muted);
      y += 6;
    }
    let x = left;
    columns.forEach(({ title, width, accent }, index) => {
      const numeric = index >= 4;
      box(x, y, width, 12, accent?.color ?? navy);
      title.forEach((label, row) => text(label, numeric ? x + width - 2 : x + 2, y + (title.length === 1 ? 7.4 : 5.2 + row * 3.6), fittedSize(label, width - 4, 8, true), white, true, numeric ? 'right' : 'left'));
      x += width;
    });
    y += 12;
  };
  const nextPage = () => {
    page = [];
    pages.push(page);
    y = 20;
    box(left, 7, contentWidth, 9, navy, 2);
    box(left + 4, 10, 3, 3, mint, 1.5);
    text('Hello Keys  /  Relevé propriétaire', left + 10, 12.8, 9, white, true);
    text(fit(periodAndClient, 180, 9), right - 4, 12.8, 9, '#c7d9ef', false, 'right');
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
    const alternate = index % 2 !== 0;
    box(left, y, contentWidth, height, alternate ? '#f6f9fc' : white);
    let x = left;
    cells.forEach((values, column) => {
      const { width, accent } = columns[column];
      const numeric = column >= 4;
      if (accent) box(x, y, width, height, alternate ? accent.alternate : accent.light);
      values.forEach((value, i) => {
        const secondary = (column === 1 && i >= guest.length) || (column === 2 && i === 2) || (column === 9 && i === 1);
        const bold = !secondary && (column === 1 || !!accent);
        const size = numeric && !secondary ? fittedSize(value, width - 4, 8, bold) : 8.5;
        text(value, numeric ? x + width - 2 : x + 2, y + 4.6 + i * 4, size, secondary ? muted : accent?.color ?? ink, bold, numeric ? 'right' : 'left');
      });
      x += width;
    });
    box(left, y + height - 0.25, contentWidth, 0.25, line);
    y += height;
  });
  if (rows.length) {
    box(left, y, contentWidth, 11, tint);
    text(pendingCount ? 'Sous-totaux des lignes complètes' : 'Totaux du relevé', left + 2, y + 6.8, 9, ink, true);
    let x = right - amountKeys.length * columns[4].width;
    amountKeys.forEach((key, index) => {
      const { width, accent } = columns[index + 4];
      const total = money(rows.reduce((sum, row) => sum + row[key], 0));
      if (accent) box(x, y, width, 11, accent.alternate);
      text(total, x + width - 2, y + 6.8, fittedSize(total, width - 4, 8, true), accent?.color ?? ink, true, 'right');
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
      } else if (item.kind === 'stroke') {
        pdf.setDrawColor(item.color).setLineWidth(item.width).setLineCap('round').setLineJoin('round');
        pdf.moveTo(...item.points[0]);
        item.points.slice(1).forEach(point => pdf.lineTo(...point));
        pdf.stroke();
      } else {
        pdf.setFont('helvetica', item.bold ? 'bold' : 'normal').setFontSize(item.size).setTextColor(item.color);
        pdf.text(item.value, item.x, item.y, { align: item.align });
      }
    });
  });
  pdf.setProperties({ title: `Relevé propriétaire – ${statement.period}`, author: 'Hello Keys' });
  return { pages, pdf };
}
