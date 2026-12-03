/**
 * Centralized Static and Fallback Assets.
 * Eliminates hardcoded image URLs scattered across components.
 */

export const DEFAULT_STAFF_AVATARS = Object.freeze([
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&q=80",
  "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=120&q=80",
  "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=120&q=80",
  "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=120&q=80",
]);

// Illustrative stock photos (Unsplash), used only when a unit has no uploaded imageUrl.
const STOCK_PHOTO_BASE = "https://images.unsplash.com/photo-";
const stockPhoto = (id) => `${STOCK_PHOTO_BASE}${id}?auto=format&fit=crop&w=800&q=75`;

const PHOTOS = {
  yellowDoors: stockPhoto("1694601618351-dbbbb2b8934f"),
  redCorridor: stockPhoto("1551313158-73d016a829ae"),
  steelCorridor: stockPhoto("1662320154145-7263e998e7a2"),
  warmCorridor: stockPhoto("1618438502398-195e47778d6c"),
  greenDoors: stockPhoto("1649313444539-a8900c5cdc54"),
  greyDoors: stockPhoto("1790707760428-9647bab25bef"),
  greenRow: stockPhoto("1791403795258-8596b4ddbe66"),
  redRow: stockPhoto("1638847868668-a05a2f69622f"),
  frozenFish: stockPhoto("1741739813128-cb658a9a0f9a"),
  lockers: stockPhoto("1766755418405-11af5786d328"),
  warehouse: stockPhoto("1586528116311-ad8dd3c8310d"),
};

export const DEFAULT_STORAGE_UNIT_IMAGE = PHOTOS.steelCorridor;

const PHOTOS_BY_UNIT_TYPE = Object.freeze({
  "S-DRY": [PHOTOS.yellowDoors, PHOTOS.redCorridor, PHOTOS.greenDoors, PHOTOS.greyDoors, PHOTOS.steelCorridor],
  "M-DRY": [PHOTOS.greenRow, PHOTOS.redRow],
  "M-SEAFOOD": [PHOTOS.frozenFish],
  "S-SEAFOOD": [PHOTOS.frozenFish],
  "L-WARM": [PHOTOS.warmCorridor],
  "M-WARM": [PHOTOS.warmCorridor],
  "XL-CLIMATE": [PHOTOS.warehouse],
  "MINI-DRY": [PHOTOS.lockers],
});

/** Stable photo for a unit: chosen by unit type, varied by unit id. */
export function getStorageUnitPhoto(typeCode, unitId = 0) {
  const photos = PHOTOS_BY_UNIT_TYPE[String(typeCode || "").toUpperCase()];
  if (!photos) return DEFAULT_STORAGE_UNIT_IMAGE;
  return photos[(Number(unitId) || 0) % photos.length];
}

export const isStockPhoto = (url) => String(url || "").startsWith(STOCK_PHOTO_BASE);

export const FACILITY_GALLERY_PHOTOS = Object.freeze([
  PHOTOS.steelCorridor,
  PHOTOS.yellowDoors,
  PHOTOS.greenRow,
  PHOTOS.redRow,
  PHOTOS.warehouse,
  PHOTOS.redCorridor,
]);
