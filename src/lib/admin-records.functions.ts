import { createServerFn } from "@tanstack/react-start";
import { adminRecordsInput } from "@/lib/admin-records.config";

export const listPlatformRecords = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => adminRecordsInput.parse(input))
  .handler(async ({ data }) => {
    const { readPlatformRecords } = await import("@/lib/admin-records.server");
    return readPlatformRecords(data);
  });
