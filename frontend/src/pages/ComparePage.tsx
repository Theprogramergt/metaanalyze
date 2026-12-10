import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Field,
  MessageBar,
  MessageBarBody,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Switch,
  Text,
  Toolbar,
  ToolbarButton,
  Title3,
} from '@fluentui/react-components';
import {
  ArrowSwapRegular,
  CheckmarkCircleRegular,
  DocumentArrowDownRegular,
  ImageRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ComparisonField, ComparisonRecord, Finding } from '../types';
import { api } from '../api';
import { PageHero } from '../components/PageHero';
import { ResourceView } from '../components/ResourceView';
import { useApiResource } from '../hooks/useApiResource';
import { validateImageFile } from '../utils/fileValidation';

function comparisonColor(result: ComparisonField['result']): 'success' | 'warning' | 'informative' {
  return result === 'Match' ? 'success' : result === 'Unavailable' ? 'warning' : 'informative';
}

export function ComparePage() {
  const navigate = useNavigate();
  const [imageA, setImageA] = useState<File | null>(null);
  const [imageB, setImageB] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ComparisonRecord | null>(null);
  const [revealCoordinates, setRevealCoordinates] = useState(false);
  const loadComparison = useCallback(() => api.getComparison(), []);
  const isEmpty = useCallback((data: ComparisonRecord | null) => !data || data.fields.length === 0, []);
  const { resource, retry } = useApiResource(loadComparison, isEmpty);

  function selectImage(file: File | undefined, target: 'a' | 'b'): void {
    if (!file) return;
    const validation = validateImageFile(file);
    if (validation) {
      setFormError(validation);
      return;
    }
    setFormError(null);
    setResult(null);
    if (target === 'a') setImageA(file);
    else setImageB(file);
  }

  async function compareSelectedImages(): Promise<void> {
    if (!imageA || !imageB) {
      setFormError('Choose both images to compare a file pair.');
      return;
    }

    setBusy(true);
    setFormError(null);
    setCompareError(null);
    try {
      setResult(await api.compareImages(imageA, imageB));
      retry();
    } catch (error) {
      setCompareError(error instanceof Error ? error.message : 'The image pair could not be compared.');
    } finally {
      setBusy(false);
    }
  }

  async function downloadComparisonReport(record: ComparisonRecord): Promise<void> {
    const findings: Finding[] = record.fields.map((field): Finding => {
      const imageAValue =
        field.label === 'GPS coordinates' && !revealCoordinates && field.imageAValue !== 'Missing'
          ? 'Masked for privacy'
          : field.imageAValue;
      const imageBValue =
        field.label === 'GPS coordinates' && !revealCoordinates && field.imageBValue !== 'Missing'
          ? 'Masked for privacy'
          : field.imageBValue;
      return {
        label: field.label,
        value: `${imageAValue} / ${imageBValue}`,
        evidence: 'Metadata comparison',
        status:
          field.result === 'Match'
            ? 'verified'
            : field.result === 'Unavailable'
              ? 'unavailable'
              : 'different',
      };
    });

    try {
      const report = await api.downloadReport({
        title: 'HELLO WORLD · Image comparison',
        fileName: `${record.imageA.fileName} vs ${record.imageB.fileName}`,
        findings,
        privacyNotice: 'Differences are observations, not proof of editing or intent.',
      });
      const url = URL.createObjectURL(report);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'image-comparison-report.pdf';
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setCompareError(error instanceof Error ? error.message : 'Report export failed.');
    }
  }

  return (
    <div className="page-stack">
      <PageHero
        eyebrow="Evidence workspace · Compare"
        title="Compare images side by side."
        description="Review matching, differing, and unavailable metadata fields as recorded—not as proof of editing."
        actions={
          <div className="hero-actions">
            <Button appearance="primary" icon={<ArrowSwapRegular />} onClick={() => document.getElementById('compare-upload-a')?.focus()}>
              Choose a pair to compare
            </Button>
            <Button appearance="secondary" icon={<ImageRegular />} onClick={() => navigate('/')}>
              Analyze a single image
            </Button>
          </div>
        }
      />

      <Card className="pair-upload-card">
        <CardHeader
          image={<span className="card-icon"><ArrowSwapRegular /></span>}
          header={<Text weight="semibold">Image pair</Text>}
          description={<Text size={200}>Two local files · comparison results stay in this session</Text>}
        />
        <div className="pair-upload-grid">
          <Field label="Image A" validationState={formError ? 'error' : 'none'}>
            <input
              id="compare-upload-a"
              className="file-input"
              type="file"
              accept=".jpg,.jpeg,.png,.tif,.tiff,image/jpeg,image/png,image/tiff"
              onChange={(event) => selectImage(event.currentTarget.files?.[0], 'a')}
            />
            <Caption1>{imageA?.name ?? 'Choose the first image'}</Caption1>
          </Field>
          <Field label="Image B" validationState={formError ? 'error' : 'none'}>
            <input
              id="compare-upload-b"
              className="file-input"
              type="file"
              accept=".jpg,.jpeg,.png,.tif,.tiff,image/jpeg,image/png,image/tiff"
              onChange={(event) => selectImage(event.currentTarget.files?.[0], 'b')}
            />
            <Caption1>{imageB?.name ?? 'Choose the second image'}</Caption1>
          </Field>
        </div>
        {formError && <Body1 className="field-error-copy">{formError}</Body1>}
        <div className="button-row button-row--right">
          <Button
            appearance="secondary"
            onClick={() => {
              setImageA(null);
              setImageB(null);
              setResult(null);
              setFormError(null);
            }}
          >
            Clear selected files
          </Button>
          <Button appearance="primary" icon={<ArrowSwapRegular />} disabled={busy} onClick={compareSelectedImages}>
            {busy ? 'Comparing metadata…' : 'Compare this image pair'}
          </Button>
        </div>
      </Card>

      {compareError && (
        <MessageBar intent="error">
          <MessageBarBody>{compareError}</MessageBarBody>
        </MessageBar>
      )}

      <ResourceView
        resource={resource}
        retry={retry}
        isEmpty={isEmpty}
        emptyTitle="No comparison records yet"
        emptyDescription="Choose two images above or analyze files first to compare their available metadata."
        emptyActionLabel="Analyze an image"
        onEmptyAction={() => navigate('/')}
      >
        {(sample) => {
          const comparison = result ?? sample;
          if (!comparison) return null;
          return (
            <div className="page-stack page-stack--compact">
              <section className="content-section">
                <div className="section-heading">
                  <div className="section-title-wrap">
                    <ImageRegular />
                    <Title3>Image pair</Title3>
                  </div>
                  <Caption1>2 files · metadata comparison</Caption1>
                </div>
                <div className="comparison-images">
                  {[comparison.imageA, comparison.imageB].map((image, index) => (
                    <Card key={`${image.fileName}-${index}`} className="comparison-image-card">
                      <img src={image.imageUrl} alt={`Preview of ${image.fileName}`} loading="lazy" />
                      <div className="comparison-image-copy">
                        <div>
                          <Title3>{image.fileName}</Title3>
                          <Caption1>{image.format} · Original file</Caption1>
                        </div>
                        <Badge appearance="outline">{index === 0 ? 'IMAGE A' : 'IMAGE B'}</Badge>
                      </div>
                    </Card>
                  ))}
                </div>
              </section>

              <section className="content-section">
                <div className="section-heading">
                  <div className="section-title-wrap">
                    <CheckmarkCircleRegular />
                    <Title3>Metadata comparison</Title3>
                  </div>
                  <Caption1>{comparison.fields.length} fields reviewed</Caption1>
                </div>
                <Field
                  label="Location privacy"
                  validationState="warning"
                  validationMessage="GPS coordinates remain masked until you explicitly reveal them."
                >
                  <Switch
                    checked={revealCoordinates}
                    label="Reveal GPS coordinates in this comparison"
                    onChange={(_, data) => setRevealCoordinates(data.checked)}
                  />
                </Field>
                <Card className="table-card">
                  <div className="table-scroll">
                    <Table size="small" aria-label="Image metadata comparison">
                      <TableHeader>
                        <TableRow>
                          <TableHeaderCell>Field</TableHeaderCell>
                          <TableHeaderCell>{comparison.imageA.fileName}</TableHeaderCell>
                          <TableHeaderCell>{comparison.imageB.fileName}</TableHeaderCell>
                          <TableHeaderCell>Result</TableHeaderCell>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {comparison.fields.map((field) => (
                          <TableRow key={field.label}>
                            <TableCell><Text weight="semibold">{field.label}</Text></TableCell>
                            <TableCell>
                              {field.label === 'GPS coordinates' && !revealCoordinates && field.imageAValue !== 'Missing'
                                ? 'Masked for privacy'
                                : field.imageAValue}
                            </TableCell>
                            <TableCell>
                              {field.label === 'GPS coordinates' && !revealCoordinates && field.imageBValue !== 'Missing'
                                ? 'Masked for privacy'
                                : field.imageBValue}
                            </TableCell>
                            <TableCell>
                              <Badge appearance="outline" color={comparisonColor(field.result)}>
                                {field.result}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  {comparison.fields.length === 0 && (
                    <div className="inline-empty">
                      <WarningRegular />
                      <Body1>No comparable metadata fields are available.</Body1>
                    </div>
                  )}
                </Card>
                <MessageBar intent="info">
                  <MessageBarBody>{comparison.note}</MessageBarBody>
                </MessageBar>
              </section>

              <Toolbar className="action-bar">
                <ToolbarButton
                  icon={<DocumentArrowDownRegular />}
                  onClick={() => downloadComparisonReport(comparison)}
                >
                  Download comparison report
                </ToolbarButton>
                <ToolbarButton appearance="primary" icon={<ImageRegular />} onClick={() => navigate('/')}>
                  Analyze another image
                </ToolbarButton>
              </Toolbar>
            </div>
          );
        }}
      </ResourceView>
    </div>
  );
}
