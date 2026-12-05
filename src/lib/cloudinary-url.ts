/**
 * Builds Cloudinary delivery URLs. Safe for client and server.
 *
 * An uploaded photo is stored as
 *   https://res.cloudinary.com/<cloud>/image/upload/v123/store/abc.jpg
 * and Cloudinary resizes it on the fly when options are put after /upload/.
 */
const UPLOADED = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;
/** Options already in the URL sit between /upload/ and the version number (v123/). */
const VERSION = /(^|\/)v\d+\//;

/**
 * Adds delivery options to a Cloudinary photo. Any other URL comes back
 * unchanged. Options already in the URL are kept and run first, so
 * `trimmed()` followed by a resize trims and then resizes.
 */
export function cloudinaryImage(src: string, options: string): string {
  const match = UPLOADED.exec(src);
  if (!match) return src;
  const [, base, rest] = match;
  const version = VERSION.exec(rest);
  if (!version || version.index === 0) return `${base}${options}/${rest}`;
  const existing = rest.slice(0, version.index);
  return `${base}${existing}/${options}/${rest.slice(version.index + 1)}`;
}

/** Cuts away empty space around a picture, so a logo saved with wide margins still fills its slot. */
export function trimmed(src: string): string {
  return cloudinaryImage(src, "e_trim");
}

export function isCloudinaryImage(src: string): boolean {
  return UPLOADED.test(src);
}

/** Small preview for admin lists and the uploader. */
export function thumbnail(src: string, width = 320): string {
  return cloudinaryImage(src, `f_auto,q_auto,c_limit,w_${width}`);
}

/** JPEG at a size every social network and search engine can read. */
export function shareImage(src: string): string {
  return cloudinaryImage(src, "f_jpg,q_auto,c_limit,w_1200");
}
