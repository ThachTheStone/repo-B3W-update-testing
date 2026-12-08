// Group only after applying facility filters, so totals and starting prices match the view.
export function groupCatalogOffers(offers) {
  const groups = new Map();
  for (const offer of offers) {
    const key = String(offer.type.id);
    const current = groups.get(key);
    if (!current) {
      groups.set(key, { ...offer, key, facilities: [offer.facility] });
      continue;
    }
    const hadAvailable = current.count > 0;
    const prefer = offer.count > 0
      ? !hadAvailable || offer.fromRate < current.fromRate
      : !hadAvailable && offer.fromRate != null && (current.fromRate == null || offer.fromRate < current.fromRate);
    current.count += offer.count;
    current.facilities.push(offer.facility);
    if (prefer) {
      current.fromRate = offer.fromRate;
      current.facility = offer.facility;
      current.status = offer.status;
    }
    current.units = [...current.units, ...offer.units];
  }
  return [...groups.values()];
}

export function fitsStorage(volume, capacity) {
  return Number.isFinite(Number(volume)) && Number(volume) > 0 && Number(capacity) >= Number(volume);
}

export function isUnitTooSmallForVolume(capacity, requestedVolume) {
  const req = Number(requestedVolume);
  if (!Number.isFinite(req) || req <= 0) return false;
  return Number(capacity) < req;
}

// "Chọn kích thước" step: if the customer entered a volume (> 0), smaller units are disabled.
export function canLeaveSpaceStep(capacity, requestedVolume = null) {
  if (!(Number(capacity) > 0)) return false;
  return !isUnitTooSmallForVolume(capacity, requestedVolume);
}
