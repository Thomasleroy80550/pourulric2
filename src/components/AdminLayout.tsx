import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Users,
  FileText,
  Wrench,
  BedDouble,
  Settings,
  LogOut,
  Shield,
  ArrowLeft,
  CircleUser,
  User,
  Target,
  FilePlus,
  Newspaper,
  HelpCircle,
  GitMerge,
  Lightbulb,
  Menu,
  Puzzle,
  FolderLock,
  LayoutDashboard,
  FilePlus2,
  GitBranch,
  ShieldCheck,
  Banknote,
  CreditCard,
  BarChart3,
  Link2,
  ArrowRightLeft,
  FileSymlink,
  Store,
  PlugZap,
  CalendarDays,
  Snowflake,
  Zap,
  AlertTriangle,
  Thermometer,
  Sparkles,
  Package,
  LayoutTemplate,
  Globe,
  Megaphone,
  CheckCheck,
  Mail,
  ClipboardList,
  Trophy,
  BellRing,
  Building2,
  KeyRound,
  Presentation,
  Star
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { useSession } from './SessionContextProvider';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import AdminNavigation from './AdminNavigation';
import NotificationBell from './NotificationBell';
import { useAdminPageUsage } from '@/hooks/useAdminPageUsage';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import HandoverPdfDownload from './HandoverPdfDownload';

const ADMIN_BLOCKED = false;

interface AdminLayoutProps {
  children: React.ReactNode;
}

const adminNavigationCategories = [
  {
    categoryName: 'Général',
    items: [
      { name: 'Tableau de Bord', href: '/admin', icon: Home, description: "Vue d'ensemble de l'activité." },
      { name: 'Keynote Cadence', href: '/admin/keynote', icon: Presentation, description: 'Présentation Cadence pour les propriétaires Hello Keys.' },
      { name: 'Avis Keynote', href: '/admin/keynote-avis', icon: Star, description: 'Retours des propriétaires sur la présentation Cadence.' },
      { name: 'Stats Hello Keys', href: '/admin/hello-keys-stats', icon: BarChart3, description: 'Statistiques de facturation de Hello Keys.' },
      { name: 'Stats Kross', href: '/admin/kross-stats', icon: BarChart3, description: 'CA, clients, nuits et réservations Krossbooking par période.' },
      { name: 'Revue Client', href: '/admin/client-performance', icon: BarChart3, description: 'Synthèse mensuelle par client.' },
    ]
  },
  {
    categoryName: 'Gestion',
    items: [
      { name: 'Clients', href: '/admin/users', icon: Users, description: 'Gérer les comptes et profils clients.' },
      { name: 'Onboarding logements', href: '/admin/channel-onboarding', icon: CheckCheck, description: 'Rapprocher et attribuer en lot les logements du nouveau channel aux propriétaires.' },
      { name: 'Diagnostic réservations Cadence', href: '/admin/channel-reservations', icon: CalendarDays, description: 'Synchroniser et contrôler les réservations des logements attribués.' },
      { name: 'Diagnostic Cadence', href: '/admin/cadence', icon: Building2, description: 'Contrôler prix, blocages, ménages et avis des logements attribués.' },
      { name: 'N° Enregistrement', href: '/admin/housing-registrations', icon: ClipboardList, description: "Numéros d'enregistrement des logements communiqués par les clients." },
      { name: 'Accès délégués', href: '/admin/delegated-access', icon: ShieldCheck, description: 'Visualiser les accès délégués accordés par les propriétaires.' },
      { name: 'Logements', href: '/admin/user-rooms', icon: BedDouble, description: 'Consulter les logements des utilisateurs.' },
      { name: 'Tableau à clés', href: '/admin/key-board', icon: KeyRound, description: 'Retrouver et classer les clés des logements par agence.' },
      { name: 'Config iCal', href: '/admin/ical-config', icon: CalendarDays, description: 'Configurer et importer les flux iCal des logements.' },
      { name: 'Blanchisserie', href: '/admin/laundry', icon: Package, description: 'Calculer les commandes de linge à partir des réservations.' },

      { name: 'Compteurs coupés', href: '/admin/utility-cuts', icon: PlugZap, description: 'Liste des logements où électricité/eau sont coupées.' },

      { name: 'Temperature', href: '/admin/temperature', icon: Thermometer, description: 'Température des logements (Thermostats & Stations).' },
      { name: 'Réponses IA', href: '/admin/smart-replies', icon: Sparkles, description: 'Analyse les messages Krossbooking et prépare des réponses semi-automatiques.' },
      { name: 'Stratégies', href: '/admin/strategies', icon: Target, description: 'Définir les stratégies de prix.' },
      { name: 'Demandes Modules', href: '/admin/module-requests', icon: Puzzle, description: 'Gérer les demandes d\'activation de modules.' },
      { name: 'Demandes PowerSense', href: '/admin/module-requests?module=electricity', icon: Zap, description: 'Candidatures PowerSense.' },
      { name: 'Demandes Saison 2027', href: '/admin/season-requests', icon: CalendarDays, description: 'Examiner les tarifs 2027 et confirmer leur envoi à Cadence. Historique 2026 disponible.' },
      { name: 'Marketplace', href: '/admin/marketplace', icon: Store, description: 'Gérer les prestataires de la marketplace.' },
      { name: 'Demandes Hivernage', href: '/admin/hivernage-requests', icon: Snowflake, description: 'Voir et exporter les demandes d\"hivernage.' },
      { name: 'Mini-sites', href: '/admin/mini-sites', icon: LayoutTemplate, description: 'Suivre les mini-sites créés et leur publication.' },
      { name: 'Demandes de domaine', href: '/admin/domain-requests', icon: Globe, description: 'Traiter manuellement les demandes de domaine.' },
      { name: 'IDs Revyoos manquants', href: '/admin/revyoos-missing', icon: Link2, description: 'Complétez les IDs Revyoos manquants.' },

    ]
  },
  {
    categoryName: 'Contenu',
    items: [
      { name: 'Pages', href: '/admin/pages', icon: FileText, description: 'Créer et modifier les pages de contenu.' },
      { name: 'Newsletter', href: '/admin/newsletter', icon: Mail, description: 'Envoyer une newsletter à tous les clients.' },
      { name: 'Notifications & Push', href: '/admin/notifications', icon: BellRing, description: 'Envoyer des notifications push et gérer les templates.' },
      { name: 'Annonces', href: '/admin/announcements', icon: Megaphone, description: 'Publier des annonces pour tous les utilisateurs.' },
      { name: 'FAQ', href: '/admin/faq', icon: HelpCircle, description: 'Gérer la foire aux questions.' },
      { name: 'Changelog', href: '/admin/changelog', icon: GitMerge, description: 'Publier les nouveautés de l\'application.' },
      { name: 'Idées', href: '/admin/ideas', icon: Lightbulb, description: 'Consulter les suggestions des utilisateurs.' },
      { name: 'Documents', href: '/admin/documents', icon: FolderLock, description: 'Gérer les documents.' },
    ]
  },
  {
    categoryName: 'Finances',
    items: [
      { name: 'Générer Relevé', href: '/admin/invoice-generation', icon: FilePlus2, description: 'Créer de nouveaux relevés mensuels.' },
      { name: 'Calcul Commission', href: '/admin/commission-explained', icon: HelpCircle, description: 'Comprendre le calcul de la commission Hello Keys.' },
      { name: 'Ajouter Stats Manuelles', href: '/admin/manual-stats', icon: FilePlus, description: 'Ajouter manuellement les statistiques mensuelles passées.' },
      { name: 'Relevés Sauvegardés', href: '/admin/statements', icon: FileText, description: 'Consulter les relevés existants.' },
      { name: 'Leaderboard Logements', href: '/admin/leaderboard', icon: Trophy, description: 'Classement des logements par période à partir des relevés.' },
      { name: 'Comparatif Agences', href: '/admin/agency-comparison', icon: Building2, description: 'Comparatif agence vs agence (année ou mois) exportable en PDF.' },
      { name: 'Statuts de facturation', href: '/admin/billing-status', icon: FileText, description: 'Dernier relevé par client pour contrôler la facturation.' },
      { name: 'Checklist Cadence', href: '/facturation/cadence', icon: ClipboardList, description: 'Suivi mensuel Cadence en lecture seule, réservé aux agents habilités.' },
      { name: 'Facturation Consommables', href: '/admin/consumables', icon: CheckCheck, description: 'Facture annuelle : 2€ HT / logement / mois d\'occupation.' },
      { name: 'Stats 2025 manquantes', href: '/admin/missing-2025-stats', icon: FileText, description: 'Voir les mois 2025 manquants par client.' },
      { name: 'Créer Facture (Pennylane)', href: '/admin/create-pennylane-invoice', icon: FilePlus, description: 'Créer une facture client via Pennylane.' },
      { name: 'IDs Pennylane manquants', href: '/admin/pennylane-missing', icon: Link2, description: 'Voir les clients sans ID Pennylane renseigné.' },
      { name: 'Synthèse des Virements', href: '/admin/transfer-summary', icon: Banknote, description: 'Voir le total des virements à effectuer par client.' },
      { name: 'Transactions Stripe', href: '/admin/stripe-transactions', icon: CreditCard, description: 'Consulter les transactions Stripe.' },
      { name: 'Transferts Stripe', href: '/admin/stripe-transfers', icon: ArrowRightLeft, description: 'Consulter les transferts Stripe.' },
      { name: 'Rapprochement Stripe', href: '/admin/stripe-match', icon: Link2, description: 'Lier les comptes Stripe aux utilisateurs.' },
      { name: 'Note de Relogement', href: '/admin/rehousing-note', icon: FileSymlink, description: 'Créer une note de relogement ou compensation.' },
      { name: 'Doublons Stripe', href: '/admin/stripe-duplicates', icon: AlertTriangle, description: 'Détecter les virements potentiellement en double.' },
    ]
  },
  {
    categoryName: 'Support',
    items: [
      { name: 'Rapports Techniques', href: '/admin/technical-reports', icon: Wrench, description: 'Suivre les problèmes techniques signalés.' },
      { name: 'Signalements (bugs)', href: '/admin/error-logs', icon: AlertTriangle, description: 'Consulter les erreurs applicatives signalées.' },

    ]
  },
];

const adminPagePaths = adminNavigationCategories.flatMap((category) => category.items.map((item) => item.href));

const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile, loading } = useSession();
  useAdminPageUsage(profile?.id, !loading && profile?.role === 'admin' && !ADMIN_BLOCKED, adminPagePaths);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [simplifiedMenu, setSimplifiedMenu] = React.useState(() => {
    try {
      return localStorage.getItem('admin-menu-mode') !== 'complete';
    } catch {
      return true;
    }
  });
  const changeMenuMode = (simplified: boolean) => {
    setSimplifiedMenu(simplified);
    try {
      localStorage.setItem('admin-menu-mode', simplified ? 'simplified' : 'complete');
    } catch {
      // Le menu reste utilisable lorsque le stockage du navigateur est indisponible.
    }
  };
  const [tempAlertsCount, setTempAlertsCount] = React.useState<number>(0);

  React.useEffect(() => {
    // Charger compte d'alertes en arrière-plan
    (async () => {
      const { data, error } = await supabase.functions.invoke("temperature-alerts", { body: {} });
      if (error) return;
      const count = Number(data?.count || 0);
      setTempAlertsCount(count);
    })();
  }, []);

  React.useEffect(() => {
    if (!loading && profile?.role !== 'admin') {
      toast.error("Accès non autorisé.");
      navigate('/');
    }
  }, [profile, loading, navigate]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  if (loading) {
    return <div className="flex items-center justify-center h-screen">Chargement de la session admin...</div>;
  }

  if (profile?.role !== 'admin') {
    return null;
  }

  if (ADMIN_BLOCKED) {
    return (
      <div className="flex items-center justify-center h-screen p-6">
        <div className="max-w-md w-full">
          <Alert variant="destructive">
            <Shield className="h-4 w-4" />
            <AlertTitle>Espace admin indisponible</AlertTitle>
            <AlertDescription>
              L'accès à l'administration est temporairement bloqué. Merci de réessayer plus tard.
            </AlertDescription>
          </Alert>
          <div className="mt-4 flex gap-2">
            <Button onClick={() => navigate('/')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Retour au site
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const isActive = (href: string) => {
    const [pathname, search] = href.split('?');
    if (pathname === '/admin') return location.pathname === pathname;
    return (location.pathname === pathname || location.pathname.startsWith(pathname + '/'))
      && (!search || location.search === `?${search}`);
  };

  const Sidebar = (
    <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] md:flex md:w-64 lg:w-72 shrink-0 border-r bg-background/60 backdrop-blur supports-[backdrop-filter]:bg-background/40">
      <div className="flex h-full min-h-0 w-full flex-col p-4">
        <div className="flex items-center gap-2 mb-6">
          <Shield className="h-6 w-6 text-orange-600" />
          <div className="font-semibold">Admin Hello Keys</div>
        </div>

        <Button asChild className="mb-4 justify-start">
          <Link to="/admin/ical-config">
            <CalendarDays className="h-4 w-4 mr-2" />
            Configurer les iCal
          </Link>
        </Button>

        <AdminNavigation
          categories={adminNavigationCategories}
          simplified={simplifiedMenu}
          onModeChange={changeMenuMode}
          isActive={isActive}
        />

        <div className="mt-4 pt-4 border-t">
          <Link to="/" className="flex items-center gap-3 rounded-md px-3 py-2 text-muted-foreground hover:text-foreground hover:bg-muted/60">
            <ArrowLeft className="h-4 w-4" />
            Retour au site
          </Link>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen w-full flex-col bg-muted/40">
      {/* Header */}
      <header className="sticky top-0 z-40 flex h-16 items-center gap-4 border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 px-4 md:px-6">
        <div className="md:hidden">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="shrink-0">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Ouvrir le menu de navigation</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-[280px]">
              <div className="h-full flex flex-col">
                <div className="flex items-center gap-2 px-4 py-3">
                  <Shield className="h-6 w-6 text-orange-600" />
                  <div className="font-semibold">Admin Hello Keys</div>
                </div>
                <div className="flex min-h-0 flex-1 flex-col px-2">
                  <AdminNavigation
                    categories={adminNavigationCategories}
                    simplified={simplifiedMenu}
                    onModeChange={changeMenuMode}
                    isActive={isActive}
                    onNavigate={() => setMobileOpen(false)}
                  />
                </div>
                <div className="p-2 border-t">
                  <Link
                    to="/"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 rounded-md px-3 py-2 text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Retour au site
                  </Link>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>

        {/* Left spacer for desktop sidebar */}
        <div className="hidden md:block w-64 lg:w-72" />

        {/* Search */}
        <div className="flex items-center gap-3 flex-1">
          <div className="relative max-w-md w-full">
            <Input placeholder="Rechercher (clients, relevés…)" className="pl-3 pr-3" />
          </div>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2 md:gap-4 md:ml-auto">
          <Button variant="outline" size="sm" asChild className="hidden md:flex">
            <Link to="/">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Retour au site
            </Link>
          </Button>
          {tempAlertsCount > 0 && (
            <Button variant="destructive" size="sm" asChild>
              <Link to="/admin/temperature">
                <AlertTriangle className="h-4 w-4 mr-2" />
                {tempAlertsCount} logement(s) sous le seuil
              </Link>
            </Button>
          )}
          <NotificationBell />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="icon" className="rounded-full">
                <CircleUser className="h-5 w-5" />
                <span className="sr-only">Menu utilisateur</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem>
                <User className="h-4 w-4 mr-2" />
                {profile?.first_name} {profile?.last_name}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/admin/settings')}>
                <Settings className="h-4 w-4 mr-2" />
                Paramètres
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={async () => { await supabase.auth.signOut(); navigate('/login'); }}>
                <LogOut className="h-4 w-4 mr-2" />
                Déconnexion
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop sidebar */}
        {Sidebar}

        {/* Main content */}
        <main className="flex-1 min-w-0 max-w-full overflow-x-auto flex flex-col gap-4 p-4 md:gap-8 md:p-8">
          <HandoverPdfDownload />
          {children}
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;