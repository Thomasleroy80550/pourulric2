import React, { createContext, useState, useContext, useCallback, ReactNode, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { getProfileById } from '@/lib/profile-api';
import { saveInvoice, sendStatementByEmail, sendStatementDataToMakeWebhook, updateInvoice, type InvoiceTotals, type SavedInvoice, getAllUserRooms } from '@/lib/admin-api';
import { fetchKrossbookingReservationsForAdminRooms } from '@/lib/krossbooking';
import { uploadStatementPdf } from '@/lib/storage-api';
import { generateStatementPdf } from '@/lib/pdf-utils';
import { calculateStatementReservation } from '@/lib/statement-calculation';
import { loadCadenceStatementEntries, restoreCadenceStatementEntry, toProcessedCadenceStatement, type CadenceStatementAmounts, type CadenceStatementEntry, type CadenceStatementMetadata } from '@/lib/cadence-statement';
import { planCadenceTransfers, type TransferSources } from '@/lib/cadence-transfers';
import type { StatementOccupancy } from '@/lib/statement-occupancy';
import { supabase } from '@/integrations/supabase/client';
import { addDays, format, parseISO, differenceInCalendarDays, isValid, startOfMonth, endOfMonth } from 'date-fns';

// Alpha: mapping des mois français vers un index (0-11) pour interpréter la période
const FRENCH_MONTHS: { [key: string]: number } = {
  janvier: 0, février: 1, fevrier: 1, mars: 2, avril: 3, mai: 4, juin: 5,
  juillet: 6, août: 7, aout: 7, septembre: 8, octobre: 9, novembre: 10,
  décembre: 11, decembre: 11,
};

// Alpha: convertit une période texte ("Juillet 2024") en intervalle de dates
function parseFrenchPeriodToRange(period: string): { start: Date; end: Date } | null {
  if (!period) return null;
  const parts = period.trim().toLowerCase().split(/\s+/);
  if (parts.length < 2) return null;
  const month = FRENCH_MONTHS[parts[0]];
  const year = parseInt(parts[1], 10);
  if (month === undefined || !Number.isFinite(year)) return null;
  const start = startOfMonth(new Date(year, month, 1));
  const end = endOfMonth(start);
  return { start, end };
}

// Interface for a processed reservation row
export interface ProcessedReservation {
  portail: string;
  voyageur: string;
  arrivee: string;
  depart: string;
  nuits: number;
  voyageurs: number;
  occupancy?: StatementOccupancy;
  prixSejour: number;
  fraisMenage: number;
  taxeDeSejour: number;
  ca: number; // Chiffre d'Affaires (Total payé par le voyageur)
  revenuGenere: number;
  commissionHelloKeys: number;
  montantVerse: number;
  // Original data for recalculation
  originalTotalPaye: number;
  originalCommissionPlateforme: number;
  originalFraisPaiement: number;
  cadence?: CadenceStatementMetadata;
}

interface InvoiceGenerationContextType {
  file: File | null;
  setFile: React.Dispatch<React.SetStateAction<File | null>>;
  processedData: ProcessedReservation[];
  setProcessedData: React.Dispatch<React.SetStateAction<ProcessedReservation[]>>;
  totalCA: number;
  totalCommission: number;
  totalPrixSejour: number;
  totalFraisMenage: number;
  totalTaxeDeSejour: number;
  totalRevenuGenere: number;
  totalMontantVerse: number;
  totalNuits: number;
  totalVoyageurs: number;
  isLoading: boolean;
  error: string | null;
  fileName: string;
  setFileName: React.Dispatch<React.SetStateAction<string>>;
  selectedClientId: string;
  setSelectedClientId: React.Dispatch<React.SetStateAction<string>>;
  invoicePeriod: string;
  setInvoicePeriod: React.Dispatch<React.SetStateAction<string>>;
  helloKeysCollectsRent: boolean;
  setHelloKeysCollectsRent: React.Dispatch<React.SetStateAction<boolean>>;
  selectedReservations: Set<number>;
  setSelectedReservations: React.Dispatch<React.SetStateAction<Set<number>>>;
  paymentSources: string[];
  setPaymentSources: React.Dispatch<React.SetStateAction<string[]>>;
  deductInvoice: boolean;
  setDeductInvoice: React.Dispatch<React.SetStateAction<boolean>>;
  deductionSource: string;
  setDeductionSource: React.Dispatch<React.SetStateAction<string>>;
  transfersBySource: TransferSources;
  transferDeductionError: string;
  ownerCleaningFee: number;
  setOwnerCleaningFee: React.Dispatch<React.SetStateAction<number>>;
  editingInvoiceId: string | null;
  editingAdminComment: string | undefined;
  invoiceTotals: InvoiceTotals;
  isPublishing: boolean;
  cadenceEntries: CadenceStatementEntry[] | null;
  reviewCadenceEntry: (id: string, amounts: CadenceStatementAmounts) => void;

  recalculateTotals: (data: ProcessedReservation[]) => void;
  processFile: (fileToProcess: File, commissionRate: number) => Promise<void>;
  processFromKrossbooking: (clientId: string, commissionRate: number, period: string) => Promise<void>;
  processFromCadence: (clientId: string, commissionRate: number, period: string) => Promise<void>;
  resetState: () => void;
  handleGenerateInvoice: (sendEmail?: boolean) => Promise<void>;
  loadInvoiceForEditing: (invoice: SavedInvoice) => void;
}

const InvoiceGenerationContext = createContext<InvoiceGenerationContextType | undefined>(undefined);

export const InvoiceGenerationProvider = ({ children }: { children: ReactNode }) => {
  const [file, setFile] = useState<File | null>(null);
  const [processedData, setProcessedData] = useState<ProcessedReservation[]>([]);
  const [totalCA, setTotalCA] = useState(0);
  const [totalCommission, setTotalCommission] = useState(0);
  const [totalPrixSejour, setTotalPrixSejour] = useState(0);
  const [totalFraisMenage, setTotalFraisMenage] = useState(0);
  const [totalTaxeDeSejour, setTotalTaxeDeSejour] = useState(0);
  const [totalRevenuGenere, setTotalRevenuGenere] = useState(0);
  const [totalMontantVerse, setTotalMontantVerse] = useState(0);
  const [totalNuits, setTotalNuits] = useState(0);
  const [totalVoyageurs, setTotalVoyageurs] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [invoicePeriod, setInvoicePeriod] = useState<string>('');
  const [helloKeysCollectsRent, setHelloKeysCollectsRent] = useState(false);
  const [selectedReservations, setSelectedReservations] = useState<Set<number>>(new Set());
  const [paymentSources, setPaymentSources] = useState<string[]>([]);
  const [deductInvoice, setDeductInvoice] = useState(false);
  const [deductionSource, setDeductionSource] = useState('');
  const [ownerCleaningFee, setOwnerCleaningFee] = useState(0);
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [editingAdminComment, setEditingAdminComment] = useState<string>();
  const [cadenceEntries, setCadenceEntries] = useState<CadenceStatementEntry[] | null>(null);
  const [commissionRate, setCommissionRate] = useState<number>();
  const [isPublishing, setIsPublishing] = useState(false);
  const publishing = useRef(false);

  const resetState = useCallback(() => {
    setFile(null);
    setFileName('');
    setError(null);
    setCadenceEntries(null);
    setCommissionRate(undefined);
    setProcessedData([]);
    setTotalCA(0);
    setTotalCommission(0);
    setTotalPrixSejour(0);
    setTotalFraisMenage(0);
    setTotalTaxeDeSejour(0);
    setTotalRevenuGenere(0);
    setTotalMontantVerse(0);
    setTotalNuits(0);
    setTotalVoyageurs(0);
    setSelectedReservations(new Set());
    setHelloKeysCollectsRent(false);
    setPaymentSources([]);
    setDeductInvoice(false);
    setDeductionSource('');
    setOwnerCleaningFee(0);
    setEditingInvoiceId(null);
    setEditingAdminComment(undefined);
    // Do not reset client and period
  }, []);

  const recalculateTotals = useCallback((data: ProcessedReservation[]) => {
    let caSum = 0, commissionSum = 0, prixSejourSum = 0, fraisMenageSum = 0, taxeDeSejourSum = 0, revenuGenereSum = 0, montantVerseSum = 0, nuitsSum = 0, voyageursSum = 0;
    data.forEach(row => {
      caSum += row.ca;
      commissionSum += row.commissionHelloKeys;
      prixSejourSum += row.prixSejour;
      fraisMenageSum += row.fraisMenage;
      taxeDeSejourSum += row.taxeDeSejour;
      revenuGenereSum += row.revenuGenere;
      montantVerseSum += row.montantVerse;
      nuitsSum += row.nuits;
      voyageursSum += row.voyageurs;
    });
    setTotalCA(caSum);
    setTotalCommission(commissionSum);
    setTotalPrixSejour(prixSejourSum);
    setTotalFraisMenage(fraisMenageSum);
    setTotalTaxeDeSejour(taxeDeSejourSum);
    setTotalRevenuGenere(revenuGenereSum);
    setTotalMontantVerse(montantVerseSum);
    setTotalNuits(nuitsSum);
    setTotalVoyageurs(voyageursSum);
  }, []);

  const processFile = useCallback(async (fileToProcess: File, commissionRate: number) => {
    setIsLoading(true);
    setError(null);
    setCommissionRate(undefined);
    setProcessedData([]);
    setSelectedReservations(new Set());

    try {
      const data = await fileToProcess.arrayBuffer();
      const workbook = XLSX.read(data);
      const worksheetName = workbook.SheetNames[0];
      if (!worksheetName) throw new Error("Le fichier Excel ne contient aucune feuille de calcul.");
      const worksheet = workbook.Sheets[worksheetName];
      const json: any[] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" });

      if (!json || json.length < 2) throw new Error("Le fichier Excel est vide ou ne contient pas de données.");

      json.splice(0, 1); // Remove header

      const processedReservations: ProcessedReservation[] = [];
      let taxWasModified = false;

      json.forEach((row, index) => {
        try {
          if (!Array.isArray(row) || row.length < 40) return;
          if ((row[18] || '').toUpperCase() === 'PROPRIETAIRE') return;

          const portail = row[16] || 'N/A';
          const nuits = parseInt(row[4]) || 0; // Column E
          const voyageurs = parseInt(row[7]) || 0; // Column H
          const prixSejour = parseFloat(row[23]) || 0;
          let taxeDeSejour = parseFloat(row[24]) || 0;
          const fraisMenage = parseFloat(row[25]) || 0;
          const commissionPlateforme = parseFloat(row[38]) || 0;
          const fraisPaiement = parseFloat(row[39]) || 0;

          const portailLower = portail.toLowerCase();
          if (portailLower.includes('airbnb') || portailLower.includes('booking')) {
            if (taxeDeSejour !== 0) taxWasModified = true;
            taxeDeSejour = 0;
          }

          const { ca, montantVerse, revenuGenere, commissionHelloKeys } = calculateStatementReservation({
            prixSejour, fraisMenage, taxeDeSejour, commissionPlateforme, fraisPaiement, commissionRate,
          });

          processedReservations.push({
            portail,
            voyageur: row[18] || '',
            arrivee: row[2] || '',
            depart: row[3] || '',
            nuits,
            voyageurs,
            prixSejour,
            fraisMenage,
            taxeDeSejour,
            ca,
            revenuGenere,
            commissionHelloKeys,
            montantVerse,
            originalTotalPaye: parseFloat(row[22]) || 0,
            originalCommissionPlateforme: commissionPlateforme,
            originalFraisPaiement: fraisPaiement,
          });
        } catch (rowError: any) {
          toast.warning(`La ligne ${index + 2} a été ignorée en raison d'une erreur.`);
        }
      });

      setCommissionRate(processedReservations.length ? commissionRate : undefined);
      setProcessedData(processedReservations);
      recalculateTotals(processedReservations);
      
      if (taxWasModified) {
        toast.info("La taxe de séjour a été mise à 0 pour les réservations Airbnb et Booking.com.");
      }

      toast.success(`Fichier "${fileToProcess.name}" analysé avec succès !`);

    } catch (err: any) {
      setError(`Erreur lors du traitement du fichier : ${err.message}`);
      toast.error("Une erreur est survenue lors de l'analyse du fichier.");
    } finally {
      setIsLoading(false);
    }
  }, [recalculateTotals]);

  // Alpha: génère le relevé directement depuis les réservations Krossbooking, sans fichier Excel.
  const processFromKrossbooking = useCallback(async (clientId: string, commissionRate: number, period: string) => {
    setIsLoading(true);
    setError(null);
    setCommissionRate(undefined);
    setProcessedData([]);
    setSelectedReservations(new Set());

    try {
      const range = parseFrenchPeriodToRange(period);
      if (!range) {
        throw new Error('Période invalide. Utilisez le format "Mois AAAA" (ex : Juillet 2024).');
      }
      const { start, end } = range;

      const allRooms = await getAllUserRooms();
      const clientRooms = allRooms.filter((room) => room.user_id === clientId);
      if (clientRooms.length === 0) {
        throw new Error("Aucun logement configuré pour ce client.");
      }

      const reservations = await fetchKrossbookingReservationsForAdminRooms(clientRooms, true);

      const processedReservations: ProcessedReservation[] = [];
      let taxWasModified = false;

      reservations.forEach((res) => {
        const status = (res.status || '').toUpperCase();
        // Exclure uniquement les annulations
        if (status === 'CANC') return;

        // Les séjours propriétaire sont inclus, mais sans commission HelloKeys
        const isOwnerStay = status === 'PROPRI' || status === 'PROP0';

        const checkIn = res.check_in_date ? parseISO(res.check_in_date) : null;
        if (!checkIn || !isValid(checkIn)) return;

        const checkOut = res.check_out_date ? parseISO(res.check_out_date) : null;
        if (!checkOut || !isValid(checkOut)) return;
        // Filtrer par mois de la date de départ (check-out)
        if (checkOut < start || checkOut > end) return;

        const portail = isOwnerStay
          ? 'Propriétaire'
          : (res.cod_channel || res.channel_identifier || 'N/A');
        const nuits = Math.max(differenceInCalendarDays(checkOut, checkIn), 0);
        const voyageurs = res.n_guests || 0;

        // Le montant total Krossbooking (amount, type "123.45€") inclut le prix, le ménage ET la taxe.
        const totalAmount = parseFloat((res.amount || '0').replace(',', '.').replace(/[^\d.-]/g, '')) || 0;
        let taxeDeSejour = res.tourist_tax_amount || 0;
        const fraisMenage = res.cleaning_fee_amount || 0;
        const commissionPlateforme = res.ota_commissions_collected || 0;
        const fraisPaiement = res.ota_commissions_deducted || 0;

        // On isole d'abord le prix séjour en retirant la VRAIE taxe (comme le XLS où le prix est déjà HT taxe).
        const prixSejour = totalAmount - fraisMenage - taxeDeSejour;

        const portailLower = portail.toLowerCase();
        if (portailLower.includes('airbnb') || portailLower.includes('booking')) {
          if (taxeDeSejour !== 0) taxWasModified = true;
          taxeDeSejour = 0;
        }

        const { ca, montantVerse, revenuGenere, commissionHelloKeys } = calculateStatementReservation({
          prixSejour, fraisMenage, taxeDeSejour, commissionPlateforme, fraisPaiement,
          commissionRate: isOwnerStay ? 0 : commissionRate,
        });

        processedReservations.push({
          portail,
          voyageur: res.guest_name || '',
          arrivee: res.check_in_date || '',
          depart: res.check_out_date || '',
          nuits,
          voyageurs,
          prixSejour,
          fraisMenage,
          taxeDeSejour,
          ca,
          revenuGenere,
          commissionHelloKeys,
          montantVerse,
          originalTotalPaye: ca,
          originalCommissionPlateforme: commissionPlateforme,
          originalFraisPaiement: fraisPaiement,
        });
      });

      processedReservations.sort((a, b) => (a.arrivee > b.arrivee ? 1 : a.arrivee < b.arrivee ? -1 : 0));

      setCommissionRate(processedReservations.length ? commissionRate : undefined);
      setProcessedData(processedReservations);
      recalculateTotals(processedReservations);
      setFileName(`Généré depuis Krossbooking (Alpha) — ${period}`);

      if (taxWasModified) {
        toast.info("La taxe de séjour a été mise à 0 pour les réservations Airbnb et Booking.com.");
      }

      if (processedReservations.length === 0) {
        toast.warning("Aucune réservation trouvée pour ce client sur cette période.");
      } else {
        toast.success(`${processedReservations.length} réservation(s) importée(s) depuis Krossbooking (Alpha). Vérifiez les montants avant de sauvegarder.`);
      }
    } catch (err: any) {
      setError(`Erreur lors de la génération depuis Krossbooking : ${err.message}`);
      toast.error(err.message || "Une erreur est survenue lors de la génération depuis Krossbooking.");
    } finally {
      setIsLoading(false);
    }
  }, [recalculateTotals]);

  const applyCadenceEntries = useCallback((entries: CadenceStatementEntry[]) => {
    const rows = entries.map(toProcessedCadenceStatement);
    setCadenceEntries(entries);
    setProcessedData(rows);
    recalculateTotals(rows);
  }, [recalculateTotals]);

  const processFromCadence = useCallback(async (clientId: string, commissionRate: number, period: string) => {
    const range = parseFrenchPeriodToRange(period);
    if (!range) {
      setError('Sélectionnez un mois et une année valides.');
      return;
    }
    resetState();
    setIsLoading(true);
    try {
      const entries = await loadCadenceStatementEntries(clientId, commissionRate, range.start, range.end);
      setCommissionRate(entries.length ? commissionRate : undefined);
      applyCadenceEntries(entries);
      setFileName(`Cadence · ${period}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'La préparation Cadence a échoué.');
    } finally {
      setIsLoading(false);
    }
  }, [resetState, applyCadenceEntries]);

  const reviewCadenceEntry = useCallback((id: string, amounts: CadenceStatementAmounts) => {
    if (!cadenceEntries) return;
    applyCadenceEntries(cadenceEntries.map(entry => entry.metadata.id === id ? { ...entry, amounts } : entry));
  }, [cadenceEntries, applyCadenceEntries]);

  const totalFacture = totalCommission + totalFraisMenage + ownerCleaningFee;
  const { sources: transfersBySource, deductionError: transferDeductionError } = useMemo(() => {
    const sources: TransferSources = {};
    if (!helloKeysCollectsRent) return { sources, deductionError: '' };
    if (cadenceEntries) return planCadenceTransfers(processedData, selectedReservations, paymentSources, deductInvoice, deductionSource, totalFacture);

    paymentSources.forEach(source => {
      sources[source.toLowerCase()] = { reservations: [], total: 0 };
    });
    selectedReservations.forEach(index => {
      const resa = processedData[index];
      if (!resa) return;

      const sourceKey = resa.portail.toLowerCase().includes('airbnb') ? 'airbnb' : 'stripe';
      if (sources[sourceKey]) {
        sources[sourceKey].reservations.push(resa);
        sources[sourceKey].total += resa.montantVerse;
      }
    });
    return { sources, deductionError: '' };
  }, [cadenceEntries, processedData, selectedReservations, paymentSources, helloKeysCollectsRent, deductInvoice, deductionSource, totalFacture]);

  const shouldDeduct = helloKeysCollectsRent && deductInvoice && !transferDeductionError;
  const invoiceTotals = useMemo<InvoiceTotals>(() => ({
    ...(cadenceEntries ? { reservationSource: 'cadence' } : {}),
    ...(commissionRate !== undefined ? { commissionRate } : {}),
    totalCommission,
    totalPrixSejour,
    totalFraisMenage,
    totalTaxeDeSejour,
    totalRevenuGenere,
    totalMontantVerse,
    totalNuits,
    totalVoyageurs,
    totalFacture,
    ownerCleaningFee,
    transferDetails: {
      sources: transfersBySource,
      deductionInfo: { deducted: shouldDeduct, source: shouldDeduct ? deductionSource : '' },
    },
  }), [cadenceEntries, commissionRate, totalCommission, totalPrixSejour, totalFraisMenage, totalTaxeDeSejour, totalRevenuGenere, totalMontantVerse, totalNuits, totalVoyageurs, totalFacture, ownerCleaningFee, transfersBySource, shouldDeduct, deductionSource]);

  const handleGenerateInvoice = useCallback(async (sendEmail: boolean = false) => {
    if (publishing.current) return;
    if (transferDeductionError) {
      toast.error(transferDeductionError);
      return;
    }
    if (!selectedClientId || !invoicePeriod || processedData.length === 0) {
      toast.error("Veuillez sélectionner un client, une période et des données de réservation.");
      return;
    }
    if (cadenceEntries && processedData.length !== cadenceEntries.length) {
      toast.error('Les lignes du relevé Cadence ne correspondent pas aux séjours chargés. Rouvrez le relevé avant de réessayer.');
      return;
    }

    publishing.current = true;
    setIsPublishing(true);
    try {
      const isUpdate = !!editingInvoiceId;
      if (cadenceEntries) {
        const profile = await getProfileById(selectedClientId);
        if (!profile?.pennylane_customer_id?.trim() || profile.is_contract_terminated || ![1, 2].includes(profile.krossbooking_property_id ?? 0)) {
          throw new Error('Vérifiez que le client est actif et possède un ID Pennylane et une agence de facturation configurée.');
        }
        if (!isUpdate) {
          const { data, error } = await supabase.from('invoices').select('id').eq('user_id', selectedClientId).ilike('period', invoicePeriod).limit(1);
          if (error) throw new Error('Impossible de vérifier si un relevé existe déjà pour cette période.');
          if (data.length) throw new Error('Un relevé existe déjà pour ce client et ce mois. Ouvrez-le depuis les relevés existants au lieu de créer un doublon.');
        }
      }
      const savedInvoice = isUpdate
        ? await updateInvoice(editingInvoiceId, selectedClientId, invoicePeriod, processedData, invoiceTotals)
        : await saveInvoice(selectedClientId, invoicePeriod, processedData, invoiceTotals);
      
      const emissionDate = parseISO(savedInvoice.created_at);
      const deadlineDate = addDays(emissionDate, 15);
      const formattedEmissionDate = format(emissionDate, 'yyyy-MM-dd');
      const formattedDeadlineDate = format(deadlineDate, 'yyyy-MM-dd');

      await sendStatementDataToMakeWebhook(
        savedInvoice.id,
        invoicePeriod,
        invoiceTotals,
        formattedEmissionDate,
        formattedDeadlineDate
      );

      // Envoi d'email pour notifier le relevé, même en mode "Sauvegarder" simple
      if (sendEmail) {
        const toastId = toast.loading("Génération du PDF du relevé…");
        const pdfFile = await generateStatementPdf(savedInvoice);
        const { path } = await uploadStatementPdf(savedInvoice.user_id, savedInvoice.id, pdfFile);
        await sendStatementByEmail(savedInvoice.id, path);
        toast.dismiss(toastId);
        toast.success("DING DONG ! Votre relevé est arrivé par email.");
      } else {
        // Mode silencieux: générer le PDF et envoyer l'email sans loader
        const pdfFile = await generateStatementPdf(savedInvoice);
        const { path } = await uploadStatementPdf(savedInvoice.user_id, savedInvoice.id, pdfFile);
        await sendStatementByEmail(savedInvoice.id, path);
        toast.success("Email de notification du relevé envoyé.");
      }
      
      toast.success(isUpdate ? "Relevé mis à jour avec succès !" : "Relevé sauvegardé avec succès !");

      resetState();

    } catch (error: any) {
      console.error("Failed to generate/update invoice:", error);
      toast.error(`Erreur lors de la ${editingInvoiceId ? 'mise à jour' : 'génération'} : ${error.message}`);
    } finally {
      publishing.current = false;
      setIsPublishing(false);
    }
  }, [cadenceEntries, selectedClientId, invoicePeriod, processedData, invoiceTotals, editingInvoiceId, resetState, transferDeductionError]);

  const loadInvoiceForEditing = useCallback((invoice: SavedInvoice) => {
    resetState();
    setEditingInvoiceId(invoice.id);
    setEditingAdminComment(invoice.admin_comment);
    setSelectedClientId(invoice.user_id);
    setInvoicePeriod(invoice.period);
    const rows: ProcessedReservation[] = invoice.invoice_data || [];
    const sources: TransferSources = invoice.totals.transferDetails?.sources ?? {};
    const enabledSources = Object.keys(sources).filter(source => source === 'stripe' || source === 'airbnb');
    const savedTransfers = enabledSources.flatMap(source => sources[source].reservations);
    setHelloKeysCollectsRent(enabledSources.length > 0);
    setPaymentSources(enabledSources);
    if (invoice.totals?.reservationSource === 'cadence') {
      setCadenceEntries(rows.filter((row): row is ProcessedReservation & { cadence: CadenceStatementMetadata } => !!row.cadence).map(restoreCadenceStatementEntry));
      const ids = new Set(savedTransfers.map(row => row.cadence?.id));
      setSelectedReservations(new Set(rows.flatMap((row, index) => row.cadence && ids.has(row.cadence.id) ? [index] : [])));
      setFileName(`Cadence · ${invoice.period}`);
    } else {
      const savedRows = savedTransfers.map(row => JSON.stringify(row));
      setSelectedReservations(new Set(rows.flatMap((row, index) => {
        const match = savedRows.indexOf(JSON.stringify(row));
        if (match === -1) return [];
        savedRows.splice(match, 1);
        return [index];
      })));
      setFileName(`Relevé existant pour ${invoice.period}`);
    }
    const recordedRate = invoice.totals.commissionRate ?? rows.find(row => row.cadence && !row.cadence.ownerStay)?.cadence?.commissionRate;
    setCommissionRate(recordedRate);
    setProcessedData(rows);
    setOwnerCleaningFee(invoice.totals.ownerCleaningFee || 0);
    setDeductInvoice(invoice.totals.transferDetails?.deductionInfo?.deducted || false);
    setDeductionSource(invoice.totals.transferDetails?.deductionInfo?.source || '');
    recalculateTotals(rows);
  }, [resetState, recalculateTotals]);

  const value = {
    file, setFile,
    processedData, setProcessedData,
    totalCA,
    totalCommission,
    totalPrixSejour,
    totalFraisMenage,
    totalTaxeDeSejour,
    totalRevenuGenere,
    totalMontantVerse,
    totalNuits,
    totalVoyageurs,
    isLoading,
    error,
    fileName, setFileName,
    selectedClientId, setSelectedClientId,
    invoicePeriod, setInvoicePeriod,
    helloKeysCollectsRent, setHelloKeysCollectsRent,
    selectedReservations, setSelectedReservations,
    paymentSources, setPaymentSources,
    deductInvoice, setDeductInvoice,
    deductionSource, setDeductionSource,
    transfersBySource, transferDeductionError,
    ownerCleaningFee, setOwnerCleaningFee,
    editingInvoiceId, editingAdminComment, invoiceTotals,
    isPublishing,
    cadenceEntries, reviewCadenceEntry,
    recalculateTotals,
    processFile,
    processFromKrossbooking,
    processFromCadence,
    resetState,
    handleGenerateInvoice,
    loadInvoiceForEditing,
  };

  return (
    <InvoiceGenerationContext.Provider value={value}>
      {children}
    </InvoiceGenerationContext.Provider>
  );
};

export const useInvoiceGeneration = () => {
  const context = useContext(InvoiceGenerationContext);
  if (context === undefined) {
    throw new Error('useInvoiceGeneration must be used within an InvoiceGenerationProvider');
  }
  return context;
};