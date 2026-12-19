/**
 * Remove invisible format characters (Unicode `Cf`: U+FEFF, zero-width spaces and
 * joiners, word joiner, soft hyphen, …) that come in with pasted IDs and break GAF
 * export as "Bad id syntax" (#306).
 */
export const stripInvisible = (value: string): string => value.replace(/\p{Cf}/gu, '')

/** With/from as stored: no whitespace or invisible characters. */
export const formatWithFrom = (value: string): string =>
  stripInvisible(value).replace(/\s+/g, '')

/** Reference as stored: `DB:accession` with no whitespace or invisible characters. */
export const formatReference = (reference: string): string =>
  stripInvisible(reference).replace(/\s+/g, '')
