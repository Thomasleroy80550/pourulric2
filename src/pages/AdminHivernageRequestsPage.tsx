"use client";

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '@/components/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { getAllHivernageRequests, HivernageRequest } from '@/lib/hivernage-api';
import { generateHivernageRequestPdf, openHivernageRequestPdfInNewWindow } from '@/lib/pdf-utils';
import { Snowflake, Printer, FileDown } from 'lucide-react';
import { toast } from 'sonner';
import { WINTER_SEASON, winterClosureSummary } from '@/lib/winter-season';
import WinterSeasonBanner from '@/components/WinterSeasonBanner';
import { getAllProfiles } from '@/lib/admin-api';

const AdminHivernageRequestsPage: React.FC = () => {
  const [allRequests, setRequests] = useState<(HivernageRequest & { agency: string })[]>([]);
  const [selectedAgency, setSelectedAgency] = useState('');
  const current = allRequests.filter(r => r.instructions?.season === WINTER_SEASON);
  const archived = allRequests.filter(r => r.instructions?.season !== WINTER_SEASON);
  const agencies = [...new Set(current.map(r => r.agency))].sort((a, b) => a.localeCompare(b, 'fr'));
  const agency = selectedAgency || (agencies.length ? `agency:${agencies[0]}` : 'current');
  const requests = agency === 'archive' ? archived : current.filter(r => `agency:${r.agency}` === agency);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [data, profiles] = await Promise.all([getAllHivernageRequests(), getAllProfiles()]);
        const byClient = new Map(profiles.map(p => [p.id, {
          agency: p.agency?.trim(), first_name: p.first_name ?? null, last_name: p.last_name ?? null, email: p.email ?? null,
        }]));
        setRequests(data.map(r => ({ ...r, agency: byClient.get(r.user_id)?.agency || 'Sans agence', profiles: byClient.get(r.user_id) })));
      } catch (e: any) {
        toast.error(`Erreur: ${e.message}`);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // handler pour imprimer toutes les demandes
  const handlePrintAll = async () => {
    if (!requests || requests.length === 0) {
      toast.error("Aucune demande à imprimer.");
      return;
    }
    const toastId = toast.loading("Génération du PDF de toutes les demandes…");
    try {
      const { generateAllHivernageRequestsPdf } = await import('@/lib/pdf-utils');
      await generateAllHivernageRequestsPdf(requests);
      toast.success("PDF généré avec toutes les demandes.", { id: toastId });
    } catch (e: any) {
      toast.error(e.message || "Erreur lors de la génération du PDF.", { id: toastId });
    }
  };

  return (
    <AdminLayout>
      <div className="container mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-4">
          <Snowflake className="h-7 w-7 text-primary" />
          <h1 className="text-3xl font-bold">Demandes d'hivernage</h1>
        </div>

        <WinterSeasonBanner />
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="mr-auto">Liste des demandes</CardTitle>
              <Button asChild size="sm">
                <Link to="/admin/hivernage-email">Relancer les formulaires manquants</Link>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handlePrintAll}
                disabled={loading || requests.length === 0}
              >
                <Printer className="h-4 w-4 mr-1" /> {agency === 'archive' ? 'Imprimer les archives' : 'Imprimer cette agence'}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <Tabs value={agency} onValueChange={setSelectedAgency}>
              <TabsList aria-label="Agences et archives" className="mb-3 h-auto flex-wrap">
                {!agencies.length && <TabsTrigger value="current">Hiver {WINTER_SEASON}</TabsTrigger>}
                {agencies.map(name => <TabsTrigger key={name} value={`agency:${name}`}>{name}</TabsTrigger>)}
                <TabsTrigger value="archive">Archives ({archived.length})</TabsTrigger>
              </TabsList>
              <TabsContent value={agency}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Créée le</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Logement</TableHead>
                  <TableHead>Consignes</TableHead>
                  <TableHead>Commentaires</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6}>Chargement en cours…</TableCell>
                  </TableRow>
                ) : requests.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6}>Aucune demande.</TableCell>
                  </TableRow>
                ) : (
                  requests.map((r) => {
                    const owner = `${r.profiles?.first_name ?? ''} ${r.profiles?.last_name ?? ''}`.trim() || r.profiles?.email || 'Nom non renseigné';
                    const room = r.user_rooms?.room_name ?? '—';
                    const i = r.instructions || {};
                    const summary = [
                      i.cut_water ? 'Couper eau' : null,
                      i.cut_water_heater ? 'Couper chauffe-eau' : null,
                      i.heating_frost_mode ? 'Hors-gel' : null,
                      i.empty_fridge ? 'Vider frigo' : null,
                      i.remove_linen ? 'Enlever linge' : null,
                      i.put_linen ? 'Mettre linge' : null,
                      i.close_shutters ? 'Fermer volets' : null,
                      i.no_change ? 'Ne rien modifier' : null,
                    ].filter(Boolean).join(', ') || '—';

                    return (
                      <TableRow key={r.id}>
                        <TableCell>{new Date(r.created_at).toLocaleString('fr-FR')}</TableCell>
                        <TableCell>{owner}</TableCell>
                        <TableCell>{room}</TableCell>
                        <TableCell className="min-w-[260px] max-w-[360px] whitespace-normal">
                          {i.season && <p className="mb-2 font-semibold">Hiver {i.season}</p>}
                          <p className="mb-2">{winterClosureSummary(i)}</p>
                          <p>{summary}</p>
                          {i.holiday_notice_acknowledged && <p className="mt-2 text-xs text-muted-foreground">Vacances du 3 janvier au 5 février 2027 : information prise en compte.</p>}
                        </TableCell>
                        <TableCell className="min-w-[180px] max-w-[280px] whitespace-pre-wrap break-words">{r.comments ?? '—'}</TableCell>
                        <TableCell className="space-x-2">
                          <Button variant="outline" size="sm" onClick={() => openHivernageRequestPdfInNewWindow(r)}>
                            <Printer className="h-4 w-4 mr-1" /> Imprimer
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => generateHivernageRequestPdf(r)}>
                            <FileDown className="h-4 w-4 mr-1" /> Télécharger PDF
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
              <TableCaption>Exportez ou imprimez chaque demande individuellement.</TableCaption>
            </Table>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminHivernageRequestsPage;