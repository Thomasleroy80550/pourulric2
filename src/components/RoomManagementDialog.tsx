import { useState } from 'react';
import { UserRoom } from '@/lib/user-room-api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { RoomGeneralInfoForm } from './RoomGeneralInfoForm';
import { RoomAccessInfoForm } from './RoomAccessInfoForm';
import { RoomFurnitureList } from './RoomFurnitureList';
import { RoomHouseRulesForm } from './RoomHouseRulesForm';
import { RoomParkingForm } from './RoomParkingForm';
import { RoomEquipmentForm } from './RoomEquipmentForm';
import { RoomSafetyForm } from './RoomSafetyForm';
import { Info, KeyRound, Lamp, BookText, Car, Shield, Sofa, BookOpen, Leaf, Building2 } from 'lucide-react';
import { useSession } from './SessionContextProvider';
import DigitalBookletManager from './DigitalBookletManager';
import ChannelPropertySummary from './ChannelPropertySummary';
import ChannelClimatePanel from './channel/ChannelClimatePanel';
import type { ChannelProperty } from '@/lib/owner-channel-api';
import { channelPropertyEquipments, channelPropertyPhotos, channelPropertyTitle } from '@/lib/channel-property-display';
import { Badge } from '@/components/ui/badge';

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

interface RoomManagementDialogProps {
  room: UserRoom;
  channelProperty?: ChannelProperty;
}

export function RoomManagementDialog({ room, channelProperty }: RoomManagementDialogProps) {
  const [activeSection, setActiveSection] = useState<Section>('general');
  const { profile } = useSession();
  const climateAssignmentId = profile?.role === 'user' ? channelProperty?.assignment_id : undefined;
  const visibleSections = sections.filter(section =>
    !(section.id === 'booklet' && !profile?.digital_booklet_enabled) &&
    !(section.id === 'climate' && !climateAssignmentId)
  );
  const current = visibleSections.find(section => section.id === activeSection) ?? visibleSections[0];
  const photo = channelProperty ? channelPropertyPhotos(channelProperty)[0] : undefined;
  const displayName = channelProperty ? channelPropertyTitle(channelProperty) : room.room_name;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>Gérer le logement</Button>
      </DialogTrigger>
      <DialogContent className="max-w-7xl h-[85dvh] flex flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b bg-muted/40 p-4 pr-12 sm:px-6">
          <div className="flex items-center gap-4">
            {photo ? (
              <img src={photo.url} alt={photo.caption || displayName} className="h-14 w-20 shrink-0 rounded-lg border object-cover sm:h-16 sm:w-24" />
            ) : (
              <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg border bg-background sm:h-16 sm:w-24">
                <Building2 className="h-6 w-6 text-muted-foreground" />
              </div>
            )}
            <div className="min-w-0">
              <DialogTitle className="truncate text-xl sm:text-2xl">{displayName}</DialogTitle>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground sm:text-sm">
                <span className="truncate">{room.room_name}</span>
                {channelProperty && <Badge variant="secondary" className="h-5 text-[11px]">Données Cadence</Badge>}
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden sm:flex-row">
          <nav className="shrink-0 border-b bg-muted/20 p-2 sm:w-60 sm:overflow-y-auto sm:border-b-0 sm:border-r sm:p-3" aria-label="Réglages du logement">
            <div className="flex gap-1.5 overflow-x-auto pb-1 sm:block sm:space-y-1 sm:overflow-visible sm:pb-0">
              {visibleSections.map((section) => {
                const active = current.id === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setActiveSection(section.id)}
                    className={cn(
                      'flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors sm:w-full',
                      active
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )}
                  >
                    <section.icon className={cn('h-4 w-4 shrink-0', !active && 'text-muted-foreground')} />
                    <span className="whitespace-nowrap sm:whitespace-normal">{section.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto">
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
      </DialogContent>
    </Dialog>
  );
}
