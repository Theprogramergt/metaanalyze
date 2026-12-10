import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Text,
  Title3,
} from '@fluentui/react-components';
import {
  ArrowUploadRegular,
  ClockRegular,
  DocumentSearchRegular,
  ImageRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { motion } from 'framer-motion';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { SessionFile } from '../types';
import { api } from '../api';
import { PageHero } from '../components/PageHero';
import { ResourceView } from '../components/ResourceView';
import { useApiResource } from '../hooks/useApiResource';

function sessionStatusColor(status: SessionFile['status']): 'success' | 'warning' | 'danger' {
  if (status === 'Analyzed' || status === 'GPS recorded') return 'success';
  if (status === 'Unsupported') return 'danger';
  return 'warning';
}

export function SessionPage() {
  const navigate = useNavigate();
  const loadSession = useCallback(() => api.getSessionFiles(), []);
  const isEmpty = useCallback((records: SessionFile[]) => records.length === 0, []);
  const { resource, retry } = useApiResource(loadSession, isEmpty);

  return (
    <div className="page-stack">
      <PageHero
        eyebrow="Workspace · Active browser session"
        title="Your session, at a glance."
        description="Pick up where you left off. Recent investigations stay together here while you review image metadata."
        actions={
          <div className="hero-actions">
            <Button appearance="primary" icon={<ArrowUploadRegular />} onClick={() => navigate('/')}>
              Start a new analysis
            </Button>
            <Button appearance="secondary" icon={<ClockRegular />} onClick={() => navigate('/compare')}>
              Compare two images
            </Button>
          </div>
        }
      />

      <section className="content-section">
        <div className="section-heading">
          <div className="section-title-wrap">
            <DocumentSearchRegular />
            <Title3>Active-session investigations</Title3>
          </div>
          <Caption1>Today · UTC</Caption1>
        </div>
        <ResourceView
          resource={resource}
          retry={retry}
          isEmpty={isEmpty}
          emptyTitle="Nothing in this session yet"
          emptyDescription="New investigations appear here while this browser session remains active."
          emptyActionLabel="Start an image analysis"
          onEmptyAction={() => navigate('/')}
        >
          {(records) => (
            <div className="session-grid">
              {records.map((record) => (
                <motion.div
                  key={record.id}
                  whileHover={window.matchMedia('(prefers-reduced-motion: reduce)').matches ? undefined : { y: -2 }}
                  transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
                >
                  <Card className="session-card">
                    <img src={record.imageUrl} alt={`Preview of ${record.fileName}`} loading="lazy" />
                    <div className="session-card-content">
                      <CardHeader
                        image={<span className="card-icon"><ImageRegular /></span>}
                        header={<Text weight="semibold">{record.fileName}</Text>}
                        description={<Text size={200}>{record.fileSize} · {record.format}</Text>}
                        action={
                          <Badge appearance="outline" color={sessionStatusColor(record.status)}>
                            {record.status}
                          </Badge>
                        }
                      />
                      <Body1>{record.note}</Body1>
                      <div className="session-card-footer">
                        <Caption1>Last opened · {record.analyzedAt}</Caption1>
                        <Button appearance="subtle" size="small" icon={<WarningRegular />} onClick={() => navigate('/')}>
                          Review findings
                        </Button>
                      </div>
                      <Caption1 className="hash-caption">SHA-256 · {record.sha256}</Caption1>
                    </div>
                  </Card>
                </motion.div>
              ))}
            </div>
          )}
        </ResourceView>
      </section>
    </div>
  );
}
