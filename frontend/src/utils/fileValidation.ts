const maximumFileSize = 25 * 1024 * 1024;
const knownImageExtensions = new Set([
  'avif', 'bmp', 'dng', 'gif', 'heic', 'heif', 'j2k', 'jp2', 'jpeg', 'jpg',
  'png', 'tif', 'tiff', 'webp',
]);

export function validateImageFile(file: File): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const isImageMimeType = file.type.startsWith('image/');
  const hasKnownImageExtension = knownImageExtensions.has(extension);
  if (file.type && !isImageMimeType && file.type !== 'application/octet-stream' && !hasKnownImageExtension) {
    return 'Choose an image file.';
  }
  if (file.size > maximumFileSize) {
    return 'The selected image exceeds the 25 MB size limit.';
  }
  return null;
}

export function formatSize(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
