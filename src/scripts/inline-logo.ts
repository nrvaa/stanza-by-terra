/**
 * Turns an exported logo SVG (drawn in light grey #E1E1E1 for dark backgrounds)
 * into inline markup that follows the text colour (`currentColor`) in light and
 * dark themes. The coloured gradients stay as they are.
 *
 * - Every id (gradients, masks) and every reference to it gets a prefix, so two
 *   copies of the logo on one page don't clash.
 * - The exports contain luminance masks whose shapes are also #E1E1E1 / white;
 *   those are left alone (recolouring them would change what the mask lets through).
 */
export function inlineLogo(raw: string, id: string, cls: string, label: string): string {
  let svg = raw;
  for (const old of [...raw.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1])) {
    svg = svg.split(`id="${old}"`).join(`id="${id}-${old}"`).split(`#${old})`).join(`#${id}-${old})`);
  }
  return svg
    .split(/(<mask[\s\S]*?<\/mask>)/)
    .map((part) => (part.startsWith('<mask') ? part : part.replace(/fill="#E1E1E1"/g, 'fill="currentColor"')))
    .join('')
    .replace(/(<svg[^>]*?)\swidth="\d+"\sheight="\d+"/, '$1')
    .replace('<svg ', `<svg class="${cls}" role="img" aria-label="${label}" focusable="false" `);
}
