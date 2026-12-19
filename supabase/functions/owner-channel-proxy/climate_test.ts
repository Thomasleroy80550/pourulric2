import { ClimateRequestError, parseClimateSetting, readClimateResponse, verifyClimateCatalog } from "./climate.ts";

const propertyId = "11111111-1111-4111-8111-111111111111";
const keyAgency = "22222222-2222-4222-8222-222222222222";
const realAgency = "33333333-3333-4333-8333-333333333333";
const assignment = { property_id: propertyId, agency_id: keyAgency, environment: "production", reservation_agency_id: null };
const catalog = { agency_id: keyAgency, environment: "production", properties: [{ id: propertyId, agency_id: realAgency }] };
const setting = { mode: "fixed", value: 200, enabled: true };

function expectStatus(status: number, callback: () => unknown) {
  try {
    callback();
  } catch (error) {
    if (error instanceof ClimateRequestError && error.status === status) return;
    throw error;
  }
  throw new Error(`Expected status ${status}`);
}

Deno.test("climate settings require exact units and ranges even when disabled", () => {
  for (const [mode, min, max] of [["fixed", 100, 5000], ["percent", 25, 500]] as const) {
    for (const value of [min, max]) {
      if (!parseClimateSetting({ enabled: false, mode, value })) throw new Error("Rejected a boundary value");
    }
    for (const value of [min - 1, max + 1, min + 0.5, String(min)]) {
      if (parseClimateSetting({ enabled: false, mode, value })) throw new Error("Accepted an invalid amount");
    }
  }
  if (parseClimateSetting({ ...setting, enabled: "true" }) || parseClimateSetting({ ...setting, mode: "other" })) {
    throw new Error("Accepted invalid types");
  }
});

Deno.test("the climate scope resolves the real agency without confusing it with the catalog key's agency", () => {
  const scope = verifyClimateCatalog(assignment, catalog);
  if (scope.agencyId !== realAgency) throw new Error("Wrong agency");
  expectStatus(409, () => verifyClimateCatalog(assignment, { ...catalog, agency_id: realAgency }));
  expectStatus(409, () => verifyClimateCatalog(assignment, { ...catalog, environment: "test" }));
  expectStatus(409, () => verifyClimateCatalog(assignment, { ...catalog, properties: [{ id: keyAgency, agency_id: realAgency }] }));
  expectStatus(409, () => verifyClimateCatalog({ ...assignment, reservation_agency_id: keyAgency }, catalog));
});

Deno.test("climate responses verify the exact scope and separate the owner's choice from collection and editing rights", () => {
  const scope = verifyClimateCatalog(assignment, catalog);
  const payload = { property_id: propertyId, agency_id: realAgency, environment: "production", can_edit: false, direct_site_listed: false, program_enabled: false, setting };
  const actual = readClimateResponse(payload, scope);
  if (actual.can_edit || !actual.setting.enabled || actual.direct_site_listed || actual.program_enabled) throw new Error("Misrepresented the climate status");
  expectStatus(409, () => readClimateResponse({ ...payload, agency_id: keyAgency }, scope));
  expectStatus(409, () => readClimateResponse({ ...payload, environment: "test" }, scope));
  expectStatus(409, () => readClimateResponse({ ...payload, property_id: keyAgency }, scope));
  expectStatus(502, () => readClimateResponse({ ...payload, setting: { ...setting, value: 99 } }, scope));
});
