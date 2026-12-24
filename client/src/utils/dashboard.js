export function formatTimestamp(value) {
  if (!value) return 'Unknown time';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown time' : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

export function formatDay(value) {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`));
}

export function statusLabel(value) {
  if (value === null || value === undefined || value === 0) return 'Failed';
  return String(value);
}

export function statusTone(value) {
  if (value >= 200 && value < 400) return 'success';
  if (value === null || value === undefined || value === 0 || value >= 400) return 'failed';
  return 'neutral';
}

export function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || '').join('') || 'N';
}
