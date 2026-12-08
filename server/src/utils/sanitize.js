import path from 'path';

/**
 * Strip path traversal segments, control characters, and unsafe characters
 * from an uploaded filename while preserving its readable basename.
 */
export function sanitizeFilename(rawName = 'document') {
  const base = path.basename(String(rawName));
  const cleaned = base
    .replace(/[\r\n\0<>:"/\\|?*]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned || 'document';
}

/**
 * Build an RFC 5987 safe Content-Disposition header value.
 */
export function buildContentDisposition(type, filename) {
  const safe = sanitizeFilename(filename).replace(/"/g, '');
  const encoded = encodeURIComponent(safe);
  return `${type}; filename="${safe}"; filename*=UTF-8''${encoded}`;
}
