/** Review prompts are reserved in program documents and rejected by the database too. */
export function needsDocumentReview(title: string, body: string): boolean {
  return !title.trim() || !body.trim() || /\[\[|\]\]/.test(title + body);
}
