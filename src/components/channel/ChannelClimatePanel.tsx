import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Leaf, Loader2 } from "lucide-react";
import { useSession } from "@/components/SessionContextProvider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { getChannelClimate, saveChannelClimate, type ChannelClimateSetting } from "@/lib/channel-features-api";

type Mode = ChannelClimateSetting["mode"];
type Draft = { enabled: boolean; mode: Mode; amount: string };
const modes = {
  fixed: { label: "Montant fixe (€)", min: 100, max: 5000, example: "2,00", range: "De 1 à 50 € par séjour." },
  percent: { label: "Pourcentage du séjour (%)", min: 25, max: 500, example: "1,00", range: "De 0,25 à 5 % du total du séjour avant contribution." },
};

function toDraft(setting: ChannelClimateSetting): Draft {
  return { enabled: setting.enabled, mode: setting.mode, amount: (setting.value / 100).toFixed(2).replace(".", ",") };
}

function toApiValue(amount: string) {
  if (!/^\d{1,2}(?:[,.]\d{1,2})?$/.test(amount.trim())) return null;
  const [integer, decimals = ""] = amount.trim().split(/[,.]/);
  return Number(integer) * 100 + Number(decimals.padEnd(2, "0"));
}

export default function ChannelClimatePanel({ assignmentId }: { assignmentId: string }) {
  const { profile } = useSession();
  const queryClient = useQueryClient();
  const id = useId();
  const [draft, setDraft] = useState<Draft | null>(null);
  const queryKey = ["channel-climate", profile?.id, assignmentId];
  const climate = useQuery({
    queryKey,
    queryFn: () => getChannelClimate(assignmentId),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const save = useMutation({
    mutationFn: (setting: ChannelClimateSetting) => saveChannelClimate(assignmentId, setting),
    onSuccess: result => {
      queryClient.setQueryData(queryKey, result);
      setDraft(null);
    },
  });

  const data = climate.data;
  const form = data ? draft ?? toDraft(data.setting) : null;
  const mode = form ? modes[form.mode] : null;
  const value = form ? toApiValue(form.amount) : null;
  const valid = mode && value !== null && value >= mode.min && value <= mode.max;
  const changed = data && form && (form.enabled !== data.setting.enabled || form.mode !== data.setting.mode || value !== data.setting.value);
  const activationBlocked = data && form?.enabled && !data.direct_site_listed;
  const canSave = data?.can_edit && changed && valid && !activationBlocked && !save.isPending && !climate.isFetching;

  const update = (patch: Partial<Draft>) => {
    if (!form) return;
    setDraft({ ...form, ...patch });
    save.reset();
  };

  return (
    <Card className="overflow-hidden rounded-2xl border-emerald-900/15 shadow-sm">
      <CardHeader className="relative isolate overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-700 px-5 py-4 sm:px-6">
        <Leaf aria-hidden="true" strokeWidth={0.8} className="pointer-events-none absolute -right-3 -top-9 -z-10 h-48 w-48 -rotate-12 text-emerald-200/10" />
        <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[.18em] text-emerald-200"><Leaf className="h-4 w-4" aria-hidden="true" /> Séjour · Participation facultative</div>
        <CardTitle className="text-2xl font-semibold tracking-tight text-white">Contribution climat</CardTitle>
        <CardDescription className="max-w-2xl text-sm leading-relaxed text-emerald-50">Le voyageur choisit de contribuer et paie séparément. Vous ne financez pas la contribution et sa destination ne peut pas être modifiée.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 p-4 sm:p-5">
        <p className="border-l-2 border-emerald-500 pl-3 text-sm leading-relaxed"><strong>Un badge sur votre annonce.</strong> Lorsque la contribution est disponible pour votre logement, un badge indique aux voyageurs, sur le site de réservation, qu’ils peuvent y participer.</p>
        {climate.isPending && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement du réglage Cadence…</p>}
        {climate.isError && (
          <Alert variant="destructive" role="alert">
            <AlertTitle>Impossible de lire le réglage</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>{climate.error.message}</p>
              <Button type="button" variant="outline" size="sm" disabled={climate.isFetching} onClick={() => void climate.refetch()}>Réessayer</Button>
            </AlertDescription>
          </Alert>
        )}
        {data && form && mode && (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b pb-3">
              <Badge variant="secondary">{data.setting.enabled ? "Choix enregistré : proposer" : "Choix enregistré : ne pas proposer"}</Badge>
              <Badge variant="outline" className={data.program_enabled ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-amber-300 bg-amber-50 text-amber-900"}>{data.program_enabled ? "Programme activé dans Cadence" : "Collecte en pause dans Cadence"}</Badge>
              <Badge variant="outline">{data.direct_site_listed ? "Logement publié" : "Logement non publié"}</Badge>
            </div>
            {!data.can_edit && (
              <p className="rounded-md bg-muted px-3 py-2 text-sm">Lecture seule. Le titulaire de la clé doit autoriser les réglages climat dans Cadence pour permettre les modifications.</p>
            )}
            {!data.program_enabled && (
              <p className="text-sm text-muted-foreground">La collecte reste en pause jusqu’à ce que le titulaire valide le programme dans Cadence pour le compte Stripe et le mode utilisés.</p>
            )}
            {!data.direct_site_listed && (
              <p className="text-sm text-muted-foreground">Publiez d’abord le logement sur le site de réservation directe pour pouvoir activer la contribution.</p>
            )}
            <form className="space-y-4" onSubmit={event => {
              event.preventDefault();
              if (canSave && value !== null) save.mutate({ enabled: form.enabled, mode: form.mode, value });
            }}>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-600/20 bg-emerald-500/5 px-4 py-3">
                <Label htmlFor={`${id}-enabled`} className="cursor-pointer font-semibold">Proposer une contribution climat</Label>
                <Switch className="data-[state=checked]:bg-emerald-700" id={`${id}-enabled`} checked={form.enabled} disabled={!data.can_edit || save.isPending || (!data.direct_site_listed && !form.enabled)} onCheckedChange={enabled => update({ enabled })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor={`${id}-mode`}>Mode de calcul</Label>
                  <Select value={form.mode} disabled={!data.can_edit || save.isPending || Boolean(activationBlocked)} onValueChange={(next: Mode) => update({ mode: next, amount: next === data.setting.mode ? toDraft(data.setting).amount : modes[next].example })}>
                    <SelectTrigger id={`${id}-mode`}><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fixed">{modes.fixed.label}</SelectItem>
                      <SelectItem value="percent">{modes.percent.label}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`${id}-amount`}>{form.mode === "fixed" ? "Montant par séjour (€)" : "Pourcentage du séjour (%)"}</Label>
                  <Input id={`${id}-amount`} inputMode="decimal" value={form.amount} placeholder={mode.example} maxLength={5} disabled={!data.can_edit || save.isPending || Boolean(activationBlocked)} aria-describedby={`${id}-range`} aria-invalid={Boolean(draft && !valid)} onChange={event => update({ amount: event.target.value })} />
                  <p id={`${id}-range`} className={`text-xs ${draft && !valid ? "text-destructive" : "text-muted-foreground"}`}>{mode.range} {draft && !valid && "Utilisez au plus deux décimales."}</p>
                </div>
              </div>
              <details className="rounded-lg bg-muted/50 px-3 py-2"><summary className="cursor-pointer text-xs font-medium">Conditions d’affichage et de calcul</summary><p className="mt-2 text-xs leading-relaxed text-muted-foreground">L’activation du réglage ne garantit pas l’affichage de l’option : le site doit être autorisé dans Stripe. Cadence arrondit au centime, plafonne la contribution à 50 € et au total du séjour, et n’affiche pas d’option en dessous de 1 €.</p></details>
              {save.isError && <p role="alert" className="text-sm text-destructive">{save.error.message}</p>}
              {save.isSuccess && <p role="status" className="text-sm">Réglage enregistré dans Cadence.</p>}
              {data.can_edit && (
                <Button type="submit" className="w-full rounded-lg bg-emerald-800 text-white hover:bg-emerald-900 sm:w-auto" disabled={!canSave}>
                  {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                  {save.isPending ? "Enregistrement…" : "Enregistrer le réglage"}
                </Button>
              )}
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
