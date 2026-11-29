/**
 * Wrap user-written text (names, titles) in Unicode direction isolates so it
 * keeps its own direction inside a sentence in the other language, e.g. an
 * English name inside an Arabic sentence. Use for values passed to t(…).
 */
export function isolate(text: string): string {
  return `⁨${text}⁩`;
}
