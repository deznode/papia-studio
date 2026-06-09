/**
 * Minimal ambient declaration for `process.env.NODE_ENV` (spec 051, T-13).
 *
 * The package does not depend on `@types/node` (it ships for the browser), but
 * the controller's dev-mode guard reads `process.env.NODE_ENV` — the value
 * bundlers (tsup/webpack/Vite) statically replace. Declaring just this slice
 * keeps the dev-error guard typed without pulling in the full Node typings.
 */
declare const process: {
  env: {
    NODE_ENV?: "development" | "production" | "test" | string;
  };
};
