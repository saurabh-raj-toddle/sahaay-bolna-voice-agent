import { Journey } from "../shared/journey.ts";
import {
  Command,
  validate,
  type Context,
  type Mode,
  type Action,
} from "../shared/index.ts";
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
function inspect() {
  const root = document.querySelector<HTMLElement>("[data-agent-page]");
  const journey = root?.dataset.agentJourney
    ? Journey.parse(JSON.parse(root.dataset.agentJourney))
    : undefined;
  const nodes = new Map<string, HTMLElement>();
  const elements: Context["elements"] = [];
  for (const el of root?.querySelectorAll<HTMLElement>("[data-agent-id]") ||
    []) {
    const id = el.dataset.agentId!,
      label = el.dataset.agentLabel;
    if (
      !id ||
      !label ||
      el.closest(
        "[data-agent-restricted],[inert],[aria-hidden=true],[hidden],[aria-disabled=true]",
      ) ||
      el.matches(":disabled") ||
      !el.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      }) ||
      !el.getClientRects().length
    )
      continue;
    if (
      el instanceof HTMLInputElement &&
      (!["checkbox", "text"].includes(el.type) || el.autocomplete !== "off")
    )
      continue;
    if (nodes.has(id)) throw Error("Duplicate element");
    const actions: Action[] = ["highlight", "scroll"];
    const item: Context["elements"][number] = {
      id,
      label,
      role: el.tagName.toLowerCase(),
      actions,
    };
    if (el.hasAttribute("aria-pressed"))
      item.selected = el.getAttribute("aria-pressed") === "true";
    if (el.hasAttribute("aria-expanded"))
      item.expanded = el.getAttribute("aria-expanded") === "true";
    if (
      el instanceof HTMLButtonElement &&
      el.type === "button" &&
      el.dataset.agentClick === "true"
    )
      actions.push("click");
    if (el instanceof HTMLSelectElement) {
      actions.push("select");
      item.options = [...el.options]
        .filter((o) => !o.disabled && o.value)
        .map((o) => o.value);
      item.value = el.value;
    }
    if (
      el instanceof HTMLInputElement &&
      el.type === "text" &&
      el.dataset.agentFill === "true"
    )
      actions.push("fill");
    if (el instanceof HTMLInputElement && el.type === "checkbox") {
      actions.push("check", "uncheck");
      item.checked = el.checked;
    }
    elements.push(item);
    nodes.set(id, el);
  }
  return {
    nodes,
    page: {
      title: root?.dataset.agentPage || "Unavailable",
      journey,
      elements,
    },
  };
}
export function pageDriver(cursor: HTMLElement, ring: HTMLElement) {
  let version = 0,
    last = "",
    target: HTMLElement | undefined,
    timer = 0;
  const seen = new Set<string>();
  // Invalidate stale commands even when text edits are deliberately kept out of context.
  function edited(event: Event) {
    if (
      event.target instanceof HTMLInputElement &&
      event.target.matches("[data-agent-fill=true]")
    )
      version++;
  }
  document.addEventListener("input", edited, true);
  const resize = new ResizeObserver(() => {
    if (target) position();
  });

  function read() {
    const { page, nodes } = inspect(),
      encoded = JSON.stringify(page);
    if (encoded !== last) {
      last = encoded;
      version++;
    }
    // Focus and scrolling describe the view. They do not change what an
    // action means, including when the SDK scrolls to a target before clicking.
    for (const item of page.elements) {
      const node = nodes.get(item.id)!;
      const rect = node.getBoundingClientRect();
      const x = (Math.max(0, rect.left) + Math.min(innerWidth, rect.right)) / 2;
      const y =
        (Math.max(0, rect.top) + Math.min(innerHeight, rect.bottom)) / 2;
      item.in_view = node.contains(document.elementFromPoint(x, y));
      if (document.activeElement === node) item.focused = true;
    }
    return { nodes, context: { ...page, page_version: String(version) } };
  }
  function position() {
    if (!target?.isConnected) return clear();
    const r = target.getBoundingClientRect();
    Object.assign(cursor.style, {
      left: Math.min(innerWidth - 85, r.left + r.width * 0.58) + "px",
      top: r.top + r.height * 0.56 + "px",
    });
    Object.assign(ring.style, {
      left: r.left - 5 + "px",
      top: r.top - 5 + "px",
      width: r.width + 10 + "px",
      height: r.height + 10 + "px",
    });
  }
  function clear() {
    resize.disconnect();
    target = undefined;
    cursor.hidden = ring.hidden = true;
    clearTimeout(timer);
  }
  window.addEventListener("scroll", position, true);
  window.addEventListener("resize", position);
  async function execute(
    input: unknown,
    permission: () => { mode: Mode; epoch: number },
  ) {
    const a = Command.parse(input);
    const failure = (code: string) => ({
      action_id: a.action_id,
      ok: false,
      code,
    });
    if (seen.has(a.action_id)) return failure("DUPLICATE_ACTION");
    seen.add(a.action_id);
    const check = () => {
      const p = permission(),
        { nodes, context } = read();
      const reason =
        p.epoch !== a.epoch
          ? "CONTROL_CHANGED"
          : Date.now() >= a.expires_at_ms
            ? "EXPIRED"
            : validate(context, p.mode, a);
      return { reason, el: nodes.get(a.element_id)! };
    };
    const { reason, el } = check();
    if (reason) return failure(reason);
    const label = el.dataset.agentLabel!;
    clearTimeout(timer);
    resize.disconnect();
    target = el;
    resize.observe(el);
    el.scrollIntoView({ behavior: "instant", block: "nearest" });
    if (el.getBoundingClientRect().bottom > window.innerHeight - 135)
      el.scrollIntoView({ behavior: "instant", block: "center" });
    cursor.hidden = ring.hidden = false;
    cursor.getBoundingClientRect();
    position();
    await delay(420);
    const final = check();
    if (final.reason || el !== final.el) {
      clear();
      return failure(final.reason || "STALE_PAGE");
    }
    timer = window.setTimeout(clear, 2200);
    if (a.action === "click") el.click();
    if (a.action === "fill" || a.action === "select") {
      const proto =
        a.action === "fill"
          ? HTMLInputElement.prototype
          : HTMLSelectElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, a.value);
      el.dispatchEvent(
        new Event(a.action === "fill" ? "input" : "change", { bubbles: true }),
      );
    }
    if (a.action === "check" || a.action === "uncheck") {
      if ((el as HTMLInputElement).checked !== (a.action === "check"))
        el.click();
    }
    await delay(110);

    if (permission().epoch !== a.epoch) return failure("CONTROL_CHANGED");
    const { context } = read();
    if (
      a.action === "click" &&
      context.elements.some((e) => e.id === "validation")
    )
      return { ...failure("VALIDATION_FAILED"), context };
    if (a.action === "click" && context.page_version === a.page_version)
      return failure("UNCONFIRMED");
    if (
      ["select", "fill"].includes(a.action) &&
      ((el as HTMLInputElement).value !== a.value || !el.isConnected)
    )
      return failure("UNCONFIRMED");
    if (
      ["check", "uncheck"].includes(a.action) &&
      (el as HTMLInputElement).checked !== (a.action === "check")
    )
      return failure("UNCONFIRMED");
    if (!el.isConnected || a.action === "click") clear();
    return {
      action_id: a.action_id,
      ok: true,
      message:
        {
          click: "Clicked",
          fill: "Filled",
          select: "Updated",
          highlight: "Highlighted",
          scroll: "Scrolled to",
          check: "Checked",
          uncheck: "Unchecked",
        }[a.action] +
        " " +
        label,
      context,
    };
  }
  return {
    read,
    execute,
    clear,
    destroy: () => {
      clear();
      document.removeEventListener("input", edited, true);
      window.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
    },
  };
}
