import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Sanitizes URLs to ensure they only use http/https/mailto protocols,
 * preventing javascript: and other XSS attack vectors.
 */
export function safeUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  try {
    const hasKnownScheme = /^(?:https?:|mailto:|tel:)/i.test(trimmed);
    const parsed = new URL(hasKnownScheme ? trimmed : `https://${trimmed}`);
    if (!["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol)) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

/**
 * URL permitida para serviços externos que fazem uma requisição em nome do usuário.
 * Hosts locais e redes privadas ficam bloqueados para evitar SSRF e vazamento de dados.
 */
export function safePublicHttpUrl(url?: string | null): string | undefined {
  const safe = safeUrl(url);
  if (!safe) return undefined;
  try {
    const parsed = new URL(safe);
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
      return undefined;
    }
    const host = parsed.hostname.toLowerCase();
    const isPrivateHost =
      host === "localhost" ||
      host === "localhost.localdomain" ||
      host === "[::1]" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.startsWith("[fc") ||
      host.startsWith("[fd") ||
      host.startsWith("[fe80") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);
    return isPrivateHost ? undefined : parsed.toString();
  } catch {
    return undefined;
  }
}

/**
 * Ensures image URLs are safe (http, https or safe base64 image data URLs)
 */
export function safeImageUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.toString();
  } catch {
    // Continua para validar apenas imagens raster inline.
  }

  if (/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(trimmed)) return trimmed;
  return undefined;
}
