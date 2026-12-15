/** Prints the page as index.css lays it out for paper. `title` is what the browser calls the PDF, when it is saved as one. */
export function printAs(title: string) {
  const pageTitle = document.title;
  window.addEventListener('afterprint', () => { document.title = pageTitle; }, { once: true });
  document.title = title;
  window.print();
}
