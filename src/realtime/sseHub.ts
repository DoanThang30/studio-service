export type StudioEventType =
  | 'workspace_updated'
  | 'schema_updated'
  | 'data_seeded'
  | 'export_unlocked'
  | 'export_job_updated'
  | 'preview_error';

export interface StudioEvent {
  type: StudioEventType;
  projectId: string;
  timestamp: string;
  data: Record<string, unknown>;
}

type Listener = (event: StudioEvent) => void;

/**
 * In-process SSE Hub (zero Redis polling loops).
 * Easily extensible with an optional Redis Pub/Sub bridge for multi-replica fanout.
 */
export class SseHub {
  private channels = new Map<string, Set<Listener>>();

  subscribe(projectId: string, listener: Listener): () => void {
    let set = this.channels.get(projectId);
    if (!set) {
      set = new Set();
      this.channels.set(projectId, set);
    }
    set.add(listener);
    return () => {
      const current = this.channels.get(projectId);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        this.channels.delete(projectId);
      }
    };
  }

  emit(projectId: string, type: StudioEventType, data: Record<string, unknown> = {}): StudioEvent {
    const event: StudioEvent = {
      type,
      projectId,
      timestamp: new Date().toISOString(),
      data,
    };
    const listeners = this.channels.get(projectId);
    if (listeners) {
      for (const fn of listeners) {
        try {
          fn(event);
        } catch {
          // Isolate broken SSE streams
        }
      }
    }
    return event;
  }

  subscriberCount(projectId: string): number {
    return this.channels.get(projectId)?.size ?? 0;
  }
}
