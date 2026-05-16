// Conventional Commits enforcement.
// Scopes mirror the workspace packages plus a handful of cross-cutting areas
// already used in git history (release, cspell-kea, etc.).
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "scope-enum": [
      1,
      "always",
      [
        "skrebe-web",
        "text-core",
        "text-cli",
        "llm-core",
        "vscode-papia",
        "desktop",
        "inference",
        "training",
        "data-pipeline",
        "cspell-kea",
        "alupec",
        "release",
        "ci",
        "docs",
        "deps",
        "repo",
      ],
    ],
    "body-max-line-length": [1, "always", 100],
  },
};
