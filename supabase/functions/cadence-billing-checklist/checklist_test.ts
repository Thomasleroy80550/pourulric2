import { parseChecklist, scopeAndSortChecklist, type ChecklistRow } from './checklist.ts';

const month = '2026-11';
const firstAgency = '11111111-1111-4111-8111-111111111111';
const secondAgency = '22222222-2222-4222-8222-222222222222';
const propertyId = (id: number) => `33333333-3333-4333-8333-${String(id).padStart(12, '0')}`;

function row(agency_id: string, id: number, overrides: Partial<ChecklistRow> = {}): ChecklistRow {
  return { agency_id, property_id: propertyId(id), property_name: `Logement ${id}`, departures: 1, owner_nights: 0, missing_commissions: 0, done: false, ...overrides };
}

Deno.test('selects the row agency, independent of the key agency, and separates empty and uncovered', () => {
  const payload = { month, agency_id: firstAgency, agency_ids: [firstAgency, secondAgency], checklist: [row(secondAgency, 3)] };
  const result = parseChecklist(payload, month);
  if (result.get(firstAgency)?.length !== 0 || result.get(secondAgency)?.[0]?.property_id !== propertyId(3) || result.has(propertyId(9))) {
    throw new Error('Agency coverage is not separated from row data');
  }
});

Deno.test('applies the same scope and priority to both agencies without leaking another agency', () => {
  for (const agency of [firstAgency, secondAgency]) {
    const otherAgency = agency === firstAgency ? secondAgency : firstAgency;
    const checklist = [row(agency, 4, { done: true }), row(agency, 3, { departures: 0, owner_nights: 3 }),
      row(agency, 2, { missing_commissions: 2 }), row(agency, 1), row(agency, 5, { departures: 0 }),
      row(agency, 6), row(otherAgency, 1)];
    const scope = checklist.filter(item => item.agency_id === agency && item.property_id !== propertyId(6));
    const sorted = scopeAndSortChecklist(checklist, scope, new Set());
    if (sorted.some(item => item.agency_id !== agency) || sorted.map(item => item.property_id).join() !== [1, 2, 3, 4].map(propertyId).join()) {
      throw new Error('Scope or billing priority is incorrect');
    }
  }
});

Deno.test('an agency grant includes new properties without including rows from another agency', () => {
  const newProperty = row(secondAgency, 7);
  const checklist = [row(firstAgency, 7), row(secondAgency, 8, { departures: 0 }), newProperty];
  const sorted = scopeAndSortChecklist(checklist, [], new Set([secondAgency]));
  if (sorted.length !== 1 || sorted[0] !== newProperty) throw new Error('Agency-wide access is not limited to the granted agency');
});

Deno.test('rejects a row outside the declared coverage', () => {
  try {
    parseChecklist({ month, agency_id: firstAgency, agency_ids: [firstAgency], checklist: [row(secondAgency, 1)] }, month);
  } catch (error) {
    if (error instanceof Error && error.message === 'invalid-row-scope') return;
    throw error;
  }
  throw new Error('A row outside the key coverage was accepted');
});
