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

  const sign = parts[0] < 0 ? -1 : 1;
  const degrees = Math.abs(parts[0]) + (parts[1] || 0) / 60 + (parts[2] || 0) / 3600;
  return (sign * degrees * Math.PI) / 180;
}

export function parseBearing(value) {
  const text = String(value).trim().toUpperCase();
  const quadrant = text.match(/^([NS])\s*(\d+(?:\.\d+)?(?:[\s°º′'″"]+\d+(?:\.\d+)?){0,2})\s*([EW])$/);
  let degrees;

  if (quadrant) {
    const angle = (parseAngle(quadrant[2]) * 180) / Math.PI;
    if (angle < 0 || angle > 90) throw new Error("Quadrant bearing angle must be between 0 and 90 degrees.");
    if (quadrant[1] === "N" && quadrant[3] === "E") degrees = angle;
    else if (quadrant[1] === "S" && quadrant[3] === "E") degrees = 180 - angle;
    else if (quadrant[1] === "S" && quadrant[3] === "W") degrees = 180 + angle;
    else degrees = 360 - angle;
  } else {
    degrees = (parseAngle(text) * 180) / Math.PI;
  }

  if (degrees < 0 || degrees > 360) throw new Error("Bearing must be between 0 and 360 degrees.");
  return ((degrees % 360) * Math.PI) / 180;
}

export function formatQuadrantBearing(azimuthRadians, decimals = 4) {
  const degrees = (((azimuthRadians * 180) / Math.PI) % 360 + 360) % 360;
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
