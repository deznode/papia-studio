export const UPSTREAM_REPO = 'deznode/papia-studio';

export interface UpstreamIssueParams {
  /** The Kriolu word being suggested for upstream inclusion. */
  word: string;
  /** Surrounding sentence (or line) where the word appeared. */
  contextSentence: string;
  /** Source file path relative to workspace root. */
  fileRelativePath: string;
}

/**
 * Build a prefilled GitHub Issue URL for the "Suggest for Kriolu dictionary"
 * CodeAction. All dynamic fields are URL-encoded via `encodeURIComponent` —
 * users can paste the URL into a browser to reach a pre-populated Issue form
 * against `deznode/papia-studio`.
 *
 * URL injection safety: every dynamic field is encoded; query parameters never
 * leak into the URL structure even when fields contain `&`, `=`, `#`, `?`, or
 * newlines.
 */
export function buildUpstreamIssueUrl(params: UpstreamIssueParams): string {
  const title = `Add Kriolu word: ${params.word}`;
  const body = buildBody(params);
  const labels = 'wordlist,kriolu';

  const search = new URLSearchParams();
  search.set('title', title);
  search.set('body', body);
  search.set('labels', labels);

  return `https://github.com/${UPSTREAM_REPO}/issues/new?${search.toString()}`;
}

function buildBody(params: UpstreamIssueParams): string {
  // Section labels use **bold** rather than `##` Markdown headers because `#`
  // is the URL fragment delimiter — vscode.env.openExternal's URI handling
  // round-trips it through encode/decode steps that double-encode (`%23` →
  // `%2523`) for some browser handlers, leaving literal `%23%23` visible in
  // the GitHub issue body. Bold renders the same intent, no special chars.
  const boldedContext = highlightWord(params.contextSentence, params.word);
  return [
    `**Suggested Kriolu word**`,
    '',
    `\`${params.word}\``,
    '',
    `**Context**`,
    '',
    boldedContext,
    '',
    `**Source**`,
    '',
    `\`${params.fileRelativePath}\``,
    '',
    `**Reviewer checklist**`,
    '',
    `- [ ] Native Kriolu speaker confirms the spelling.`,
    `- [ ] ALUPEC orthography valid (no \`ç\`, \`ã\`, \`õ\`, \`ñ\`; digraphs follow spec: \`tx\`, \`dj\`, \`lh\`, \`nh\`).`,
    `- [ ] POS confirmed (TODO: noun / verb / adj / adv / other).`,
    `- [ ] No existing entry for the same word in \`@papia/text-core\` wordlist.`,
  ].join('\n');
}

function highlightWord(sentence: string, word: string): string {
  if (!word || !sentence.includes(word)) {
    return sentence;
  }
  // Escape regex metacharacters in `word` for the global replace.
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return sentence.replace(new RegExp(escaped, 'g'), `**${word}**`);
}
