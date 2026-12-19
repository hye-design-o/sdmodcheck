import { parseLog } from "./parser";
self.onmessage = (event: MessageEvent<{ raw: string; name: string }>) => {
  try {
    self.postMessage({ session: parseLog(event.data.raw, event.data.name) });
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : String(e) });
  }
};
