/** @param {ReadonlyArray<string>} files */
const quote = (files) => files.map((file) => JSON.stringify(file)).join(" ")

/** The steps run one after the other, because the formatter changes the files that the next steps read. */
export default {
  /** @param {ReadonlyArray<string>} files */
  "*.{ts,js,json,css,html,yml}": (files) => {
    const code = files.filter((file) => /\.(ts|js)$/.test(file))
    return [
      `oxfmt --no-error-on-unmatched-pattern ${quote(files)}`,
      ...(code.length > 0 ? [`effect-tsgo oxlint --no-error-on-unmatched-pattern ${quote(code)}`] : []),
      // The compiler always checks the complete project, because a change can break a file that did not change.
      "effect-tsgo tsc -b",
    ]
  },
}
