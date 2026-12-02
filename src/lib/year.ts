/** Current year for the footer, prerendered and cached so pages stay static. */
export async function currentYear() {
  "use cache";
  return new Date().getFullYear();
}
