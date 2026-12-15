export type HazardType =
  | "hurricane"
  | "tornado"
  | "wildfire"
  | "earthquake"
  | "tsunami"
  | "landslide"
  | "volcanic_ash"
  | "elnino";

export interface GlobalRegion {
  id: string;
  country: string;
  city: string;
  neighborhood: string;
  lat: number;
  lon: number;
  hazard: HazardType;
  eventTitle: string;
  year: number;
  severity: "Moderate" | "Severe" | "Extreme";
  summary: string;
  baseWaterM: number;
  accentColor: string;
}

export interface EnrichedHouseData {
  id: string;
  address: string;
  country: string;
  neighborhood: string;
  sqft: number;
  yearBuilt: number;
  material: "wood" | "masonry" | "concrete" | "steel";
  roofType: "gable" | "hip";
  elevationM: number;
  roofDamagePct: number;
  wallDamagePct: number;
  foundationShiftCm: number;
  deltaZMeters: number;
  lidarPointCount: number;
  estimatedRepairUsd: number;
  priority: "LOW" | "MODERATE" | "HIGH" | "CRITICAL";
}

export const GLOBAL_REGIONS: GlobalRegion[] = [
  {
    id: "us-nola-9th",
    country: "United States",
    city: "New Orleans, LA",
    neighborhood: "Lower Ninth Ward (Jourdan Ave)",
    lat: 29.963,
    lon: -90.025,
    hazard: "hurricane",
    eventTitle: "Hurricane Storm Surge & Wind",
    year: 2005,
    severity: "Extreme",
    summary: "Levee overtopping and surge inundation impacting raised timber-frame and brick-pier homes.",
    baseWaterM: 1.8,
    accentColor: "#22D3EE",
  },
  {
    id: "us-joplin-mo",
    country: "United States",
    city: "Joplin, MO",
    neighborhood: "East 20th St Corridor",
    lat: 37.068,
    lon: -94.487,
    hazard: "tornado",
    eventTitle: "EF5 Multi-Vortex Tornado Track",
    year: 2011,
    severity: "Extreme",
    summary: "High-velocity vortex shear stripping shingled roofs, toppling trees, and scattering structural debris.",
    baseWaterM: 0,
    accentColor: "#A855F7",
  },
  {
    id: "us-la-hills",
    country: "United States",
    city: "Los Angeles, CA",
    neighborhood: "Pacific Palisades & Canyon Ridge",
    lat: 34.045,
    lon: -118.526,
    hazard: "wildfire",
    eventTitle: "Santa Ana Wind Wildfire",
    year: 2025,
    severity: "Extreme",
    summary: "Wind-driven brush firefront generating rising embers, thermal roof/wall charring, and ash fallout.",
    baseWaterM: 0,
    accentColor: "#F97316",
  },
  {
    id: "jp-sendai-coast",
    country: "Japan",
    city: "Sendai / Miyagi",
    neighborhood: "Wakabayashi Coastal Ward",
    lat: 38.225,
    lon: 140.965,
    hazard: "tsunami",
    eventTitle: "Coastal Tsunami Inundation",
    year: 2011,
    severity: "Extreme",
    summary: "Rapid coastal wave run-up and sediment scouring across low-lying residential blocks.",
    baseWaterM: 2.6,
    accentColor: "#0EA5E9",
  },
  {
    id: "cl-valparaiso",
    country: "Chile",
    city: "Valparaíso",
    neighborhood: "Cerro Alegre Hillside",
    lat: -33.042,
    lon: -71.629,
    hazard: "earthquake",
    eventTitle: "Subduction Zone Seismic Shift",
    year: 2010,
    severity: "Severe",
    summary: "Ground shaking inducing foundation settlement, masonry cracking, and elevation drop (ΔZ).",
    baseWaterM: 0,
    accentColor: "#F59E0B",
  },
  {
    id: "it-naples-vesuvius",
    country: "Italy",
    city: "Torre del Greco, Campania",
    neighborhood: "Via Nazionale Ash Zone",
    lat: 40.788,
    lon: 14.365,
    hazard: "volcanic_ash",
    eventTitle: "Tephra & Volcanic Ash Loading",
    year: 2026,
    severity: "Severe",
    summary: "Heavy volcanic ash accumulation straining roof trusses and coating streetscapes in dark tephra.",
    baseWaterM: 0,
    accentColor: "#94A3B8",
  },
  {
    id: "co-manizales",
    country: "Colombia",
    city: "Manizales, Caldas",
    neighborhood: "Ladino Slope Sector",
    lat: 5.068,
    lon: -75.517,
    hazard: "landslide",
    eventTitle: "Rain-Triggered Slope Movement",
    year: 2024,
    severity: "Severe",
    summary: "Soil saturation causing downslope displacement, tilting structures, and debris flow deposits.",
    baseWaterM: 0.4,
    accentColor: "#84CC16",
  },
  {
    id: "pe-piura-elnino",
    country: "Peru",
    city: "Piura",
    neighborhood: "Río Piura Floodplain",
    lat: -5.194,
    lon: -80.632,
    hazard: "elnino",
    eventTitle: "El Niño Coastal Surge & Rain",
    year: 2026,
    severity: "Moderate",
    summary: "Warm-phase oceanic surge and extreme rainfall elevating flood risk across riverfront homes.",
    baseWaterM: 1.3,
    accentColor: "#FBBF24",
  },
];

// Converts lat/lon (degrees) to 3D Cartesian coordinates on a sphere of radius R
export function latLonToVector3(lat: number, lon: number, radius: number): [number, number, number] {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return [x, y, z];
}

// Converts a 3D point on the globe back to lat/lon for free-click globe navigation
export function vector3ToLatLon(x: number, y: number, z: number): { lat: number; lon: number } {
  const r = Math.hypot(x, y, z) || 1;
  const clampedY = Math.max(-1, Math.min(1, y / r));
  const lat = 90 - Math.acos(clampedY) * (180 / Math.PI);
  const lon = ((Math.atan2(z, -x) * 180) / Math.PI) - 180;
  const normLon = ((lon + 540) % 360) - 180;
  return { lat, lon: normLon };
}

export function findNearestRegion(lat: number, lon: number): GlobalRegion {
  let best = GLOBAL_REGIONS[0];
  let bestDist = Infinity;
  for (const reg of GLOBAL_REGIONS) {
    const dLat = reg.lat - lat;
    const dLon = reg.lon - lon;
    const dist = Math.hypot(dLat, dLon);
    if (dist < bestDist) {
      bestDist = dist;
      best = reg;
    }
  }
  return best;
}

export function buildEnrichedHouseData(
  region: GlobalRegion,
  index: number,
  baseLabel: string,
  sqft: number,
  material: "wood" | "masonry" | "concrete" | "steel",
  roofLossRaw: number,
  wallLossRaw: number,
  t: number
): EnrichedHouseData {
  const roofDamagePct = Math.min(100, Math.round(roofLossRaw * t * 100));
  const wallDamagePct = Math.min(100, Math.round(wallLossRaw * t * 100));
  const foundationShiftCm = Math.round((roofLossRaw * 24 + wallLossRaw * 32) * t);
  const deltaZMeters = Number((-(roofLossRaw * 1.45 + wallLossRaw * 0.85) * t).toFixed(2));
  const lidarPointCount = 12000 + ((index * 3719) % 18000);

  const ratePerSqft =
    region.hazard === "volcanic_ash"
      ? 48
      : region.hazard === "elnino"
      ? 72
      : 115;
  const estimatedRepairUsd = Math.round((sqft * ((roofDamagePct + wallDamagePct) / 200) * ratePerSqft) / 100) * 100;

  const score = (roofDamagePct + wallDamagePct) / 2;
  const priority: EnrichedHouseData["priority"] =
    score >= 55 ? "CRITICAL" : score >= 30 ? "HIGH" : score >= 10 ? "MODERATE" : "LOW";

  return {
    id: `${region.id}-house-${index + 1}`,
    address: `${baseLabel} · ${region.city}`,
    country: region.country,
    neighborhood: region.neighborhood,
    sqft,
    yearBuilt: 1955 + ((index * 11) % 65),
    material,
    roofType: index % 2 === 0 ? "gable" : "hip",
    elevationM: Number((region.baseWaterM + ((index % 4) * 0.35)).toFixed(2)),
    roofDamagePct,
    wallDamagePct,
    foundationShiftCm,
    deltaZMeters,
    lidarPointCount,
    estimatedRepairUsd,
    priority,
  };
}
