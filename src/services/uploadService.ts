import { apiRequest } from "@/src/services/apiClient";
import { API_ENDPOINTS } from "@/src/services/endpoints";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_IMAGE_SIZE_BYTES = 200 * 1024; // 200 KB

export async function uploadImageApi(
  file: File,
  folder: "logos" | "products",
): Promise<string> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error(
      "Format gambar tidak didukung. Gunakan JPG, PNG, atau WEBP.",
    );
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error("Ukuran gambar maksimal 200 KB.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);

  const res = await apiRequest<{ url: string }>(API_ENDPOINTS.uploads.image, {
    method: "POST",
    authMode: "app",
    body: formData,
  });
  return res.url;
}

export async function resolveImage(
  url: string | undefined,
  folder: "logos" | "products",
) {
  if (!url?.startsWith("data:")) return url || null;
  const blob = await (await fetch(url)).blob();
  return uploadImageApi(
    new File([blob], folder + "." + blob.type.split("/")[1], {
      type: blob.type,
    }),
    folder,
  );
}
