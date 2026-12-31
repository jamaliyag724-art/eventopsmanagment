import { describe, expect, it } from "vitest";
import { crc32, deflateRawSync } from "node:zlib";
import { decodeValidatedDocument, normalizeDocumentName } from "@/lib/document-validation.server";
import {
  documentMimeForName,
  uploadDocumentInput,
  MAX_DOCUMENT_BYTES,
} from "@/lib/documents.config";

const xlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" as const;
const pdf = Buffer.from("%PDF-1.7\n%example\n");
const encode = (value: Buffer | string) => Buffer.from(value).toString("base64");

// Small real ZIP container with deflate, central directory and CRC values.
function zip(entries: Record<string, string>) {
  const locals: Buffer[] = [],
    central: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(entries)) {
    const filename = Buffer.from(name),
      bytes = Buffer.from(content),
      packed = deflateRawSync(bytes);
    const local = Buffer.alloc(30),
      entry = Buffer.alloc(46);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc32(bytes), 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(bytes.length, 22);
    local.writeUInt16LE(filename.length, 26);
    entry.writeUInt32LE(0x02014b50);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(crc32(bytes), 16);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(bytes.length, 24);
    entry.writeUInt16LE(filename.length, 28);
    entry.writeUInt32LE(offset, 42);
    locals.push(local, filename, packed);
    central.push(entry, filename);
    offset += local.length + filename.length + packed.length;
  }
  const directory = Buffer.concat(central),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}
const workbook = {
  "[Content_Types].xml":
    '<Types><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>',
  "_rels/.rels": "<Relationships/>",
  "xl/workbook.xml": "<workbook/>",
  "xl/_rels/workbook.xml.rels": "<Relationships/>",
  "xl/worksheets/sheet1.xml": "<worksheet/>",
};
describe("file upload validation", () => {
  it("recognizes supported file extensions, not executable extensions", () => {
    expect(documentMimeForName("Budget.XLSX")).toBe(xlsx);
    expect(documentMimeForName("Photo.JPEG")).toBe("image/jpeg");
    expect(documentMimeForName("Report.xls")).toBeNull();
    expect(documentMimeForName("report.pdf.exe")).toBeNull();
  });
  it("canonicalizes names and eliminates path separators and control characters", () => {
    const name = normalizeDocumentName("../../x\\bad:\u0000\u202e.exe", "application/pdf");
    expect(name).not.toMatch(/[\\/:\u0000\u202e]/);
    expect(name).toMatch(/\.pdf$/);
    expect(normalizeDocumentName(".pdf", "application/pdf")).toBe("document.pdf");
  });
  it("accepts bounded PDF and image signatures, rejects impersonation", () => {
    expect(decodeValidatedDocument(encode(pdf), "application/pdf")).toEqual(pdf);
    const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
    expect(decodeValidatedDocument(encode(png), "image/png")).toEqual(png);
    expect(() => decodeValidatedDocument(encode(pdf), "image/jpeg")).toThrow("does not match");
    expect(() => decodeValidatedDocument(encode("<html>fake</html>"), "application/pdf")).toThrow();
  });
  it("rejects empty, oversized or noncanonical data", () => {
    expect(() => decodeValidatedDocument("", "application/pdf")).toThrow();
    expect(() =>
      decodeValidatedDocument(encode(Buffer.alloc(MAX_DOCUMENT_BYTES + 1)), "application/pdf"),
    ).toThrow();
    expect(() => decodeValidatedDocument("YQ", "text/csv")).toThrow();
    expect(() => decodeValidatedDocument("YQ==ZZ", "text/csv")).toThrow();
  });
  it("accepts plain UTF-8 CSV, rejects binary CSV", () => {
    const csv = Buffer.from("Name,Amount\r\nConference,15000\r\n");
    expect(decodeValidatedDocument(encode(csv), "text/csv")).toEqual(csv);
    expect(() => decodeValidatedDocument(encode(Buffer.from([0, 255, 99])), "text/csv")).toThrow();
  });
  it("accepts bounded OOXML .xlsx archives", () => {
    const archive = zip(workbook);
    expect(decodeValidatedDocument(encode(archive), xlsx)).toEqual(archive);
  });
  it("rejects generic zip archives, truncated archives and archive traversal", () => {
    expect(() => decodeValidatedDocument(encode(zip({ "notes.txt": "test" })), xlsx)).toThrow();
    expect(() => decodeValidatedDocument(encode(zip(workbook).subarray(0, 10)), xlsx)).toThrow();
    expect(() =>
      decodeValidatedDocument(encode(zip({ ...workbook, "../bad": "bad" })), xlsx),
    ).toThrow();
  });
  it("rejects macro/embedded-object parts and oversized expansion", () => {
    expect(() =>
      decodeValidatedDocument(encode(zip({ ...workbook, "xl/vbaProject.bin": "macro" })), xlsx),
    ).toThrow();
    expect(() =>
      decodeValidatedDocument(
        encode(zip({ ...workbook, "xl/worksheets/sheet2.xml": "x".repeat(17 * 1024 * 1024) })),
        xlsx,
      ),
    ).toThrow();
  });
  it("rejects extra client-supplied organization, storage or uploader identifiers", () => {
    const input = {
      workspaceId: "org-a",
      fileName: "test.pdf",
      mimeType: "application/pdf",
      base64: encode(pdf),
      category: "General",
      eventId: null,
    };
    expect(uploadDocumentInput.safeParse(input).success).toBe(true);
    expect(
      uploadDocumentInput.safeParse({ ...input, organizationId: "other", uploadedById: "other" })
        .success,
    ).toBe(false);
  });
});
