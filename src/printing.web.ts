import { resourceHtml } from "./domain";
/** Open the report itself, rather than printing the app navigation. */
export async function printHtmlResource(_title: string, html: string) {
  const preview = window.open("", "_blank", "width=820,height=900");
  if (!preview) {
    throw new Error(
      "Your browser blocked the report window. Allow pop-ups for this site, then try again.",
    );
  }
  preview.opener = null;
  preview.document.open();
  preview.document.write(html);
  preview.document.close();
  preview.focus();
  preview.print();
}
export async function printResource(title: string, lines: string[]) {
  await printHtmlResource(title, resourceHtml(title, lines));
}
