import { useState } from 'react';
import { AppProvider, useApp } from './frontend/context/AppContext.tsx';
import { AuthView } from './frontend/components/AuthView.tsx';
import { CalendarView } from './frontend/components/CalendarView.tsx';
import { ConfirmDialog } from './frontend/components/ConfirmDialog.tsx';
import { DashboardView } from './frontend/components/DashboardView.tsx';
import { ProductivityView } from './frontend/components/ProductivityView.tsx';
import { SettingsView } from './frontend/components/SettingsView.tsx';
import { SidebarLayout } from './frontend/components/SidebarLayout.tsx';
import { SubjectsView } from './frontend/components/SubjectsView.tsx';
import { TaskDetailModal } from './frontend/components/TaskDetailModal.tsx';
import { TaskFormModal } from './frontend/components/TaskFormModal.tsx';
import { TasksView } from './frontend/components/TasksView.tsx';
import { ToastContainer } from './frontend/components/ToastContainer.tsx';
import type { StudyTask } from './frontend/types/index.ts';

function StudyMateWorkspace() {
  const {
    user,
    authLoading,
    activeSection,
    toggleTaskStatus,
    deleteTask,
    pushToast,
  } = useApp();

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<StudyTask | null>(null);
  const [defaultTaskDate, setDefaultTaskDate] = useState<string | undefined>(undefined);
  const [viewingTask, setViewingTask] = useState<StudyTask | null>(null);
  const [deletingTask, setDeletingTask] = useState<StudyTask | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const openNewTaskModal = (presetDate?: string) => {
    setEditingTask(null);
    setDefaultTaskDate(presetDate);
    setTaskModalOpen(true);
  };

  const openEditTaskModal = (task: StudyTask) => {
    setEditingTask(task);
    setDefaultTaskDate(undefined);
    setTaskModalOpen(true);
  };

  const handleConfirmDeleteTask = async () => {
    if (!deletingTask) return;
    setDeleteLoading(true);
    try {
      await deleteTask(deletingTask.id);
      setDeletingTask(null);
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Delete failed',
        description: (err as Error).message,
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-3 border-slate-200 border-t-blue-600 dark:border-slate-800 dark:border-t-blue-500" />
          <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-400">
            Loading StudyMate...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthView />;
  }

  return (
    <>
      <SidebarLayout onNewTask={() => openNewTaskModal()}>
        {activeSection === 'dashboard' && (
          <DashboardView
            onNewTask={(dt) => openNewTaskModal(dt)}
            onViewTask={setViewingTask}
            onEditTask={openEditTaskModal}
          />
        )}
        {activeSection === 'tasks' && (
          <TasksView
            onNewTask={() => openNewTaskModal()}
            onViewTask={setViewingTask}
            onEditTask={openEditTaskModal}
            onDeleteTask={setDeletingTask}
          />
        )}
        {activeSection === 'calendar' && (
          <CalendarView
            onNewTask={(dt) => openNewTaskModal(dt)}
            onViewTask={setViewingTask}
            onEditTask={openEditTaskModal}
          />
        )}
        {activeSection === 'subjects' && <SubjectsView />}
        {activeSection === 'productivity' && <ProductivityView />}
        {activeSection === 'settings' && <SettingsView />}
      </SidebarLayout>

      <TaskFormModal
        open={taskModalOpen}
        editingTask={editingTask}
        defaultDate={defaultTaskDate}
        onClose={() => setTaskModalOpen(false)}
      />

      <TaskDetailModal
        task={viewingTask}
        onClose={() => setViewingTask(null)}
        onEdit={openEditTaskModal}
        onDelete={setDeletingTask}
        onToggleStatus={async (t) => {
          await toggleTaskStatus(t);
          setViewingTask((prev) =>
            prev && prev.id === t.id
              ? { ...prev, status: prev.status === 'Completed' ? 'Pending' : 'Completed' }
              : prev
          );
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingTask)}
        title="Delete Study Task"
        message={
          deletingTask
            ? `Are you sure you want to delete "${deletingTask.title}"? This action cannot be undone.`
            : ''
        }
        loading={deleteLoading}
        onConfirm={handleConfirmDeleteTask}
        onCancel={() => setDeletingTask(null)}
      />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <StudyMateWorkspace />
      <ToastContainer />
    </AppProvider>
  );
}
