import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const endpoint = "https://kbdjwnfpgwzbxskiaddg.supabase.co/functions/v1/owner-site-climate";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ClimateRequestError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type ClimateSetting = { enabled: boolean; mode: "fixed" | "percent"; value: number };
type Assignment = { property_id: string; agency_id: string; environment: string; reservation_agency_id: string | null };
type Catalog = { agency_id: string; environment: string; properties: Record<string, unknown>[] };
type ClimateScope = { propertyId: string; agencyId: string; environment: string };

function sameUuid(value: unknown, expected: string) {
  return typeof value === "string" && uuid.test(value) && value.toLowerCase() === expected.toLowerCase();
}

export function parseClimateSetting(input: unknown): ClimateSetting | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const { enabled, mode, value } = input as Record<string, unknown>;
  if (typeof enabled !== "boolean" || (mode !== "fixed" && mode !== "percent") ||
      typeof value !== "number" || !Number.isInteger(value) ||
      (mode === "fixed" ? value < 100 || value > 5000 : value < 25 || value > 500)) return null;
  return { enabled, mode, value };
}

export function verifyClimateCatalog(assignment: Assignment, catalog: Catalog): ClimateScope {
  // The existing mapping stores the catalog key's agency, not necessarily the property's real agency.
  const property = catalog.properties.find(row => sameUuid(row.id, assignment.property_id));
  if (!sameUuid(catalog.agency_id, assignment.agency_id) || catalog.environment !== assignment.environment ||
      typeof property?.agency_id !== "string" || !uuid.test(property.agency_id) ||
      (assignment.reservation_agency_id !== null && !sameUuid(property.agency_id, assignment.reservation_agency_id))) {
    throw new ClimateRequestError(409, "Le logement, son agence ou son environnement ne correspond plus à l’attribution Cadence.");
  }
  return { propertyId: assignment.property_id, agencyId: property.agency_id, environment: assignment.environment };
}

export function readClimateResponse(input: unknown, scope: ClimateScope) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ClimateRequestError(502, "Le réglage reçu de Cadence n’est pas valide.");
  }
  const { property_id, agency_id, environment, can_edit, direct_site_listed, program_enabled, setting } = input as Record<string, unknown>;
  if (!sameUuid(property_id, scope.propertyId) || !sameUuid(agency_id, scope.agencyId) || environment !== scope.environment) {
    throw new ClimateRequestError(409, "Le réglage reçu ne correspond pas au logement, à l’agence ou à l’environnement de l’attribution.");
  }
  const parsed = parseClimateSetting(setting);
  if (!parsed || typeof can_edit !== "boolean" || typeof direct_site_listed !== "boolean" || typeof program_enabled !== "boolean") {
    throw new ClimateRequestError(502, "Le réglage reçu de Cadence n’est pas valide.");
  }
  const { updated_at } = setting as Record<string, unknown>;
  return {
    property_id: scope.propertyId,
    agency_id: scope.agencyId,
    environment: scope.environment,
    can_edit,
    direct_site_listed,
    program_enabled,
    setting: { ...parsed, ...(typeof updated_at === "string" ? { updated_at } : {}) },
  };
}

const upstreamErrors: Record<number, string> = {
  400: "Cadence a refusé le montant ou le mode de contribution.",
  401: "La clé privée Cadence est inactive ou expirée. Contactez votre gestionnaire.",
  403: "La clé Cadence ne permet pas de modifier ce réglage. Le titulaire doit autoriser les réglages climat dans Cadence.",
  404: "Ce logement est hors du périmètre de la clé Cadence ou n’est plus disponible.",
  409: "Ce logement doit être publié sur le site de réservation directe pour activer la contribution.",
  429: "Le quota commun Cadence est atteint. Réessayez dans 60 secondes.",
};

export async function handleClimate(
  db: SupabaseClient,
  body: Record<string, unknown>,
  userId: string,
  role: string,
  catalogForProperty: (params: { property_id: string }) => Promise<Catalog>,
) {
  const write = body.action === "climate_write";
  if (role !== "user") throw new ClimateRequestError(403, "Ce réglage est réservé au propriétaire attribué.");
  if (typeof body.assignment_id !== "string" || !uuid.test(body.assignment_id)) {
    throw new ClimateRequestError(400, "Attribution de logement invalide.");
  }
  const setting = write ? parseClimateSetting(body) : null;
  if (write && !setting) throw new ClimateRequestError(400, "Indiquez un montant de 1 à 50 € ou un pourcentage de 0,25 à 5 %.");

  const { data: assignment, error } = await db.from("channel_property_assignments")
    .select("property_id,agency_id,environment,reservation_agency_id")
    .eq("id", body.assignment_id).eq("client_profile_id", userId).maybeSingle();
  if (error) throw error;
  if (!assignment) throw new ClimateRequestError(403, "Ce logement n’est pas attribué à votre profil.");

  const key = Deno.env.get("OWNER_SITE_PROPERTIES_API_KEY")?.trim();
  if (!key) throw new ClimateRequestError(503, "La connexion climat à Cadence n’est pas encore configurée. Contactez votre gestionnaire.");
  const scope = verifyClimateCatalog(assignment, await catalogForProperty({ property_id: assignment.property_id }));
  const current = readClimateResponse(await callClimate(scope, key), scope);
  if (!setting) return current;
  if (!current.can_edit) throw new ClimateRequestError(403, upstreamErrors[403]);
  if (setting.enabled && !current.direct_site_listed) throw new ClimateRequestError(409, upstreamErrors[409]);
  const result = readClimateResponse(await callClimate(scope, key, setting), scope);
  if (setting.enabled !== result.setting.enabled || setting.mode !== result.setting.mode || setting.value !== result.setting.value) {
    throw new ClimateRequestError(502, "Cadence n’a pas confirmé le réglage demandé. Rechargez-le avant de réessayer.");
  }
  return result;
}

async function callClimate(scope: ClimateScope, key: string, setting?: ClimateSetting) {
  const url = new URL(endpoint);
  if (!setting) url.searchParams.set("property_id", scope.propertyId);

  let response: Response;
  try {
    response = await fetch(url, {
      method: setting ? "POST" : "GET",
      headers: { "x-api-key": key, Accept: "application/json", ...(setting ? { "Content-Type": "application/json" } : {}) },
      body: setting ? JSON.stringify({ property_id: scope.propertyId, ...setting }) : undefined,
      signal: AbortSignal.timeout(20000),
      redirect: "error",
    });
  } catch {
    console.warn("[owner-channel-proxy] climate request unavailable", { write: Boolean(setting) });
    throw new ClimateRequestError(502, "L’API Contribution climat de Cadence est indisponible. Réessayez plus tard.");
  }
  console.info("[owner-channel-proxy] climate response", { write: Boolean(setting), status: response.status });
  if (!response.ok) {
    const message = upstreamErrors[response.status];
    throw new ClimateRequestError(message ? response.status : 502, message ?? "L’API Contribution climat de Cadence est indisponible. Réessayez plus tard.");
  }
  return await response.json().catch(() => null) as unknown;
}
