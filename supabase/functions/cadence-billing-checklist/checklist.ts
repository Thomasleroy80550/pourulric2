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
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
export const propertyKey = ({ agency_id, property_id }: PropertyScope) => JSON.stringify([agency_id, property_id.toLowerCase()]);

export function parseChecklist(payload: unknown, month: string): ChecklistRow[] {
  if (!payload || typeof payload !== 'object') throw new Error('invalid-payload');
  const { checklist, month: responseMonth, environment } = payload as Record<string, unknown>;
  if (!Array.isArray(checklist) || (responseMonth !== undefined && responseMonth !== month) || (environment !== undefined && environment !== 'production')) {
    throw new Error('invalid-checklist');
  }
  const keys = new Set<string>();
  return checklist.flatMap((value: unknown) => {
    if (!value || typeof value !== 'object') throw new Error('invalid-row');
    const { agency_id, property_id, property_name, departures, owner_nights, missing_commissions, done, environment: rowEnvironment } = value as Record<string, unknown>;
    if (typeof agency_id !== 'string' || !agency_id.trim() || agency_id !== agency_id.trim() ||
      typeof property_id !== 'string' || !uuid.test(property_id) || typeof property_name !== 'string' ||
      !isCount(departures) || !isCount(owner_nights) || !isCount(missing_commissions) || typeof done !== 'boolean' ||
      (rowEnvironment !== undefined && rowEnvironment !== 'production')) throw new Error('invalid-row');
    const row = { agency_id, property_id: property_id.toLowerCase(), property_name, departures, owner_nights, missing_commissions, done };
    const key = propertyKey(row);
    if (keys.has(key)) throw new Error('duplicate-row');
    keys.add(key);
    return departures > 0 || owner_nights > 0 ? [row] : [];
  });
}

function priority(row: ChecklistRow) {
  if (row.done) return 3;
  if (row.departures === 0) return 2;
  return row.missing_commissions > 0 ? 1 : 0;
}

export function scopeAndSortChecklist(rows: ChecklistRow[], scope: PropertyScope[]) {
  const allowed = new Set(scope.map(propertyKey));
  return rows.filter(row => allowed.has(propertyKey(row))).sort((a, b) =>
    priority(a) - priority(b) || a.property_name.localeCompare(b.property_name, 'fr', { sensitivity: 'base' }) ||
    a.agency_id.localeCompare(b.agency_id) || a.property_id.localeCompare(b.property_id),
  );
}
