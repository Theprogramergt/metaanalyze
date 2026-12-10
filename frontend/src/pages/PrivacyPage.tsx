import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Text,
  Title3,
} from '@fluentui/react-components';
import {
  ArrowUploadRegular,
  DatabaseSearchRegular,
  EyeRegular,
  LocationRegular,
  ShieldCheckmarkRegular,
  ShieldLockRegular,
} from '@fluentui/react-icons';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { PrivacyInfo, PrivacyPrinciple } from '../types';
import { api } from '../api';
import { PageHero } from '../components/PageHero';
import { ResourceView } from '../components/ResourceView';
import { useApiResource } from '../hooks/useApiResource';

const principleIcons = {
  'temporary-processing': <ShieldLockRegular />,
  'no-permanent-storage': <DatabaseSearchRegular />,
  'opt-in-geocoding': <LocationRegular />,
  'evidence-not-verdict': <EyeRegular />,
};

function principleBadgeColor(principle: PrivacyPrinciple): 'success' | 'warning' | 'informative' {
  return principle.tone === 'accent'
    ? 'success'
    : principle.tone === 'warning'
      ? 'warning'
      : 'informative';
}

export function PrivacyPage() {
  const navigate = useNavigate();
  const loadPrivacy = useCallback(() => api.getPrivacyInfo(), []);
  const isEmpty = useCallback((info: PrivacyInfo) => info.principles.length === 0, []);
  const { resource, retry } = useApiResource(loadPrivacy, isEmpty);

  return (
    <div className="page-stack">
      <PageHero
        eyebrow="HELLO WORLD · Privacy · /privacy"
        title="Your evidence stays yours."
        description="A clear account of what happens to your images and metadata while you investigate. HELLO WORLD is designed to inspect files—not keep them."
        actions={
          <div className="hero-actions">
            <Button appearance="primary" icon={<ShieldCheckmarkRegular />} onClick={() => navigate('/')}>
              Start a private analysis
            </Button>
            <Button appearance="secondary" icon={<LocationRegular />} onClick={() => navigate('/compare')}>
              Review comparison privacy
            </Button>
          </div>
        }
      />

      <section className="content-section">
        <div className="section-heading">
          <div className="section-title-wrap">
            <ShieldCheckmarkRegular />
            <Title3>Privacy principles</Title3>
          </div>
          <Caption1>Four commitments · No hidden archive</Caption1>
        </div>
        <ResourceView
          resource={resource}
          retry={retry}
          isEmpty={isEmpty}
          emptyTitle="Privacy details are unavailable"
          emptyDescription="Try again to load the information about temporary processing and optional geocoding."
          emptyActionLabel="Return to image analysis"
          onEmptyAction={() => navigate('/')}
        >
          {(info) => (
            <div className="privacy-grid">
              {info.principles.map((principle) => (
                <Card key={principle.id} className="privacy-card">
                  <CardHeader
                    image={<span className="card-icon">{principleIcons[principle.id as keyof typeof principleIcons]}</span>}
                    header={<Text weight="semibold">{principle.title}</Text>}
                    description={<Text size={200}>{principle.description}</Text>}
                  />
                  <Badge appearance="outline" color={principleBadgeColor(principle)}>
                    {principle.label}
                  </Badge>
                </Card>
              ))}
            </div>
          )}
        </ResourceView>
      </section>

      {resource.status === 'data' && (
        <MessageBar intent="info" className="privacy-notice">
          <MessageBarBody>
            <MessageBarTitle>Reverse geocoding is disabled by default</MessageBarTitle>
            {resource.data.geocodingNotice}
          </MessageBarBody>
        </MessageBar>
      )}
      <Card className="privacy-footer-card">
        <ShieldLockRegular />
        <div>
          <Text weight="semibold">No login · No datastore · Active session only</Text>
          <Body1>Your active browser session is the only place investigation data is kept.</Body1>
        </div>
        <Button appearance="secondary" icon={<ArrowUploadRegular />} onClick={() => navigate('/')}>
          Analyze an image
        </Button>
      </Card>
    </div>
  );
}
