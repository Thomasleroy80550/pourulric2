import React, { useState, useEffect } from 'react';
import AdminLayout from '@/components/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from '@/components/ui/table';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Upload, FileText, DollarSign, Loader2, Terminal, Pencil, ChevronDown, FlaskConical, AlertTriangle, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { Skeleton } from '@/components/ui/skeleton';
import { Checkbox } from '@/components/ui/checkbox';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import EditReservationDialog from '@/components/EditReservationDialog';
import StatementPdfPreviewDialog from '@/components/StatementPdfPreviewDialog';
import CadenceStatementReviewRow from '@/components/admin/CadenceStatementReview';
import { getAllProfiles, getSavedInvoices, type StatementDocument, type UserProfile } from '@/lib/admin-api';
import { calculateStatementBalance } from '@/lib/statement-calculation';
import { useInvoiceGeneration, ProcessedReservation } from '@/contexts/InvoiceGenerationContext';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandInput, CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Link } from 'react-router-dom';
import ClientStatementNotes from '@/components/ClientStatementNotes';

const PERIOD_MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

const CURRENT_YEAR = new Date().getFullYear();
const PERIOD_YEARS = [CURRENT_YEAR + 1, CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2];

const AdminInvoiceGenerationPage: React.FC = () => {
  const {
    file, setFile,
    processedData, setProcessedData,
    totalCommission,
    totalPrixSejour,
    totalFraisMenage,
    totalTaxeDeSejour,
    totalRevenuGenere,
    totalMontantVerse,
    totalNuits,
    totalVoyageurs,
    isLoading, isPublishing,
    error,
    fileName, setFileName,
    selectedClientId, setSelectedClientId,
    invoicePeriod, setInvoicePeriod,
    helloKeysCollectsRent: legacyCollectsRent, setHelloKeysCollectsRent,
    selectedReservations, setSelectedReservations,
    paymentSources, setPaymentSources,
    deductInvoice, setDeductInvoice,
    deductionSource, setDeductionSource,
    transfersBySource,
    ownerCleaningFee, setOwnerCleaningFee,
    editingInvoiceId, editingAdminComment, invoiceTotals, cadenceEntries, reviewCadenceEntry,
    recalculateTotals,
    processFile,
    processFromKrossbooking, processFromCadence, resetState,
    handleGenerateInvoice,
  } = useInvoiceGeneration();

  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [lastStatementByClient, setLastStatementByClient] = useState<Record<string, string>>({});
  const [pdfPreview, setPdfPreview] = useState<{ statement: StatementDocument; pendingCount: number } | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingReservation, setEditingReservation] = useState<{ data: ProcessedReservation; index: number } | null>(null);
  const [open, setOpen] = useState(false); // State for combobox open/close

  useEffect(() => {
    const fetchProfiles = async () => {
      setLoadingProfiles(true);
      try {
        const fetchedProfiles = await getAllProfiles();
        setProfiles(fetchedProfiles);
      } catch (err: any) {
        toast.error(err.message);
      } finally {
        setLoadingProfiles(false);
      }
    };
    fetchProfiles();
  }, []);

  // Récupère la dernière période de relevé générée par client (pour éviter les doublons)
  useEffect(() => {
    const fetchLastStatements = async () => {
      try {
        const invoices = await getSavedInvoices(); // triés par created_at décroissant
        const map: Record<string, string> = {};
        invoices.forEach((invoice) => {
          // La première occurrence par client correspond au relevé le plus récent
          if (invoice.user_id && !map[invoice.user_id]) {
            map[invoice.user_id] = invoice.period;
          }
        });
        setLastStatementByClient(map);
      } catch (err: any) {
        console.error('Erreur lors du chargement des derniers relevés:', err);
      }
    };
    fetchLastStatements();
  }, []);

  const activeProfiles = profiles.filter((p) => !p.is_contract_terminated);
  const selectedProfile = profiles.find((profile) => profile.id === selectedClientId);
  const hasPennylaneId = !!selectedProfile?.pennylane_customer_id?.trim();
  const isFormerClient = !!selectedProfile?.is_contract_terminated;
  const shouldBlockInvoiceCreation = !!selectedClientId && (!hasPennylaneId || isFormerClient);
  const busy = isLoading || isPublishing;
  const helloKeysCollectsRent = !cadenceEntries && legacyCollectsRent;
  const detailColumns = cadenceEntries ? 13 : helloKeysCollectsRent ? 15 : 14;
  const cadenceReady = !!cadenceEntries?.length && cadenceEntries.length === processedData.length;
  const cadenceBillingConfigured = [1, 2].includes(selectedProfile?.krossbooking_property_id ?? 0);
  const legacyImportDisabled = !selectedClientId || !invoicePeriod || shouldBlockInvoiceCreation || busy || !!cadenceEntries;

  const openPdfPreview = () => {
    if (!cadenceEntries?.length || !selectedProfile) return;
    setPdfPreview({
      pendingCount: cadenceEntries.length - processedData.length,
      statement: {
        period: invoicePeriod,
        profiles: { first_name: selectedProfile.first_name, last_name: selectedProfile.last_name },
        totals: invoiceTotals,
        invoice_data: processedData,
        admin_comment: editingAdminComment,
      },
    });
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (shouldBlockInvoiceCreation) {
      toast.error("Impossible d'importer un relevé tant que l'ID Pennylane du client n'est pas renseigné.");
      return;
    }

    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      const selectedProfile = profiles.find(p => p.id === selectedClientId);
      const commissionRate = selectedProfile?.commission_rate || 0.26;
      if (!selectedProfile?.commission_rate) {
        toast.warning(`Taux de commission non trouvé pour le client, utilisation de la valeur par défaut de 26%.`);
      }
      setFile(selectedFile);
      setFileName(selectedFile.name);
      processFile(selectedFile, commissionRate);
    }
  };

  const handleGenerateInvoiceAction = async (sendEmail: boolean) => {
    if (shouldBlockInvoiceCreation) {
      toast.error("Création du relevé bloquée : ce client n'a pas d'ID Pennylane.");
      return;
    }

    await handleGenerateInvoice(sendEmail);
  };

  const handleGenerateFromKrossbooking = async () => {
    if (shouldBlockInvoiceCreation) {
      toast.error("Génération bloquée : ce client n'a pas d'ID Pennylane.");
      return;
    }
    if (!selectedClientId || !invoicePeriod) {
      toast.error("Sélectionnez d'abord un client et une période.");
      return;
    }
    const profile = profiles.find(p => p.id === selectedClientId);
    const commissionRate = profile?.commission_rate || 0.26;
    if (!profile?.commission_rate) {
      toast.warning("Taux de commission non trouvé pour le client, utilisation de la valeur par défaut de 26%.");
    }
    await processFromKrossbooking(selectedClientId, commissionRate, invoicePeriod);
  };

  const handlePrepareFromCadence = async () => {
    if (!selectedProfile || !invoicePeriod || editingInvoiceId || busy) return;
    const rate = selectedProfile.commission_rate;
    if (rate == null || !Number.isFinite(rate) || rate < 0 || rate > 1) {
      toast.error('Renseignez un taux de commission Hello Keys valide dans la fiche client avant de préparer le relevé Cadence.');
      return;
    }
    await processFromCadence(selectedClientId, rate, invoicePeriod);
  };

  const handleEditClick = (reservation: ProcessedReservation, index: number) => {
    setEditingReservation({ data: reservation, index });
    setIsEditDialogOpen(true);
  };

  const handleUpdateReservation = (updatedData: Pick<ProcessedReservation, 'portail' | 'voyageur' | 'prixSejour' | 'fraisMenage' | 'taxeDeSejour'>, index: number) => {
    const newData = [...processedData];
    const originalReservation = newData[index];

    if (originalReservation) {
      const selectedProfile = profiles.find(p => p.id === selectedClientId);
      const commissionRate = selectedProfile?.commission_rate || 0.26;

      const montantVerse = updatedData.prixSejour + updatedData.fraisMenage + updatedData.taxeDeSejour - originalReservation.originalCommissionPlateforme - originalReservation.originalFraisPaiement;
      const revenuGenere = montantVerse - updatedData.fraisMenage - updatedData.taxeDeSejour;
      const commissionHelloKeys = revenuGenere * commissionRate;

      newData[index] = {
        ...originalReservation,
        ...updatedData,
        revenuGenere,
        commissionHelloKeys,
        montantVerse,
      };

      setProcessedData(newData);
      recalculateTotals(newData);
      setIsEditDialogOpen(false);
      toast.success("Réservation mise à jour avec succès !");
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const allIndices = new Set(processedData.map((_, index) => index));
      setSelectedReservations(allIndices);
    } else {
      setSelectedReservations(new Set());
    }
  };

  const totalFacture = totalCommission + totalFraisMenage + ownerCleaningFee; // Updated calculation for display
  const factureHT = totalFacture / 1.2;
  const tva = totalFacture - factureHT;
  const totalFraisOTA = processedData.reduce((sum, row) => sum + (row.originalCommissionPlateforme || 0), 0);
  const totalFraisPaiement = processedData.reduce((sum, row) => sum + (row.originalFraisPaiement || 0), 0);

  const isBookingWithZeroPaymentFee = (row: ProcessedReservation) =>
    !row.cadence && row.portail.toLowerCase().includes('booking') && (row.originalFraisPaiement || 0) === 0;
  const bookingZeroFeeCount = processedData.filter(isBookingWithZeroPaymentFee).length;
  const { netToPay } = calculateStatementBalance({
    montantVerse: totalMontantVerse, taxeDeSejour: totalTaxeDeSejour, fraisMenage: totalFraisMenage,
    commissionHelloKeys: totalCommission, ownerCleaningFee,
  });

  return (
    <AdminLayout>
      <div className="container mx-auto py-6">
        <h1 className="text-3xl font-bold mb-6">Générer un relevé</h1>

        {error && <Alert variant="destructive" className="mb-4"><Terminal className="h-4 w-4" /><AlertTitle>Erreur</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-6">
            <Card className="shadow-md">
              <CardHeader><CardTitle>1. Client & Période</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {loadingProfiles ? <Skeleton className="h-24 w-full" /> : (
                  <>
                    <div>
                      <Label htmlFor="client-select">Sélectionner un client</Label>
                      <Popover open={open} onOpenChange={setOpen}>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            role="combobox"
                            aria-expanded={open}
                            disabled={busy || !!cadenceEntries}
                            className="w-full justify-between"
                          >
                            {selectedClientId
                              ? profiles.find((profile) => profile.id === selectedClientId)?.first_name + " " + profiles.find((profile) => profile.id === selectedClientId)?.last_name
                              : "Choisir un client..."}
                            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                          <Command>
                            <CommandInput placeholder="Rechercher un client..." />
                            <CommandList>
                              <CommandEmpty>Aucun client trouvé.</CommandEmpty>
                              <CommandGroup>
                                {activeProfiles.map((profile) => (
                                  <CommandItem
                                    key={profile.id}
                                    value={`${profile.first_name} ${profile.last_name}`} // Value for search
                                    onSelect={() => {
                                      setSelectedClientId(profile.id === selectedClientId ? "" : profile.id);
                                      setOpen(false);
                                    }}
                                  >
                                    <div className="flex flex-col">
                                      <span>{profile.first_name} {profile.last_name}</span>
                                      {lastStatementByClient[profile.id] ? (
                                        <span className="text-xs text-muted-foreground">
                                          Dernier relevé : {lastStatementByClient[profile.id]}
                                        </span>
                                      ) : (
                                        <span className="text-xs text-amber-600">Aucun relevé</span>
                                      )}
                                    </div>
                                    <Check
                                      className={cn(
                                        "ml-auto h-4 w-4",
                                        profile.id === selectedClientId ? "opacity-100" : "opacity-0"
                                      )}
                                    />
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      {selectedClientId && (
                        lastStatementByClient[selectedClientId] ? (
                          <p className="text-xs text-muted-foreground mt-1">
                            Dernier relevé pour ce client : <span className="font-medium">{lastStatementByClient[selectedClientId]}</span>
                          </p>
                        ) : (
                          <p className="text-xs text-amber-600 mt-1">Aucun relevé encore généré pour ce client.</p>
                        )
                      )}
                    </div>
                    {selectedClientId && (
                      <ClientStatementNotes key={selectedClientId} clientId={selectedClientId} />
                    )}
                    <div>
                      <Label>Période de facturation</Label>
                      {(() => {
                        const [periodMonth, periodYear] = invoicePeriod.split(' ');
                        return (
                          <div className="grid grid-cols-2 gap-2">
                            <Select
                              value={PERIOD_MONTHS.includes(periodMonth) ? periodMonth : ''}
                              onValueChange={(month) => setInvoicePeriod(`${month} ${periodYear || CURRENT_YEAR}`)}
                              disabled={busy || !!cadenceEntries}
                            >
                              <SelectTrigger><SelectValue placeholder="Mois" /></SelectTrigger>
                              <SelectContent>
                                {PERIOD_MONTHS.map((month) => (
                                  <SelectItem key={month} value={month}>{month}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Select
                              value={periodYear || ''}
                              onValueChange={(year) => setInvoicePeriod(`${periodMonth || PERIOD_MONTHS[0]} ${year}`)}
                              disabled={busy || !!cadenceEntries}
                            >
                              <SelectTrigger><SelectValue placeholder="Année" /></SelectTrigger>
                              <SelectContent>
                                {PERIOD_YEARS.map((year) => (
                                  <SelectItem key={year} value={String(year)}>{year}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        );
                      })()}
                    </div>
                    {isFormerClient && (
                      <Alert variant="destructive">
                        <Terminal className="h-4 w-4" />
                        <AlertTitle>Client sorti</AlertTitle>
                        <AlertDescription>
                          Ce client a été sorti définitivement. L'émission de facture est impossible.
                        </AlertDescription>
                      </Alert>
                    )}
                    {!isFormerClient && shouldBlockInvoiceCreation && (
                      <Alert variant="destructive">
                        <Terminal className="h-4 w-4" />
                        <AlertTitle>Création bloquée</AlertTitle>
                        <AlertDescription className="space-y-2">
                          <p>Impossible de créer un relevé pour ce client tant que son ID Pennylane n'est pas renseigné.</p>
                          <Button asChild size="sm" variant="outline">
                            <Link to="/admin/pennylane-missing">Compléter l'ID Pennylane</Link>
                          </Button>
                        </AlertDescription>
                      </Alert>
                    )}
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="shadow-md">
              <CardHeader><CardTitle>2. Charger les réservations</CardTitle></CardHeader>
              <CardContent>
                <div className="mb-4 space-y-2 rounded-lg border p-3">
                  <p className="text-sm font-semibold">Cadence</p>
                  <p className="text-xs text-muted-foreground">Charge les départs du mois pour les logements Cadence attribués. La préparation ne publie pas le relevé.</p>
                  {cadenceEntries ? (
                    <>
                      <p className="text-sm">{fileName}</p>
                      {!editingInvoiceId && <p className="text-xs text-muted-foreground">Préparation non enregistrée. L’actualisation de la page efface les saisies de vérification.</p>}
                      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={resetState}>{editingInvoiceId ? 'Quitter la modification' : 'Effacer la préparation'}</Button>
                    </>
                  ) : (
                    <Button type="button" className="w-full" disabled={!selectedProfile || !invoicePeriod || busy || !!editingInvoiceId} onClick={handlePrepareFromCadence}>
                      {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Préparer depuis Cadence
                    </Button>
                  )}
                </div>
                {!cadenceEntries && <>
                <Label htmlFor="file-upload" className={`cursor-pointer flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg ${legacyImportDisabled ? 'bg-gray-100 cursor-not-allowed' : 'hover:bg-gray-50 dark:hover:bg-gray-800'}`}>
                  <Upload className="h-8 w-8 text-gray-500 mb-2" /><span className="text-sm text-gray-500">{!selectedClientId || !invoicePeriod ? 'Sélectionnez d\'abord un client et une période' : shouldBlockInvoiceCreation ? "Ce client n'a pas d'ID Pennylane" : 'Importer un fichier Excel Krossbooking'}</span>
                </Label>
                <Input id="file-upload" type="file" className="hidden" onChange={handleFileChange} accept=".xlsx, .xls" disabled={legacyImportDisabled} />
                {fileName && <p className="text-sm text-center text-gray-600 dark:text-gray-400 mt-2">Source : {fileName}</p>}

                {/* Mode Alpha : génération sans fichier Excel */}
                <div className="relative my-4">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-2 text-gray-500">ou</span>
                  </div>
                </div>

                <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="h-4 w-4 text-amber-600" />
                    <span className="text-sm font-semibold text-amber-800 dark:text-amber-300">Génération sans Excel</span>
                    <span className="ml-auto inline-flex items-center rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Alpha</span>
                  </div>
                  <p className="text-xs text-amber-700 dark:text-amber-400">
                    Récupère automatiquement les réservations du client depuis Krossbooking pour la période. Vérifiez et ajustez les montants avant de sauvegarder.
                  </p>
                  <Button
                    variant="outline"
                    className="w-full border-amber-400 text-amber-800 hover:bg-amber-100 dark:text-amber-300"
                    onClick={handleGenerateFromKrossbooking}
                    disabled={legacyImportDisabled}
                  >
                    <FlaskConical className="h-4 w-4 mr-2" />
                    Générer depuis Krossbooking
                  </Button>
                </div>
                </>}
              </CardContent>
            </Card>

            <Card className="shadow-md">
              <CardHeader><CardTitle>3. Résumé & Facturation</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {isLoading ? <div className="flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div> : (
                  <>
                    <div className="text-sm space-y-1">
                      <p>Total Commission (TTC): <span className="font-bold">{totalCommission.toFixed(2)}€</span></p>
                      <p>Total Frais de Ménage (TTC): <span className="font-bold">{totalFraisMenage.toFixed(2)}€</span></p>
                      <div className="space-y-2">
                        <Label htmlFor="owner-cleaning-fee">Frais de ménage propriétaire (TTC)</Label>
                        <Input
                          id="owner-cleaning-fee"
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={ownerCleaningFee === 0 ? '' : ownerCleaningFee}
                          disabled={busy}
                          onChange={(e) => setOwnerCleaningFee(parseFloat(e.target.value) || 0)}
                        />
                      </div>
                      <p>Facture HT: <span className="font-bold">{factureHT.toFixed(2)}€</span></p>
                      <p>TVA (20%): <span className="font-bold">{tva.toFixed(2)}€</span></p>
                    </div>
                    <div className="text-center border-t pt-4">
                      <p className="text-sm text-gray-500">{cadenceEntries && !cadenceReady ? 'Facture TTC — lignes complètes uniquement' : 'Total Facture TTC'}</p>
                      <p className="text-4xl font-bold text-green-600">{totalFacture.toFixed(2)}€</p>
                      {cadenceReady && <p className="mt-2 text-sm">Solde propriétaire : <strong>{netToPay.toFixed(2)} €</strong></p>}
                    </div>
                    {cadenceEntries ? (
                      <div className="space-y-3 border-t pt-4">
                        {cadenceEntries.length > processedData.length && <p className="text-sm text-muted-foreground">L’aperçu affiche les lignes complètes. Complétez les autres pour télécharger ou émettre le relevé.</p>}
                        {!cadenceBillingConfigured && <p className="text-sm text-muted-foreground">L’émission nécessite une agence de facturation configurée (Le Crotoy ou Berck).</p>}
                        <Button type="button" variant="outline" className="w-full" onClick={openPdfPreview} disabled={busy || !cadenceEntries.length || !selectedProfile}>
                          <Eye className="mr-2 h-4 w-4" /> Aperçu PDF{!cadenceReady && cadenceEntries.length > 0 ? ' partiel' : ''}
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button className="w-full" disabled={busy || !cadenceReady || shouldBlockInvoiceCreation || !cadenceBillingConfigured}>
                              {isPublishing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                              {editingInvoiceId ? 'Publier la mise à jour' : 'Émettre le relevé'}
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>{editingInvoiceId ? 'Confirmer la mise à jour ?' : 'Émettre le relevé Cadence ?'}</AlertDialogTitle>
                              <AlertDialogDescription>
                                Le relevé de {invoicePeriod} pour {selectedProfile?.first_name} {selectedProfile?.last_name} sera publié, envoyé au propriétaire par e-mail et transmis à Pennylane. Aucun virement ne sera préparé ou déclenché automatiquement.
                                {processedData.some(row => row.cadence?.calculatedReceipt) && ' Les montants « Calculé » suivent la formule du relevé et ne sont pas des encaissements confirmés.'}
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Revenir au brouillon</AlertDialogCancel>
                              <AlertDialogAction onClick={() => void handleGenerateInvoiceAction(true)}>Confirmer et envoyer</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    ) : <>
                    <div className="space-y-4 border-t pt-4">
                      <div className="flex items-center space-x-2"><Checkbox id="collectsRent" checked={helloKeysCollectsRent} onCheckedChange={(checked) => setHelloKeysCollectsRent(!!checked)} /><Label htmlFor="collectsRent">Hello Keys perçoit les loyers ?</Label></div>
                      {helloKeysCollectsRent && (
                        <>
                          <div className="space-y-2"><Label>Sources de paiement</Label><ToggleGroup type="multiple" value={paymentSources} onValueChange={setPaymentSources}><ToggleGroupItem value="stripe">Stripe</ToggleGroupItem><ToggleGroupItem value="airbnb">Airbnb</ToggleGroupItem></ToggleGroup></div>
                          <div className="flex items-center space-x-2"><Checkbox id="deductInvoice" checked={deductInvoice} onCheckedChange={(checked) => setDeductInvoice(!!checked)} /><Label htmlFor="deductInvoice">Déduire la facture des loyers ?</Label></div>
                          {deductInvoice && (
                            <div className="space-y-2"><Label>Déduire sur</Label><Select value={deductionSource} onValueChange={setDeductionSource}><SelectTrigger><SelectValue placeholder="Choisir une source" /></SelectTrigger><SelectContent>{paymentSources.map(source => <SelectItem key={source} value={source}>{source.charAt(0).toUpperCase() + source.slice(1)}</SelectItem>)}</SelectContent></Select></div>
                          )}
                        </>
                      )}
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button className="w-full" disabled={busy || processedData.length === 0 || shouldBlockInvoiceCreation}>
                          <FileText className="h-4 w-4 mr-2" />
                          Actions
                          <ChevronDown className="h-4 w-4 ml-2" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="w-full">
                        <DropdownMenuItem onClick={() => handleGenerateInvoiceAction(false)} disabled={shouldBlockInvoiceCreation}>
                          Sauvegarder le Relevé
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleGenerateInvoiceAction(true)} disabled={shouldBlockInvoiceCreation}>
                          Sauvegarder et Envoyer par Email
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    </>}
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="min-w-0 space-y-6 lg:col-span-2">
            <Card className="shadow-md">
              <CardHeader>
                <CardTitle>4. Relevé Détaillé</CardTitle>
                <CardDescription>
                  {cadenceEntries ? `${cadenceEntries.length} séjour(s) chargé(s) · ${processedData.length} ligne(s) complète(s). Le relevé se calcule automatiquement pour les lignes complètes. Intervenez seulement si un montant manque ou doit être corrigé.` : 'Vérifiez les réservations et les commissions calculées.'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {cadenceEntries && cadenceEntries.length > processedData.length && (
                  <Alert className="mb-4 border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100 [&>svg]:text-amber-600 dark:[&>svg]:text-amber-400">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Montants à compléter sur {cadenceEntries.length - processedData.length} séjour(s)</AlertTitle>
                    <AlertDescription>
                      Le détail des montants manquants ou non confirmés est indiqué sur chaque ligne. Complétez-les d’après vos décomptes : un montant inconnu n’est pas un zéro. L’aperçu partiel et les sous-totaux n’incluent que les séjours complets.
                    </AlertDescription>
                  </Alert>
                )}
                {bookingZeroFeeCount > 0 && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Frais de paiement manquants</AlertTitle>
                    <AlertDescription>
                      {bookingZeroFeeCount} réservation(s) Booking avec des frais de paiement à 0€. C'est probablement une erreur : vérifiez les lignes en rouge avant de générer le relevé.
                    </AlertDescription>
                  </Alert>
                )}
                <div className="overflow-x-auto h-[600px]">
                  <Table className="w-full text-xs [&_th]:px-2 [&_th]:py-2 [&_th]:h-auto [&_td]:px-2 [&_td]:py-1.5">
                    <TableHeader>
                      <TableRow>
                        {helloKeysCollectsRent && <TableHead><Checkbox onCheckedChange={(checked) => handleSelectAll(!!checked)} /></TableHead>}
                        <TableHead>Portail</TableHead>
                        <TableHead>Voyageur</TableHead>
                        <TableHead>Arrivée</TableHead>
                        <TableHead>Nuits</TableHead>
                        <TableHead>{cadenceEntries ? 'Voyageurs' : 'Voy.'}</TableHead>
                        <TableHead>Prix</TableHead>
                        <TableHead>Ménage</TableHead>
                        <TableHead>Taxe</TableHead>
                        <TableHead>Revenu</TableHead>
                        <TableHead>Versé</TableHead>
                        <TableHead>Frais OTA</TableHead>
                        <TableHead>Frais paiement</TableHead>
                        <TableHead>Commission</TableHead>
                        {!cadenceEntries && <TableHead className="text-right">Actions</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isLoading ? Array.from({ length: 5 }).map((_, i) => <TableRow key={i}><TableCell colSpan={detailColumns}><Skeleton className="h-8 w-full" /></TableCell></TableRow>) : cadenceEntries?.length ? cadenceEntries.map(entry => (
                        <CadenceStatementReviewRow key={entry.metadata.id} entry={entry} disabled={busy} onReview={reviewCadenceEntry} />
                      )) : !cadenceEntries && processedData.length > 0 ? processedData.map((row, index) => (
                        <TableRow key={index} className={cn(isBookingWithZeroPaymentFee(row) && "bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/60")}>
                          {helloKeysCollectsRent && <TableCell><Checkbox checked={selectedReservations.has(index)} onCheckedChange={(checked) => { const newSet = new Set(selectedReservations); if (checked) newSet.add(index); else newSet.delete(index); setSelectedReservations(newSet); }} /></TableCell>}
                          <TableCell>{row.portail}</TableCell>
                          <TableCell>{row.voyageur}</TableCell>
                          <TableCell>{row.arrivee}</TableCell>
                          <TableCell>{row.nuits}</TableCell>
                          <TableCell>{row.voyageurs}</TableCell>
                          <TableCell>{row.prixSejour.toFixed(2)}€</TableCell>
                          <TableCell>{row.fraisMenage.toFixed(2)}€</TableCell>
                          <TableCell>{row.taxeDeSejour.toFixed(2)}€</TableCell>
                          <TableCell>{row.revenuGenere.toFixed(2)}€</TableCell>
                          <TableCell>{row.montantVerse.toFixed(2)}€</TableCell>
                          <TableCell>{row.originalCommissionPlateforme.toFixed(2)}€</TableCell>
                          <TableCell className={cn(isBookingWithZeroPaymentFee(row) && "text-red-600 font-bold")}>{row.originalFraisPaiement.toFixed(2)}€</TableCell>
                          <TableCell>{row.commissionHelloKeys.toFixed(2)}€</TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="icon" disabled={busy} onClick={() => handleEditClick(row, index)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      )) : (
                        <TableRow>
                          <TableCell colSpan={detailColumns} className="py-8 text-center text-muted-foreground">
                            {error ? 'Le chargement a échoué. Consultez le message d’erreur ci-dessus.'
                              : cadenceEntries ? 'Aucun séjour confirmé avec un départ durant ce mois pour les logements Cadence attribués.'
                              : 'Sélectionnez un client et un mois, puis cliquez sur « Préparer depuis Cadence » ou choisissez une autre source.'}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                    {(!cadenceEntries || processedData.length > 0) && <TableFooter>
                      <TableRow className="font-bold">
                        <TableCell colSpan={helloKeysCollectsRent ? 4 : 3}>{cadenceEntries && !cadenceReady ? 'Sous-totaux des lignes complètes' : 'Totaux'}</TableCell>
                        <TableCell>{totalNuits}</TableCell>
                        <TableCell>{cadenceEntries ? `${totalVoyageurs} renseignés` : totalVoyageurs}</TableCell>
                        <TableCell>{totalPrixSejour.toFixed(2)}€</TableCell>
                        <TableCell>{totalFraisMenage.toFixed(2)}€</TableCell>
                        <TableCell>{totalTaxeDeSejour.toFixed(2)}€</TableCell>
                        <TableCell>{totalRevenuGenere.toFixed(2)}€</TableCell>
                        <TableCell>{totalMontantVerse.toFixed(2)}€</TableCell>
                        <TableCell>{totalFraisOTA.toFixed(2)}€</TableCell>
                        <TableCell>{totalFraisPaiement.toFixed(2)}€</TableCell>
                        <TableCell>{totalCommission.toFixed(2)}€</TableCell>
                        {!cadenceEntries && <TableCell />}
                      </TableRow>
                    </TableFooter>}
                  </Table>
                </div>
              </CardContent>
            </Card>

            {helloKeysCollectsRent && selectedReservations.size > 0 && (
              <Card className="shadow-md">
                <CardHeader><CardTitle>5. Virements à effectuer</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  {Object.entries(transfersBySource).map(([source, data]) => data.reservations.length > 0 && (
                    <div key={source}>
                      <h3 className="font-semibold mb-2">Depuis {source.charAt(0).toUpperCase() + source.slice(1)}</h3>
                      <Table>
                        <TableHeader><TableRow><TableHead>Voyageur</TableHead><TableHead className="text-right">Montant à virer</TableHead></TableRow></TableHeader>
                        <TableBody>{data.reservations.map((r, i) => <TableRow key={i}><TableCell>{r.voyageur}</TableCell><TableCell className="text-right">{r.montantVerse.toFixed(2)}€</TableCell></TableRow>)}</TableBody>
                        <TableFooter><TableRow className="font-bold"><TableCell>Total à virer ({deductInvoice && deductionSource === source ? "facture déduite" : ""})</TableCell><TableCell className="text-right">{data.total.toFixed(2)}€</TableCell></TableRow></TableFooter>
                      </Table>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
      {pdfPreview && <StatementPdfPreviewDialog {...pdfPreview} onClose={() => setPdfPreview(null)} draft />}
      <EditReservationDialog
        isOpen={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        reservationData={editingReservation?.data || null}
        onSave={(updatedData) => {
          if (editingReservation) {
            handleUpdateReservation(updatedData, editingReservation.index);
          }
        }}
      />
    </AdminLayout>
  );
};

export default AdminInvoiceGenerationPage;