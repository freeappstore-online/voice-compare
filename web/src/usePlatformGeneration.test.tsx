// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { usePlatformGeneration } from "./usePlatformGeneration";
import type { GenerationRequest } from "./platformGeneration";
(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => vi.unstubAllGlobals());
it("reports checking immediately on passage changes and ignores obsolete network results", async () => {
  const pending: ((value: unknown) => void)[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise((resolve) => pending.push(resolve))),
  );
  let value: ReturnType<typeof usePlatformGeneration> | undefined;
  function Probe({ requests }: { requests: GenerationRequest[] }) {
    value = usePlatformGeneration(requests);
    return null;
  }
  const root = createRoot(document.createElement("div"));
  const request = (id: string) => [{ modelId: id, setId: id, key: "passage" }];
  await act(async () =>
    root.render(<Probe requests={request("old-set-test")} />),
  );
  expect(value?.loading).toBe(true);
  await act(async () =>
    root.render(<Probe requests={request("new-set-test")} />),
  );
  await act(async () =>
    pending[0]({
      ok: true,
      json: async () => ({
        artifacts: [
          {
            key: "passage",
            url: "/v1/apps/voice-compare/generation/artifacts/old",
          },
        ],
      }),
    }),
  );
  expect(value?.loading).toBe(true);
  expect(value?.results[0].request.modelId).toBe("new-set-test");
  expect(value?.results[0].status).toBe("pending");
  await act(async () => pending[1]({ ok: false }));
  expect(value?.loading).toBe(false);
  expect(value?.results[0].status).toBe("error");
  await act(async () => root.unmount());
});
