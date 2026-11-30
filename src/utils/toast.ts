import React from 'react';
import type { Mutation } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { useNotificationStore } from '../stores/notification.store.js';
import { apiErrorDetails, apiErrorMessage } from './api-error.js';

export interface ToastMeta {
  /** Set to false to opt a mutation out of the global toast handler. */
  toast?:
    | false
    | {
        success?: string;
        error?: string;
      };
}

const GENERIC_SUCCESS = 'Completed successfully.';
const GENERIC_ERROR = 'Could not complete the request. Please try again.';

/** react-hot-toast renders an element as the message, so descriptions are built inline. */
function toastContent(title: string, description?: string): React.ReactElement | string {
  if (!description) return title;
  return React.createElement(
    'div',
    { className: 'space-y-0.5' },
    React.createElement('div', { className: 'text-[13px] font-semibold' }, title),
    React.createElement('div', { className: 'text-xs leading-relaxed text-[#475569]' }, description),
  );
}

/** Feeds the notification drawer. Generic success toasts are skipped so the
 * drawer stays useful instead of filling up with "Completed successfully". */
function recordNotification(
  kind: 'success' | 'error',
  title: string,
  description?: string,
): void {
  useNotificationStore.getState().add({ kind, title, description });
}

function metaOf(mutation: Mutation<unknown, unknown, unknown>): ToastMeta | undefined {
  return mutation.options.meta as ToastMeta | undefined;
}

function showError(error: unknown, meta?: ToastMeta): void {
  if (meta?.toast === false) return;
  const custom = meta?.toast && typeof meta.toast === 'object' ? meta.toast : undefined;
  const serverMessage = apiErrorMessage(error, '');
  const details = apiErrorDetails(error)
    .map((detail) => detail.message)
    .join(' • ');
  const title = custom?.error || serverMessage || GENERIC_ERROR;
  const description = [
    custom?.error && serverMessage && serverMessage !== custom.error ? serverMessage : '',
    details,
  ]
    .filter(Boolean)
    .join(' • ');

  recordNotification('error', title, description);
  toast.error(toastContent(title, description));
}

/** Global toast for a successful React Query mutation. */
export function toastMutationSuccess(mutation: Mutation<unknown, unknown, unknown>): void {
  const meta = metaOf(mutation);
  if (meta?.toast === false) return;
  const custom = meta?.toast && typeof meta.toast === 'object' ? meta.toast : undefined;
  if (custom?.success) recordNotification('success', custom.success);
  toast.success(custom?.success ?? GENERIC_SUCCESS);
}

/** Global toast for a failed React Query mutation. */
export function toastMutationError(error: unknown, mutation: Mutation<unknown, unknown, unknown>): void {
  showError(error, metaOf(mutation));
}

/** Toast for async actions that do not use React Query (auth, PDF downloads, etc.). */
export function notifySuccess(message: string, description?: string): void {
  recordNotification('success', message, description);
  toast.success(toastContent(message, description));
}

/** Toast for async actions that do not use React Query (auth, PDF downloads, etc.). */
export function notifyError(error: unknown, customMessage?: string): void {
  showError(error, customMessage ? { toast: { error: customMessage } } : undefined);
}
