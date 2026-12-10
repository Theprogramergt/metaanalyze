export type VerificationStatus = 'verified' | 'present' | 'different' | 'unavailable';

export interface SessionFile {
  id: string;
  fileName: string;
  fileSize: string;
  format: string;
  status: string;
  analyzedAt: string;
  note: string;
  imageUrl: string;
  sha256: string;
}

export interface Finding {
  label: string;
  value: string;
  evidence: string;
  status: VerificationStatus;
  coordinates?: GeocodeRequest;
}

export interface AnalyzeDashboard {
  sessionFiles: SessionFile[];
  findings: Finding[];
  notice: string | null;
}

export interface AnalysisResult {
  fileName: string;
  fileSize: string;
  format: string;
  sha256: string;
  findings: Finding[];
  missingCount: number;
  status: SessionFile['status'];
}

export interface ComparisonImage {
  fileName: string;
  format: string;
  imageUrl: string;
}

export interface ComparisonField {
  label: string;
  imageAValue: string;
  imageBValue: string;
  result: 'Match' | 'Different' | 'Unavailable';
}

export interface ComparisonRecord {
  imageA: ComparisonImage;
  imageB: ComparisonImage;
  fields: ComparisonField[];
  note: string;
}

export interface PrivacyPrinciple {
  id: string;
  title: string;
  description: string;
  label: string;
  tone: 'accent' | 'neutral' | 'warning';
}

export interface PrivacyInfo {
  principles: PrivacyPrinciple[];
  geocodingNotice: string;
}

export interface HealthStatus {
  status: 'available' | 'unavailable';
  services: string[];
}

export interface ReportRequest {
  title: string;
  fileName: string;
  findings: Finding[];
  privacyNotice: string;
}

export interface GeocodeRequest {
  latitude: number;
  longitude: number;
}

export interface GeocodeResult {
  displayName: string;
  providerNotice: string;
}
