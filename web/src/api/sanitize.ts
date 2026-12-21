/**
 * Cleans text the user typed before it is sent to the API: the browser-side twin of the backend's InputSanitizer, which
 * stays the real control (it also covers the Parent/Staff apps and direct API calls). Keep the two rules the same.
 *
 * Removes HTML tags (and the content of script, style, iframe, object and embed blocks), a leading javascript: or
 * vbscript: scheme, and control characters other than tab and line breaks. Ordinary text such as "Tom & Jerry" or
 * "age < 10" is left alone. Passwords (any key containing "password") are sent exactly as typed.
 */

const DANGEROUS_BLOCK = /<\s*(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const TAG = /<\s*\/?\s*[a-zA-Z!?][^>]*>/g;
const UNCLOSED_TAG_AT_END = /<\s*\/?\s*[a-zA-Z!?][^<>]*$/;
const SCRIPT_SCHEME = /^\s*(javascript|vbscript)\s*:/i;
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;

export function cleanText(text: string): string {
  if (!text) return text;
  let out = text.replace(CONTROL, '');
  let before: string;
  do {
    // repeat so nested input such as "<scr<script>ipt>" cannot rebuild a tag
    before = out;
    out = out
      .replace(DANGEROUS_BLOCK, '')
      .replace(TAG, '')
      .replace(UNCLOSED_TAG_AT_END, '')
      .replace(SCRIPT_SCHEME, '');
  } while (out !== before);
  return out;
}

const isRaw = (key: string) => key.toLowerCase().includes('password');

/** Every string in a request body or query, at any depth; files, dates and numbers pass through. */
export function sanitize<T>(value: T, key = ''): T {
  if (typeof value === 'string') return (isRaw(key) ? value : cleanText(value)) as T;
  if (Array.isArray(value)) return value.map((v) => sanitize(v, key)) as T;
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = sanitize(v, k);
    return out as T;
  }
  return value;
}
