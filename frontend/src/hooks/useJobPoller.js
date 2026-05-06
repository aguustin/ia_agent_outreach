import { useEffect, useRef } from 'react';
import { leadsApi } from '../api/leads.js';
import { useLeadStore } from '../store/useLeadStore.js';

/**
 * Hace polling de un job de BullMQ hasta que complete o falle.
 * Llama onComplete/onError cuando termina.
 */
export function useJobPoller({ jobId, queue, intervalMs = 2000, onComplete, onError }) {
  const updateJob = useLeadStore((s) => s.updateJob);
  const removeJob = useLeadStore((s) => s.removeJob);
  const timerRef = useRef(null);

  // Refs estables para callbacks — evita que cambios en las funciones reinicien el poller
  const onCompleteRef = useRef(onComplete);
  const onErrorRef = useRef(onError);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);

  useEffect(() => {
    if (!jobId) return;

    const poll = async () => {
      try {
        const res = await leadsApi.getJobStatus(queue, jobId);
        const { state, progress, result } = res.data;

        updateJob(jobId, { status: state, progress });

        if (state === 'completed') {
          clearInterval(timerRef.current);
          removeJob(jobId);
          onCompleteRef.current?.(result);
        } else if (state === 'failed') {
          clearInterval(timerRef.current);
          removeJob(jobId);
          onErrorRef.current?.(new Error(res.data.failedReason ?? 'Job failed'));
        }
      } catch {
        clearInterval(timerRef.current);
      }
    };

    poll();
    timerRef.current = setInterval(poll, intervalMs);
    return () => clearInterval(timerRef.current);
  }, [jobId, queue, intervalMs]);
}
