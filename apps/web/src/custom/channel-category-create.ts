import type { Agent, AgentGroup, Member, OrgRole } from "@agenteschat/client";
import type { ChannelAccess } from "@agenteschat/client/lib/channel-access";
import { can } from "@agenteschat/client/lib/permissions";
import { isEveryone } from "@agenteschat/client/lib/roles";
import type { PickKey } from "@/components/MemberPicker";
import type { MenuEntry } from "@/lib/context-menu";

/** Whether a user can create/rename channel categories without needing full agent-admin access. */
export function canManageCategory(org: Parameters<typeof can>[0]): boolean {
  return can(org, "manage_agents") || can(org, "manage_channels");
}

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

function normName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ");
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

/** Finds the newly added AgentGroup after creating one (falls back to matching by trimmed name). */
export function pickCreatedGroupId(
  before: readonly { id: string }[],
  after: readonly { id: string; name: string }[],
): string | null {
  const prevIds = new Set(before.map((g) => g.id));
  return after.find((g) => !prevIds.has(g.id))?.id ?? after.at(-1)?.id ?? null;
}

/**
 * Computes pre-selected channel visibility (`access`) and initial members/agents (`selected`)
 * when creating a channel inside a category/sector (e.g. Core Retail, Core Community, Phòng sản xuất).
 */
export function categoryChannelDefaults(input: {
  group: AgentGroup | undefined;
  roles: readonly OrgRole[];
  members: readonly Member[];
  agents: readonly Agent[];
  currentUserId: string;
  canPlaceAgent: (agent: Agent) => boolean;
}): { access: ChannelAccess; selected: Set<PickKey> } | null {
  const { group, roles, members, agents, currentUserId, canPlaceAgent } = input;
  if (!group) return null;

  const groupNorm = normName(group.name);
  if (groupNorm.startsWith("cong ty")) {
    return { access: { mode: "public", roleIds: [] }, selected: new Set() };
  }

  const customRoles = roles.filter((r) => !isEveryone(r));
  let matchedRoles = customRoles.filter((r) => normName(r.name) === groupNorm);
  if (matchedRoles.length === 0 && groupNorm === "phong san xuat") {
    matchedRoles = customRoles.filter((r) => ["ba", "dev"].includes(normName(r.name)));
  }

  const picked = new Set<PickKey>();
  if (matchedRoles.length > 0) {
    const matchedRoleIds = new Set(matchedRoles.map((r) => r.id));
    for (const m of members) {
      if (m.userId === currentUserId) continue;
      if ((m.roleIds ?? []).some((id) => matchedRoleIds.has(id))) {
        picked.add(`person:${m.userId}`);
      }
    }
  }

  const agentInGroup = new Set(group.agentIds);
  const isProductCore = groupNorm.startsWith("core ");
  for (const a of agents) {
    if (!canPlaceAgent(a)) continue;
    if (agentInGroup.has(a.id) || (isProductCore && a.handle === "ban-giao")) {
      picked.add(`agent:${a.id}`);
    }
  }

  return {
    access:
      matchedRoles.length > 0
        ? { mode: "roles", roleIds: matchedRoles.map((r) => r.id) }
        : { mode: "private", roleIds: [] },
    selected: picked,
  };
}
