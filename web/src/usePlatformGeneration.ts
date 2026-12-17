import { useEffect, useState } from "react";
import {
  generationResults,
  type GenerationRequest,
  type Manifest,
} from "./platformGeneration";
import { ManifestStore } from "./platformData";
const store = new ManifestStore();
const EMPTY: GenerationRequest[] = [];
type Data = {
  signature: string;
  revision: number;
  manifests: Record<string, Manifest>;
  failures: Set<string>;
  loading: boolean;
};
export function usePlatformGeneration(requests: GenerationRequest[] = EMPTY) {
  const [revision, setRevision] = useState(0);
  const signature = JSON.stringify(requests);
  const [data, setData] = useState<Data>({
    signature: "",
    revision: -1,
    manifests: {},
    failures: new Set(),
    loading: false,
  });
  useEffect(() => {
    const wanted = JSON.parse(signature) as GenerationRequest[];
    const ids = [...new Set(wanted.map((r) => r.setId).filter(Boolean))];
    const controller = new AbortController();
    const manifests: Record<string, Manifest> = {},
      failures = new Set<string>();
    let next = 0;
    const publish = (loading: boolean) => {
      if (!controller.signal.aborted)
        setData({
          signature,
          revision,
          manifests: { ...manifests },
          failures: new Set(failures),
          loading,
        });
    };
    publish(ids.length > 0);
    async function worker() {
      while (next < ids.length && !controller.signal.aborted) {
        const id = ids[next++];
        try {
          manifests[id] = await store.load(id, controller.signal);
        } catch {
          if (!controller.signal.aborted) failures.add(id);
        }
        publish(true);
      }
    }
    void Promise.all(
      Array.from({ length: Math.min(4, ids.length) }, worker),
    ).then(() => publish(false));
    return () => controller.abort();
  }, [signature, revision]);
  const current = data.signature === signature && data.revision === revision;
  return {
    results: generationResults(
      requests,
      current ? data.manifests : {},
      current ? data.failures : new Set(),
    ),
    loading: current ? data.loading : requests.some((r) => !!r.setId),
    refresh: () => {
      store.invalidate(requests.map((r) => r.setId));
      setRevision((v) => v + 1);
    },
  };
}
