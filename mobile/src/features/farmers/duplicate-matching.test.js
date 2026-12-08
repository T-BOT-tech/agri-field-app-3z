import { describe, expect, it } from 'vitest';
import { findPossibleFarmerDuplicates } from './duplicate-matching';

describe('farmer duplicate review candidates', () => {
  const existing = [
    { farmer_id: 'same-name', first_name: 'Aster', last_name: 'Bekele', village_name: 'Kebele 04' },
    { farmer_id: 'same-phone', first_name: 'Mekdes', phone_number: '+251 911 222 333' },
    { farmer_id: 'same-qr', first_name: 'Dawit', qr_code_hash: 'sha256:abc' },
  ];

  it('does not flag a name-only match', () => {
    expect(findPossibleFarmerDuplicates(existing, { first_name: 'Aster' })).toHaveLength(0);
  });

  it('flags exact phone, QR, and name-plus-locality candidates for human review', () => {
    const matches = findPossibleFarmerDuplicates(existing, {
      first_name: 'Aster', last_name: 'Bekele', village_name: 'Kebele 04',
      phone_number: ' +251-911-222-333 ', qr_code_hash: 'sha256:abc',
    });
    expect(matches.map((match) => match.farmer_id)).toEqual(['same-name', 'same-phone', 'same-qr']);
    expect(matches[0].matchReasons).toContain('Same name and locality');
    expect(matches[1].matchReasons).toContain('Same phone number');
    expect(matches[2].matchReasons).toContain('Same QR reference');
  });

  it('excludes the record being edited and ignores deleted farmers', () => {
    expect(findPossibleFarmerDuplicates([
      ...existing, { farmer_id: 'deleted', first_name: 'Aster', village_name: 'Kebele 04', deleted_at: 'y' },
    ], { first_name: 'Aster', village_name: 'Kebele 04' }, 'same-name')).toHaveLength(0);
  });
});
