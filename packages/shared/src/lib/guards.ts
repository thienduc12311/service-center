/**
 * Narrows a string to one of a fixed list of values, such as a `<select>`'s
 * value or a server code, without a cast.
 */
export const isOneOf = <T extends string>(values: readonly T[], value: string): value is T =>
  values.some((candidate) => candidate === value);
