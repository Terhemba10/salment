// Shared by the browser and the server: what may be attached, and how big.
export const ATTACHMENT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf", "text/plain", "audio/wav"];
/** Vercel refuses requests over 4.5 MB, so the base64 of all attached files stays under this. */
export const MAX_ATTACHMENT_CHARS = 3_600_000;
export const MAX_FILE_BYTES = 2_500_000;
export const MAX_TEXT_BYTES = 100_000;
export const MAX_RECORD_SECONDS = 60;
