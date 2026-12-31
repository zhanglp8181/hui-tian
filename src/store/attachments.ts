// What can be attached: shared by the panel, which checks a file before writing it to the blob store, and the
// worker, which checks it again before using it.

export const MAX_FILE = 25 * 1024 * 1024;
export const MAX_CONVERSATION = 100 * 1024 * 1024;
/**
 * The most files and screenshots one request to the model carries, the newest; so a message takes at most this many
 * files too.
 */
export const MAX_FILES = 16;

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const TEXT_TYPES = new Set([
  'application/json',
  'application/xml',
  'application/javascript',
  'application/x-javascript',
  'application/typescript',
  'application/x-yaml',
  'application/yaml',
  'application/x-sh',
  'application/sql',
]);
const TEXT_EXTENSIONS =
  /\.(txt|md|markdown|csv|tsv|json|jsonl|xml|html?|css|js|jsx|mjs|ts|tsx|py|rb|go|rs|java|kt|c|h|cc|cpp|hpp|cs|php|sh|bash|zsh|yaml|yml|toml|ini|cfg|conf|log|sql|swift|r|lua|pl|scala|vue|svelte)$/i;
const DOCUMENT_EXTENSIONS = /\.(pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf|pages|numbers|key)$/i;

export type AttachmentKind = 'image' | 'text';

/** Some file pickers omit the type. Only use the name as a fallback when the type is unknown. */
export function attachmentMime(name: string, mimeType = ''): string {
  const type = mimeType.split(';', 1)[0].trim().toLowerCase();
  return (!type || type === 'application/octet-stream') && /\.png$/i.test(name) ? 'image/png' : type;
}

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const PNG_END = [0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130];

/** Check the bytes before encoding. The browser decoder catches broken image data between the two markers. */
export async function validPng(data: Blob): Promise<boolean> {
  if (data.size < 57 || data.size > MAX_FILE) return false;
  try {
    const header = new Uint8Array(await data.slice(0, PNG_SIGNATURE.length).arrayBuffer());
    if (!PNG_SIGNATURE.every((byte, i) => header[i] === byte)) return false;
    const end = new Uint8Array(await data.slice(-PNG_END.length).arrayBuffer());
    if (!PNG_END.every((byte, i) => end[i] === byte)) return false;
    const bitmap = await createImageBitmap(data, { resizeWidth: 1, resizeHeight: 1 });
    bitmap.close();
    return true;
  } catch {
    return false;
  }
}

/** What a file is, or why it cannot be attached. */
export function attachmentKind(
  name: string,
  mimeType: string,
): { kind: AttachmentKind } | { refused: string; reason: 'document' | 'type' } {
  mimeType = attachmentMime(name, mimeType);
  if (IMAGE_TYPES.has(mimeType)) return { kind: 'image' };
  if (
    DOCUMENT_EXTENSIONS.test(name) ||
    mimeType === 'application/pdf' ||
    /officedocument|msword|ms-excel|ms-powerpoint|opendocument/.test(mimeType)
  ) {
    return {
      refused: 'PDF and Office files cannot be read in this version. Copy the text into a text file, or paste it.',
      reason: 'document',
    };
  }
  if (mimeType.startsWith('text/') || TEXT_TYPES.has(mimeType) || TEXT_EXTENSIONS.test(name)) return { kind: 'text' };
  return { refused: 'Only images (PNG, JPEG, WebP, GIF) and text files can be attached.', reason: 'type' };
}
