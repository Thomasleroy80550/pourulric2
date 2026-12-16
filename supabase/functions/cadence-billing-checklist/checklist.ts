export type ChecklistRow = {
  agency_id: string;
  property_id: string;
  property_name: string;
  departures: number;
  owner_nights: number;
  missing_commissions: number;
  done: boolean;
};

type PropertyScope = Pick<ChecklistRow, 'agency_id' | 'property_id'>;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === 'string' && uuid.test(value);
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
export const propertyKey = ({ agency_id, property_id }: PropertyScope) => `${agency_id.toLowerCase()}:${property_id.toLowerCase()}`;

export function parseChecklist(payload: unknown, month: string) {
  if (!payload || typeof payload !== 'object') throw new Error('invalid-payload');
  const { checklist, agency_ids, month: responseMonth, environment } = payload as Record<string, unknown>;
  if (!Array.isArray(checklist) || !Array.isArray(agency_ids) || !agency_ids.every(isUuid) ||
      (responseMonth !== undefined && responseMonth !== month) || (environment !== undefined && environment !== 'production')) {
    throw new Error('invalid-checklist');
  }
  // The root agency_id identifies the key. Only agency_ids describes its coverage.
  const covered = new Set(agency_ids.map(id => id.toLowerCase()));
  const perAgency = new Map<string, ChecklistRow[]>([...covered].map(id => [id, []]));
  const keys = new Set<string>();
  for (const value of checklist) {
    if (!value || typeof value !== 'object') throw new Error('invalid-row');
    const { agency_id, property_id, property_name, departures, owner_nights, missing_commissions, done, environment: rowEnvironment } = value as Record<string, unknown>;
    if (!isUuid(agency_id) || !isUuid(property_id) || typeof property_name !== 'string' || !isCount(departures) ||
      !isCount(owner_nights) || !isCount(missing_commissions) || typeof done !== 'boolean' ||
      (rowEnvironment !== undefined && rowEnvironment !== 'production')) throw new Error('invalid-row');
    const row = { agency_id: agency_id.toLowerCase(), property_id: property_id.toLowerCase(), property_name, departures, owner_nights, missing_commissions, done };
    const agency = perAgency.get(row.agency_id);
    const key = propertyKey(row);
    if (!agency || keys.has(key)) throw new Error('invalid-row-scope');
    keys.add(key);
    agency.push(row);
  }
  return perAgency;
}

function priority(row: ChecklistRow) {
  if (row.done) return 3;
  if (row.departures === 0) return 2;
  return row.missing_commissions > 0 ? 1 : 0;
}

export function scopeAndSortChecklist(rows: ChecklistRow[], scope: PropertyScope[], fullAgencies: ReadonlySet<string>) {
  const allowed = new Set(scope.map(propertyKey));
  return rows.filter(row => (row.departures > 0 || row.owner_nights > 0) &&
    (fullAgencies.has(row.agency_id.toLowerCase()) || allowed.has(propertyKey(row)))).sort((a, b) =>
    priority(a) - priority(b) || a.property_name.localeCompare(b.property_name, 'fr', { sensitivity: 'base' }) ||
    a.agency_id.localeCompare(b.agency_id) || a.property_id.localeCompare(b.property_id),
  );
}
