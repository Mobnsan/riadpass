export const PROPERTY_KINDS = ["riad", "hotel", "guest_house", "dar", "kasbah", "villa", "apartment", "hostel", "camp", "other"] as const;
export type PropertyKind = (typeof PROPERTY_KINDS)[number];

export const KIND_LABELS: Record<PropertyKind, string> = {
  riad: "Riad",
  hotel: "Hotel",
  guest_house: "Guest house",
  dar: "Dar",
  kasbah: "Kasbah",
  villa: "Villa",
  apartment: "Apartment",
  hostel: "Hostel",
  camp: "Desert camp",
  other: "Other",
};

export const AMENITIES = ["wifi", "breakfast", "pool", "terrace", "hammam", "spa", "restaurant", "air_conditioning", "heating", "parking", "airport_transfer", "family_rooms", "pets", "accessible"] as const;
export type Amenity = (typeof AMENITIES)[number];

export const AMENITY_LABELS: Record<Amenity, string> = {
  wifi: "Wi-Fi",
  breakfast: "Breakfast",
  pool: "Pool",
  terrace: "Roof terrace",
  hammam: "Hammam",
  spa: "Spa",
  restaurant: "Restaurant",
  air_conditioning: "Air conditioning",
  heating: "Heating",
  parking: "Parking",
  airport_transfer: "Airport transfer",
  family_rooms: "Family rooms",
  pets: "Pets allowed",
  accessible: "Wheelchair access",
};

export type SetupInput = {
  photoCount: number;
  hasCover: boolean;
  address: string;
  phone: string;
  description: string;
  checkInFrom: string;
  checkOutUntil: string;
  email: string;
  whatsapp: string;
  amenities: string[];
  stdnNumber: string;
};

export type SetupStep = { key: string; label: string; done: boolean; anchor: string };

export function setupSteps(s: SetupInput): SetupStep[] {
  return [
    { key: "photos", label: "Add photos and choose a cover", done: s.photoCount > 0 && s.hasCover, anchor: "photos" },
    { key: "about", label: "Describe your place", done: s.description.trim().length >= 20, anchor: "about" },
    { key: "location", label: "Address and reception phone", done: !!s.address.trim() && !!s.phone.trim(), anchor: "contact" },
    { key: "contact", label: "Email or WhatsApp for guests", done: !!s.email.trim() || !!s.whatsapp.trim(), anchor: "contact" },
    { key: "times", label: "Check-in and check-out times", done: !!s.checkInFrom && !!s.checkOutUntil, anchor: "arrival" },
    { key: "amenities", label: "What you offer", done: s.amenities.length > 0, anchor: "amenities" },
    { key: "stdn", label: "STDN establishment number", done: !!s.stdnNumber.trim(), anchor: "official" },
  ];
}
