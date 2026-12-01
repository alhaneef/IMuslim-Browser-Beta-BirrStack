/**
 * Prayer time engine - local astronomical computation, no network dependency
 * (SPEC Section 9.1).
 *
 * Solar model: the published equations of "Astronomical Algorithms" (Jean
 * Meeus, 2nd edition) - apparent solar longitude with nutation, declination
 * and right ascension (p. 144/163-165), mean sidereal time (p. 87-88),
 * corrected transit and hour angles with interpolation between the previous,
 * current, and next day's solar coordinates (p. 88, 102). This is the same
 * published equation set used by the open-source Adhan library family, which
 * the reference vectors in prayer-times.vectors.json are generated against.
 *
 * Behavior:
 * - Asr: shadow-length condition cot(h) = factor + tan|lat - decl| evaluated
 *   at positive altitude (Meeus p. 102 hour-angle form).
 * - Fajr/Isha: sun-altitude hour angles; when the raw angle has no solution
 *   (polar geometry) or falls outside the night portion, the configured
 *   high-latitude night-portion rule defines the time (never a crash).
 * - Times are returned as decimal LOCAL hours (UTC hours + offset supplied by
 *   the caller, so DST stays correct); NaN means "no such event today"
 *   (polar day/night) and renders as "--:--".
 */

export type PrayerName = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type MethodId = 'MWL' | 'ISNA' | 'EGYPT' | 'UMM_AL_QURA' | 'KARACHI' | 'SINGAPORE' | 'CUSTOM';

export type AsrSchool = 'standard' | 'hanafi';

export type HighLatitudeMode = 'none' | 'middle' | 'seventh' | 'angle';

export interface MethodAngles {
  fajrAngle: number;
  /** null when the method uses a fixed interval after Maghrib */
  ishaAngle: number | null;
  /** null when the method uses an angle */
  ishaIntervalMinutes: number | null;
}

export const METHODS: Record<Exclude<MethodId, 'CUSTOM'>, MethodAngles> = {
  MWL: { fajrAngle: 18, ishaAngle: 17, ishaIntervalMinutes: null },
  ISNA: { fajrAngle: 15, ishaAngle: 15, ishaIntervalMinutes: null },
  EGYPT: { fajrAngle: 19.5, ishaAngle: 17.5, ishaIntervalMinutes: null },
  UMM_AL_QURA: { fajrAngle: 18.5, ishaAngle: null, ishaIntervalMinutes: 90 },
  KARACHI: { fajrAngle: 18, ishaAngle: 18, ishaIntervalMinutes: null },
  SINGAPORE: { fajrAngle: 20, ishaAngle: 18, ishaIntervalMinutes: null }
};

export interface PrayerTimesInput {
  year: number;
  month: number;
  day: number;
  latitude: number;
  longitude: number;
  /** local UTC offset in hours for that calendar date (handles DST via the caller) */
  utcOffsetHours: number;
  method: MethodAngles;
  asrSchool: AsrSchool;
  highLatitude: HighLatitudeMode;
}

export type PrayerTimes = Record<PrayerName, number>;

const DEG = Math.PI / 180;
const SUNRISE_SET_ALTITUDE = -50 / 60; // degrees: refraction + solar radius

const dsin = (x: number): number => Math.sin(x * DEG);
const dcos = (x: number): number => Math.cos(x * DEG);
const dtan = (x: number): number => Math.tan(x * DEG);
const darcsin = (x: number): number => Math.asin(x) / DEG;
const darccos = (x: number): number => Math.acos(x) / DEG;
const darctan2 = (y: number, x: number): number => Math.atan2(y, x) / DEG;

/** Normalize an angle into [0, 360). */
export function fixAngle(a: number): number {
  const x = a - 360 * Math.floor(a / 360);
  return x < 0 ? x + 360 : x;
}

/** Normalize an hour value into [0, 24). */
export function fixHour(h: number): number {
  const x = h - 24 * Math.floor(h / 24);
  return x < 0 ? x + 24 : x;
}

function unwindAngle(angle: number): number {
  const cycles = angle / 360;
  return angle - Math.floor(cycles) * 360;
}

/** Shift an angle into [-180, 180). */
function quadrantShiftAngle(angle: number): number {
  if (angle >= -180 && angle <= 180) return angle;
  return angle - 360 * Math.floor(angle / 360);
}

function julianDay(year: number, month: number, day: number, hours: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    b -
    1524.5 +
    hours / 24
  );
}

function julianCentury(jd: number): number {
  return (jd - 2451545) / 36525;
}

/* --- Solar coordinates (Astronomical Algorithms, Meeus) --- */

function meanSolarLongitude(t: number): number {
  return unwindAngle(280.4664567 + 36000.76983 * t + 0.0003032 * t * t);
}

function meanLunarLongitude(t: number): number {
  return unwindAngle(218.3165 + 481267.8813 * t);
}

function ascendingLunarNodeLongitude(t: number): number {
  return unwindAngle(125.04452 - 1934.136261 * t + 0.0020708 * t * t + (t * t * t) / 450000);
}

function meanSolarAnomaly(t: number): number {
  return unwindAngle(357.52911 + 35999.05029 * t - 0.0001537 * t * t);
}

function solarEquationOfTheCenter(t: number, meanAnomaly: number): number {
  const mr = meanAnomaly * DEG;
  return (
    (1.914602 - 0.004817 * t - 0.000014 * t * t) * dsin(meanAnomaly) +
    (0.019993 - 0.000101 * t) * dsin(2 * meanAnomaly) +
    0.000289 * Math.sin(3 * mr)
  );
}

function apparentSolarLongitude(t: number, meanLongitude: number): number {
  const longitude = meanLongitude + solarEquationOfTheCenter(t, meanSolarAnomaly(t));
  const omega = 125.04 - 1934.136 * t;
  return unwindAngle(longitude - 0.00569 - 0.00478 * dsin(omega));
}

function meanObliquityOfTheEcliptic(t: number): number {
  return 23.439291 - 0.013004167 * t - 0.0000001639 * t * t + 0.0000005036 * t * t * t;
}

function apparentObliquityOfTheEcliptic(t: number, epsilon0: number): number {
  const o = 125.04 - 1934.136 * t;
  return epsilon0 + 0.00256 * dcos(o);
}

function meanSiderealTime(t: number): number {
  const jd = t * 36525 + 2451545.0;
  return unwindAngle(
    280.46061837 +
      360.98564736629 * (jd - 2451545) +
      0.000387933 * t * t -
      (t * t * t) / 38710000
  );
}

function nutationInLongitude(t: number, solarLongitude: number, lunarLongitude: number, ascendingNode: number): number {
  return (
    (-17.2 / 3600) * dsin(ascendingNode) -
    (1.32 / 3600) * dsin(2 * solarLongitude) -
    (0.23 / 3600) * dsin(2 * lunarLongitude) +
    (0.21 / 3600) * dsin(2 * ascendingNode)
  );
}

function nutationInObliquity(t: number, solarLongitude: number, lunarLongitude: number, ascendingNode: number): number {
  return (
    (9.2 / 3600) * dcos(ascendingNode) +
    (0.57 / 3600) * dcos(2 * solarLongitude) +
    (0.1 / 3600) * dcos(2 * lunarLongitude) -
    (0.09 / 3600) * dcos(2 * ascendingNode)
  );
}

interface SolarCoordinates {
  declination: number;
  rightAscension: number;
  apparentSiderealTime: number;
}

function solarCoordinates(jd: number): SolarCoordinates {
  const t = julianCentury(jd);
  const l0 = meanSolarLongitude(t);
  const lp = meanLunarLongitude(t);
  const omega = ascendingLunarNodeLongitude(t);
  const lambda = apparentSolarLongitude(t, l0) * DEG;
  const theta0 = meanSiderealTime(t);
  const dPsi = nutationInLongitude(t, l0, lp, omega);
  const dEpsilon = nutationInObliquity(t, l0, lp, omega);
  const epsilon0 = meanObliquityOfTheEcliptic(t);
  const epsilonApparentDeg = apparentObliquityOfTheEcliptic(t, epsilon0);

  return {
    declination: darcsin(dsin(epsilonApparentDeg) * Math.sin(lambda)),
    rightAscension: unwindAngle(darctan2(dcos(epsilonApparentDeg) * Math.sin(lambda), Math.cos(lambda))),
    apparentSiderealTime: theta0 + (dPsi * 3600 * dcos(epsilon0 + dEpsilon)) / 3600
  };
}

/* --- Transit and hour angles (Astronomical Algorithms, Meeus) --- */

function approximateTransit(longitude: number, siderealTime: number, rightAscension: number): number {
  const lw = longitude * -1;
  const m0 = ((rightAscension + lw - siderealTime) / 360) % 1;
  const normalized = m0 < 0 ? m0 + 1 : m0;
  // Date-line guard: pull m0 into the same calendar day as the location.
  const expectedTransit = ((12.0 - longitude / 15.0) / 24.0) % 1;
  const expected = expectedTransit < 0 ? expectedTransit + 1 : expectedTransit;
  if (normalized - expected > 0.5) return normalized - 1.0;
  if (expected - normalized > 0.5) return normalized + 1.0;
  return normalized;
}

function interpolate(value2: number, value1: number, value3: number, factor: number): number {
  const a = value2 - value1;
  const b = value3 - value2;
  const c = b - a;
  return value2 + (factor / 2) * (a + b + factor * c);
}

function interpolateAngles(value2: number, value1: number, value3: number, factor: number): number {
  const a = unwindAngle(value2 - value1);
  const b = unwindAngle(value3 - value2);
  const c = b - a;
  return value2 + (factor / 2) * (a + b + factor * c);
}

function correctedTransit(
  m0: number,
  longitude: number,
  siderealTime: number,
  ra2: number,
  ra1: number,
  ra3: number
): number {
  const lw = longitude * -1;
  const theta = unwindAngle(siderealTime + 360.985647 * m0);
  const a = unwindAngle(interpolateAngles(ra2, ra1, ra3, m0));
  const h = quadrantShiftAngle(theta - lw - a);
  const dm = h / -360;
  return (m0 + dm) * 24;
}

function correctedHourAngle(
  m0: number,
  altitude: number,
  latitude: number,
  longitude: number,
  afterTransit: boolean,
  siderealTime: number,
  ra2: number,
  ra1: number,
  ra3: number,
  d2: number,
  d1: number,
  d3: number
): number {
  const lw = longitude * -1;
  const term1 = dsin(altitude) - dsin(latitude) * dsin(d2);
  const term2 = dcos(latitude) * dcos(d2);
  const h0 = darccos(term1 / term2);
  let m = afterTransit ? m0 + h0 / 360 : m0 - h0 / 360;
  // Meeus prescribes iterating the altitude correction until convergence;
  // a single step is unstable when the target altitude is close to the day's
  // maximum (extreme-latitude Asr), where sin(H) approaches zero.
  for (let i = 0; i < 8; i++) {
    const theta = unwindAngle(siderealTime + 360.985647 * m);
    const a = unwindAngle(interpolateAngles(ra2, ra1, ra3, m));
    const delta = interpolate(d2, d1, d3, m);
    const hAngle = theta - lw - a;
    const sinH = dsin(hAngle);
    const bodyAltitude = darcsin(dsin(latitude) * dsin(delta) + dcos(latitude) * dcos(delta) * dcos(hAngle));
    const dm = (bodyAltitude - altitude) / (360 * dcos(delta) * dcos(latitude) * sinH);
    if (!Number.isFinite(dm) || Math.abs(dm) < 1e-9) break;
    m += dm;
  }
  return m * 24;
}

interface SolarDay {
  transit: number;
  sunrise: number;
  sunset: number;
  declination: number;
  hourAfter: (altitude: number) => number;
  hourBefore: (altitude: number) => number;
}

function solarDayFor(year: number, month: number, day: number, latitude: number, longitude: number): SolarDay {
  const jd = julianDay(year, month, day, 0);
  const solar = solarCoordinates(jd);
  const prev = solarCoordinates(jd - 1);
  const next = solarCoordinates(jd + 1);

  const m0 = approximateTransit(longitude, solar.apparentSiderealTime, solar.rightAscension);
  const transit = correctedTransit(m0, longitude, solar.apparentSiderealTime, solar.rightAscension, prev.rightAscension, next.rightAscension);

  const hourAngle = (altitude: number, afterTransit: boolean): number =>
    correctedHourAngle(
      m0,
      altitude,
      latitude,
      longitude,
      afterTransit,
      solar.apparentSiderealTime,
      solar.rightAscension,
      prev.rightAscension,
      next.rightAscension,
      solar.declination,
      prev.declination,
      next.declination
    );

  return {
    transit,
    sunrise: hourAngle(SUNRISE_SET_ALTITUDE, false),
    sunset: hourAngle(SUNRISE_SET_ALTITUDE, true),
    declination: solar.declination,
    hourAfter: (altitude: number) => hourAngle(altitude, true),
    hourBefore: (altitude: number) => hourAngle(altitude, false)
  };
}

function nextCalendarDay(year: number, month: number, day: number): { year: number; month: number; day: number } {
  const d = new Date(Date.UTC(year, month - 1, day + 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function nightPortion(mode: HighLatitudeMode, angle: number): number {
  switch (mode) {
    case 'middle':
      return 1 / 2;
    case 'seventh':
      return 1 / 7;
    case 'angle':
      return angle / 60;
    case 'none':
    default:
      return 0;
  }
}

/**
 * Compute the six prayer times as decimal local hours.
 * NaN in a result means the event does not occur on that calendar day
 * (polar day/night geometry) - callers must render it as "--:--", never fake it.
 */
export function computePrayerTimes(input: PrayerTimesInput): PrayerTimes {
  const { latitude, longitude, utcOffsetHours, method } = input;
  const jd = julianDay(input.year, input.month, input.day, 0);
  const solar = solarDayFor(input.year, input.month, input.day, latitude, longitude);
  const tomorrow = nextCalendarDay(input.year, input.month, input.day);
  const tomorrowSolar = solarDayFor(tomorrow.year, tomorrow.month, tomorrow.day, latitude, longitude);

  // night length in hours: today's sunset -> tomorrow's sunrise
  let night = tomorrowSolar.sunrise - solar.sunset;
  if (night < 0) night += 24;

  const tzShift = utcOffsetHours;

  // Dhuhr (transit) and sunrise/sunset
  const dhuhr = solar.transit + tzShift;
  const sunrise = solar.sunrise + tzShift;
  const sunset = solar.sunset + tzShift;

  // Asr: shadow-length altitude at positive height above horizon. The shadow
  // condition is self-referential (the shadow depends on the sun's position at
  // the Asr instant itself), so declination is re-evaluated at the candidate
  // Asr time until convergence - the physically consistent solution.
  const shadowFactor = input.asrSchool === 'hanafi' ? 2 : 1;
  let asr = Number.NaN;
  for (let pass = 0; pass < 3; pass++) {
    const declAtAsr = Number.isNaN(asr)
      ? solar.declination
      : solarCoordinates(jd + fixHour(asr - tzShift) / 24).declination;
    const tangent = Math.abs(latitude - declAtAsr);
    const inverse = shadowFactor + Math.tan(tangent * DEG);
    const asrAltitude = Math.atan(1 / inverse) / DEG;
    asr = solar.hourAfter(asrAltitude) + tzShift;
  }

  // Fajr: raw angle, with night-portion fallback (SPEC high-latitude rule)
  const fajrRaw = solar.hourBefore(-method.fajrAngle) + tzShift;
  const fajrPortion = nightPortion(input.highLatitude, method.fajrAngle) * night;
  const fajrSafe = sunrise - fajrPortion;
  const fajr = Number.isNaN(fajrRaw) || fajrSafe > fajrRaw ? fajrSafe : fajrRaw;

  // Isha: interval after Maghrib, or raw angle with night-portion fallback
  let isha: number;
  if (method.ishaIntervalMinutes !== null && method.ishaAngle === null) {
    isha = sunset + method.ishaIntervalMinutes / 60;
  } else {
    const ishaRaw = solar.hourAfter(-(method.ishaAngle ?? 0)) + tzShift;
    const ishaPortion = nightPortion(input.highLatitude, method.ishaAngle ?? method.fajrAngle) * night;
    const ishaSafe = sunset + ishaPortion;
    isha = Number.isNaN(ishaRaw) || ishaSafe < ishaRaw ? ishaSafe : ishaRaw;
  }

  return {
    fajr,
    sunrise,
    dhuhr,
    asr,
    maghrib: sunset,
    isha
  };
}

/** Convert decimal local hours for a calendar day into a local Date. */
export function hoursToDate(hours: number, year: number, month: number, day: number): Date {
  const fixed = fixHour(hours);
  const h = Math.floor(fixed);
  const m = Math.floor((fixed - h) * 60);
  const s = Math.round(((fixed - h) * 60 - m) * 60);
  return new Date(year, month - 1, day, h, m, s, 0);
}

/** "HH:MM" zero-padded 24-hour label, rounded to the nearest minute. */
export function formatHours(hours: number): string {
  if (Number.isNaN(hours)) return '--:--';
  const fixed = fixHour(hours);
  const totalMinutes = Math.floor(fixed * 60 + 0.5);
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
