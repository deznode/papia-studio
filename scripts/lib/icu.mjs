/**
 * ICU message syntax removed, with the prose left in place.
 *
 * `{count, plural, one {# entrada} other {# entradas}}` is not a sentence. Its
 * argument names (`count`, `scope`), types (`number`, `date`, `time`) and
 * category keywords (`plural`, `one`, `other`, `=0`) are identifiers from the
 * ICU grammar, not Kriolu words. Linting them as prose produces a finding on
 * the literal string "count" on every pluralised message, and a gate with
 * known permanent noise is a gate people learn to skip.
 *
 * Everything that is *not* syntax is prose and must still reach the linter —
 * a misspelling inside a plural branch has to fail the build.
 *
 * This walks the real ICU grammar rather than approximating it. The rules are
 * mutually recursive (a branch body may contain further arguments, a tag may
 * wrap a plural), so no fixed sequence of regex passes can separate identifier
 * from prose: the previous implementation blanked a one-word branch body as if
 * it were a placeholder, and erased the real word preceding `{d, date, short}`
 * while linting `date` as Kriolu.
 *
 * Offsets are preserved — every character of the original is either its own
 * prose or a space — so a finding's reported position still points into the
 * catalog string a reader would see.
 */
import { parse, TYPE } from "@formatjs/icu-messageformat-parser";

/**
 * A branch is an alternative, not a clause in a longer sentence.
 *
 * Glued together, a `ka` in one branch licenses a bare NPI in another and the
 * error-severity concord finding is suppressed — on the very branch a `kea`
 * reader sees, since `kea` is other-only. Each branch is closed with a period
 * so the linter's clause-scoped rules treat them separately.
 */
const BRANCH_TERMINATOR = ".";

export function stripIcuSyntax(text) {
  let ast;
  try {
    ast = parse(text, { captureLocation: true });
  } catch {
    // Unparseable as ICU: lint the raw string rather than quietly skipping it.
    // A malformed message is a defect, and a silent pass would hide it.
    return text;
  }

  const out = new Array(text.length).fill(" ");

  const write = (value, start, end) => {
    for (let i = 0; i < value.length && start + i < end; i++) {
      out[start + i] = value[i];
    }
  };

  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.type === TYPE.literal) {
        if (node.location) {
          write(
            node.value,
            node.location.start.offset,
            node.location.end.offset
          );
        }
        continue;
      }
      if (node.type === TYPE.tag) {
        walk(node.children);
        continue;
      }
      if (node.type === TYPE.select || node.type === TYPE.plural) {
        for (const option of Object.values(node.options)) {
          walk(option.value);
          const end = option.location?.end?.offset;
          if (typeof end === "number" && end > 0) {
            out[end - 1] = BRANCH_TERMINATOR;
          }
        }
      }
      // Every other node type — argument, number, date, time, pound — is
      // syntax end to end, and stays blank.
    }
  };

  walk(ast);
  return out.join("");
}
