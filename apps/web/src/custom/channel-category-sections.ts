import type { AgentGroup, Channel, SidebarChannelSection } from "@agenteschat/client";
import { keys } from "@agenteschat/client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useApi } from "@/api/context";

export const GROUP_SECTION_PREFIX = "group:";

export interface AutoCategorySection {
  id: string;
  groupId: string;
  name: string;
  channels: Channel[];
  virtual: true;
}

export type SavedChannelSection = SidebarChannelSection & {
  channels: Channel[];
  virtual: false;
  groupId?: undefined;
};

/**
 * Splits visible channels into user-saved custom sections and automatic category sections grouped by each channel's
 * `groupId` (`AgentGroup`), keeping uncategorized channels in `loose`.
 */
export function buildChannelCategoryGroups(
  channels: readonly Channel[],
  saved: readonly SidebarChannelSection[],
  sectors: readonly AgentGroup[],
): {
  savedSections: SavedChannelSection[];
  groupSections: AutoCategorySection[];
  loose: Channel[];
} {
  const byId = new Map(channels.map((c) => [c.id, c]));
  const savedSections: SavedChannelSection[] = saved
    .map((s) => ({ ...s, channels: s.channelIds.flatMap((id) => byId.get(id) ?? []), virtual: false as const }))
    .filter((s) => s.channels.length > 0);
  const sectioned = new Set(savedSections.flatMap((s) => s.channelIds));

  const sectorIds = new Set(sectors.map((g) => g.id));
  const byGroupId = new Map<string, Channel[]>();
  const loose: Channel[] = [];

  for (const c of channels) {
    if (sectioned.has(c.id)) continue;
    if (c.groupId && sectorIds.has(c.groupId)) {
      const bucket = byGroupId.get(c.groupId) ?? [];
      bucket.push(c);
      byGroupId.set(c.groupId, bucket);
    } else {
      loose.push(c);
    }
  }

  const groupSections: AutoCategorySection[] = [];
  for (const group of sectors) {
    const groupChannels = byGroupId.get(group.id);
    if (!groupChannels?.length) continue;
    groupSections.push({
      id: `${GROUP_SECTION_PREFIX}${group.id}`,
      groupId: group.id,
      name: group.name,
      channels: groupChannels,
      virtual: true,
    });
  }

  return { savedSections, groupSections, loose };
}

/**
 * Automatically joins private role-scoped channels (`audienceRoleIds`) that the signed-in user already has access to
 * (`!isMember && !seenAsAdmin`) so Dev/BA members receive unreads and mentions across every channel of their roles.
 */
export function useAutoJoinRoleChannels(orgId: string, channels: readonly Channel[], enabled = true): void {
  const api = useApi();
  const qc = useQueryClient();
  const attempted = useRef(new Set<string>());

  const pendingIds = enabled
    ? channels
        .filter(
          (c) =>
            c.visibility === "private" &&
            !c.isMember &&
            !c.seenAsAdmin &&
            (c.audienceRoleIds?.length ?? 0) > 0 &&
            !attempted.current.has(`${orgId}:${c.id}`),
        )
        .map((c) => c.id)
    : [];
  const pendingKey = pendingIds.join(",");

  useEffect(() => {
    if (!enabled || !pendingKey) return;
    const ids = pendingKey.split(",").filter(Boolean);
    if (ids.length === 0) return;
    let cancelled = false;
    for (const id of ids) attempted.current.add(`${orgId}:${id}`);

    void Promise.allSettled(ids.map((id) => api.chat.join(orgId, id))).then((results) => {
      if (cancelled) return;
      if (results.some((r) => r.status === "fulfilled")) {
        void qc.invalidateQueries({ queryKey: keys.channels(orgId) });
        void qc.invalidateQueries({ queryKey: keys.agentGroups(orgId) });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [api, enabled, orgId, pendingKey, qc]);
}
