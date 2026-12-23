export function parse(raw: string) {
  const seen = new Set<string>();
  return raw
    .replace(/(^|[\s,])(?:\d+[.)]|[-*•])\s+/g, "$1")
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((value) => {
      const duplicate = seen.has(value);
      seen.add(value);
      return { value, duplicate };
    });
}
