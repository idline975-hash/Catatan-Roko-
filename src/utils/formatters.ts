/**
 * Pure formatting and parsing helpers for currency, numbers, dates, timestamps, IDs, and CSV cells.
 */

export function formatNumberDots(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  const isNegative = safe < 0;
  const absFormatted = Math.abs(safe)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return isNegative ? `-${absFormatted}` : absFormatted;
}

export function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  if (safe < 0) {
    return `-Rp ${formatNumberDots(Math.abs(safe))}`;
  }
  return `Rp ${formatNumberDots(safe)}`;
}

export function parseDigits(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function toLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTimestamp(date: Date = new Date()): string {
  return date.toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateKeyLabel(dateKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return dateKey;
  const parsed = new Date(
    Number.parseInt(match[1], 10),
    Number.parseInt(match[2], 10) - 1,
    Number.parseInt(match[3], 10),
  );
  return parsed.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function parseTimestampToDateMeta(
  rawTimestamp?: string,
  rawSoldAt?: string,
): {soldAt: string; dateKey: string; timestamp: string} {
  if (rawSoldAt) {
    const parsedIso = new Date(rawSoldAt);
    if (!Number.isNaN(parsedIso.getTime())) {
      return {
        soldAt: parsedIso.toISOString(),
        dateKey: toLocalDateKey(parsedIso),
        timestamp: rawTimestamp || formatTimestamp(parsedIso),
      };
    }
  }

  if (rawTimestamp) {
    // Handle Indonesian format: dd/mm/yyyy, hh.mm or dd/mm/yyyy hh:mm
    const idMatch =
      /(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})(?:[,\s]+(\d{1,2})[.:](\d{2}))?/.exec(
        rawTimestamp,
      );
    if (idMatch) {
      const day = Number.parseInt(idMatch[1], 10);
      const month = Number.parseInt(idMatch[2], 10) - 1;
      const year = Number.parseInt(idMatch[3], 10);
      const hour = idMatch[4] ? Number.parseInt(idMatch[4], 10) : 12;
      const minute = idMatch[5] ? Number.parseInt(idMatch[5], 10) : 0;
      const dt = new Date(year, month, day, hour, minute);
      if (!Number.isNaN(dt.getTime())) {
        return {
          soldAt: dt.toISOString(),
          dateKey: toLocalDateKey(dt),
          timestamp: rawTimestamp,
        };
      }
    }

    const parsedFallback = new Date(rawTimestamp);
    if (!Number.isNaN(parsedFallback.getTime())) {
      return {
        soldAt: parsedFallback.toISOString(),
        dateKey: toLocalDateKey(parsedFallback),
        timestamp: formatTimestamp(parsedFallback),
      };
    }
  }

  const now = new Date();
  return {
    soldAt: now.toISOString(),
    dateKey: toLocalDateKey(now),
    timestamp: formatTimestamp(now),
  };
}

export function generateEntryId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function sanitizeBrandId(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return base || `merek_${Date.now().toString(36)}`;
}

/**
 * Escapes CSV values and prevents spreadsheet formula injection (=, +, -, @).
 */
export function sanitizeCsvCell(value: string | number): string {
  const str = String(value);
  const formulaSafe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\n\r;]/.test(formulaSafe)) {
    return `"${formulaSafe.replace(/"/g, '""')}"`;
  }
  return formulaSafe;
}
