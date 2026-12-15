import type { WorkerReply, WorkerRequest } from "../lib/docnano/parse-client";
import { processDocument } from "./document";

const reply = (message: WorkerReply) => self.postMessage(message);
self.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
  processDocument(data, reply).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "The document could not be processed.";
    reply({ type: "error", message: error instanceof Error && error.name === "PasswordException"
      ? "This PDF requires a password. Open an unlocked copy and retry." : message });
  });
};
