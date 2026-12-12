import type { Response } from 'express';

export interface TaskSyncEvent {
  type: 'tasks_changed';
  action: 'created' | 'updated' | 'deleted' | 'seeded';
  taskId?: string;
  timestamp: string;
}

class TaskRealtimeHub {
  private readonly clients = new Map<string, Set<Response>>();

  subscribe(userId: string, res: Response): () => void {
    let userSet = this.clients.get(userId);
    if (!userSet) {
      userSet = new Set<Response>();
      this.clients.set(userId, userSet);
    }
    userSet.add(res);

    return () => {
      const current = this.clients.get(userId);
      if (!current) return;
      current.delete(res);
      if (current.size === 0) {
        this.clients.delete(userId);
      }
    };
  }

  publishToUser(userId: string, event: TaskSyncEvent): void {
    const userSet = this.clients.get(userId);
    if (!userSet || userSet.size === 0) return;

    const payload = `event: tasks_changed\ndata: ${JSON.stringify(event)}\n\n`;
    for (const res of userSet) {
      try {
        res.write(payload);
      } catch {
        // Ignore broken streams; close listener cleans them up.
      }
    }
  }
}

export const taskRealtimeHub = new TaskRealtimeHub();
