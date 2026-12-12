import { useEffect, useState } from 'react';
import type { TaskDTO } from '../shared/types.ts';

interface DeleteConfirmModalProps {
  task: TaskDTO | null;
  clearAllOpen: boolean;
  totalCount: number;
  onCancel: () => void;
  onConfirmTask: (task: TaskDTO) => Promise<void>;
  onConfirmClearAll: () => Promise<void>;
}

export function DeleteConfirmModal({
  task,
  clearAllOpen,
  totalCount,
  onCancel,
  onConfirmTask,
  onConfirmClearAll,
}: DeleteConfirmModalProps) {
  const [deleting, setDeleting] = useState(false);

  const isOpen = Boolean(task) || clearAllOpen;

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !deleting) {
        onCancel();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, deleting, onCancel]);

  if (!isOpen) return null;

  async function handleConfirm() {
    setDeleting(true);
    try {
      if (clearAllOpen) {
        await onConfirmClearAll();
      } else if (task) {
        await onConfirmTask(task);
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/30 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      aria-describedby="delete-modal-desc"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !deleting) onCancel();
      }}
    >
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl shadow-lg p-6">
        <h2 id="delete-modal-title" className="text-base font-semibold text-zinc-950">
          {clearAllOpen ? 'Clear all tasks' : 'Delete task'}
        </h2>
        <p id="delete-modal-desc" className="mt-2 text-sm text-zinc-600 leading-relaxed">
          {clearAllOpen ? (
            <>
              Are you sure you want to delete all{' '}
              <span className="font-medium text-zinc-950">{totalCount} tasks</span> in your
              workspace? You can reload starter tasks anytime afterwards.
            </>
          ) : (
            <>
              Are you sure you want to delete{' '}
              <span className="font-medium text-zinc-950">&ldquo;{task?.title}&rdquo;</span>?
              This action cannot be undone.
            </>
          )}
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="px-4 py-2.5 text-sm font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirm}
            className="px-4 py-2.5 text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2"
          >
            {deleting
              ? 'Deleting...'
              : clearAllOpen
                ? 'Clear all tasks'
                : 'Delete task'}
          </button>
        </div>
      </div>
    </div>
  );
}
