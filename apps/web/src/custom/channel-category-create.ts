import type { MenuEntry } from "@/lib/context-menu";

/** Menu item (with separator) to create a channel directly inside a category, section, or sector. */
export function categoryCreateChannelEntries(
  allowed: boolean,
  label: string,
  onCreate: (() => void) | undefined,
  separator = true,
): MenuEntry[] {
  if (!allowed || !onCreate) return [];
  const item: MenuEntry = {
    kind: "item",
    id: "new-channel",
    label,
    icon: "channel",
    run: onCreate,
  };
  return separator ? [item, { kind: "separator" }] : [item];
}

/** Matches an AgentGroup ID whose name matches a sidebar section name (case-insensitive). */
export function matchGroupIdForSection(
  sectionName: string | undefined,
  groups: readonly { id: string; name: string }[],
): string | null {
  const needle = sectionName?.trim().toLowerCase();
  if (!needle) return null;
  return groups.find((g) => g.name.trim().toLowerCase() === needle)?.id ?? null;
}
