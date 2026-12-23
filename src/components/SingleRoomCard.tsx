import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { House, ChevronRight } from 'lucide-react';
import type { UserRoom } from '@/lib/user-room-api';
import { getMyChannelProperties } from '@/lib/owner-channel-api';
import { channelPropertyPhotos } from '@/lib/channel-property-display';

export default function SingleRoomCard({ room }: { room: UserRoom }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  const { data: photo } = useQuery({
    queryKey: ['owner-room-thumbnail', room.user_id, room.id],
    queryFn: async () => {
      let cursor: string | null = null;
      do {
        const page = await getMyChannelProperties(cursor);
        const property = page.properties.find(item => item.user_room_id === room.id);
        if (property) return channelPropertyPhotos(property)[0]?.url ?? null;
        cursor = page.next_cursor;
      } while (cursor);
      return null;
    },
    staleTime: 60000,
    retry: false,
  });

  return (
    <Link to="/v4/logements" className="flex items-center gap-3 rounded-2xl border border-hk-100 bg-white p-3">
      <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-hk-50 text-hk-700">
        {photo && photo !== failedUrl ? <img src={photo} alt="" className="h-full w-full object-cover" onError={() => setFailedUrl(photo)} /> : <House size={22} aria-hidden="true" />}
      </span>
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-sm text-slate-900">{room.room_name}</strong>
        <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-600" />Live</span>
      </span>
      <ChevronRight size={18} className="text-hk-600" aria-hidden="true" />
    </Link>
  );
}
