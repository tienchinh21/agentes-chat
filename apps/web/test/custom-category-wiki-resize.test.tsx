import { afterEach, describe, expect, test } from "bun:test";
import { setupDom } from "@agenteschat/ui/testing/dom";

setupDom();

import { act, cleanup, fireEvent, waitFor, within } from "@testing-library/react";
import { STORAGE_KEYS } from "@/lib/storage";
import { createFakeApi, ENG_ID, GENERAL_ID, ORG_ID, seedState } from "./fake-api";
import { renderApp, settle } from "./render";

const ME_ID = "u-walter";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("custom category channel creation & Wiki sidebar resize", () => {
  test("right-clicking a sidebar section creates a channel inside that section and matches sector", async () => {
    const state = seedState();
    const SECTOR_ID = "00000000-0000-4000-8000-0000000000f1";
    state.agentGroups = [{ id: SECTOR_ID, name: "Core Community", agentIds: [], color: "teal", icon: "chat" }];
    state.sidebarView = {
      agentSort: "workspace",
      pins: null,
      sections: [{ id: "sec-1", name: "Core Community", channelIds: [ENG_ID] }],
    };

    const api = createFakeApi(state);
    await renderApp(`/org/${ORG_ID}/c/${GENERAL_ID}`, { api });
    await settle(8);

    const sectionHead = document.querySelector(".sidebar__section--category .sidebar__section-head");
    expect(sectionHead).toBeTruthy();
    fireEvent.contextMenu(sectionHead as HTMLElement);
    await settle(4);

    const menuItem = await within(document.body).findByRole("menuitem", { name: "Kênh mới" });
    fireEvent.click(menuItem);
    await settle(4);

    const dialog = await within(document.body).findByRole("dialog");
    const nameInput = within(dialog).getByLabelText("Tên");
    fireEvent.change(nameInput, { target: { value: "core-new" } });
    fireEvent.click(within(dialog).getByRole("button", { name: /Tạo/i }));

    await waitFor(() => {
      expect(state.sidebarView?.sections?.[0]?.channelIds.length).toBe(2);
    });

    const created = state.channels.find((c) => c.name === "core-new");
    expect(created).toBeTruthy();
    expect(created?.groupId).toBe(SECTOR_ID);
    expect(state.sidebarView?.sections?.[0]?.channelIds).toContain(created?.id);
  });

  test("right-clicking a sector card in Team Sectors creates a channel inside that group", async () => {
    const state = seedState();
    const SECTOR_ID = "00000000-0000-4000-8000-0000000000f2";
    state.agentGroups = [{ id: SECTOR_ID, name: "Core Retail", agentIds: [], color: "indigo", icon: "chat" }];
    localStorage.setItem(STORAGE_KEYS.teamView, "sectors");

    const api = createFakeApi(state);
    await renderApp(`/org/${ORG_ID}/team`, { api });
    await settle(8);

    const sectorHead = document.querySelector(".team-sector-card__head");
    expect(sectorHead).toBeTruthy();
    fireEvent.contextMenu(sectorHead as HTMLElement);
    await settle(4);

    const menuItem = await within(document.body).findByRole("menuitem", { name: "Kênh mới" });
    fireEvent.click(menuItem);
    await settle(4);

    const dialog = await within(document.body).findByRole("dialog");
    const nameInput = within(dialog).getByLabelText("Tên");
    fireEvent.change(nameInput, { target: { value: "retail-sub" } });
    fireEvent.click(within(dialog).getByRole("button", { name: /Tạo/i }));

    await waitFor(() => {
      const created = state.channels.find((c) => c.name === "retail-sub");
      expect(created?.groupId).toBe(SECTOR_ID);
    });
  });

  test("creates a new category from Sidebar + menu and auto-fills role, members, and agents on channel create", async () => {
    const state = seedState();
    const RETAIL_ROLE_ID = "00000000-0000-4000-8000-0000000000e1";
    const RETAIL_DEV_ID = "u-retail-dev";
    const RETAIL_BOT_ID = state.agents[0]?.id ?? "a-1";
    const RETAIL_GROUP_ID = "00000000-0000-4000-8000-0000000000f9";

    state.roles = [
      ...(state.roles ?? []),
      {
        id: RETAIL_ROLE_ID,
        kind: "custom",
        name: "Core Retail",
        icon: "bolt",
        color: "indigo",
        position: 5,
        permissions: ["post"],
        mentionable: true,
        hoist: false,
        people: 1,
        editable: true,
        givable: true,
        channelIds: [],
        hiddenChannels: 0,
        agentIds: [RETAIL_BOT_ID],
      },
    ];
    state.members.push({
      userId: RETAIL_DEV_ID,
      name: "Dev Retail User",
      email: "dev-retail@example.com",
      image: null,
      role: "member",
      roleIds: [RETAIL_ROLE_ID],
      joinedAt: new Date().toISOString(),
      handle: "devretail",
      timezone: "Asia/Ho_Chi_Minh",
    });
    state.agentGroups = [
      { id: RETAIL_GROUP_ID, name: "Core Retail", agentIds: [RETAIL_BOT_ID], color: "indigo", icon: "chat" },
    ];

    const api = createFakeApi(state);
    await renderApp(`/org/${ORG_ID}/c/${GENERAL_ID}`, { api });
    await settle(8);

    // 1. Create a new category directly from Sidebar's Channels + menu
    const addBtn = document.querySelector('[data-section="channels"] .sidebar__section-add') as HTMLElement | null;
    expect(addBtn).toBeTruthy();
    addBtn?.focus();
    await act(async () => {
      fireEvent.keyDown(addBtn as HTMLElement, { key: "Enter" });
      fireEvent.keyUp(addBtn as HTMLElement, { key: "Enter" });
    });
    await settle(4);

    const newCatItem = await within(document.body).findByRole("menuitem", { name: "Phòng ban mới" });
    fireEvent.click(newCatItem);
    await settle(4);

    const catDialog = await within(document.body).findByRole("dialog");
    fireEvent.change(within(catDialog).getByLabelText("Tên"), { target: { value: "Core Loyalty" } });
    fireEvent.click(within(catDialog).getByRole("button", { name: /Tạo phòng ban/i }));
    await waitFor(() => {
      expect(state.agentGroups?.some((g) => g.name === "Core Loyalty")).toBe(true);
    });

    // 2. Creating a channel in Core Retail auto-fills Core Retail role, member, and group agents
    addBtn?.focus();
    await act(async () => {
      fireEvent.keyDown(addBtn as HTMLElement, { key: "Enter" });
      fireEvent.keyUp(addBtn as HTMLElement, { key: "Enter" });
    });
    await settle(4);
    fireEvent.click(await within(document.body).findByRole("menuitem", { name: "Kênh mới" }));
    await settle(4);

    const chDialog = await within(document.body).findByRole("dialog");
    expect(within(chDialog).getByRole("button", { name: "Phòng ban mới" })).toBeTruthy();

    fireEvent.change(within(chDialog).getByLabelText("Tên"), { target: { value: "retail-clone-x" } });
    const sectorCombo = within(chDialog).getByRole("combobox", { name: "Phòng ban" });
    sectorCombo.focus();
    await act(async () => fireEvent.keyDown(sectorCombo, { key: "Enter" }));
    fireEvent.click(await within(document.body).findByRole("option", { name: "Core Retail" }));
    await settle(4);

    fireEvent.click(within(chDialog).getByRole("button", { name: /Tạo/i }));
    await waitFor(() => {
      const createCall = state.calls.find((c) => c.method === "chat.createChannel");
      expect(createCall).toBeTruthy();
      const input = createCall?.args[1] as {
        visibility?: string;
        audienceRoleIds?: string[];
        groupId?: string;
        members?: ({ userId: string } | { agentId: string })[];
      };
      expect(input.groupId).toBe(RETAIL_GROUP_ID);
      expect(input.visibility).toBe("private");
      expect(input.audienceRoleIds).toEqual([RETAIL_ROLE_ID]);
      expect(input.members).toContainEqual({ userId: RETAIL_DEV_ID });
      expect(input.members).toContainEqual({ agentId: RETAIL_BOT_ID });
    });

    const created = state.channels.find((c) => c.name === "retail-clone-x");
    expect(created).toBeTruthy();
    await waitFor(() => {
      const categoryToggle = within(document.body).getByRole("button", { name: "Core Retail" });
      const categorySection = categoryToggle.closest(".sidebar__section--category");
      expect(categorySection).toBeTruthy();
      expect(categorySection?.textContent).toContain("retail-clone-x");
    });
  });

  test("auto-groups sector channels on login and lets BA create categories + auto-join role channels", async () => {
    const state = seedState();
    const SECTOR_ID = "00000000-0000-4000-8000-0000000000f5";
    const ROLE_ID = "00000000-0000-4000-8000-0000000000e5";
    const HIDDEN_CH_ID = "00000000-0000-4000-8000-0000000000c9";
    const org = state.me?.organizations[0];
    if (org) {
      org.role = "member";
      org.permissions = [
        "read",
        "post",
        "create_channels",
        "manage_channels",
        "talk_to_agents",
        "dm_agents",
        "edit_wiki",
        "upload_files",
      ];
    }
    state.agentGroups = [{ id: SECTOR_ID, name: "Core Community", agentIds: [], color: "teal", icon: "chat" }];
    const baseChannel = state.channels[0];
    if (!baseChannel) throw new Error("no base channel");
    state.channels.push({
      ...baseChannel,
      id: HIDDEN_CH_ID,
      name: "du-an-hdnpdg",
      topic: "",
      visibility: "private",
      audienceRoleIds: [ROLE_ID],
      groupId: SECTOR_ID,
      isMember: false,
      seenAsAdmin: false,
      unreadCount: 0,
      mentionCount: 0,
      muted: false,
    });
    // Ensure sidebarView.sections is completely empty (fresh user login)
    state.sidebarView = { agentSort: "workspace", pins: null, sections: [] };

    const api = createFakeApi(state);
    await renderApp(`/org/${ORG_ID}/c/${GENERAL_ID}`, { api });
    await settle(8);

    // 1. Category renders automatically without manual sidebar sections
    const catBtn = within(document.body).getByRole("button", { name: "Core Community" });
    const catSection = catBtn.closest(".sidebar__section--category");
    expect(catSection?.textContent).toContain("du-an-hdnpdg");

    // 2. Private role-scoped channel triggers auto-join on login
    await waitFor(() => {
      const joinCalls = state.calls.filter((c) => c.method === "chat.join");
      expect(joinCalls.some((c) => c.args[1] === HIDDEN_CH_ID)).toBe(true);
    });

    // 3. BA (manage_channels without manage_agents) still sees "Phòng ban mới" in Sidebar + menu
    const plus = within(document.body).getByRole("button", { name: /Thêm vào kênh|Kênh mới/i });
    await act(async () => {
      fireEvent.keyDown(plus, { key: "Enter" });
      fireEvent.keyUp(plus, { key: "Enter" });
    });
    await settle(2);
    expect(within(document.body).getByRole("menuitem", { name: "Phòng ban mới" })).toBeTruthy();
  });

  test("Wiki sidebar renders resize handle and updates CSS width variable + persistence", async () => {
    const state = seedState();
    const api = createFakeApi(state);
    await renderApp(`/org/${ORG_ID}/wiki`, { api });
    await settle(8);

    const grip = document.querySelector(".wiki-nav__resize") as HTMLElement | null;
    expect(grip).toBeTruthy();
    const wikiContainer = document.querySelector(".wiki") as HTMLElement | null;
    expect(wikiContainer).toBeTruthy();

    fireEvent.keyDown(grip as HTMLElement, { key: "End" });
    await settle(2);

    expect(wikiContainer?.style.getPropertyValue("--wiki-nav-w")).toBe("560px");
    expect(localStorage.getItem(`agentes.wiki.navWidth.${ME_ID}.${ORG_ID}`)).toBe("560");

    fireEvent.doubleClick(grip as HTMLElement);
    await settle(2);
    expect(wikiContainer?.style.getPropertyValue("--wiki-nav-w")).toBe("");
    expect(localStorage.getItem(`agentes.wiki.navWidth.${ME_ID}.${ORG_ID}`)).toBeNull();
  });
});
