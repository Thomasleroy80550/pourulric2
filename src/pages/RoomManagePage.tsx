import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Building2, Info, KeyRound, Lamp, BookText, Car, Shield, Sofa, BookOpen, Leaf } from 'lucide-react';
import MainLayout from '@/components/MainLayout';
import { useSession } from '@/components/SessionContextProvider';
import SuspendedAccountMessage from '@/components/SuspendedAccountMessage';
import ChannelPropertySummary from '@/components/ChannelPropertySummary';
import ChannelClimatePanel from '@/components/channel/ChannelClimatePanel';
import DigitalBookletManager from '@/components/DigitalBookletManager';
import { RoomGeneralInfoForm } from '@/components/RoomGeneralInfoForm';
import { RoomAccessInfoForm } from '@/components/RoomAccessInfoForm';
import { RoomFurnitureList } from '@/components/RoomFurnitureList';
import { RoomHouseRulesForm } from '@/components/RoomHouseRulesForm';
import { RoomParkingForm } from '@/components/RoomParkingForm';
import { RoomEquipmentForm } from '@/components/RoomEquipmentForm';
import { RoomSafetyForm } from '@/components/RoomSafetyForm';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getUserRooms } from '@/lib/user-room-api';
import { getMyChannelProperties, type ChannelProperty } from '@/lib/owner-channel-api';
import { channelPropertyEquipments, channelPropertyPhotos, channelPropertyTitle } from '@/lib/channel-property-display';
import { cn } from '@/lib/utils';

type Section = 'general' | 'climate' | 'access' | 'parking' | 'rules' | 'equipment' | 'furniture' | 'safety' | 'booklet';

const sections: { id: Section; label: string; description: string; icon: React.ElementType }[] = [
  { id: 'general', label: 'Infos Générales', description: 'Nom, capacité et description du logement.', icon: Info },
  { id: 'climate', label: 'Contribution climat', description: 'Proposer une contribution climat aux voyageurs.', icon: Leaf },
  { id: 'access', label: 'Accès & Wi-Fi', description: 'Codes, clés et connexion internet.', icon: KeyRound },
  { id: 'parking', label: 'Stationnement', description: 'Emplacement et modalités de stationnement.', icon: Car },
  { id: 'rules', label: 'Règlement', description: 'Règles de vie et consignes du séjour.', icon: BookText },
  { id: 'equipment', label: 'Équipements', description: 'Équipements mis à disposition des voyageurs.', icon: Sofa },
  { id: 'furniture', label: 'Inventaire Mobilier', description: 'Liste du mobilier et de son état.', icon: Lamp },
  { id: 'safety', label: 'Sécurité & Logistique', description: 'Consignes de sécurité et informations logistiques.', icon: Shield },
  { id: 'booklet', label: 'Livret d\'Accueil', description: 'Livret numérique envoyé aux voyageurs.', icon: BookOpen },
];

async function getAllMyChannelProperties(): Promise<ChannelProperty[]> {
  const properties: ChannelProperty[] = [];
  let cursor: string | null = null;
  do {
    const page = await getMyChannelProperties(cursor);
    properties.push(...page.properties);
    cursor = page.next_cursor;
  } while (cursor);
  return properties;
}

const RoomManagePage = () => {
  const { roomId } = useParams<{ roomId: string }>();
  const { profile } = useSession();
  const [activeSection, setActiveSection] = useState<Section>('general');

  const { data: rooms, isLoading, error } = useQuery({ queryKey: ['userRooms'], queryFn: getUserRooms });
  const room = rooms?.find(item => item.id === roomId);

  const { data: channelProperties = [] } = useQuery({
    queryKey: ['myChannelProperties', profile?.id],
    queryFn: getAllMyChannelProperties,
    enabled: Boolean(profile?.id && profile.role === 'user'),
    staleTime: 60 * 1000,
    retry: false,
  });
  const channelProperty = room ? channelProperties.find(property => property.user_room_id === room.id) : undefined;
  const climateAssignmentId = profile?.role === 'user' ? channelProperty?.assignment_id : undefined;

  const visibleSections = sections.filter(section =>
    !(section.id === 'booklet' && !profile?.digital_booklet_enabled) &&
    !(section.id === 'climate' && !climateAssignmentId)
  );
  const current = visibleSections.find(section => section.id === activeSection) ?? visibleSections[0];

  if (profile?.is_payment_suspended) {
    return (
      <MainLayout>
        <SuspendedAccountMessage />
      </MainLayout>
    );
  }

  if (isLoading) {
    return (
      <MainLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-[480px] w-full" />
        </div>
      </MainLayout>
    );
  }

  if (error || !room) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-3xl space-y-4 py-8">
          <Alert variant="destructive">
            <AlertTitle>Logement introuvable</AlertTitle>
            <AlertDescription>{error?.message || 'Ce logement n’est pas disponible pour votre compte.'}</AlertDescription>
          </Alert>
          <Button asChild variant="outline"><Link to="/my-rooms">Retour à mes logements</Link></Button>
        </div>
      </MainLayout>
    );
  }

  const photo = channelProperty ? channelPropertyPhotos(channelProperty)[0] : undefined;
  const displayName = channelProperty ? channelPropertyTitle(channelProperty) : room.room_name;

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-4">
            <Button asChild variant="ghost" size="icon" className="mt-1 shrink-0" aria-label="Retour à mes logements">
              <Link to="/my-rooms"><ArrowLeft className="h-5 w-5" /></Link>
            </Button>
            {photo ? (
              <img src={photo.url} alt={photo.caption || displayName} className="h-16 w-24 shrink-0 rounded-lg border object-cover sm:h-20 sm:w-32" />
            ) : (
              <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-lg border bg-muted/40 sm:h-20 sm:w-32">
                <Building2 className="h-7 w-7 text-muted-foreground" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">{displayName}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="truncate">{room.room_name}</span>
                {channelProperty && <Badge variant="secondary" className="h-5 text-[11px]">Données Cadence</Badge>}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <nav className="shrink-0 lg:sticky lg:top-4 lg:w-64" aria-label="Réglages du logement">
            <div className="flex gap-1.5 overflow-x-auto rounded-xl border bg-card p-2 lg:block lg:space-y-1 lg:overflow-visible">
              {visibleSections.map((section) => {
                const active = current.id === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setActiveSection(section.id)}
                    className={cn(
                      'flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors lg:w-full',
                      active
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )}
                  >
                    <section.icon className={cn('h-4 w-4 shrink-0', !active && 'text-muted-foreground')} />
                    <span className="whitespace-nowrap lg:whitespace-normal">{section.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="min-w-0 flex-1 rounded-xl border bg-card">
            <div className="border-b px-4 py-3 sm:px-6">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <current.icon className="h-4 w-4 text-primary" />
                {current.label}
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">{current.description}</p>
            </div>
            <div className="p-4 sm:p-6">
              {current.id === 'general' && (
                <div className="space-y-6">
                  <ChannelPropertySummary property={channelProperty} allowPhotoReorder={profile?.role === 'admin' && Boolean(channelProperty)} />
                  <RoomGeneralInfoForm room={room} />
                </div>
              )}
              {current.id === 'climate' && climateAssignmentId && <ChannelClimatePanel key={climateAssignmentId} assignmentId={climateAssignmentId} />}
              {current.id === 'access' && <RoomAccessInfoForm room={room} />}
              {current.id === 'parking' && <RoomParkingForm room={room} />}
              {current.id === 'rules' && <RoomHouseRulesForm room={room} />}
              {current.id === 'equipment' && (
                <div className="space-y-6">
                  {channelProperty ? (
                    (() => {
                      const equipments = channelPropertyEquipments(channelProperty);
                      return (
                        <section className="rounded-xl border bg-muted/20 p-4">
                          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Équipements Cadence</p>
                          {equipments.length > 0 ? (
                            <div className="mt-3 flex flex-wrap gap-2">
                              {equipments.map(equipment => <Badge key={equipment} variant="secondary">{equipment}</Badge>)}
                            </div>
                          ) : (
                            <p className="mt-3 text-sm text-muted-foreground">L’API Cadence actuelle ne renvoie pas les équipements de ce logement.</p>
                          )}
                          <p className="mt-3 text-xs text-muted-foreground">Ces données sont en lecture seule pour le client.</p>
                        </section>
                      );
                    })()
                  ) : (
                    <RoomEquipmentForm room={room} />
                  )}
                </div>
              )}
              {current.id === 'furniture' && <RoomFurnitureList userRoomId={room.id} />}
              {current.id === 'safety' && <RoomSafetyForm room={room} />}
              {current.id === 'booklet' && <DigitalBookletManager />}
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};

export default RoomManagePage;
