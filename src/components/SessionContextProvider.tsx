import React, { useState, useEffect, createContext, useContext, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Session } from '@supabase/supabase-js';
import { useNavigate, useLocation } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { Skeleton } from '@/components/ui/skeleton';
import CGUVModal from './CGUVModal';
import HolidayGreetingsModal from './HolidayGreetingsModal';
import OnboardingConfettiDialog from './OnboardingConfettiDialog';
import AccountSuspendedScreen from './AccountSuspendedScreen';
import PwaSessionLock from './PwaSessionLock';
import { getProfile, updateProfile, UserProfile, updateUserLastSeen } from '@/lib/profile-api';
import { CURRENT_CGUV_VERSION } from '@/lib/constants';
import { greetingsSeenKey } from '@/lib/holiday-story';
import { toast } from 'sonner';

interface SessionContextType {
  session: Session | null;
  loading: boolean;
  profile: UserProfile | null;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export const SessionContextProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCguvModal, setShowCguvModal] = useState(false);
  const [showGreetingsModal, setShowGreetingsModal] = useState(false);
  const [showOnboardingConfetti, setShowOnboardingConfetti] = useState(false);
  const greetingsDismissedRef = useRef(false);
  const hasInitializedRef = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();

  console.log("SessionContextProvider rendering. Loading:", loading, "Path:", location.pathname);

  const fetchUserProfile = useCallback(async (userSession: Session) => {
    console.log("Fetching user profile...");
    try {
      const userProfile = await getProfile();
      console.log("User profile fetched:", userProfile);
      
      // Vérifier si le contrat est résilié
      if (userProfile?.is_contract_terminated) {
        toast.error("⚠️ Votre contrat a été résilié. Veuillez sauvegarder vos données avant la suppression définitive de votre compte.");
      }
      
      setProfile(userProfile);
      return userProfile;
    } catch (error) {
      console.error("Error fetching user profile in SessionContextProvider:", error);
      toast.error("Erreur lors du chargement de votre profil.");
      return null;
    }
  }, []);

  const revalidateSessionAndProfile = useCallback(async (currentSession: Session | null) => {
    // N'affiche l'écran de chargement global que lors du tout premier chargement.
    // Les re-validations (retour sur l'onglet, refresh de token) se font en arrière-plan
    // pour ne pas démonter l'application et perdre l'état des formulaires en cours.
    if (!hasInitializedRef.current) {
      setLoading(true);
    }
    if (currentSession) {
      setSession(currentSession);
      const userProfile = await fetchUserProfile(currentSession);

      if (userProfile) {
        const isAdmin = userProfile.role === 'admin';
        const isOnboardingComplete = userProfile.onboarding_status === 'live';

        // --- Redirection Logic ---
        if (isAdmin) {
          // Admins are redirected to their dashboard from login/onboarding pages
          if (location.pathname === '/login' || location.pathname === '/v4/login' || location.pathname === '/onboarding-status') {
            navigate('/admin');
          }
        } else {
          // Regular user logic
          if (!isOnboardingComplete) {
            // Les invitations et l’estimation restent accessibles. La checklist vérifie l’habilitation côté serveur.
            const isBillingChecklist = /^\/facturation\/cadence\/?$/.test(location.pathname);
            if (!isBillingChecklist && location.pathname !== '/onboarding-status' && location.pathname !== '/estimation' && !location.pathname.startsWith('/redeem-invite') && !location.pathname.startsWith('/rejoindre-espace')) {
              navigate('/onboarding-status');
            }
          } else {
            // Si onboarding terminé, ne pas rediriger s'il est sur /redeem-invite ou /rejoindre-espace
            if ((location.pathname === '/onboarding-status' || location.pathname === '/login' || location.pathname === '/v4/login') && !location.pathname.startsWith('/redeem-invite') && !location.pathname.startsWith('/rejoindre-espace')) {
              navigate('/');
            }
          }
        }

        // --- CGUV Check ---
        const cguvAccepted = userProfile.cguv_accepted_at;
        const cguvVersion = userProfile.cguv_version;
        if (!cguvAccepted || cguvVersion !== CURRENT_CGUV_VERSION) {
          setShowCguvModal(true);
        } else {
          setShowCguvModal(false);
        }

        // Les clients voient la carte une seule fois ; les admins peuvent la revoir à chaque chargement.
        setShowGreetingsModal(
          !greetingsDismissedRef.current && (isAdmin || !localStorage.getItem(greetingsSeenKey(userProfile.id)))
        );
      }
    } else {
      // No session, redirect to login if not already there
      setSession(null);
      setProfile(null);
      setShowCguvModal(false);
      setShowGreetingsModal(false);
      greetingsDismissedRef.current = false;
      setShowOnboardingConfetti(false);
      // Whitelist des pages publiques (pas de redirection)
      const publicPaths = ['/login', '/v4/login', '/prospect-signup', '/redeem-invite', '/rejoindre-espace', '/sites/', '/smart-pricing', '/logement/', '/signalement/', '/suivi', '/installer', '/keynote'];
      const isPublicPath = publicPaths.some((p) => location.pathname.startsWith(p));

      if (!isPublicPath) {
        navigate('/login');
      }
    }
    hasInitializedRef.current = true;
    setLoading(false);
  }, [fetchUserProfile, location.pathname, navigate]);

  // Heartbeat effect to update last_seen_at
  useEffect(() => {
    let intervalId: number | undefined;

    if (session) {
      // Update immediately on session load
      updateUserLastSeen();

      // Then update every 60 seconds
      intervalId = window.setInterval(() => {
        updateUserLastSeen();
      }, 60000);
    }

    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [session]);

  useEffect(() => {
    console.log("SessionContextProvider useEffect running.");
    let isMounted = true;

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, currentSession) => {
      if (!isMounted) return;
      console.log('Auth state changed:', event, { hasSession: !!currentSession });
      revalidateSessionAndProfile(currentSession);
    });

    supabase.auth.getSession().then(async ({ data: { session: initialSession } }) => {
      if (!isMounted) return;
      console.log("Initial getSession result:", { hasSession: !!initialSession });
      revalidateSessionAndProfile(initialSession);
    });

    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible') {
        console.log('Tab became visible. Re-checking session...');
        const { data: { session: refreshedSession } } = await supabase.auth.getSession();
        if (!isMounted) return;
        revalidateSessionAndProfile(refreshedSession);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [revalidateSessionAndProfile]);

  const handleAcceptCguv = async () => {
    console.log("Handling CGUV acceptance...");
    try {
      const wasFirstTimeAccepting = !profile?.cguv_accepted_at;

      const updatedProfile = await updateProfile({
        cguv_accepted_at: new Date().toISOString(),
        cguv_version: CURRENT_CGUV_VERSION,
      });

      setProfile(updatedProfile);
      setShowCguvModal(false);
      toast.success("Merci d'avoir accepté les conditions générales.");

      if (wasFirstTimeAccepting) {
        console.log("First time accepting CGUV, showing confetti.");
        setShowOnboardingConfetti(true);
      }
    } catch (error: any) {
      console.error("Error accepting CGUV:", error);
      toast.error(`Erreur lors de l'acceptation des CGUV : ${error.message}`);
    }
  };

  const handleCguvOpenChange = async (open: boolean) => {
    if (open) {
      setShowCguvModal(true);
      return;
    }

    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
      setSession(null);
      setProfile(null);
      setShowCguvModal(false);
      setShowGreetingsModal(false);
      setShowOnboardingConfetti(false);
      navigate('/login');
    } catch (error) {
      console.error('Error leaving CGUV:', error);
      toast.error("Impossible de vous déconnecter. Veuillez réessayer.");
    }
  };

  const handleDismissGreetingsModal = () => {
    greetingsDismissedRef.current = true;
    if (profile) localStorage.setItem(greetingsSeenKey(profile.id), '1');
    setShowGreetingsModal(false);
  };

  const loadingScreen = loading ? (
      <div className="min-h-screen flex flex-col bg-gray-100 dark:bg-gray-950">
        <div className="bg-white dark:bg-gray-800 p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between shadow-sm">
          <Skeleton className="h-8 w-32" />
          <div className="flex items-center space-x-4">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
        </div>
        <div className="flex-1 flex">
          <div className="w-64 bg-sidebar text-sidebar-foreground p-4 flex flex-col border-r border-sidebar-border shadow-lg hidden md:flex">
            <Skeleton className="h-8 w-48 mb-8" />
            <Skeleton className="h-10 w-full mb-2" />
            <Skeleton className="h-10 w-full mb-6" />
            <div className="space-y-2 flex-grow">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
            <div className="space-y-2 mt-auto pt-4 border-t border-sidebar-border">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          </div>
          <div className="flex-1 p-6 overflow-auto">
            <Skeleton className="h-10 w-1/3 mb-6" />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <Skeleton className="h-48 w-full" />
              <Skeleton className="h-48 w-full" />
              <Skeleton className="h-48 w-full" />
            </div>
            <Skeleton className="h-64 w-full mt-6" />
          </div>
        </div>
      </div>
  ) : null;

  return (
    <SessionContext.Provider value={{ session, loading, profile }}>
      <PwaSessionLock userId={session?.user.id} sessionLoading={loading && !session}>
      {loading ? loadingScreen : session && profile?.is_payment_suspended && profile.role !== 'admin' ? <AccountSuspendedScreen /> : <>
      {children}
      {showCguvModal && (
        <CGUVModal
          isOpen={showCguvModal}
          onOpenChange={handleCguvOpenChange}
          onAccept={handleAcceptCguv}
        />
      )}
      {showGreetingsModal && !showCguvModal && !showOnboardingConfetti && (
        <HolidayGreetingsModal
          name={profile?.first_name?.trim() || profile?.last_name?.trim() || ''}
          clientSince={profile?.contract_start_date}
          ownerId={profile && profile.role !== 'admin' ? profile.id : null}
          isOpen={showGreetingsModal}
          onDismiss={handleDismissGreetingsModal}
        />
      )}
      {showOnboardingConfetti && (
        <OnboardingConfettiDialog
          isOpen={showOnboardingConfetti}
          onClose={() => setShowOnboardingConfetti(false)}
        />
      )}
      </>}
      <Toaster />
      </PwaSessionLock>
    </SessionContext.Provider>
  );
};

export const useSession = () => {
  const context = useContext(SessionContext);
  if (context === undefined) {
    // Fallback pour éviter le crash si un composant est rendu hors provider
    console.warn('useSession called outside of SessionContextProvider. Returning fallback context.');
    return { session: null, loading: true, profile: null };
  }
  return context;
};