// Synthetic, device-local seed data for explicitly enabled internal demo builds.
// This data is never fetched from or uploaded to the Agri Field API.
export async function seedDemoData(db) {
  const existing = await db.query('farmers').find();
  const existingIds = new Set(existing.map((farmer) => farmer.farmer_id));
  const now = new Date().toISOString();
  const farmers = [
    { farmer_id: 'demo-farmer-001', first_name: 'Amina', last_name: 'Bekele', village_name: 'Demo Kebele 01', phone_number: '+251900000001', gender: 'F', qr_code_hash: 'demo-qr-hash-001' },
    { farmer_id: 'demo-farmer-002', first_name: 'Dawit', last_name: 'Tesfaye', village_name: 'Demo Kebele 02', phone_number: '+251900000002', gender: 'M', qr_code_hash: 'demo-qr-hash-002' },
    { farmer_id: 'demo-farmer-003', first_name: 'Hana', last_name: 'Worku', village_name: 'Demo Kebele 01', phone_number: '+251900000003', gender: 'F', qr_code_hash: 'demo-qr-hash-003' },
  ];
  let inserted = 0;
  for (const farmer of farmers) {
    // Resume safely after a partial seed instead of treating one existing row
    // as proof that every sample record was committed.
    if (existingIds.has(farmer.farmer_id)) continue;
    await db.query('farmers').insert({
      ...farmer,
      national_id: null,
      credit_score: 0,
      version: 1,
      sync_status: 'PENDING',
      created_at: now,
      updated_at: now,
      deleted_at: null,
    });
    existingIds.add(farmer.farmer_id);
    inserted += 1;
  }
  return { seeded: inserted > 0, count: farmers.length, inserted };
}
