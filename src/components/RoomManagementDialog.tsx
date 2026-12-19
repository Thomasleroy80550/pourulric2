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
import { Info, KeyRound, Lamp, BookText, Car, Shield, Sofa, BookOpen, Leaf } from 'lucide-react';
import { useSession } from './SessionContextProvider';
import DigitalBookletManager from './DigitalBookletManager';
import ChannelPropertySummary from './ChannelPropertySummary';
import ChannelClimatePanel from './channel/ChannelClimatePanel';
import type { ChannelProperty } from '@/lib/owner-channel-api';
import { channelPropertyEquipments } from '@/lib/channel-property-display';
import { Badge } from '@/components/ui/badge';

type Section = 'general' | 'climate' | 'access' | 'parking' | 'rules' | 'equipment' | 'furniture' | 'safety' | 'booklet';

const sections: { id: Section; label: string; icon: React.ElementType }[] = [
  { id: 'general', label: 'Infos Générales', icon: Info },
  { id: 'climate', label: 'Contribution climat', icon: Leaf },
  { id: 'access', label: 'Accès & Wi-Fi', icon: KeyRound },
  { id: 'parking', label: 'Stationnement', icon: Car },
  { id: 'rules', label: 'Règlement', icon: BookText },
  { id: 'equipment', label: 'Équipements', icon: Sofa },
  { id: 'furniture', label: 'Inventaire Mobilier', icon: Lamp },
  { id: 'safety', label: 'Sécurité & Logistique', icon: Shield },
  { id: 'booklet', label: 'Livret d\'Accueil', icon: BookOpen },
];

interface RoomManagementDialogProps {
  room: UserRoom;
  channelProperty?: ChannelProperty;
}

export function RoomManagementDialog({ room, channelProperty }: RoomManagementDialogProps) {
  const [activeSection, setActiveSection] = useState<Section>('general');
  const { profile } = useSession();
  const climateAssignmentId = profile?.role === 'user' ? channelProperty?.assignment_id : undefined;
  const sectionToShow = activeSection === 'climate' && !climateAssignmentId ? 'general' : activeSection;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>Gérer le logement</Button>
      </DialogTrigger>
      <DialogContent className="max-w-7xl h-[80vh] flex flex-col p-0">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="text-2xl">Gérer : {room.room_name}</DialogTitle>
        </DialogHeader>
        <div className="flex min-h-0 flex-grow flex-col overflow-hidden sm:flex-row">
          <nav className="flex gap-2 overflow-x-auto border-b p-2 sm:block sm:w-1/4 sm:space-y-2 sm:overflow-y-auto sm:border-b-0 sm:border-r sm:p-4" aria-label="Réglages du logement">
            {sections.map((section) => {
              if ((section.id === 'booklet' && !profile?.digital_booklet_enabled) || (section.id === 'climate' && !climateAssignmentId)) {
                return null;
              }
              return (
                <Button
                  key={section.id}
                  variant={sectionToShow === section.id ? 'secondary' : 'ghost'}
                  className="shrink-0 justify-start sm:h-auto sm:w-full sm:whitespace-normal sm:text-left"
                  aria-pressed={sectionToShow === section.id}
                  onClick={() => setActiveSection(section.id)}
                >
                  <section.icon className="mr-2 h-4 w-4 shrink-0" />
                  {section.label}
                </Button>
              );
            })}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:w-3/4 sm:p-6">
            {sectionToShow === 'general' && (
              <div className="space-y-6">
                <ChannelPropertySummary property={channelProperty} allowPhotoReorder={profile?.role === 'admin' && Boolean(channelProperty)} />
                <RoomGeneralInfoForm room={room} />
              </div>
            )}
            {sectionToShow === 'climate' && climateAssignmentId && <ChannelClimatePanel key={climateAssignmentId} assignmentId={climateAssignmentId} />}
            {sectionToShow === 'access' && <RoomAccessInfoForm room={room} />}
            {sectionToShow === 'parking' && <RoomParkingForm room={room} />}
            {sectionToShow === 'rules' && <RoomHouseRulesForm room={room} />}
            {sectionToShow === 'equipment' && (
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
            {sectionToShow === 'furniture' && <RoomFurnitureList userRoomId={room.id} />}
            {sectionToShow === 'safety' && <RoomSafetyForm room={room} />}
            {sectionToShow === 'booklet' && <DigitalBookletManager />}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}