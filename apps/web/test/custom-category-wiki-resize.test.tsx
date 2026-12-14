import { afterEach, describe, expect, test } from "bun:test";
import { setupDom } from "@agenteschat/ui/testing/dom";

setupDom();

import { cleanup, fireEvent, waitFor, within } from "@testing-library/react";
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
