import { inflateRawSync } from "node:zlib";
import { DOCUMENT_TYPES, MAX_DOCUMENT_BYTES, type DocumentMime } from "./documents.config";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const forbiddenName = /[\\/:*?"<>|\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g;

export function normalizeDocumentName(fileName: string, mime: DocumentMime): string {
  const ext = DOCUMENT_TYPES[mime].extension;
  const stem =
    fileName
      .replace(forbiddenName, "_")
      .replace(/\.[^.]*$/, "")
      .replace(/^[.\s]+|[.\s]+$/g, "")
      .slice(0, 160 - ext.length) || "document";
  return stem + ext;
}

/**
 * Bounded OOXML container inspection. No workbook is extracted or rendered.
 * Read the central directory, require workbook parts, reject encrypted/ZIP64/
 * oversized containers and obvious macro/embedded-object parts, and decompress
 * only the small content-types manifest. This is not a malware scanner.
 */
function looksLikeXlsx(bytes: Buffer): boolean {
  const MAX_EXPANDED = 16 * 1024 * 1024;
  const MAX_MANIFEST = 128 * 1024;
  if (bytes.length < 22 || bytes.readUInt32LE(0) !== 0x04034b50) return false;
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
    if (
      bytes.readUInt32LE(i) === 0x06054b50 &&
      i + 22 + bytes.readUInt16LE(i + 20) === bytes.length
    ) {
      end = i;
      break;
    }
  }
  if (end < 0 || bytes.readUInt16LE(end + 4) !== 0 || bytes.readUInt16LE(end + 6) !== 0)
    return false;
  const entries = bytes.readUInt16LE(end + 10);
  const centralSize = bytes.readUInt32LE(end + 12);
  const centralStart = bytes.readUInt32LE(end + 16);
  if (
    !entries ||
    entries > 256 ||
    entries !== bytes.readUInt16LE(end + 8) ||
    centralStart + centralSize !== end
  )
    return false;
  const names = new Set<string>();
  let pos = centralStart;
  let expanded = 0;
  let manifest = "";
  for (let n = 0; n < entries; n++) {
    if (pos + 46 > end || bytes.readUInt32LE(pos) !== 0x02014b50) return false;
    const flags = bytes.readUInt16LE(pos + 8);
    const method = bytes.readUInt16LE(pos + 10);
    const compressed = bytes.readUInt32LE(pos + 20);
    const uncompressed = bytes.readUInt32LE(pos + 24);
    const nameLength = bytes.readUInt16LE(pos + 28);
    const extraLength = bytes.readUInt16LE(pos + 30);
    const commentLength = bytes.readUInt16LE(pos + 32);
    const local = bytes.readUInt32LE(pos + 42);
    const next = pos + 46 + nameLength + extraLength + commentLength;
    if (
      !nameLength ||
      next > end ||
      flags & 0x2041 ||
      ![0, 8].includes(method) ||
      bytes.readUInt16LE(pos + 34) !== 0 ||
      local + 30 > centralStart
    )
      return false;
    const name = bytes.subarray(pos + 46, pos + 46 + nameLength).toString("utf8");
    if (
      names.has(name) ||
      /^[\\/]/.test(name) ||
      /[\\:\u0000-\u001f]/.test(name) ||
      name.split("/").some((part) => part === ".." || part === ".") ||
      /(?:vbaProject|activeX|embeddings|externalLinks)(?:[./]|$)/i.test(name)
    )
      return false;
    names.add(name);
    expanded += uncompressed;
    if (expanded > MAX_EXPANDED || (method === 0 && compressed !== uncompressed)) return false;
    if (
      bytes.readUInt32LE(local) !== 0x04034b50 ||
      bytes.readUInt16LE(local + 6) !== flags ||
      bytes.readUInt16LE(local + 8) !== method
    )
      return false;
    const localNameLength = bytes.readUInt16LE(local + 26);
    const localExtraLength = bytes.readUInt16LE(local + 28);
    const dataStart = local + 30 + localNameLength + localExtraLength;
    if (
      dataStart + compressed > centralStart ||
      !bytes
        .subarray(local + 30, local + 30 + localNameLength)
        .equals(bytes.subarray(pos + 46, pos + 46 + nameLength))
    )
      return false;
    if (name === "[Content_Types].xml") {
      if (!uncompressed || uncompressed > MAX_MANIFEST) return false;
      const packed = bytes.subarray(dataStart, dataStart + compressed);
      const unpacked =
        method === 0 ? packed : inflateRawSync(packed, { maxOutputLength: MAX_MANIFEST });
      if (unpacked.length !== uncompressed) return false;
      manifest = unpacked.toString("utf8");
    }
    pos = next;
  }
  return (
    pos === end &&
    names.has("_rels/.rels") &&
    names.has("xl/workbook.xml") &&
    names.has("xl/_rels/workbook.xml.rels") &&
    [...names].some((name) => /^xl\/worksheets\/[^/]+\.xml$/.test(name)) &&
    manifest.includes(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml",
    ) &&
    !/<!\s*(?:DOCTYPE|ENTITY)|macroEnabled|vbaProject|activeX/i.test(manifest)
  );
}

function looksLikeCsv(bytes: Buffer): boolean {
  try {
    const value = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return value.trim().length > 0 && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value);
  } catch {
    return false;
  }
}

export function decodeValidatedDocument(base64: string, mime: DocumentMime): Buffer {
  if (base64.length > Math.ceil(MAX_DOCUMENT_BYTES / 3) * 4) {
    throw new Error("Maximum file size is 2 MB.");
  }
  const bytes = Buffer.from(base64, "base64");
  // Node's decoder accepts noncanonical input; check exact canonical encoding.
  if (!bytes.length || bytes.length > MAX_DOCUMENT_BYTES || bytes.toString("base64") !== base64) {
    throw new Error("File is empty, malformed, or exceeds the 2 MB limit.");
  }
  let valid = false;
  try {
    switch (mime) {
      case "application/pdf":
        valid = bytes.subarray(0, 5).toString() === "%PDF-";
        break;
      case "image/png":
        valid = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
        break;
      case "image/jpeg":
        valid = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
        break;
      case "text/csv":
        valid = looksLikeCsv(bytes);
        break;
      case XLSX:
        valid = looksLikeXlsx(bytes);
        break;
    }
  } catch {
    valid = false;
  }
  if (!valid) throw new Error("File content does not match its type or is not supported.");
  return bytes;
}
