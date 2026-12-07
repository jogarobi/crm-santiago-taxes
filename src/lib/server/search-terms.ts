const MAX_TERMS = 5;

/**
 * Splits a search box value into words that are safe to put inside a
 * PostgREST `.or()` filter. Characters PostgREST treats as syntax
 * (`, ( ) * % \ " :`) are removed, empty words are dropped, and at most
 * five words are kept.
 */
export function searchTerms(input: string | null | undefined): string[] {
  if (!input) return [];
  return input
    .replace(/[,()*%\\":]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_TERMS);
}
