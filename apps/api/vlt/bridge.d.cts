import type { RequestHandler } from 'express';

export function loadVlt(): Promise<{
  VLT_MOUNT: string;
  createVltHandler(options: { dataDir: string }): RequestHandler;
}>;
