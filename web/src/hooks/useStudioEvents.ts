import { useEffect } from 'react';

export interface StudioEventHandlers {
  onWorkspaceUpdated?: () => void;
  onSchemaUpdated?: () => void;
  onDataSeeded?: () => void;
  onExportUnlocked?: () => void;
  onExportJobUpdated?: (payload: { job_id: string; status: string }) => void;
  onPreviewError?: () => void;
}

export function useStudioEvents(
  baseUrl: string,
  projectId: string,
  authToken: string,
  handlers: StudioEventHandlers,
) {
  useEffect(() => {
    if (!projectId || !authToken) return;
    const url = `${baseUrl}/api/v1/projects/${encodeURIComponent(projectId)}/events?token=${encodeURIComponent(authToken)}`;
    const es = new EventSource(url);

    const safeParse = (e: MessageEvent) => {
      try {
        return JSON.parse(e.data);
      } catch {
        return {};
      }
    };

    es.addEventListener('workspace_updated', () => handlers.onWorkspaceUpdated?.());
    es.addEventListener('schema_updated', () => handlers.onSchemaUpdated?.());
    es.addEventListener('data_seeded', () => handlers.onDataSeeded?.());
    es.addEventListener('export_unlocked', () => handlers.onExportUnlocked?.());
    es.addEventListener('preview_error', () => handlers.onPreviewError?.());
    es.addEventListener('export_job_updated', (e) => {
      const evt = safeParse(e as MessageEvent);
      if (evt?.payload) handlers.onExportJobUpdated?.(evt.payload);
    });

    return () => {
      es.close();
    };
  }, [baseUrl, projectId, authToken]);
}
