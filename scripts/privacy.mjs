// Privacy rules shared by the data tests and the public build scan.
// Mirrors privacy_problems() in generate_data.py, which also runs before data is written.

/** @type {Array<[RegExp, string]>} */
export const FORBIDDEN = [
  [/\/(?:Users|home|private)\/[\w.-]+/g, "local path"],
  [/chatcmpl-|request_id|output_sha256|local_dir|"revision"/g, "internal field"],
  [/[\w.+-]+@[\w-]+\.(?:com|org|net|io|dev|ai|in|co)\b/gi, "email address"],
  [/github\.com\/[\w-]+\/inferencelab-ai(?!-site)/g, "link to the private source repository"],
];

// Credential-like text; only for generated data (bundled JS legitimately contains the word "token").
export const CREDENTIAL = /(?:token|api[_-]?key)\s*[:=]\s*\S|bearer\s+[\w-]{8,}/gi;

// 7+ hex chars with at least one letter: commit hashes, revisions, digests.
export const HEX = /(?<![0-9a-f])(?=[0-9]*[a-f])[0-9a-f]{7,}(?![0-9a-f])/g;

/**
 * @param {string} text
 * @param {{ hexAllow?: Set<string>, credentials?: boolean }} [opts]
 * @returns {string[]} problems; empty when clean
 */
export function scan(text, opts = {}) {
  const problems = [];
  for (const [rx, why] of FORBIDDEN) for (const m of text.matchAll(rx)) problems.push(`${why}: ${m[0]}`);
  if (opts.credentials) for (const m of text.matchAll(CREDENTIAL)) problems.push(`credential-like text: ${m[0]}`);
  if (opts.hexAllow)
    for (const m of text.matchAll(HEX))
      if (!opts.hexAllow.has(m[0])) problems.push(`unlisted hex string: ${m[0]}`);
  return problems;
}

/** The only hex strings the data may contain: published evidence digests. */
export function allowedDigests(data) {
  return new Set([
    ...data.source.evidence_files.map((f) => f.sha256),
    ...data.runs.flatMap((r) => [r.samples_sha256, r.suite_sha256]),
  ]);
}
