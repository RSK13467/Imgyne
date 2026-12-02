import { useCallback, useEffect, useRef, useState } from "react";
import type { WorkerRequest, WorkerResponse } from "@/workers/protocol";

export function useEngineWorker() {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef<Array<{ cmd: WorkerRequest; transfer?: Transferable[] }>>([]);
  const [workerReady, setWorkerReady] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const [workerError, setWorkerError] = useState<string | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL("../workers/engine.worker.ts", import.meta.url), {
      type: "module",
    });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      if (msg.type === "ready") {
        setWorkerReady(true);
      } else if (msg.type === "processing") {
        setIsProcessing(msg.active);
      } else if (msg.type === "image-loaded") {
        setImageLoaded(true);
        setImageDimensions({ width: msg.width, height: msg.height });
      } else if (msg.type === "error") {
        setWorkerError(msg.message);
      }
    };

    for (const item of pendingRef.current) {
      if (item.transfer && item.transfer.length > 0) {
        worker.postMessage(item.cmd, item.transfer);
      } else {
        worker.postMessage(item.cmd);
      }
    }
    pendingRef.current = [];

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const postCommand = useCallback((cmd: WorkerRequest, transfer?: Transferable[]) => {
    const worker = workerRef.current;
    if (!worker) {
      pendingRef.current.push({ cmd, transfer });
      return;
    }
    if (transfer && transfer.length > 0) {
      worker.postMessage(cmd, transfer);
    } else {
      worker.postMessage(cmd);
    }
  }, []);

  return {
    workerReady,
    isProcessing,
    imageLoaded,
    imageDimensions,
    workerError,
    postCommand,
  };
}
