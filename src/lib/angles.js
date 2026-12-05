const TWO_PI = 2 * Math.PI;
const RAD_TO_DEG = 180 / Math.PI;
const DEG_TO_RAD = Math.PI / 180;

export function normalizeRadians(radians) {
  return ((radians % TWO_PI) + TWO_PI) % TWO_PI;
}

export function parseAngle(value) {
  const text = String(value).trim();
  if (!text) throw new Error("Enter an angle.");

  const normalized = text
    .replace(/[°º]/g, " ")
    .replace(/[′']/g, " ")
    .replace(/[″"]/g, " ")
    .replace(/,/g, " ")
    .trim();
  const parts = normalized.split(/\s+/).map(Number);
  if (!parts.length || parts.some((part) => !Number.isFinite(part))) {
    throw new Error(`Angle "${text}" is not a number or DMS value.`);
  }
  if (parts.length > 3 || parts.slice(1).some((part) => part < 0 || part >= 60)) {
    throw new Error(`Angle "${text}" has invalid minutes or seconds.`);
  }

  const sign = parts[0] < 0 || text.startsWith("-") ? -1 : 1;
  const degrees = Math.abs(parts[0]) + (parts[1] || 0) / 60 + (parts[2] || 0) / 3600;
  return sign * degrees * DEG_TO_RAD;
}

export function parseBearing(value) {
  const text = String(value).trim().toUpperCase();
  const quadrant = text.match(/^([NS])\s*(\d+(?:\.\d+)?(?:[\s°º′'″"]+\d+(?:\.\d+)?){0,2})\s*([EW])$/);
  let degrees;

  if (quadrant) {
    const angle = parseAngle(quadrant[2]) * RAD_TO_DEG;
    if (angle < 0 || angle > 90) throw new Error("Quadrant bearing angle must be between 0 and 90 degrees.");
    if (quadrant[1] === "N" && quadrant[3] === "E") degrees = angle;
    else if (quadrant[1] === "S" && quadrant[3] === "E") degrees = 180 - angle;
    else if (quadrant[1] === "S" && quadrant[3] === "W") degrees = 180 + angle;
    else degrees = 360 - angle;
  } else {
    degrees = parseAngle(text) * RAD_TO_DEG;
  }

  if (degrees < 0 || degrees > 360) throw new Error("Bearing must be between 0 and 360 degrees.");
  return ((degrees % 360) * DEG_TO_RAD);
}

export function formatDMS(radians, secondDecimals = 2) {
  if (!Number.isFinite(radians)) return "—";
  const sign = radians < 0 ? "-" : "";
  const totalSeconds = Math.abs(radians * RAD_TO_DEG) * 3600;
  const factor = 10 ** secondDecimals;
  let roundedSeconds = Math.round(totalSeconds * factor) / factor;
  let d = Math.floor(roundedSeconds / 3600);
  roundedSeconds -= d * 3600;
  let m = Math.floor(roundedSeconds / 60);
  let s = Math.round((roundedSeconds - m * 60) * factor) / factor;
  if (s >= 60) {
    s -= 60;
    m += 1;
  }
  if (m >= 60) {
    m -= 60;
    d += 1;
  }
  const mm = String(m).padStart(2, "0");
  const sFixed = s.toFixed(secondDecimals).padStart(secondDecimals > 0 ? 3 + secondDecimals : 2, "0");
  return `${sign}${d}° ${mm}′ ${sFixed}″`;
}

export function formatAngleValue(radians, format = "dms", decimals = 3) {
  if (!Number.isFinite(radians)) return "—";
  if (format === "deg") return `${(radians * RAD_TO_DEG).toFixed(decimals)}°`;
  if (format === "gon") return `${((radians * 200) / Math.PI).toFixed(decimals)} gon`;
  if (format === "rad") return `${radians.toFixed(decimals)} rad`;
  return formatDMS(radians, Math.min(4, Math.max(0, decimals - 1)));
}

export function formatQuadrantBearing(azimuthRadians, decimals = 4) {
  const degrees = (((azimuthRadians * RAD_TO_DEG) % 360) + 360) % 360;
  const rounded = Number(degrees.toFixed(decimals));
  if (rounded === 0 || rounded === 360) return "N 0 E";
  if (rounded === 90) return "N 90 E";
  if (rounded === 180) return "S 0 E";
  if (rounded === 270) return "S 90 W";
  if (degrees < 90) return `N ${rounded} E`;
  if (degrees < 180) return `S ${Number((180 - degrees).toFixed(decimals))} E`;
  if (degrees < 270) return `S ${Number((degrees - 180).toFixed(decimals))} W`;
  return `N ${Number((360 - degrees).toFixed(decimals))} W`;
}

export function quadrantName(azimuthRadians) {
  const degrees = (((azimuthRadians * RAD_TO_DEG) % 360) + 360) % 360;
  if (degrees === 0 || degrees === 360) return "Due North";
  if (degrees === 90) return "Due East";
  if (degrees === 180) return "Due South";
  if (degrees === 270) return "Due West";
  if (degrees < 90) return "NE (Quadrant I)";
  if (degrees < 180) return "SE (Quadrant II)";
  if (degrees < 270) return "SW (Quadrant III)";
  return "NW (Quadrant IV)";
}

export function backBearing(azimuthRadians) {
  return normalizeRadians(azimuthRadians + Math.PI);
}

export function parseAngleByUnit(value, unit = "dms") {
  if (unit === "dms" || unit === "degrees") return parseAngle(value);
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new Error(`Angle "${value}" must be a valid number.`);
  if (unit === "gon") return (numeric * Math.PI) / 200;
  if (unit === "radians") return numeric;
  if (unit === "mils") return (numeric * TWO_PI) / 6400;
  throw new Error(`Unsupported angle unit "${unit}".`);
}

export function angleSummary(radians) {
  const deg = radians * RAD_TO_DEG;
  const norm = normalizeRadians(radians);
  return {
    radians,
    degrees: deg,
    dms: formatDMS(radians, 2),
    gon: (radians * 200) / Math.PI,
    mils: (radians * 6400) / TWO_PI,
    normalizedDegrees: norm * RAD_TO_DEG,
    normalizedDms: formatDMS(norm, 2),
    quadrantBearing: formatQuadrantBearing(norm),
    backAzimuthDegrees: backBearing(norm) * RAD_TO_DEG,
    backAzimuthDms: formatDMS(backBearing(norm), 2),
  };
}

export function computeAngleArithmetic(anglesText, mode = "mean") {
  const lines = String(anglesText)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) throw new Error("Enter at least one angle.");
  const parsed = lines.map((raw, i) => {
    const rad = parseAngle(raw);
    return {
      index: i + 1,
      input: raw,
      radians: rad,
      degrees: rad * RAD_TO_DEG,
      dms: formatDMS(rad, 2),
      gon: (rad * 200) / Math.PI,
    };
  });

  const sumRad = parsed.reduce((acc, r) => acc + r.radians, 0);
  let resultRad;
  if (mode === "sum") {
    resultRad = sumRad;
  } else if (mode === "difference") {
    if (parsed.length < 2) throw new Error("Enter at least two angles for subtraction.");
    resultRad = parsed.slice(1).reduce((acc, r) => acc - r.radians, parsed[0].radians);
  } else if (mode === "mean") {
    resultRad = sumRad / parsed.length;
  } else if (mode === "circular-mean") {
    const sumSin = parsed.reduce((acc, r) => acc + Math.sin(r.radians), 0);
    const sumCos = parsed.reduce((acc, r) => acc + Math.cos(r.radians), 0);
    if (Math.hypot(sumSin, sumCos) < 1e-12) {
      throw new Error("Angles cancel out; circular mean is undefined.");
    }
    resultRad = normalizeRadians(Math.atan2(sumSin, sumCos));
  } else {
    throw new Error(`Unsupported operation "${mode}".`);
  }

  const residualsArcsec = parsed.map((r) => ({
    ...r,
    residualArcsec: ((r.radians - (mode === "mean" ? resultRad : sumRad / parsed.length)) * RAD_TO_DEG) * 3600,
  }));
  const meanRad = sumRad / parsed.length;
  const variance = parsed.length > 1
    ? parsed.reduce((acc, r) => acc + (r.radians - meanRad) ** 2, 0) / (parsed.length - 1)
    : 0;
  const stdDevArcsec = Math.sqrt(variance) * RAD_TO_DEG * 3600;
  const stdErrArcsec = parsed.length > 1 ? stdDevArcsec / Math.sqrt(parsed.length) : 0;

  return {
    mode,
    count: parsed.length,
    resultRadians: resultRad,
    ...angleSummary(resultRad),
    sumDegrees: sumRad * RAD_TO_DEG,
    sumDms: formatDMS(sumRad, 2),
    stdDevArcsec,
    stdErrArcsec,
    rows: residualsArcsec,
  };
}
