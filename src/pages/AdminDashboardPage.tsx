import React, { useState, useEffect } from 'react';
import AdminLayout from '@/components/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Users, BedDouble, DollarSign, UserPlus, Wrench, AlertTriangle, Lightbulb, FileCheck, MailWarning, FilePlus, Settings, Puzzle, Mail, FileText, Thermometer, Package } from 'lucide-react';

import { getAdminReportsByStatus, TechnicalReport } from '@/lib/technical-reports-api';
import { getAdminReservationReports, ReservationReport } from '@/lib/reports-api';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useSession } from '@/components/SessionContextProvider';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { getAllProfiles, getAllUserRooms, getSavedInvoices, getAccountantRequests, getAllIdeas, AccountantRequest, AdminIdea, SavedInvoice, getLatestProspects, Prospect, updateProspectStatus, convertProspectToClient } from '@/lib/admin-api';
import { UserProfile } from '@/lib/profile-api';
import { AdminUserRoom } from '@/lib/admin-api';
import StatCard from '@/components/admin/StatCard';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { getAllModuleActivationRequests, ModuleActivationRequest } from '@/lib/module-activation-api';
import { toast } from "sonner";
import NewsFeed from '@/components/admin/NewsFeed';
import AdminCadenceReservationSample from '@/components/admin/AdminCadenceReservationSample';
import ReviewsEmbedPanel from '@/components/reviews/ReviewsEmbedPanel';
import { supabase } from "@/integrations/supabase/client";

const AdminDashboardPage: React.FC = () => {
  const { profile } = useSession();
  const [stats, setStats] = useState({
    totalUsers: 0,
    newUsersLast30Days: 0,
    totalRooms: 0,
    totalRevenue: 0,
  });
  const [userGrowthData, setUserGrowthData] = useState<any[]>([]);
  const [pendingTechReports, setPendingTechReports] = useState<TechnicalReport[]>([]);
  const [reservationReports, setReservationReports] = useState<ReservationReport[]>([]);
  const [accountantRequests, setAccountantRequests] = useState<AccountantRequest[]>([]);
  const [pendingIdeas, setPendingIdeas] = useState<AdminIdea[]>([]);
  const [pendingModuleRequests, setPendingModuleRequests] = useState<ModuleActivationRequest[]>([]);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tempAlertsCount, setTempAlertsCount] = useState<number>(0);
  const [tempAlerts, setTempAlerts] = useState<Array<{ room_name: string; measured: number; threshold: number }>>([]);

  useEffect(() => {
    const fetchTempAlerts = async () => {
      const { data, error } = await supabase.functions.invoke("temperature-alerts", { body: {} });
      if (error) {
        // silencieux: pas d'alerte si indisponible
        return;
      }
      const count = Number(data?.count || 0);
      setTempAlertsCount(count);
      const rows = Array.isArray(data?.alerts) ? data.alerts : [];
      setTempAlerts(rows.map((r: any) => ({ room_name: r.room_name, measured: r.measured, threshold: r.threshold })));
    };
    fetchTempAlerts();
  }, []);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const techStatuses: TechnicalReport['status'][] = ['pending_owner_action', 'admin_will_manage'];
        const [
          profilesData,
          roomsData,
          invoicesData,
          techReportsData,
          reservationReportsData,
          accountantRequestsData,
          ideasData,
          moduleRequestsData,
          prospectsData,
        ] = await Promise.all([
          getAllProfiles(),
          getAllUserRooms(),
          getSavedInvoices(),
          getAdminReportsByStatus(techStatuses, false),
          getAdminReservationReports(),
          getAccountantRequests(),
          getAllIdeas(),
          getAllModuleActivationRequests(),
          getLatestProspects(10),
        ]);

        // Calculate stats
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        const newUsersLast30Days = profilesData.filter(p => p.created_at && new Date(p.created_at) > thirtyDaysAgo).length;
        const totalRevenue = invoicesData.reduce((acc, inv) => acc + (inv.totals?.total_ht || 0), 0);
        setStats({
          totalUsers: profilesData.length,
          newUsersLast30Days,
          totalRooms: roomsData.length,
          totalRevenue,
        });

        // Process data for user growth chart
        const userGrowth = profilesData.reduce((acc: { [key: string]: number }, profile) => {
          if (profile.created_at) {
            const month = format(new Date(profile.created_at), 'yyyy-MM');
            acc[month] = (acc[month] || 0) + 1;
          }
          return acc;
        }, {});
        const sortedUserGrowth = Object.entries(userGrowth)
          .map(([month, count]) => ({ month: format(new Date(month), 'MMM yy', { locale: fr }), Nouveaux: count }))
          .sort((a, b) => a.month.localeCompare(b.month))
          .slice(-12); // Get last 12 months
        setUserGrowthData(sortedUserGrowth);

        setPendingTechReports(techReportsData);
        setReservationReports(reservationReportsData);
        setAccountantRequests(accountantRequestsData.filter(r => r.status === 'pending'));
        setPendingIdeas(ideasData.filter(i => i.status === 'new'));
        setPendingModuleRequests(moduleRequestsData.filter(r => r.status === 'pending'));
        setProspects(prospectsData);

      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  const renderTechReports = () => (
    <Table>
      <TableHeader><TableRow><TableHead>Titre</TableHead><TableHead>Propriétaire</TableHead><TableHead>Date</TableHead><TableHead></TableHead></TableRow></TableHeader>
      <TableBody>
        {pendingTechReports.map(report => (
          <TableRow key={report.id}>
            <TableCell className="font-medium">{report.title}</TableCell>
            <TableCell>{report.profiles?.first_name} {report.profiles?.last_name}</TableCell>
            <TableCell>{format(new Date(report.created_at), 'dd/MM/yyyy', { locale: fr })}</TableCell>
            <TableCell className="text-right"><Button asChild variant="outline" size="sm"><Link to={`/admin/technical-reports/${report.id}`}>Voir</Link></Button></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  const renderReservationReports = () => (
    <Table>
      <TableHeader><TableRow><TableHead>Problème</TableHead><TableHead>N° Réservation</TableHead><TableHead>Propriétaire</TableHead><TableHead>Date</TableHead><TableHead></TableHead></TableRow></TableHeader>
      <TableBody>
        {reservationReports.map(report => (
          <TableRow key={report.id}>
            <TableCell className="font-medium">{report.problem_type}</TableCell>
            <TableCell>{report.reservation_id}</TableCell>
            <TableCell>{report.profiles?.first_name} {report.profiles?.last_name}</TableCell>
            <TableCell>{format(new Date(report.created_at), 'dd/MM/yyyy', { locale: fr })}</TableCell>
            <TableCell className="text-right"><Button asChild variant="outline" size="sm"><Link to={`/admin/reservation-reports/${report.id}`}>Voir</Link></Button></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  const renderAccountantRequests = () => (
    <Table>
      <TableHeader><TableRow><TableHead>Demandeur</TableHead><TableHead>Email Comptable</TableHead><TableHead>Date</TableHead><TableHead></TableHead></TableRow></TableHeader>
      <TableBody>
        {accountantRequests.map(req => (
          <TableRow key={req.id}>
            <TableCell>{req.profiles?.first_name} {req.profiles?.last_name}</TableCell>
            <TableCell>{req.accountant_email}</TableCell>
            <TableCell>{format(new Date(req.created_at), 'dd/MM/yyyy', { locale: fr })}</TableCell>
            <TableCell className="text-right"><Button asChild variant="outline" size="sm"><Link to="/admin/users">Gérer</Link></Button></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  const renderIdeas = () => (
    <Table>
      <TableHeader><TableRow><TableHead>Titre</TableHead><TableHead>Auteur</TableHead><TableHead>Date</TableHead><TableHead></TableHead></TableRow></TableHeader>
      <TableBody>
        {pendingIdeas.map(idea => (
          <TableRow key={idea.id}>
            <TableCell className="font-medium">{idea.title}</TableCell>
            <TableCell>{idea.profiles?.first_name} {idea.profiles?.last_name}</TableCell>
            <TableCell>{format(new Date(idea.created_at), 'dd/MM/yyyy', { locale: fr })}</TableCell>
            <TableCell className="text-right"><Button asChild variant="outline" size="sm"><Link to="/admin/ideas">Voir</Link></Button></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  const renderModuleRequests = () => (
    <Table>
      <TableHeader><TableRow><TableHead>Utilisateur</TableHead><TableHead>Module</TableHead><TableHead>Date</TableHead><TableHead></TableHead></TableRow></TableHeader>
      <TableBody>
        {pendingModuleRequests.map(req => (
          <TableRow key={req.id}>
            <TableCell>{req.profiles ? `${req.profiles.first_name} ${req.profiles.last_name}` : 'Utilisateur inconnu'}</TableCell>
            <TableCell>{req.module_name}</TableCell>
            <TableCell>{format(new Date(req.created_at), 'dd/MM/yyyy', { locale: fr })}</TableCell>
            <TableCell className="text-right"><Button asChild variant="outline" size="sm"><Link to="/admin/module-requests">Gérer</Link></Button></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  const renderProspects = () => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nom</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Téléphone</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Statut</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {prospects.map(p => (
          <TableRow key={p.id}>
            <TableCell className="font-medium">{[p.first_name, p.last_name].filter(Boolean).join(' ') || '—'}</TableCell>
            <TableCell>{p.email}</TableCell>
            <TableCell>{p.phone || '—'}</TableCell>
            <TableCell>{format(new Date(p.created_at), 'dd/MM/yyyy', { locale: fr })}</TableCell>
            <TableCell>
              <span className="text-xs rounded bg-muted px-2 py-1">
                {p.status || 'new'}
              </span>
            </TableCell>
            <TableCell className="text-right space-x-2">
              <Button asChild variant="outline" size="sm">
                <a href={`mailto:${p.email}`}>Contacter</a>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await updateProspectStatus(p.id, 'callback_pending');
                  setProspects(prev => prev.map(x => x.id === p.id ? { ...x, status: 'callback_pending' } : x));
                  toast.success("Prospect marqué en attente de rappel.");
                }}
              >
                Attente de rappel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={async () => {
                  await updateProspectStatus(p.id, 'cancelled');
                  // archiver = ne plus l'afficher dans la liste
                  setProspects(prev => prev.filter(x => x.id !== p.id));
                  toast.success("Prospect annulé et archivé.");
                }}
              >
                Annuler
              </Button>
              <Button
                size="sm"
                onClick={async () => {
                  try {
                    const { userId } = await convertProspectToClient(p);
                    setProspects(prev => prev.map(x => x.id === p.id ? { ...x, status: 'converted', converted_user_id: userId } : x));
                    toast.success("Prospect converti en client et compte créé.");
                  } catch (err: any) {
                    toast.error(err.message || "Erreur lors de la conversion.");
                  }
                }}
                disabled={p.status === 'converted'}
              >
                Convertir en client
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  if (error) return <AdminLayout><div className="space-y-6">
    <AdminCadenceReservationSample key={profile?.id} />
    <Alert variant="destructive"><AlertTitle>Erreur</AlertTitle><AlertDescription>{error}</AlertDescription></Alert>
  </div></AdminLayout>;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Bonjour, {profile?.first_name || 'Admin'} !</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">Bienvenue sur votre tableau de bord centralisé.</p>
        </div>

        <AdminCadenceReservationSample key={profile?.id} />
        <Button asChild variant="outline"><Link to="/admin/wallet">Gérer les Wallets et les parrainages</Link></Button>
        <ReviewsEmbedPanel />

        {tempAlertsCount > 0 && (
          <Alert className="border-amber-300 bg-amber-50">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Attention: température insuffisante pour l'arrivée</AlertTitle>
            <AlertDescription>
              {tempAlertsCount} logement(s) mesuré(s) en dessous du seuil d'arrivée.
              <div className="mt-2 grid md:grid-cols-2 gap-2">
                {tempAlerts.slice(0, 6).map((a, idx) => (
                  <div key={idx} className="text-sm flex items-center gap-2">
                    <Thermometer className="h-3 w-3 text-red-600" />
                    <span className="font-semibold">{a.room_name}</span>
                    <span className="text-muted-foreground">• mesurée {a.measured}°C (seuil {a.threshold}°C)</span>
                  </div>
                ))}
              </div>
              <div className="mt-2">
                <Button asChild size="sm" variant="outline"><Link to="/admin/temperature">Voir détail et agir</Link></Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatCard title="Total Utilisateurs" value={stats.totalUsers.toString()} icon={<Users className="h-4 w-4 text-muted-foreground" />} description={`${stats.newUsersLast30Days} nouveaux ce mois-ci`} loading={loading} />
          <StatCard title="Logements Actifs" value={stats.totalRooms.toString()} icon={<BedDouble className="h-4 w-4 text-muted-foreground" />} description="Total des propriétés gérées" loading={loading} />
          <StatCard title="Revenus (HT)" value={new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(stats.totalRevenue)} icon={<DollarSign className="h-4 w-4 text-muted-foreground" />} description="Revenus totaux générés" loading={loading} />
          <StatCard title="Tâches en Attente" value={(pendingTechReports.length + reservationReports.length + accountantRequests.length + pendingIdeas.length + pendingModuleRequests.length + prospects.length).toString()} icon={<FileCheck className="h-4 w-4 text-muted-foreground" />} description="Actions requises de votre part" loading={loading} />
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle>Croissance des Utilisateurs (12 derniers mois)</CardTitle></CardHeader>
            <CardContent className="pl-2">
              {loading ? <Skeleton className="h-72 w-full" /> :
                <ChartContainer config={{ Nouveaux: { label: "Nouveaux", color: "hsl(var(--primary))" } }} className="h-72 w-full">
                  <BarChart data={userGrowthData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                    <YAxis />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="Nouveaux" fill="var(--color-Nouveaux)" radius={4} />
                  </BarChart>
                </ChartContainer>
              }
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Accès Rapides</CardTitle></CardHeader>
            <CardContent className="flex flex-col space-y-2">
              <Button asChild variant="outline"><Link to="/admin/users"><UserPlus className="mr-2 h-4 w-4" /> Gérer les Utilisateurs</Link></Button>
              <Button asChild variant="outline"><Link to="/admin/invoice-generation"><FilePlus className="mr-2 h-4 w-4" /> Générer un Relevé</Link></Button>
              <Button asChild variant="outline"><Link to="/admin/strategies"><Wrench className="mr-2 h-4 w-4" /> Gérer les Stratégies</Link></Button>
              <Button asChild variant="outline"><Link to="/admin/settings"><Settings className="mr-2 h-4 w-4" /> Paramètres</Link></Button>
              <Button asChild variant="outline"><Link to="/admin/newsletter"><Mail className="mr-2 h-4 w-4" /> Créer une newsletter</Link></Button>
              <Button asChild variant="outline"><Link to="/admin/laundry"><Package className="mr-2 h-4 w-4" /> Ouvrir la blanchisserie</Link></Button>
              <Button asChild variant="outline"><Link to="/admin/missing-2025-stats"><FileText className="mr-2 h-4 w-4" /> Stats 2025 manquantes</Link></Button>

            </CardContent>
          </Card>
          <NewsFeed />
        </div>

        <Card>
          <CardHeader><CardTitle>Tâches en Attente</CardTitle></CardHeader>
          <CardContent>
            <Tabs defaultValue="tech_reports">
              <TabsList className="grid w-full grid-cols-2 md:grid-cols-6">
                <TabsTrigger value="tech_reports"><Wrench className="mr-2 h-4 w-4" />Rapports Tech ({pendingTechReports.length})</TabsTrigger>
                <TabsTrigger value="reservations"><AlertTriangle className="mr-2 h-4 w-4" />Signalements ({reservationReports.length})</TabsTrigger>
                <TabsTrigger value="accountants"><MailWarning className="mr-2 h-4 w-4" />Demandes Comptable ({accountantRequests.length})</TabsTrigger>
                <TabsTrigger value="ideas"><Lightbulb className="mr-2 h-4 w-4" />Idées ({pendingIdeas.length})</TabsTrigger>
                <TabsTrigger value="module_requests"><Puzzle className="mr-2 h-4 w-4" />Modules ({pendingModuleRequests.length})</TabsTrigger>
                <TabsTrigger value="prospects"><UserPlus className="mr-2 h-4 w-4" />Prospects ({prospects.length})</TabsTrigger>
              </TabsList>
              <TabsContent value="tech_reports" className="mt-4">
                {loading ? <Skeleton className="h-48 w-full" /> : pendingTechReports.length > 0 ? renderTechReports() : <p className="text-center text-sm text-gray-500 py-8">Aucun rapport technique en attente.</p>}
              </TabsContent>
              <TabsContent value="reservations" className="mt-4">
                {loading ? <Skeleton className="h-48 w-full" /> : reservationReports.length > 0 ? renderReservationReports() : <p className="text-center text-sm text-gray-500 py-8">Aucun signalement sur les réservations.</p>}
              </TabsContent>
              <TabsContent value="accountants" className="mt-4">
                {loading ? <Skeleton className="h-48 w-full" /> : accountantRequests.length > 0 ? renderAccountantRequests() : <p className="text-center text-sm text-gray-500 py-8">Aucune demande d'accès comptable en attente.</p>}
              </TabsContent>
              <TabsContent value="ideas" className="mt-4">
                {loading ? <Skeleton className="h-48 w-full" /> : pendingIdeas.length > 0 ? renderIdeas() : <p className="text-center text-sm text-gray-500 py-8">Aucune nouvelle idée proposée.</p>}
              </TabsContent>
              <TabsContent value="module_requests" className="mt-4">
                {loading ? <Skeleton className="h-48 w-full" /> : pendingModuleRequests.length > 0 ? renderModuleRequests() : <p className="text-center text-sm text-gray-500 py-8">Aucune demande d'activation de module en attente.</p>}
              </TabsContent>
              <TabsContent value="prospects" className="mt-4">
                {loading ? <Skeleton className="h-48 w-full" /> : prospects.length > 0 ? renderProspects() : <p className="text-center text-sm text-gray-500 py-8">Aucun nouveau prospect.</p>}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
};

export default AdminDashboardPage;