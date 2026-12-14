import { ResizeHandle } from "@agenteschat/ui";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrg } from "@/components/org-context";
import { storage } from "@/lib/storage";
import "./wiki-nav-resize.css";

/** Default, minimum, and maximum widths (px) for the desktop Wiki sidebar. */
export const WIKI_NAV_WIDTHS = { base: 268, min: 220, max: 560 } as const;

const WIKI_NAV_WIDTH_PREFIX = "agentes.wiki.navWidth";
const MOBILE_DRAWER_QUERY = "(max-width: 900px)";

const readWidth = (raw: string | null) => {
  const n = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const clampWidth = (width: number) => Math.round(Math.min(WIKI_NAV_WIDTHS.max, Math.max(WIKI_NAV_WIDTHS.min, width)));

function setWikiWidthVar(container: HTMLElement | null | undefined, width: number | null) {
  if (!container) return;
  if (width === null) container.style.removeProperty("--wiki-nav-w");
  else container.style.setProperty("--wiki-nav-w", `${width}px`);
}

function useDesktopWikiResize() {
  const [desktop, setDesktop] = useState(() =>
    typeof window === "undefined" || typeof window.matchMedia !== "function"
      ? true
      : !window.matchMedia(MOBILE_DRAWER_QUERY).matches,
  );
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(MOBILE_DRAWER_QUERY);
    const update = () => setDesktop(!mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return desktop;
}

/**
 * Drag/keyboard resize handle for the Wiki navigation pane, mirroring SidebarGrip.
 * Persists width per user and workspace in browser storage so long Wiki page titles stay readable.
 */
export function WikiNavGrip() {
  const { t } = useTranslation();
  const { org, me } = useOrg();
  const desktop = useDesktopWikiResize();
  const key = `${WIKI_NAV_WIDTH_PREFIX}.${me.user.id}.${org.id}`;
  const [saved, setSaved] = useState<number | null>(() => readWidth(storage.get(key)));
  const ref = useRef<HTMLDivElement>(null);
  const wikiEl = () => ref.current?.closest<HTMLElement>(".wiki") ?? null;

  useLayoutEffect(() => {
    const container = ref.current?.closest<HTMLElement>(".wiki") ?? null;
    if (!desktop) {
      setWikiWidthVar(container, null);
      return;
    }
    setWikiWidthVar(container, saved === null ? null : clampWidth(saved));
    return () => setWikiWidthVar(container, null);
  }, [desktop, saved]);

  if (!desktop) return null;

  const save = (width: number | null) => {
    const next = width === null ? null : clampWidth(width);
    if (next === null) storage.remove(key);
    else storage.set(key, String(next));
    setSaved(next);
  };

  return (
    <ResizeHandle
      ref={ref}
      axis="x"
      variant="edge"
      className="wiki-nav__resize"
      value={saved === null ? WIKI_NAV_WIDTHS.base : clampWidth(saved)}
      min={WIKI_NAV_WIDTHS.min}
      max={WIKI_NAV_WIDTHS.max}
      measure={() =>
        wikiEl()?.querySelector<HTMLElement>(".wiki-nav")?.getBoundingClientRect().width ?? WIKI_NAV_WIDTHS.base
      }
      onResize={(width) => setWikiWidthVar(wikiEl(), clampWidth(width))}
      onCommit={save}
      onReset={() => save(null)}
      label={t("shell.resizeSidebar")}
      title={t("shell.resizeSidebarHint")}
    />
  );
}
