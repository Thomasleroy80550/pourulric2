import React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Home,
  FileText,
  Star,
  MessageCircle,
  Settings,
  HelpCircle,
  LogOut,
  ChevronRight,
  Lightbulb,
  Headset,
  Gift,
  Snowflake,
} from "lucide-react";
import { WINTER_FORM_PATH } from "@/lib/winter-season";
import V4Layout from "./V4Layout";
import PushSettingV4 from "./PushSettingV4";
import RateAppV4 from "./RateAppV4";
import { useSession } from "@/components/SessionContextProvider";
import { supabase } from "@/integrations/supabase/client";
import { useV4Rooms, useV4Reviews } from "./v4-data";
import HandoverPdfDownload from "@/components/HandoverPdfDownload";

const MoreV4: React.FC = () => {
  const navigate = useNavigate();
  const { profile } = useSession();
  const { data: rooms } = useV4Rooms();
  const { data: reviews } = useV4Reviews();

  const firstName = profile?.first_name ?? "";
  const lastName = profile?.last_name ?? "";
  const initials =
    `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || "HK";

  const rated = (reviews ?? []).filter((r) => r.rating > 0);
  const average =
    rated.length > 0
      ? Math.round((rated.reduce((a, r) => a + r.rating, 0) / rated.length) * 10) / 10
      : null;

  const sections = [
    [
      {
        icon: Home,
        label: "Mes logements",
        sub: rooms
          ? `${rooms.length} logement${rooms.length > 1 ? "s" : ""}`
          : "",
        to: "/v4/logements",
      },
      {
        icon: FileText,
        label: "Mes relevés",
        sub: "Historique de vos versements",
        to: "/v4/finances",
      },
      {
        icon: Gift,
        label: "Parrainage",
        sub: "Gagnez jusqu’à 160 € dans votre Wallet",
        to: "/v4/plus/parrainage",
      },
      {
        icon: Star,
        label: "Mes avis",
        sub: average
          ? `${average.toLocaleString("fr-FR")}/5 (${(reviews ?? []).length} avis)`
          : "Vos avis voyageurs",
        to: "/v4/avis",
      },
      {
        icon: Headset,
        label: "Chat avec l'équipe",
        sub: "Écrivez-nous, on vous répond vite !",
        to: "/v4/chat",
      },
      {
        icon: MessageCircle,
        label: "Contacter mon équipe",
        sub: "Messages, téléphone, aide",
        to: "/v4/contact",
      },
      {
        icon: Lightbulb,
        label: "Boîte à idées",
        sub: "Proposez, votez : on développe !",
        to: "/v4/idees",
      },
    ],
    [
      {
        icon: Settings,
        label: "Paramètres",
        sub: "Profil, coordonnées",
        to: "/v4/parametres",
      },
      {
        icon: HelpCircle,
        label: "Aide & support",
        sub: "FAQ, contact, rendez-vous",
        to: "/v4/aide",
      },
    ],
  ];

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/login");
  };

  return (
    <V4Layout>
      <div className="space-y-4 px-4 pt-5">
        <h1 className="text-2xl font-bold text-slate-900">Plus</h1>
        <p className="!mt-1 text-sm text-slate-600">Mon espace propriétaire</p>

        {/* Profil */}
        <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-hk-100 text-sm font-bold text-hk-700">
            {initials}
          </span>
          <div>
            <p className="font-semibold text-slate-900">
              {firstName} {lastName}
            </p>
            <p className="text-sm text-slate-500">Propriétaire</p>
          </div>
        </div>

        <Link to={WINTER_FORM_PATH} className="flex items-center gap-3 rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-50 to-cyan-50 p-4 text-sky-950">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700"><Snowflake className="h-6 w-6" /></span>
          <div className="flex-1"><p className="text-sm font-semibold">Hivernage 2027</p><p className="text-xs text-sky-700">Formulaire et logements déjà renseignés</p></div>
          <ChevronRight className="h-4 w-4 shrink-0" />
        </Link>

        {/* Sections */}
        {sections.map((items, i) => (
          <div key={i} className="rounded-2xl border border-hk-100 bg-white shadow-sm">
            <h2 className="border-b border-slate-100 px-4 py-3 text-lg font-semibold">{i === 0 ? "Mes services Hello Keys" : "Mon compte"}</h2>
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left last:border-0"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-hk-50 text-hk-700">
                    <Icon size={18} />
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {item.label}
                    </p>
                    {item.sub && (
                      <p className="text-xs text-slate-400">{item.sub}</p>
                    )}
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                </Link>
              );
            })}
          </div>
        ))}

        {/* Notifications push */}
        <HandoverPdfDownload />
        <PushSettingV4 />

        {/* Noter l'application */}
        <RateAppV4 />

        {/* Déconnexion */}
        <button
          onClick={handleSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-red-50 py-3.5 font-semibold text-red-500"
        >
          <LogOut className="h-4 w-4" />
          Se déconnecter
        </button>
      </div>
    </V4Layout>
  );
};

export default MoreV4;
