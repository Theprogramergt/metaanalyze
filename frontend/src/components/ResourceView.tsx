import {
  Body1,
  Button,
  Card,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Skeleton,
  SkeletonItem,
  Title3,
} from '@fluentui/react-components';
import type { ReactNode } from 'react';
import { ArrowClockwiseRegular, MailInboxRegular } from '@fluentui/react-icons';
import type { ResourceState } from '../hooks/useApiResource';

interface ResourceViewProps<T> {
  resource: ResourceState<T>;
  retry: () => void;
  isEmpty: (data: T) => boolean;
  emptyTitle: string;
  emptyDescription: string;
  emptyActionLabel: string;
  onEmptyAction: () => void;
  children: (data: T) => ReactNode;
}

export function ResourceView<T>({
  resource,
  retry,
  isEmpty,
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  onEmptyAction,
  children,
}: ResourceViewProps<T>) {
  if (resource.status === 'loading') {
    return (
      <Card className="resource-card" aria-label="Loading investigation data">
        <Skeleton aria-label="Loading" appearance="translucent">
          <SkeletonItem shape="rectangle" className="skeleton-heading" />
          <SkeletonItem shape="rectangle" className="skeleton-line" />
          <SkeletonItem shape="rectangle" className="skeleton-block" />
          <SkeletonItem shape="rectangle" className="skeleton-line" />
        </Skeleton>
      </Card>
    );
  }

  if (resource.status === 'error') {
    return (
      <MessageBar intent="error" className="resource-message">
        <MessageBarBody>
          <MessageBarTitle>Unable to load this workspace</MessageBarTitle>
          <Body1>{resource.message}</Body1>
          <Button
            appearance="secondary"
            icon={<ArrowClockwiseRegular />}
            onClick={retry}
          >
            Retry loading records
          </Button>
        </MessageBarBody>
      </MessageBar>
    );
  }

  if (resource.status === 'empty' || isEmpty(resource.data)) {
    return (
      <Card className="empty-card">
        <MailInboxRegular className="empty-icon" />
        <Title3>{emptyTitle}</Title3>
        <Body1 className="empty-copy">{emptyDescription}</Body1>
        <Button appearance="primary" icon={<ArrowClockwiseRegular />} onClick={onEmptyAction}>
          {emptyActionLabel}
        </Button>
      </Card>
    );
  }

  return <>{children(resource.data)}</>;
}
