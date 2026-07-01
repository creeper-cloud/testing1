import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

// Cloudflare R2 uses S3-compatible API
const S3 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
  },
});

export async function uploadToR2(
  fileBuffer: Buffer,
  fileName: string,
  contentType: string
): Promise<string> {
  const bucketName = process.env.R2_BUCKET_NAME;
  const publicUrl = process.env.R2_PUBLIC_URL; // e.g. https://your-domain.com or https://pub-xxx.r2.dev

  if (!bucketName || !publicUrl) {
    throw new Error("R2_BUCKET_NAME and R2_PUBLIC_URL must be set in environment variables");
  }

  // Generate a unique key with folder structure: uploads/2026/05/uuid-filename.ext
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = `uploads/${year}/${month}/${uniqueId}-${sanitizedName}`;

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    Body: fileBuffer,
    ContentType: contentType,
  });

  await S3.send(command);

  // Return the public URL for the uploaded file
  const finalUrl = publicUrl.endsWith("/")
    ? `${publicUrl}${key}`
    : `${publicUrl}/${key}`;

  return finalUrl;
}
