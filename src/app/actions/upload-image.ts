"use server";

import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { getSession } from "@/lib/auth";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB per file

export async function uploadVenueImages(formData: FormData): Promise<{
  success: boolean;
  urls?: string[];
  error?: string;
}> {
  try {
    const session = await getSession();
    if (!session || (session.role !== "HOST" && session.role !== "ADMIN")) {
      return { success: false, error: "Unauthorized: Only hosts and administrators can upload venue images." };
    }

    const files = formData.getAll("files") as File[];

    if (!files || files.length === 0) {
      return { success: false, error: "No files uploaded." };
    }

    if (files.length > 8) {
      return { success: false, error: "You can upload a maximum of 8 images at a time." };
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "venues");
    await fs.mkdir(uploadDir, { recursive: true });

    const savedUrls: string[] = [];

    for (const file of files) {
      if (!file || typeof file.arrayBuffer !== "function") {
        continue;
      }

      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        return {
          success: false,
          error: `Unsupported file type (${file.type || "unknown"}). Only JPEG, PNG, WEBP, and AVIF are allowed.`,
        };
      }

      if (file.size > MAX_FILE_SIZE) {
        return {
          success: false,
          error: `File "${file.name}" exceeds the maximum allowed size of 10MB.`,
        };
      }

      // Determine extension
      let ext = path.extname(file.name).toLowerCase();
      if (!ext || ext.length > 5) {
        if (file.type === "image/jpeg") ext = ".jpg";
        else if (file.type === "image/png") ext = ".png";
        else if (file.type === "image/webp") ext = ".webp";
        else if (file.type === "image/avif") ext = ".avif";
        else ext = ".jpg";
      }

      // Generate a unique, safe filename
      const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
      const filename = `venue-${uniqueSuffix}${ext}`;
      const filePath = path.join(uploadDir, filename);

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      await fs.writeFile(filePath, buffer);

      savedUrls.push(`/uploads/venues/${filename}`);
    }

    return { success: true, urls: savedUrls };
  } catch (err: unknown) {
    console.error("Image upload failed:", err);
    const message = err instanceof Error ? err.message : "Failed to upload image.";
    return { success: false, error: message };
  }
}
