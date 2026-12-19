import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import DashboardPage from "./pages/DashboardPage";
import CalendarPage from "./pages/CalendarPage";
import CalendarPageMobile from "./pages/CalendarPageMobile";
import BookingsPage from "./pages/BookingsPage";
import ChannelReservationsPage from "./pages/ChannelReservationsPage";
import OwnerChannelPage from "./pages/OwnerChannelPage";
import PerformancePage from "./pages/PerformancePage";
import ReviewsPage from "./pages/ReviewsPage";
import ReviewsEmbedPage from "./pages/ReviewsEmbedPage";
import HelpPage from "./pages/HelpPage";
import ModulesPage from "./pages/ModulesPage";
import RoadmapPage from "./pages/RoadmapPage";
import NotFound from "./pages/NotFound";
import Login from "./pages/Login";
import LoginV2 from "./pages/LoginV2";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import PageCreator from "./components/PageCreator";
import ContentPage from "./pages/ContentPage";
import ProfilePage from "./pages/ProfilePage";
import WalletPage from "./pages/WalletPage";
import AdminWalletPage from "./pages/AdminWalletPage";
import NewOwnerSitePage from "./pages/NewOwnerSitePage";
import PromotionPage from "./pages/PromotionPage";
import AdminInvoiceGenerationPage from "./pages/AdminInvoiceGenerationPage";
import AdminCommissionExplanationPage from "./pages/AdminCommissionExplanationPage";
import AdminCreatePennylaneInvoicePage from "./pages/AdminCreatePennylaneInvoicePage";
import AdminStatementsPage from "./pages/AdminStatementsPage";
import AdminLeaderboardPage from "./pages/AdminLeaderboardPage";
import AdminAgencyComparisonPage from "./pages/AdminAgencyComparisonPage";
import AdminTransferSummaryPage from "./pages/AdminTransferSummaryPage";
import AdminUsersPage from "./pages/AdminUsersPage";
import AdminChannelOnboardingPage from "./pages/AdminChannelOnboardingPage";
import AdminHousingRegistrationsPage from "./pages/AdminHousingRegistrationsPage";
import HousingRegistrationPage from "./pages/HousingRegistrationPage";
import AdminDelegatedAccessPage from "./pages/AdminDelegatedAccessPage";
import FinancePage from "./pages/FinancePage";
import AdminTechnicalReportsPage from "./pages/AdminTechnicalReportsPage";
import AdminTechnicalReportFormPage from "./pages/AdminTechnicalReportFormPage";
import TechnicalReportsPage from "./pages/TechnicalReportsPage";
import TechnicalReportDetailPage from "./pages/TechnicalReportDetailPage";
import ReservationReportDetailPage from "./pages/ReservationReportDetailPage";
import TouristTaxPage from "./pages/TouristTaxPage";
import MyRoomsPage from "./pages/MyRoomsPage";
import RoomManagePage from "./pages/RoomManagePage";
import HousekeepingReportsPage from "./pages/HousekeepingReportsPage";
import HousekeepingTasksPage from "./pages/HousekeepingTasksPage";
import { SessionContextProvider } from "./components/SessionContextProvider";
import { ThemeProvider } from "next-themes";
import { InvoiceGenerationProvider } from "./contexts/InvoiceGenerationContext";
import AdminAnnouncementsPage from "./pages/AdminAnnouncementsPage";
import AnnouncementsPage from "./pages/AnnouncementsPage";
import AnnouncementDetailPage from "./pages/AnnouncementDetailPage";
import AdminStrategiesPage from "./pages/AdminStrategiesPage";
import AdminUserRoomsPage from "./pages/AdminUserRoomsPage";
import AdminSettingsPage from "./pages/AdminSettingsPage";
import AdminModuleRequestsPage from "./pages/AdminModuleRequestsPage";
import OnboardingStatusPage from "./pages/OnboardingStatusPage";
import EstimationPage from "./pages/EstimationPage";
import FaqPage from "./pages/FaqPage";
import AdminFaqPage from "./pages/AdminFaqPage";
import AdminChangelogPage from "./pages/AdminChangelogPage";
import AdminIdeasPage from "./pages/AdminIdeasPage";
import NewVersionPage from "./pages/NewVersionPage";
import AdminDocumentsPage from "./pages/AdminDocumentsPage";
import CompSetPage from "./pages/CompSetPage";
import AdminStripeTransactionsPage from "./pages/AdminStripeTransactionsPage";
import AdminHelloKeysStatsPage from "./pages/AdminHelloKeysStatsPage"; // New import
import AdminKrossStatsPage from "./pages/AdminKrossStatsPage";
import AdminStripeMatchPage from "./pages/AdminStripeMatchPage"; // New import
import AdminStripeTransfersPage from "./pages/AdminStripeTransfersPage"; // New import
import AdminRehousingNotePage from "./pages/AdminRehousingNotePage"; // New import
import AdminManualStatsPage from "./pages/AdminManualStatsPage"; // New import
import AdminClientPerformancePage from "./pages/AdminClientPerformancePage";
import TicketsPage from "./pages/TicketsPage";
import TicketDetailPage from "./pages/TicketDetailPage";
import MarketplacePage from "./pages/MarketplacePage";
import AdminMarketplacePage from "./pages/AdminMarketplacePage"; // New import
import AdminUtilityCutsPage from "./pages/AdminUtilityCutsPage"; // New import
import AdminNewsletterPage from "./pages/AdminNewsletterPage";
import ProspectSignupPage from "./pages/ProspectSignupPage";
import ContractTerminatedBanner from "./components/ContractTerminatedBanner";
import AdminNotificationsPage from "./pages/AdminNotificationsPage";
import AdminBillingStatusPage from "./pages/AdminBillingStatusPage";
import CadenceBillingChecklistPage from "./pages/CadenceBillingChecklistPage";
import AdminConsumablesPage from "./pages/AdminConsumablesPage";
import AdminKeyBoardPage from "./pages/AdminKeyBoardPage";
import AdminKeynotePage from "./pages/AdminKeynotePage";
import AdminKeynoteFeedbackPage from "./pages/AdminKeynoteFeedbackPage";
import KeynotePage from "./pages/KeynotePage";
import RedeemInvitePage from './pages/RedeemInvitePage';
import JoinSharedSpacePage from './pages/JoinSharedSpacePage';
import SpaceSelectionPage from './pages/SpaceSelectionPage';
import Season2026Page from "./pages/Season2026Page";
import Season2027Page from "./pages/Season2027Page";
import AdminSeasonRequestsPage from "./pages/AdminSeasonRequestsPage";
import AdminHivernageEmailPage from './pages/AdminHivernageEmailPage';
import Hivernage2026Page from "./pages/Hivernage2026Page";
import AdminHivernageRequestsPage from "./pages/AdminHivernageRequestsPage";
import AdminRevyoosMissingPage from "./pages/AdminRevyoosMissingPage";
import AdminPennylaneMissingPage from "./pages/AdminPennylaneMissingPage";
import AdminCRMPage from "./pages/AdminCRMPage";
import MessagesPage from "./pages/MessagesPage";
import SmartRepliesPage from "./pages/SmartRepliesPage";
import SmartPricingPage from "./pages/SmartPricingPage";
import WeatherPricingNewsPage from "./pages/WeatherPricingNewsPage";
import AdminV2Dashboard from "./pages/admin-v2/Dashboard";
import AdminV2Users from "./pages/admin-v2/Users";
import ElectricityConsumptionPage from "./pages/ElectricityConsumptionPage";
import ElectricityServiceLanding from "./pages/ElectricityServiceLanding";
import PowerSenseLandingFull from "./pages/PowerSenseLandingFull";
import Marvel2026Landing from "./pages/Marvel2026Landing";
import ThermoBnBLandingPage from "./pages/ThermoBnBLandingPage";
import ThermoBnBAccessPage from "./pages/ThermoBnBAccessPage";
import ThermoSyncPage from "./pages/ThermoSyncPage";
import GoBaieDeSommePage from "./pages/GoBaieDeSommePage";
import AdminStripeDuplicatesPage from "./pages/AdminStripeDuplicatesPage";

import AdminStatusPage from "./pages/AdminStatusPage";
import StatusPage from "./pages/StatusPage";
import MaintenancePage from "./pages/MaintenancePage";
import NotificationsPage from "./pages/NotificationsPage";
import MySeasonPricesPage from "./pages/MySeasonPricesPage";
import LaundryOrdersPage from "./pages/LaundryOrdersPage";
import AdminRecoveryPage from "./pages/AdminRecoveryPage";
import NetatmoConnectPage from "./pages/NetatmoConnectPage";

import NetatmoCallbackPage from "./pages/NetatmoCallbackPage";
import NetatmoDashboardPage from "./pages/NetatmoDashboardPage";
import NetatmoStationsPage from "./pages/NetatmoStationsPage";
import NetatmoTokenOverridePage from "./pages/NetatmoTokenOverridePage";
import DashboardPageV2 from "./pages/DashboardPageV2";
import DashboardPageV3 from "./pages/DashboardPageV3";
import PlanningV3Page from "./pages/PlanningV3Page";
import ConnectivityMaintenancePage from "./pages/ConnectivityMaintenancePage";
import AdminMissing2025StatsPage from "./pages/AdminMissing2025StatsPage";
import AdminTemperaturePage from "./pages/AdminTemperaturePage";
import AdminErrorLogsPage from "./pages/AdminErrorLogsPage";
import AdminIcalConfigPage from "./pages/AdminIcalConfigPage";
import RevenueForecastPage from "./pages/RevenueForecastPage";
import MiniSitePage from "./pages/MiniSitePage";
import MiniSitePublicPage from "./pages/MiniSitePublicPage";
import AdminMiniSitesPage from "./pages/AdminMiniSitesPage";
import AdminDomainRequestsPage from "./pages/AdminDomainRequestsPage";

import GlobalAppErrorBoundary from "@/components/GlobalAppErrorBoundary";
import MobileV4Redirect from "@/components/MobileV4Redirect";
import PwaUpdatePrompt from "@/components/PwaUpdatePrompt";
import PwaInstallPrompt from "@/components/PwaInstallPrompt";
import PlanningV2Page from "./pages/PlanningV2Page";
import ChannelPricingPage from "./pages/ChannelPricingPage";
import LmnpPage from "./pages/LmnpPage";
import GuestReportPage from "./pages/GuestReportPage";
import GuestReportStatusPage from "./pages/GuestReportStatusPage";
import GuestTrackLookupPage from "./pages/GuestTrackLookupPage";
import InstallAppPage from "./pages/InstallAppPage";

// V4 — maquette mobile épurée (données fictives)
import HomeV4 from "./pages/v4/HomeV4";
import CalendarV4 from "./pages/v4/CalendarV4";
import BookingsV4 from "./pages/v4/BookingsV4";
import BookingDetailV4 from "./pages/v4/BookingDetailV4";
import FinancesV4 from "./pages/v4/FinancesV4";
import FinanceMonthV4 from "./pages/v4/FinanceMonthV4";
import MoreV4 from "./pages/v4/MoreV4";
import ReferralV4 from "./pages/v4/ReferralV4";
import ReviewsV4 from "./pages/v4/ReviewsV4";
import ContactV4 from "./pages/v4/ContactV4";
import NotificationsV4 from "./pages/v4/NotificationsV4";
import MessagesV4 from "./pages/v4/MessagesV4";
import MessageDetailV4 from "./pages/v4/MessageDetailV4";
import HelpV4 from "./pages/v4/HelpV4";
import RoomsV4 from "./pages/v4/RoomsV4";
import SettingsV4 from "./pages/v4/SettingsV4";
import MenageV4 from "./pages/v4/MenageV4";
import IdeasV4 from "./pages/v4/IdeasV4";
import ChatV4 from "./pages/v4/ChatV4";
import LoginV4 from "./pages/v4/LoginV4";
import PinPreview from "./pages/PinPreview";
import Index from "./pages/Index";
import MigrationBanner from "./components/MigrationBanner";
import MaintenanceGate from "./components/MaintenanceGate";

const queryClient = new QueryClient();

function App() {
  // Ces écrans publics restent indépendants de la session et de ses fenêtres modales.
  const publicStandalonePath = window.location.pathname.replace(/\/$/, '');
  if (
    publicStandalonePath === '/embed/avis' ||
    publicStandalonePath === '/preview/digicode' ||
    publicStandalonePath === '/halloween' ||
    publicStandalonePath === '/keynote' ||
    publicStandalonePath === '/admin/keynote'
  ) {
    return (
      <BrowserRouter>
        <MigrationBanner />
        <Sonner />
        <Routes>
          <Route path="/embed/avis" element={<ReviewsEmbedPage />} />
          <Route path="/preview/digicode" element={<PinPreview />} />
          <Route path="/halloween" element={<Index />} />
          <Route path="/keynote" element={<KeynotePage />} />
          <Route path="/admin/keynote" element={<KeynotePage />} />
        </Routes>
      </BrowserRouter>
    );
  }

  return (

    <div className="notranslate" translate="no" data-hk-app-shell="true">
      <QueryClientProvider client={queryClient}>
        <ThemeProvider attribute="class" defaultTheme="light" themes={["light", "noel", "halloween"]}>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <PwaUpdatePrompt />
            <BrowserRouter>
              <MaintenanceGate>
              <InvoiceGenerationProvider>
                <SessionContextProvider>
                  <GlobalAppErrorBoundary>
                    {/* Sur mobile, la V4 est la version par défaut */}
                    <MobileV4Redirect />
                    {/* Bandeau global Contrat résilié */}
                    <ContractTerminatedBanner />
                    {/* Popup d'installation PWA (mobile uniquement) */}
                    <PwaInstallPrompt />
                    {/* The SessionContextProvider handles its own loading state and redirects */}
                    <Routes>
                      <Route path="/login" element={<Login />} />
                      <Route path="/login-v2" element={<LoginV2 />} />
                      <Route path="/v4/login" element={<LoginV4 />} />
                      <Route path="/onboarding-status" element={<OnboardingStatusPage />} />
                      <Route path="/estimation" element={<EstimationPage />} />
                      <Route path="/wallet" element={<WalletPage />} />
                      <Route path="/admin" element={<AdminDashboardPage />} />
                      <Route path="/admin/wallet" element={<AdminWalletPage />} />
                      <Route path="/admin/pages" element={<PageCreator />} />
                      <Route path="/admin/announcements" element={<AdminAnnouncementsPage />} />
                      <Route path="/admin/invoice-generation" element={<AdminInvoiceGenerationPage />} />
                      <Route path="/admin/commission-explained" element={<AdminCommissionExplanationPage />} />
                      <Route path="/admin/create-pennylane-invoice" element={<AdminCreatePennylaneInvoicePage />} />
                      <Route path="/admin/statements" element={<AdminStatementsPage />} />
                      <Route path="/admin/leaderboard" element={<AdminLeaderboardPage />} />
                      <Route path="/admin/agency-comparison" element={<AdminAgencyComparisonPage />} />
                      <Route path="/admin/transfer-summary" element={<AdminTransferSummaryPage />} />
                      <Route path="/admin/users" element={<AdminUsersPage />} />
                      <Route path="/admin/channel-onboarding" element={<AdminChannelOnboardingPage />} />
                      <Route path="/admin/housing-registrations" element={<AdminHousingRegistrationsPage />} />
                      <Route path="/admin/delegated-access" element={<AdminDelegatedAccessPage />} />
                      <Route path="/admin/settings" element={<AdminSettingsPage />} />
                      <Route path="/admin/strategies" element={<AdminStrategiesPage />} />
                      <Route path="/admin/module-requests" element={<AdminModuleRequestsPage />} />
                      <Route path="/admin/season-requests" element={<AdminSeasonRequestsPage />} />
                      <Route path="/admin/technical-reports" element={<AdminTechnicalReportsPage />} />
                      <Route path="/admin/technical-reports/new" element={<AdminTechnicalReportFormPage />} />
                      <Route path="/admin/technical-reports/:id/edit" element={<AdminTechnicalReportFormPage />} />
                      <Route path="/admin/technical-reports/:id" element={<TechnicalReportDetailPage isAdmin />} />
                      <Route path="/admin/reservation-reports/:id" element={<ReservationReportDetailPage />} />
                      <Route path="/admin/user-rooms" element={<AdminUserRoomsPage />} />
                      <Route path="/admin/ical-config" element={<AdminIcalConfigPage />} />
                      <Route path="/admin/laundry" element={<LaundryOrdersPage adminView />} />
                      <Route path="/admin/faq" element={<AdminFaqPage />} />

                      <Route path="/admin/notifications" element={<AdminNotificationsPage />} />
                      <Route path="/admin/changelog" element={<AdminChangelogPage />} />
                      <Route path="/admin/ideas" element={<AdminIdeasPage />} />
                      <Route path="/admin/documents" element={<AdminDocumentsPage />} />
                      <Route path="/admin/newsletter" element={<AdminNewsletterPage />} />
                      <Route path="/prospect-signup" element={<ProspectSignupPage />} />
                      <Route path="/admin/marketplace" element={<AdminMarketplacePage />} /> {/* New route */}
                      <Route path="/admin/stripe-transactions" element={<AdminStripeTransactionsPage />} />
                      <Route path="/admin/stripe-match" element={<AdminStripeMatchPage />} /> {/* New route */}
                      <Route path="/admin/hello-keys-stats" element={<AdminHelloKeysStatsPage />} /> {/* New route */}
                      <Route path="/admin/kross-stats" element={<AdminKrossStatsPage />} />
                      <Route path="/admin/stripe-transfers" element={<AdminStripeTransfersPage />} /> {/* New route */}
                      <Route path="/admin/stripe-duplicates" element={<AdminStripeDuplicatesPage />} /> {/* New route */}
                      <Route path="/admin/rehousing-note" element={<AdminRehousingNotePage />} /> {/* New route */}
                      <Route path="/admin/manual-stats" element={<AdminManualStatsPage />} /> {/* New route */}
                      <Route path="/admin/billing-status" element={<AdminBillingStatusPage />} /> {/* New route */}
                      <Route path="/facturation/cadence" element={<CadenceBillingChecklistPage />} />
                      <Route path="/admin/consumables" element={<AdminConsumablesPage />} />
                      <Route path="/admin/key-board" element={<AdminKeyBoardPage />} />
                      <Route path="/admin/keynote" element={<AdminKeynotePage />} />
                      <Route path="/admin/keynote-avis" element={<AdminKeynoteFeedbackPage />} />
                      <Route path="/admin/client-performance" element={<AdminClientPerformancePage />} /> {/* New route */}
                      <Route path="/admin/utility-cuts" element={<AdminUtilityCutsPage />} /> {/* New route */}
                      <Route path="/admin/revyoos-missing" element={<AdminRevyoosMissingPage />} />
                      <Route path="/admin/pennylane-missing" element={<AdminPennylaneMissingPage />} />
                      <Route path="/admin/crm" element={<AdminCRMPage />} />
                      <Route path="/admin/temperature" element={<AdminTemperaturePage />} />
                      <Route path="/admin/error-logs" element={<AdminErrorLogsPage />} />
                      <Route path="/admin/smart-replies" element={<SmartRepliesPage />} />
                      <Route path="/admin/hivernage-requests" element={<AdminHivernageRequestsPage />} />
                      <Route path="/admin/hivernage-email" element={<AdminHivernageEmailPage />} />
                      <Route path="/admin/status" element={<AdminStatusPage />} />
                      <Route path="/admin/mini-sites" element={<AdminMiniSitesPage />} />
                      <Route path="/admin/domain-requests" element={<AdminDomainRequestsPage />} />
                      <Route path="/status" element={<StatusPage />} />
                      <Route path="/migration" element={<MaintenancePage />} />
                      <Route path="/housekeeping-reports" element={<HousekeepingReportsPage />} />
                      <Route path="/housekeeping" element={<HousekeepingTasksPage />} />
                      <Route path="/pages/:slug" element={<ContentPage />} />
                      <Route path="/sites/:slug" element={<MiniSitePublicPage />} />
                      <Route path="/logement/:roomId/signaler" element={<GuestReportPage />} />
                      <Route path="/signalement/:reportId" element={<GuestReportStatusPage />} />
                      <Route path="/suivi" element={<GuestTrackLookupPage />} />
                      <Route path="/installer" element={<InstallAppPage />} />
                      <Route path="/keynote" element={<KeynotePage />} />
                      <Route path="/profile" element={<ProfilePage />} />

                      <Route path="/announcements" element={<AnnouncementsPage />} />
                      <Route path="/announcements/:id" element={<AnnouncementDetailPage />} />
                      <Route path="/actualites/tarification-meteo" element={<WeatherPricingNewsPage />} />
                      <Route path="/new-owner-site" element={<NewOwnerSitePage />} />
                      <Route path="/promotion" element={<PromotionPage />} />
                      <Route path="/new-version" element={<NewVersionPage />} />
                      <Route path="/redeem-invite" element={<RedeemInvitePage />} />
                      <Route path="/rejoindre-espace" element={<JoinSharedSpacePage />} />
                      <Route path="/espaces" element={<SpaceSelectionPage />} />
                      <Route path="/season-2026" element={<Season2026Page />} />
                      <Route path="/season-2026/prices" element={<MySeasonPricesPage />} />
                      <Route path="/season-2027" element={<Season2027Page />} />
                      <Route path="/hivernage-2026" element={<Hivernage2026Page />} />
                      <Route path="/hivernage-2027" element={<Hivernage2026Page />} />
                      <Route path="/powersense" element={<PowerSenseLandingFull />} />
                      <Route path="/marvel-2026" element={<Marvel2026Landing />} />
                      <Route path="/thermo-sync" element={<ThermoSyncPage />} />
                      <Route path="/go-baie-de-somme" element={<GoBaieDeSommePage />} />
                      <Route path="/thermobnb" element={<ThermoBnBLandingPage />} />

                      <Route path="/thermobnb-access" element={<ThermoBnBAccessPage />} />
                      <Route path="/admin/recovery" element={<AdminRecoveryPage />} />
                      <Route path="/integrations/netatmo" element={<NetatmoConnectPage />} />
                      <Route path="/integrations/netatmo/callback" element={<NetatmoCallbackPage />} />
                      <Route path="/integrations/netatmo/dashboard" element={<NetatmoDashboardPage />} />
                      <Route path="/integrations/netatmo/stations" element={<NetatmoStationsPage />} />
                      <Route path="/integrations/netatmo/override" element={<NetatmoTokenOverridePage />} />
                      <Route path="/maintenance/connectivite" element={<ConnectivityMaintenancePage />} />
                      <Route path="/" element={<DashboardPageV3 />} />
                      <Route path="/home-classic" element={<DashboardPage />} />
                      <Route path="/home-v2" element={<DashboardPageV2 />} />
                      <Route path="/home-v3" element={<DashboardPageV3 />} />

                      {/* V4 — maquette mobile épurée (données fictives) */}
                      <Route path="/v4" element={<HomeV4 />} />
                      <Route path="/v4/calendrier" element={<CalendarV4 />} />
                      <Route path="/v4/reservations" element={<BookingsV4 />} />
                      <Route path="/v4/reservations/:id" element={<BookingDetailV4 />} />
                      <Route path="/v4/finances" element={<FinancesV4 />} />
                      <Route path="/v4/finances/mois/:period" element={<FinanceMonthV4 />} />
                      <Route path="/v4/plus" element={<MoreV4 />} />
                      <Route path="/v4/plus/parrainage" element={<ReferralV4 />} />
                      <Route path="/v4/avis" element={<ReviewsV4 />} />
                      <Route path="/v4/contact" element={<ContactV4 />} />
                      <Route path="/v4/notifications" element={<NotificationsV4 />} />
                      <Route path="/v4/messages" element={<MessagesV4 />} />
                      <Route path="/v4/messages/:id" element={<MessageDetailV4 />} />
                      <Route path="/v4/aide" element={<HelpV4 />} />
                      <Route path="/v4/logements" element={<RoomsV4 />} />
                      <Route path="/v4/parametres" element={<SettingsV4 />} />
                      <Route path="/v4/menages" element={<MenageV4 />} />
                      <Route path="/v4/idees" element={<IdeasV4 />} />
                      <Route path="/v4/chat" element={<ChatV4 />} />

                      <Route path="/calendar" element={<CalendarPage />} />
                      <Route path="/planning-v3" element={<PlanningV3Page />} />
                      <Route path="/planning-v2" element={<PlanningV2Page />} />
                      <Route path="/channel/pricing" element={<ChannelPricingPage />} />
                      <Route path="/prix-cadence" element={<ChannelPricingPage />} />
                      <Route path="/admin/channel-reservations" element={<ChannelReservationsPage />} />
                      <Route path="/admin/cadence" element={<OwnerChannelPage />} />
                                          <Route path="/calendar-mobile" element={<CalendarPageMobile />} />
                                          <Route path="/bookings" element={<BookingsPage />} />
                                          <Route path="/prevision-ca" element={<RevenueForecastPage />} />
                                          <Route path="/performance" element={<PerformancePage />} />
                                          <Route path="/reviews" element={<ReviewsPage />} />
                    
                      <Route path="/finances" element={<FinancePage />} />
                      <Route path="/lmnp" element={<LmnpPage />} />

                      <Route path="/tourist-tax" element={<TouristTaxPage />} />
                      <Route path="/numero-enregistrement" element={<HousingRegistrationPage />} />
                      <Route path="/reports" element={<TechnicalReportsPage />} />
                      <Route path="/reports/:id" element={<TechnicalReportDetailPage />} />
                      <Route path="/help" element={<HelpPage />} />
                      <Route path="/modules" element={<ModulesPage />} />
                      <Route path="/roadmap" element={<RoadmapPage />} />
                      <Route path="/my-rooms" element={<MyRoomsPage />} />
                      <Route path="/my-rooms/:roomId" element={<RoomManagePage />} />
                      <Route path="/faq" element={<FaqPage />} />
                      <Route path="/mini-site" element={<MiniSitePage />} />
                      <Route path="/comp-set" element={<CompSetPage />} />
                      <Route path="/tickets" element={<TicketsPage />} />

                      <Route path="/tickets/:id" element={<TicketDetailPage />} />
                      <Route path="/marketplace" element={<MarketplacePage />} /> {/* New route */}
                      <Route path="/admin-v2" element={<AdminV2Dashboard />} />
                      <Route path="/admin-v2/users" element={<AdminV2Users />} />
                      <Route path="/messages" element={<MessagesPage />} />
                      <Route path="/smart-replies" element={<SmartRepliesPage />} />
                      <Route path="/smart-pricing" element={<SmartPricingPage />} />
                      <Route path="/electricity-start" element={<ElectricityServiceLanding />} />
                      <Route path="/electricity" element={<ElectricityConsumptionPage />} />
                      <Route path="/notifications" element={<NotificationsPage />} />
                      <Route path="/admin/missing-2025-stats" element={<AdminMissing2025StatsPage />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </GlobalAppErrorBoundary>
                </SessionContextProvider>
              </InvoiceGenerationProvider>
              </MaintenanceGate>
            </BrowserRouter>
          </TooltipProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </div>
  );
}

export default App;