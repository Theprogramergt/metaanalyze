import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHttpClient } from './httpClient';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('httpClient image analysis', () => {
  it('shows absent metadata as unavailable instead of substituting sample findings', async () => {
    const file = new File(['image bytes'], 'WhatsApp Image 2026-12-10.jpeg', { type: 'image/jpeg' });
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.method).toBe('POST');
      expect(init?.body).toBeInstanceOf(FormData);
      expect((init?.body as FormData).get('file')).toBeInstanceOf(File);
      return Response.json({
        file: {
          name: file.name,
          size_bytes: file.size,
          media_type: 'image/jpeg',
          format: 'JPEG',
          width: 1200,
          height: 1600,
        },
        hash: 'a'.repeat(64),
        metadata: {},
        timestamps: {
          original: null,
          digitized: null,
          modified: null,
          inconsistencies: [],
        },
        gps: { present: false, latitude: null, longitude: null },
        missing: ['Camera make', 'Camera model', 'Captured time', 'GPS coordinates'],
        flags: [],
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await createHttpClient().analyzeImage(file);
    const byLabel = new Map(result.findings.map((finding) => [finding.label, finding]));

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/analyze$/);
    expect(byLabel.get('Camera make')).toMatchObject({
      value: 'Not present in available metadata',
      status: 'unavailable',
    });
    expect(byLabel.get('Captured time')).toMatchObject({
      value: 'Not present in available metadata',
      status: 'unavailable',
    });
    expect(byLabel.get('Image dimensions')?.value).toBe('1200 × 1600 px');
    expect(byLabel.has('GPS coordinates')).toBe(true);
    expect(result.findings.some((finding) => finding.value.includes('Nikon'))).toBe(false);
    expect(result.findings.some((finding) => finding.value.includes('2024-05-18'))).toBe(false);
  });
});
