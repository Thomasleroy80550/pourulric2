import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Building2, Info, KeyRound, Lamp, BookText, Car, Shield, Sofa, BookOpen, Leaf, Images } from 'lucide-react';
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

type Section = 'gallery' | 'general' | 'climate' | 'access' | 'parking' | 'rules' | 'equipment' | 'furniture' | 'safety' | 'booklet';

interface SectionDef {
  id: Section;
  label: string;
  description: string;
  icon: React.ElementType;
  tint: string;
}

const sectionGroups: { title: string; sections: SectionDef[] }[] = [
  {
    title: 'Logement',
    sections: [
      { id: 'general', label: 'Infos Générales', description: 'Choisissez le type de logement, indiquez si un manuel est disponible et précisez les consignes du séjour.', icon: Info, tint: 'bg-sky-100 text-sky-700' },
      { id: 'gallery', label: 'Galerie', description: 'Photos du logement.', icon: Images, tint: 'bg-teal-100 text-teal-700' },
      { id: 'equipment', label: 'Équipements', description: 'Équipements mis à disposition des voyageurs.', icon: Sofa, tint: 'bg-violet-100 text-violet-700' },
      { id: 'furniture', label: 'Inventaire Mobilier', description: 'Liste du mobilier et de son état.', icon: Lamp, tint: 'bg-amber-100 text-amber-700' },
      { id: 'rules', label: 'Règlement', description: 'Règles de vie et consignes du séjour.', icon: BookText, tint: 'bg-rose-100 text-rose-700' },
    ],
  },
  {
    title: 'Voyageurs',
    sections: [
      { id: 'access', label: 'Accès & Wi-Fi', description: 'Codes, clés et connexion internet.', icon: KeyRound, tint: 'bg-cyan-100 text-cyan-700' },
      { id: 'parking', label: 'Stationnement', description: 'Emplacement et modalités de stationnement.', icon: Car, tint: 'bg-indigo-100 text-indigo-700' },
      { id: 'safety', label: 'Sécurité & Logistique', description: 'Consignes de sécurité et informations logistiques.', icon: Shield, tint: 'bg-orange-100 text-orange-700' },
      { id: 'booklet', label: 'Livret d\'Accueil', description: 'Livret numérique envoyé aux voyageurs.', icon: BookOpen, tint: 'bg-fuchsia-100 text-fuchsia-700' },
    ],
  },
  {
    title: 'Cadence',
    sections: [
      { id: 'climate', label: 'Contribution climat', description: 'Proposer une contribution climat aux voyageurs.', icon: Leaf, tint: 'bg-emerald-100 text-emerald-700' },
    ],
  },
];

const allSections = sectionGroups.flatMap(group => group.sections);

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

  const { data: channelProperties = [], isLoading: photosLoading, isError: photosError, refetch: reloadPhotos } = useQuery({
    queryKey: ['myChannelProperties', profile?.id],
    queryFn: getAllMyChannelProperties,
    enabled: Boolean(profile?.id && profile.role === 'user'),
    staleTime: 60 * 1000,
    retry: false,
  });
  const channelProperty = room ? channelProperties.find(property => property.user_room_id === room.id) : undefined;
  const climateAssignmentId = profile?.role === 'user' ? channelProperty?.assignment_id : undefined;

  const isVisible = (section: SectionDef) =>
    !(section.id === 'booklet' && !profile?.digital_booklet_enabled) &&
    !(section.id === 'climate' && !climateAssignmentId);
  const visibleGroups = sectionGroups
    .map(group => ({ ...group, sections: group.sections.filter(isVisible) }))
    .filter(group => group.sections.length > 0);
  const visibleSections = visibleGroups.flatMap(group => group.sections);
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

  const photos = channelProperty ? channelPropertyPhotos(channelProperty) : [];
  const photo = photos[0];
  const displayName = channelProperty ? channelPropertyTitle(channelProperty) : room.room_name;

  const navButton = (section: SectionDef) => {
    const active = current.id === section.id;
    return (
      <button
        key={section.id}
        type="button"
        aria-current={active ? 'page' : undefined}
        onClick={() => setActiveSection(section.id)}
        className={cn(
          'flex shrink-0 items-center gap-2 rounded-lg px-2.5 py-1 text-left text-[13px] font-medium transition-all lg:w-full',
          active
            ? 'bg-primary/10 text-primary shadow-sm ring-1 ring-primary/20'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
        )}
      >
        <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-md', section.tint)}>
          <section.icon className="h-3.5 w-3.5" />
        </span>
        <span className="whitespace-nowrap lg:whitespace-normal">{section.label}</span>
      </button>
    );
  };

  return (
    <MainLayout>
      <div className="w-full min-w-0 space-y-3">
        <header className="flex items-center gap-3 rounded-xl border bg-gradient-to-r from-primary/5 via-card to-card p-2 shadow-sm sm:px-3">
          <Button asChild variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Retour à mes logements">
            <Link to="/my-rooms"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          {photo ? (
            <img src={photo.url} alt={photo.caption || displayName} className="h-10 w-14 shrink-0 rounded-md border object-cover" />
          ) : (
            <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md border bg-primary/5">
              <Building2 className="h-4 w-4 text-primary/40" />
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="truncate text-sm font-bold tracking-tight sm:text-base">{displayName}</h1>
            {channelProperty && (
              <Badge className="h-4 bg-emerald-100 px-1.5 text-[10px] font-medium text-emerald-700 hover:bg-emerald-100">
                <span className="mr-1 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Connecté à Cadence
              </Badge>
            )}
            {displayName !== room.room_name && <span className="hidden truncate text-xs text-muted-foreground sm:inline">{room.room_name}</span>}
          </div>
        </header>

        <div className="flex flex-col gap-2 lg:grid lg:grid-cols-[210px_minmax(0,1fr)] lg:items-start">
          <nav className="lg:sticky lg:top-4" aria-label="Réglages du logement">
            <div className="flex gap-1.5 overflow-x-auto rounded-xl border bg-card p-1.5 shadow-sm lg:block lg:space-y-2 lg:overflow-visible">
              {visibleGroups.map(group => (
                <div key={group.title} className="flex gap-1.5 lg:block">
                  <p className="hidden px-2.5 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground lg:block">{group.title}</p>
                  <div className="flex gap-1.5 lg:block lg:space-y-0.5">{group.sections.map(navButton)}</div>
                </div>
              ))}
            </div>
          </nav>

          <div className="min-w-0 flex-1 overflow-hidden rounded-xl border bg-card shadow-sm">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b bg-muted/30 px-3 py-2">
              <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-md', current.tint)}>
                <current.icon className="h-3.5 w-3.5" />
              </span>
              <h2 className="text-sm font-semibold">{current.label}</h2>
              <p className="basis-full text-xs leading-relaxed text-muted-foreground sm:basis-auto sm:flex-1">{current.description}</p>
            </div>
            <div className="p-3 sm:p-4">
              {current.id === 'general' && (
                <div className="space-y-3">
                  <RoomGeneralInfoForm key={room.id} room={room} />
                  {channelProperty && (
                    <details className="rounded-lg border bg-muted/20">
                      <summary className="cursor-pointer rounded-lg px-4 py-2.5 text-sm font-medium text-primary focus-visible:outline-primary">Photos et fiche Cadence</summary>
                      <ChannelPropertySummary property={channelProperty} allowPhotoReorder={profile?.role === 'admin'} />
                    </details>
                  )}
                </div>
              )}
              {current.id === 'climate' && climateAssignmentId && <ChannelClimatePanel key={climateAssignmentId} assignmentId={climateAssignmentId} />}
              {current.id === 'gallery' && (photosLoading ? <p role="status" className="text-sm text-muted-foreground">Chargement des photos…</p> : photosError ? <div role="alert" className="space-y-2"><p>Impossible de charger les photos Cadence.</p><Button variant="outline" onClick={() => void reloadPhotos()}>Réessayer</Button></div> : photos.length ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                  {photos.map((image, index) => (
                    <figure key={image.url} className="min-w-0 overflow-hidden rounded-lg border bg-card">
                      <img src={image.url} alt={image.caption || (displayName + ' — photo ' + (index + 1))} loading="lazy" className="aspect-[3/2] w-full object-cover" />
                      <figcaption className="truncate px-3 py-2 text-xs text-muted-foreground">{image.caption || ('Photo ' + (index + 1))}</figcaption>
                    </figure>
                  ))}
                </div>
              ) : <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Aucune photo disponible pour ce logement.</p>)}
              {current.id === 'access' && <RoomAccessInfoForm room={room} />}
              {current.id === 'parking' && <RoomParkingForm room={room} />}
              {current.id === 'rules' && <RoomHouseRulesForm room={room} />}
              {current.id === 'equipment' && (
                <div className="space-y-6">
                  {channelProperty ? (
                    (() => {
                      const equipments = channelPropertyEquipments(channelProperty);
                      return (
                        <section className="rounded-xl border bg-violet-50/60 p-4">
                          <p className="text-xs font-medium uppercase tracking-wide text-violet-700">Équipements Cadence</p>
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
