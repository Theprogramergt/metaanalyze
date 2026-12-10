import type {
  AnalysisResult,
  AnalyzeDashboard,
  ComparisonRecord,
  GeocodeRequest,
  GeocodeResult,
  HealthStatus,
  PrivacyInfo,
  ReportRequest,
  SessionFile,
} from '../types';

export interface ApiClient {
  getAnalyzeDashboard(): Promise<AnalyzeDashboard>;
  getComparison(): Promise<ComparisonRecord | null>;
  getSessionFiles(): Promise<SessionFile[]>;
  getPrivacyInfo(): Promise<PrivacyInfo>;
  checkHealth(): Promise<HealthStatus>;
  analyzeImage(file: File): Promise<AnalysisResult>;
  compareImages(imageA: File | null, imageB: File | null): Promise<ComparisonRecord>;
  downloadReport(request: ReportRequest): Promise<Blob>;
  lookupLocation(request: GeocodeRequest): Promise<GeocodeResult>;
}
