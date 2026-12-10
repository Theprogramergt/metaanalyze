import type { ApiClient } from './types';
import type {
  AnalysisResult,
  AnalyzeDashboard,
  ComparisonRecord,
  Finding,
  GeocodeRequest,
  GeocodeResult,
  HealthStatus,
  PrivacyInfo,
  ReportRequest,
  SessionFile,
} from '../types';

interface ApiAnalysis {
  file: {
    name: string;
    size_bytes: number;
    media_type: string;
    format: string | null;
    width: number | null;
    height: number | null;
  };
  hash: string;
  metadata: Record<string, unknown>;
  timestamps: {
    original: string | null;
    digitized: string | null;
    modified: string | null;
    inconsistencies: string[];
  };
  gps: {
    present: boolean;
    latitude: number | null;
    longitude: number | null;
  };
  missing: string[];
  flags: string[];
}

interface ApiComparison {
  fields: Array<{
    field: string;
    value_a: unknown;
    value_b: unknown;
    result: 'match' | 'different' | 'unavailable';
  }>;
  matches: string[];
  differences: string[];
  unavailable: string[];
}

interface ApiHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  services: Record<string, boolean>;
}

const configuredApiUrl = import.meta.env.VITE_API_BASE_URL;
const API_BASE_URL = configuredApiUrl
  ? (() => {
      if (configuredApiUrl.startsWith('/')) return configuredApiUrl.replace(/\/$/, '');
      const absoluteUrl = configuredApiUrl.startsWith('http')
        ? configuredApiUrl
        : `https://${configuredApiUrl}`;
      return `${absoluteUrl.replace(/\/+$/, '').replace(/\/api$/, '')}/api`;
    })()
  : '/api';

const privacyInfo: PrivacyInfo = {
  principles: [
    {
      id: 'temporary-processing',
      title: 'Temporary processing',
      description: 'Uploaded bytes are inspected for the request and are not saved by the API.',
      label: 'Request-lifetime only',
      tone: 'accent',
    },
    {
      id: 'no-permanent-storage',
      title: 'No permanent storage',
      description: 'The application has no image archive or database. Session previews are kept in browser memory.',
      label: 'No account · No archive',
      tone: 'neutral',
    },
    {
      id: 'opt-in-geocoding',
      title: 'Opt-in OpenStreetMap lookup',
      description: 'OpenStreetMap receives GPS coordinates only after you explicitly request a place-name lookup.',
      label: 'OpenStreetMap · opt in',
      tone: 'warning',
    },
    {
      id: 'evidence-not-verdict',
      title: 'Evidence, not verdict',
      description: 'Metadata values are reported as recorded; missing fields and inconsistencies are not proof of manipulation.',
      label: 'Interpret with care',
      tone: 'neutral',
    },
  ],
  geocodingNotice: 'OpenStreetMap receives image coordinates only when you explicitly request a place-name lookup. OpenStreetMap contributor attribution applies.',
};

function messageFromPayload(payload: unknown, fallback: string): string {
  if (typeof payload === 'object' && payload !== null && 'error' in payload) {
    const error = payload.error;
    if (typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string') {
      return error.message;
    }
  }
  return fallback;
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(`${API_BASE_URL}${path}`, init);
  if (response.ok) return response;

  const responseText = await response.text();
  let payload: unknown;
  try {
    payload = JSON.parse(responseText);
  } catch {
    payload = responseText;
  }
  throw new Error(messageFromPayload(payload, responseText || `Request failed (${response.status}).`));
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(formatValue).join(', ');
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return value == null ? '' : JSON.stringify(value);
}

function hasValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== '';
}

function mapGeocodeResult(payload: unknown): GeocodeResult {
  if (
    typeof payload !== 'object'
    || payload === null
    || !('display_name' in payload)
    || !('provider_notice' in payload)
    || typeof payload.display_name !== 'string'
    || typeof payload.provider_notice !== 'string'
  ) {
    throw new Error('The location service returned an invalid response.');
  }

  return {
    displayName: payload.display_name,
    providerNotice: payload.provider_notice,
  };
}

function toFindings(analysis: ApiAnalysis): Finding[] {
  const findings: Finding[] = [];
  const addRecorded = (label: string, value: unknown, evidence: string) => {
    if (hasValue(value)) {
      findings.push({ label, value: formatValue(value), evidence, status: 'verified' });
    }
  };

  const metadataFields: Array<[string, string, string]> = [
    ['camera_make', 'Camera make', 'Make'],
    ['camera_model', 'Camera model', 'Model'],
    ['software', 'Software', 'Software'],
    ['lens_model', 'Lens model', 'LensModel'],
    ['exposure_time', 'Exposure time', 'ExposureTime'],
    ['f_number', 'F-number', 'FNumber'],
    ['iso', 'ISO', 'ISO'],
    ['focal_length', 'Focal length', 'FocalLength'],
    ['orientation', 'Orientation', 'Orientation'],
  ];
  for (const [key, label, tag] of metadataFields) {
    addRecorded(label, analysis.metadata[key], `EXIF · ${tag}`);
  }

  const timestampFields: Array<[
    keyof Pick<ApiAnalysis['timestamps'], 'original' | 'digitized' | 'modified'>,
    string,
    string,
  ]> = [
    ['original', 'Captured time', 'DateTimeOriginal'],
    ['digitized', 'Digitized time', 'DateTimeDigitized'],
    ['modified', 'Modified time', 'DateTime'],
  ];
  for (const [key, label, tag] of timestampFields) {
    addRecorded(label, analysis.timestamps[key], `EXIF · ${tag}`);
  }

  if (analysis.file.width !== null && analysis.file.height !== null) {
    findings.push({
      label: 'Image dimensions',
      value: `${analysis.file.width} × ${analysis.file.height} px`,
      evidence: 'Image header',
      status: 'verified',
    });
  }

  if (analysis.gps.present && analysis.gps.latitude !== null && analysis.gps.longitude !== null) {
    findings.push({
      label: 'GPS coordinates',
      value: `${analysis.gps.latitude.toFixed(5)}, ${analysis.gps.longitude.toFixed(5)}`,
      evidence: 'EXIF · GPSInfo',
      status: 'present',
      coordinates: { latitude: analysis.gps.latitude, longitude: analysis.gps.longitude },
    });
  }

  const missingEvidence: Record<string, string> = {
    'Camera make': 'EXIF · Make (not found)',
    'Camera model': 'EXIF · Model (not found)',
    'Captured time': 'EXIF · DateTimeOriginal (not found)',
    'GPS coordinates': 'EXIF · GPSInfo (not found)',
  };
  for (const label of analysis.missing) {
    if (findings.some((finding) => finding.label === label)) continue;
    if (label === 'Captured time' && analysis.timestamps.modified) {
      findings.push({
        label,
        value: `DateTimeOriginal is missing. DateTime shows ${formatValue(analysis.timestamps.modified)}; this may be the capture time, but is not confirmed.`,
        evidence: 'EXIF · DateTime fallback',
        status: 'unavailable',
      });
      continue;
    }
    findings.push({
      label,
      value: 'Not present in available metadata',
      evidence: missingEvidence[label] ?? 'Not found in available metadata',
      status: 'unavailable',
    });
  }

  return findings;
}

function mapAnalysis(analysis: ApiAnalysis): AnalysisResult {
  const findings = toFindings(analysis);
  const missingCount = analysis.missing.length;
  return {
    fileName: analysis.file.name,
    fileSize: formatBytes(analysis.file.size_bytes),
    format: analysis.file.format ?? analysis.file.media_type,
    sha256: analysis.hash,
    findings,
    missingCount,
    status: analysis.flags.length > 0
      ? 'Timestamp inconsistency'
      : analysis.gps.present
        ? 'GPS recorded'
        : missingCount > 0
          ? 'Needs review'
        : 'Analyzed',
  };
}

function mapComparison(
  response: ApiComparison,
  imageA: File,
  imageB: File,
): ComparisonRecord {
  return {
    imageA: {
      fileName: imageA.name,
      format: imageA.type || 'Unknown format',
      imageUrl: URL.createObjectURL(imageA),
    },
    imageB: {
      fileName: imageB.name,
      format: imageB.type || 'Unknown format',
      imageUrl: URL.createObjectURL(imageB),
    },
    fields: response.fields.map((field) => ({
      label: field.field,
      imageAValue: hasValue(field.value_a) ? formatValue(field.value_a) : 'Not present in available metadata',
      imageBValue: hasValue(field.value_b) ? formatValue(field.value_b) : 'Not present in available metadata',
      result: field.result === 'match' ? 'Match' : field.result === 'different' ? 'Different' : 'Unavailable',
    })),
    note: 'Values reflect available image metadata. Missing values and differences are observations, not proof of editing or intent.',
  };
}

export function createHttpClient(): ApiClient {
  let sessionFiles: SessionFile[] = [];
  let latestFindings: Finding[] = [];
  let latestNotice: string | null = null;
  let latestComparison: ComparisonRecord | null = null;

  return {
    async getAnalyzeDashboard(): Promise<AnalyzeDashboard> {
      return {
        sessionFiles: [...sessionFiles],
        findings: [...latestFindings],
        notice: latestNotice,
      };
    },

    async getComparison(): Promise<ComparisonRecord | null> {
      return latestComparison;
    },

    async getSessionFiles(): Promise<SessionFile[]> {
      return [...sessionFiles];
    },

    async getPrivacyInfo(): Promise<PrivacyInfo> {
      return privacyInfo;
    },

    async checkHealth(): Promise<HealthStatus> {
      const response = await request('/health');
      const health = await response.json() as ApiHealth;
      return {
        status: health.status === 'healthy' ? 'available' : 'unavailable',
        services: Object.entries(health.services)
          .filter(([, available]) => available)
          .map(([service]) => service),
      };
    },

    async analyzeImage(file: File): Promise<AnalysisResult> {
      const formData = new FormData();
      formData.append('file', file, file.name);
      const response = await request('/analyze', { method: 'POST', body: formData });
      const analysis = await response.json() as ApiAnalysis;
      const result = mapAnalysis(analysis);
      latestFindings = result.findings;
      latestNotice = analysis.flags.length > 0
        ? analysis.flags.join(' ')
        : analysis.missing.length > 0
          ? `${analysis.missing.length} expected metadata fields were not present in the image.`
          : null;

      const imageUrl = URL.createObjectURL(file);
      const record: SessionFile = {
        id: `${analysis.hash}`,
        fileName: result.fileName,
        fileSize: result.fileSize,
        format: result.format,
        status: result.status,
        analyzedAt: new Date().toLocaleTimeString(),
        note: result.missingCount > 0
          ? `${result.missingCount} expected metadata fields were not present`
          : 'Available metadata recorded',
        imageUrl,
        sha256: result.sha256,
      };
      const duplicate = sessionFiles.find((entry) => entry.id === record.id);
      if (duplicate) URL.revokeObjectURL(duplicate.imageUrl);
      sessionFiles = [record, ...sessionFiles.filter((entry) => entry.id !== record.id)].slice(0, 20);
      return result;
    },

    async compareImages(imageA: File | null, imageB: File | null): Promise<ComparisonRecord> {
      if (!imageA || !imageB) {
        throw new Error('Choose both images before starting the comparison.');
      }

      const formData = new FormData();
      formData.append('file_a', imageA, imageA.name);
      formData.append('file_b', imageB, imageB.name);
      const response = await request('/compare', { method: 'POST', body: formData });
      latestComparison = mapComparison(await response.json() as ApiComparison, imageA, imageB);
      return latestComparison;
    },

    async downloadReport(report: ReportRequest): Promise<Blob> {
      const response = await request('/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(report),
      });
      return response.blob();
    },

    async lookupLocation(coordinates: GeocodeRequest): Promise<GeocodeResult> {
      const response = await request('/geocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(coordinates),
      });
      const payload: unknown = await response.json();
      return mapGeocodeResult(payload);
    },
  };
}

export const httpClient = createHttpClient();
