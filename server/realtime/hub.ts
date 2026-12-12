import type { Response } from 'express';

export interface TaskSyncEvent {
  type: 'tasks_changed';
  action: 'created' | 'updated' | 'deleted' | 'seeded';
  taskId?: string;
  timestamp: string;
}

class TaskRealtimeHub {
  private readonly clients = new Set<Response>();

  subscribe(res: Response): () => void {
    this.clients.add(res);
    return () => {
      this.clients.delete(res);
    };
  }

  publish(event: TaskSyncEvent): void {
    if (this.clients.size === 0) return;
    const payload = `event: tasks_changed\ndata: ${JSON.stringify(event)}\n\n`;
    for (const res of this.clients) {
      try {
        res.write(payload);
      } catch {
        // Ignore broken streams; close listener cleans them up.
      }
    }
  }
}

export const taskRealtimeHub = new TaskRealtimeHub();
