const normalizeText = (value) => String(value || '').normalize('NFKC').trim().toLocaleLowerCase().replace(/\\s+/g, ' ');
const normalizePhone = (value) => String(value || '').replace(/\\D/g, '');

export function findPossibleFarmerDuplicates(farmers, candidate, excludeFarmerId = null) {
  const first = normalizeText(candidate?.first_name);
  const last = normalizeText(candidate?.last_name);
  const locality = normalizeText(candidate?.village_name);
  const phone = normalizePhone(candidate?.phone_number);
  const qr = String(candidate?.qr_code_hash || '').trim();
  return (Array.isArray(farmers) ? farmers : []).filter((farmer) => {
    if (!farmer || !farmer.farmer_id || farmer.farmer_id === excludeFarmerId || farmer.deleted_at) return false;
    const reasons = [];
    const existingQr = String(farmer.qr_code_hash || '').trim();
    const existingPhone = normalizePhone(farmer.phone_number);
    const existingFirst = normalizeText(farmer.first_name);
    const existingLast = normalizeText(farmer.last_name);
    const existingLocality = normalizeText(farmer.village_name);
    if (qr && existingQr && qr === existingQr) reasons.push('Same QR reference');
    if (phone.length >= 7 && existingPhone.length >= 7 && phone === existingPhone) reasons.push('Same phone number');
    const sameName = first && existingFirst && first === existingFirst && (!last || !existingLast || last === existingLast);
    if (sameName && locality && existingLocality && locality === existingLocality) reasons.push('Same name and locality');
    if (!reasons.length) return false;
    farmer.matchReasons = reasons;
    return true;
  }).map((farmer) => ({ ...farmer, matchReasons: farmer.matchReasons }));
}
