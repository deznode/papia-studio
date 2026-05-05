import type { Readable, Writable } from "node:stream";

export interface IO {
  stdin?: Readable | NodeJS.ReadableStream;
  stdout?: Writable | NodeJS.WritableStream;
  stderr?: Writable | NodeJS.WritableStream;
}

export interface ResolvedIO {
  stdin: NodeJS.ReadableStream;
  stdout: NodeJS.WritableStream;
  stderr: NodeJS.WritableStream;
}

export function resolveIo(io: IO = {}): ResolvedIO {
  return {
    stdin: io.stdin ?? process.stdin,
    stdout: io.stdout ?? process.stdout,
    stderr: io.stderr ?? process.stderr,
  };
}
