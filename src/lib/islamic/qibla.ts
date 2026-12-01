/**
 * Qibla direction - great-circle initial bearing to the Kaaba
 * (21.4225 N, 39.8262 E), computed locally (SPEC Section 9.1.4).
 */

const KAABA_LAT = 21.4225;
const KAABA_LNG = 39.8262;
const DEG = Math.PI / 180;

/**
 * Qibla bearing in degrees clockwise from true north, in [0, 360).
 * For locations at the Kaaba itself the bearing is degenerate (0 is returned).
 */
export function qiblaBearing(latitude: number, longitude: number): number {
  const phi1 = latitude * DEG;
  const phi2 = KAABA_LAT * DEG;
  const deltaLng = (KAABA_LNG - longitude) * DEG;
  const y = Math.sin(deltaLng) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLng);
  const bearing = Math.atan2(y, x) / DEG;
  return (bearing + 360) % 360;
}

/** Human-readable compass direction name for a bearing. */
export function compassName(bearing: number): string {
  const names = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const index = Math.round(((((bearing % 360) + 360) % 360) / 22.5)) % 16;
  return names[index] ?? 'N';
}
