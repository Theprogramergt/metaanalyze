const maximumFileSize = 25 * 1024 * 1024;
const allowedExtensions = new Set(['jpg', 'jpeg', 'png', 'tif', 'tiff']);
const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/tiff', 'image/tif']);

export function validateImageFile(file: File): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const validMimeType = allowedMimeTypes.has(file.type);
  if ((file.type.length > 0 && !validMimeType) || (!allowedExtensions.has(extension) && !validMimeType)) {
    return 'Choose a JPEG, PNG, or TIFF image.';
  }
  if (file.size > maximumFileSize) {
    return 'The selected image exceeds the 25 MB size limit.';
  }
  return null;
}

export function formatSize(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
