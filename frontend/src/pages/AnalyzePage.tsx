import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Divider,
  Field,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Text,
  Toolbar,
  ToolbarButton,
  Title3,
} from '@fluentui/react-components';
import {
  ArrowUploadRegular,
  CameraRegular,
  CheckmarkCircleRegular,
  DocumentArrowDownRegular,
  EyeRegular,
  ImageRegular,
  LocationRegular,
  ShieldCheckmarkRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AnalysisResult, Finding, SessionFile } from '../types';
import { api } from '../api';
import { PageHero } from '../components/PageHero';
import { ResourceView } from '../components/ResourceView';
import { useApiResource } from '../hooks/useApiResource';
import { formatSize, validateImageFile } from '../utils/fileValidation';

function FindingBadge({ status }: { status: Finding['status'] }) {
  const color =
    status === 'verified' || status === 'present'
      ? 'success'
      : status === 'unavailable'
        ? 'warning'
        : 'informative';
  const label =
      status === 'verified'
        ? 'Recorded'
        : status === 'present'
          ? 'Present'
          : status === 'unavailable'
            ? 'Not present'
            : 'Different';
  return (
    <Badge appearance="outline" color={color}>
        {label}
    </Badge>
  );
}

function statusBadgeColor(status: SessionFile['status']): 'success' | 'warning' | 'danger' {
  if (status === 'Analyzed' || status === 'GPS recorded') return 'success';
  if (status === 'Unsupported') return 'danger';
  return 'warning';
}

export function AnalyzePage() {
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<AnalysisResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [reportMessage, setReportMessage] = useState<string | null>(null);
  const [locationConsent, setLocationConsent] = useState(false);
  const [locationResult, setLocationResult] = useState<string | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationBusy, setLocationBusy] = useState(false);
  const [revealCoordinates, setRevealCoordinates] = useState(false);
  const loadDashboard = useCallback(() => api.getAnalyzeDashboard(), []);
  const isDashboardEmpty = useCallback((data: Awaited<ReturnType<typeof api.getAnalyzeDashboard>>) => data.sessionFiles.length === 0, []);
  const { resource, retry } = useApiResource(loadDashboard, isDashboardEmpty);

  function chooseFile(file: File | undefined): void {
    if (!file) return;
    const validationMessage = validateImageFile(file);
    setFileError(validationMessage);
    setSelectedFile(validationMessage ? null : file);
    setActiveResult(null);
    setLocationConsent(false);
    setLocationResult(null);
    setLocationError(null);
  }

  async function analyzeSelectedFile(): Promise<void> {
    if (!selectedFile) {
      setFileError('Choose an image before starting analysis.');
      return;
    }

    setBusy(true);
    setFileError(null);
    setReportMessage(null);
    setLocationConsent(false);
    setLocationResult(null);
    setLocationError(null);
    try {
      const result = await api.analyzeImage(selectedFile);
      setActiveResult(result);
      retry();
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'The image could not be analyzed.');
    } finally {
      setBusy(false);
    }
  }

  async function exportReport(findings: Finding[], fileName: string): Promise<void> {
    try {
      const report = await api.downloadReport({
        title: 'MetaAnalyze · Metadata investigation',
        fileName,
        findings,
        privacyNotice: 'Temporary processing only. Findings are observations, not a verdict.',
      });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(report);
      link.download = `${fileName.replace(/\.[^.]+$/, '')}-metadata-report.pdf`;
      link.click();
      URL.revokeObjectURL(link.href);
      setReportMessage('Investigation report downloaded.');
    } catch (error) {
      setReportMessage(error instanceof Error ? error.message : 'Report export failed.');
    }
  }

  return (
    <div className="page-stack">
      <PageHero
        eyebrow="Metadata investigation · Route /"
        title="Evidence, without assumptions."
        description="Inspect embedded image metadata, source evidence, and file-level processing status in a private workspace."
        actions={
          <div className="hero-actions">
            <Button
              appearance="primary"
              icon={<ArrowUploadRegular />}
              onClick={() => fileInput.current?.click()}
            >
              Select an image to analyze
            </Button>
            <Button
              appearance="secondary"
              icon={<EyeRegular />}
              onClick={() => navigate('/privacy')}
            >
              Review the privacy model
            </Button>
          </div>
        }
      />

      <div className="analyze-layout">
        <aside className="upload-column">
          <Card className="upload-card">
            <CardHeader
              image={<span className="card-icon"><ImageRegular /></span>}
              header={<Text weight="semibold">Add an image</Text>}
              description={<Text size={200}>Your original file is not changed.</Text>}
            />
            <Field
              label="Upload image"
              validationState={fileError ? 'error' : 'none'}
              validationMessage={fileError}
            >
              <input
                ref={fileInput}
                className="file-input"
                type="file"
                accept="image/*"
                onChange={(event) => chooseFile(event.currentTarget.files?.[0])}
              />
            </Field>
            <div className="file-limit-panel">
              <div className="file-limit-row">
                <Caption1>SIZE LIMIT</Caption1>
                <Text weight="semibold">25 MB</Text>
              </div>
              <Divider />
              <Caption1>SUPPORTED FORMATS</Caption1>
              <div className="format-tags">
                <Badge appearance="tint">JPEG</Badge>
                <Badge appearance="tint">PNG</Badge>
                <Badge appearance="tint">TIFF</Badge>
                <Badge appearance="tint">HEIC / HEIF</Badge>
                <Badge appearance="tint">WebP</Badge>
                <Badge appearance="tint">AVIF</Badge>
                <Badge appearance="tint">GIF / BMP</Badge>
                <Badge appearance="tint">JPEG 2000</Badge>
              </div>
            </div>
            <Field
              label="Location handling"
              validationState="warning"
              validationMessage="GPS coordinates remain masked unless you choose to reveal them."
            >
              <Select
                value={revealCoordinates ? 'show' : 'masked'}
                aria-label="Location handling"
                onChange={(event) => setRevealCoordinates(event.currentTarget.value === 'show')}
              >
                <option value="masked">Mask coordinates in results</option>
                <option value="show">Show coordinates</option>
              </Select>
            </Field>
            <div className="upload-selection" aria-live="polite">
              <Caption1>SELECTED FILE</Caption1>
              <Text weight="semibold">{selectedFile?.name ?? 'No image selected'}</Text>
              {selectedFile && <Caption1>{formatSize(selectedFile.size)}</Caption1>}
            </div>
            <div className="button-row button-row--right">
              <Button
                appearance="secondary"
                onClick={() => {
                  setSelectedFile(null);
                  setFileError(null);
                  setActiveResult(null);
                  setLocationConsent(false);
                  setLocationResult(null);
                  setLocationError(null);
                  if (fileInput.current) fileInput.current.value = '';
                }}
              >
                Clear selection
              </Button>
              <Button
                appearance="primary"
                icon={<ArrowUploadRegular />}
                disabled={!selectedFile || busy}
                onClick={analyzeSelectedFile}
              >
                {busy ? 'Analyzing image…' : 'Analyze image'}
              </Button>
            </div>
            <Caption1>Analysis is temporary. No account or image archive is created.</Caption1>
          </Card>
        </aside>

        <section className="analysis-column" aria-label="Image findings">
          <ResourceView
            resource={resource}
            retry={retry}
            isEmpty={isDashboardEmpty}
            emptyTitle="No investigations in this session"
            emptyDescription="Add a photo to inspect its available metadata. JPEG, PNG, TIFF, WebP, GIF, BMP, AVIF, HEIC/HEIF, and JPEG 2000 are supported."
            emptyActionLabel="Choose an image"
            onEmptyAction={() => fileInput.current?.click()}
          >
            {(dashboard) => {
              const sourceFindings = activeResult?.findings ?? dashboard.findings;
              const gpsFinding = sourceFindings.find(
                (finding) => finding.label === 'GPS coordinates' && finding.coordinates,
              );
              const gpsCoordinates = gpsFinding?.coordinates;
              const locationStatus = gpsFinding
                ? revealCoordinates
                  ? 'Revealed'
                  : 'Masked'
                : 'Not present';
              const findings = sourceFindings.map((finding) =>
                finding.label === 'GPS coordinates' && finding.coordinates && !revealCoordinates
                  ? { ...finding, value: 'Masked for privacy' }
                  : finding,
              );
              const selectedName = activeResult?.fileName ?? dashboard.sessionFiles[0]?.fileName ?? 'No image selected';
              const files = dashboard.sessionFiles;
              const verifiedCount = findings.filter((finding) => finding.status === 'verified').length;
              return (
                <div className="page-stack page-stack--compact">
                  <section className="summary-grid" aria-label="Analysis summary">
                    <Card className="metric-card">
                      <CardHeader
                        image={<span className="card-icon"><CameraRegular /></span>}
                        header={<Caption1>Files in session</Caption1>}
                        description={<Text size={500} weight="semibold">{files.length}</Text>}
                      />
                      <Caption1>Temporary browser session</Caption1>
                    </Card>
                    <Card className="metric-card">
                      <CardHeader
                        image={<span className="card-icon"><CheckmarkCircleRegular /></span>}
                        header={<Caption1>Recorded fields</Caption1>}
                        description={<Text size={500} weight="semibold">{verifiedCount}</Text>}
                      />
                      <Caption1>Evidence linked to source fields</Caption1>
                    </Card>
                    <Card className="metric-card">
                      <CardHeader
                        image={<span className="card-icon card-icon--accent"><LocationRegular /></span>}
                        header={<Caption1>Location fields</Caption1>}
                        description={<Text size={500} weight="semibold">{locationStatus}</Text>}
                      />
                      <Caption1>
                        {gpsFinding
                          ? 'Coordinates are hidden by default'
                          : 'No GPS coordinates found in the available metadata'}
                      </Caption1>
                    </Card>
                  </section>

                  {dashboard.notice && (
                    <MessageBar intent="warning">
                      <MessageBarBody>
                        <MessageBarTitle>Review indicator</MessageBarTitle>
                        {dashboard.notice}
                      </MessageBarBody>
                    </MessageBar>
                  )}
                  {reportMessage && (
                    <MessageBar intent="info">
                      <MessageBarBody>{reportMessage}</MessageBarBody>
                    </MessageBar>
                  )}

                  {activeResult && (
                    <Card className="result-banner">
                      <ShieldCheckmarkRegular />
                      <div>
                        <Text weight="semibold">Analysis prepared for {activeResult.fileName}</Text>
                        <Caption1>
                          SHA-256 {activeResult.sha256} · {activeResult.missingCount} fields missing
                        </Caption1>
                      </div>
                    </Card>
                  )}
                  {activeResult && sourceFindings.some(
                    (finding) => finding.label === 'Captured time' && finding.status === 'unavailable',
                  ) && (
                    <MessageBar intent="info">
                      <MessageBarBody>
                        The image has no dedicated capture-time tag. Its DateTime value is shown as
                        Modified time; it may be the capture time, but the file cannot confirm that.
                        WhatsApp may remove original EXIF metadata when a photo is sent as an image.
                        To preserve the original file and metadata, ask the sender to send it as a document.
                      </MessageBarBody>
                    </MessageBar>
                  )}
                  {activeResult && !gpsCoordinates && (
                    <MessageBar intent="warning">
                      <MessageBarBody>
                        <MessageBarTitle>Location is not embedded in this image</MessageBarTitle>
                        This file has no GPS coordinates, so its past location cannot be recovered
                        from the image. On iPhone, check Photos by opening the picture and swiping
                        up (or tapping Info). If no map appears, there is no location data to upload.
                        For future photos, enable Settings &gt; Privacy &amp; Security &gt; Location
                        Services &gt; Camera, choose While Using the App, and turn on Precise
                        Location. When sharing, make sure Location is included in Options.
                      </MessageBarBody>
                    </MessageBar>
                  )}

                  <section className="content-section">
                    <div className="section-heading">
                      <div className="section-title-wrap">
                        <ShieldCheckmarkRegular />
                        <Title3>Metadata findings</Title3>
                      </div>
                      <Caption1>{selectedName} · {findings.length} fields checked</Caption1>
                    </div>
                    <Card className="table-card">
                      <div className="table-scroll">
                        <Table size="small" aria-label="Extracted metadata findings">
                          <TableHeader>
                            <TableRow>
                              <TableHeaderCell>Finding</TableHeaderCell>
                              <TableHeaderCell>Value</TableHeaderCell>
                              <TableHeaderCell>Evidence</TableHeaderCell>
                              <TableHeaderCell>Availability</TableHeaderCell>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {findings.map((finding) => (
                              <TableRow key={`${finding.label}-${finding.evidence}`}>
                                <TableCell>{finding.label}</TableCell>
                                <TableCell>{finding.value}</TableCell>
                                <TableCell><Caption1>{finding.evidence}</Caption1></TableCell>
                                <TableCell><FindingBadge status={finding.status} /></TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                      <div className="findings-mobile" aria-label="Extracted metadata findings">
                        {findings.map((finding) => (
                          <article
                            className="finding-mobile-card"
                            key={`mobile-${finding.label}-${finding.evidence}`}
                          >
                            <div className="finding-mobile-heading">
                              <Text weight="semibold">{finding.label}</Text>
                              <FindingBadge status={finding.status} />
                            </div>
                            <Text className="finding-mobile-value">{finding.value}</Text>
                            <Caption1 className="finding-mobile-evidence">{finding.evidence}</Caption1>
                          </article>
                        ))}
                      </div>
                      {findings.length === 0 && (
                        <div className="inline-empty">
                          <WarningRegular />
                          <Body1>No metadata fields were returned for this file.</Body1>
                        </div>
                      )}
                    </Card>
                  </section>

                  {gpsCoordinates && (
                    <Card className="location-lookup-card">
                      <CardHeader
                        image={<span className="card-icon card-icon--accent"><LocationRegular /></span>}
                        header={<Text weight="semibold">Find place name · OpenStreetMap</Text>}
                        description={
                          <Text size={200}>
                            Convert the photo’s GPS numbers into a nearby place name. OpenStreetMap
                            receives the coordinates only after you opt in and request the lookup.
                          </Text>
                        }
                      />
                      <Switch
                        checked={locationConsent}
                        label="I agree to send these coordinates to OpenStreetMap for a place-name lookup."
                        onChange={(_, data) => {
                          setLocationConsent(data.checked);
                          setLocationResult(null);
                          setLocationError(null);
                        }}
                      />
                      <div className="button-row">
                        <Button
                          appearance="secondary"
                          icon={<LocationRegular />}
                          disabled={!locationConsent || locationBusy}
                          onClick={async () => {
                            if (!gpsCoordinates) return;
                            setLocationBusy(true);
                            setLocationError(null);
                            try {
                              const lookup = await api.lookupLocation(gpsCoordinates);
                              setLocationResult(`${lookup.displayName}. ${lookup.providerNotice}`);
                            } catch (error) {
                              setLocationError(
                                error instanceof Error ? error.message : 'Location lookup failed.',
                              );
                            } finally {
                              setLocationBusy(false);
                            }
                          }}
                        >
                          {locationBusy ? 'Finding place…' : 'Find place name'}
                        </Button>
                      </div>
                      {locationResult && (
                        <MessageBar intent="info">
                          <MessageBarBody>
                            <MessageBarTitle>Place name · OpenStreetMap</MessageBarTitle>
                            {locationResult}
                          </MessageBarBody>
                        </MessageBar>
                      )}
                      {locationError && (
                        <MessageBar intent="error">
                          <MessageBarBody>{locationError}</MessageBarBody>
                        </MessageBar>
                      )}
                      <Caption1>
                        Only the selected coordinates are sent to OpenStreetMap’s Nominatim service; the image itself is not sent.
                        Place data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a> (ODbL).
                      </Caption1>
                    </Card>
                  )}

                  <section className="content-section">
                    <div className="section-heading">
                      <div className="section-title-wrap">
                        <ImageRegular />
                        <Title3>Session files</Title3>
                      </div>
                      <Button appearance="subtle" onClick={() => navigate('/session')}>
                        View active session
                      </Button>
                    </div>
                    <div className="image-strip">
                      {files.map((file) => (
                        <Card key={file.id} className="image-record-card">
                          <img src={file.imageUrl} alt={`Preview of ${file.fileName}`} loading="lazy" />
                          <div className="image-record-copy">
                            <Text weight="semibold">{file.fileName}</Text>
                            <div className="image-record-meta">
                              <Caption1>{file.fileSize} · {file.format}</Caption1>
                              <Badge appearance="outline" color={statusBadgeColor(file.status)}>
                                {file.status}
                              </Badge>
                            </div>
                            <Caption1>{file.note}</Caption1>
                          </div>
                        </Card>
                      ))}
                    </div>
                  </section>

                  <Toolbar className="action-bar">
                    <ToolbarButton
                      icon={<DocumentArrowDownRegular />}
                      onClick={() => exportReport(findings, selectedName)}
                    >
                      Download investigation report
                    </ToolbarButton>
                  </Toolbar>
                </div>
              );
            }}
          </ResourceView>
        </section>
      </div>
    </div>
  );
}
