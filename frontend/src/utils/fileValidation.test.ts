import { describe, expect, it } from 'vitest';
import { validateImageFile } from './fileValidation';

function imageFile(name: string, size: number, type: string): File {
  return { name, size, type } as unknown as File;
}

describe('validateImageFile', () => {
  it('accepts supported image extensions within the size limit', () => {
    expect(validateImageFile(imageFile('evidence.tiff', 1024, ''))).toBeNull();
  });

  it('rejects unsupported files and oversized images', () => {
    expect(validateImageFile(imageFile('notes.pdf', 1024, 'application/pdf'))).toContain('JPEG, PNG, or TIFF');
    expect(validateImageFile(imageFile('large.jpg', 25 * 1024 * 1024 + 1, 'image/jpeg'))).toContain('25 MB');
  });
});
