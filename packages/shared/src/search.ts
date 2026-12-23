const fold = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Filters without minding case or accents. Something new can be created when what is written is not the exact name of any option. */
export function searchOptions<T extends { label: string }>(options: readonly T[], query: string) {
  const needle = fold(query);
  return {
    matches: needle ? options.filter((option) => fold(option.label).includes(needle)) : [...options],
    canCreate: needle !== "" && !options.some((option) => fold(option.label) === needle),
  };
}
