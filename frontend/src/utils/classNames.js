/** Joins the truthy class names, so optional classes can be written inline. */
export function classNames(...names) {
  return names.filter(Boolean).join(' ');
}
