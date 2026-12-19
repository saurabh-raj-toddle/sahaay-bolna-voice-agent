import React, { useState, useEffect } from "react";
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  UserRound,
  Phone,
  Contrast,
  HelpCircle,
  Clock3,
  RotateCcw,
  CalendarDays,
  Calculator,
  FileText,
  FileCheck2,
  ShieldCheck,
  BellRing,
  Landmark,
  ChartNoAxesCombined,
  BookOpen,
  MessagesSquare,
  ClipboardList,
  Info,
  Menu,
  FileSearch,
  KeyRound,
  ChevronLeft,
  CheckCircle2,
  Languages,
} from "lucide-react";
export const fields = (id: string, label: string) => ({
  "data-agent-id": id,
  "data-agent-label": label,
});
export const click = (id: string, label: string) => ({
  ...fields(id, label),
  "data-agent-click": "true",
  type: "button" as const,
});
import { menus, submenus } from "../../packages/shared/journey.ts";
const navNames = [
  "Dashboard",
  "e-File",
  "Authorised Partners",
  "Services",
  "AIS",
  "Pending Actions",
  "Grievances",
  "Help",
];
const slug = (n: string) =>
  n
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, "");
type Open = (name: string) => void;
function Clock() {
  const [time, tick] = useState(1200);
  useEffect(() => {
    const t = setInterval(() => tick((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="clock" title="Simulated session timer">
      Session Time <span>{String(Math.floor(time / 60)).padStart(2, "0")}</span>
      :<span>{String(time % 60).padStart(2, "0")}</span>
    </div>
  );
}
export function Header({
  open,
  current,
  reset,
}: {
  open: Open;
  current: string;
  reset: () => void;
}) {
  const [menu, setMenu] = useState(""),
    [sub, setSub] = useState(""),
    [mobile, toggle] = useState(false);
  const close = () => {
    setMenu("");
    setSub("");
    toggle(false);
  };
  const choose = (n: string) => {
    close();
    open(n);
  };
  useEffect(() => {
    const away = (e: Event) => {
      if (!(e.target as HTMLElement).closest("header")) close();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("click", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", away);
      document.removeEventListener("keydown", esc);
    };
  }, []);
  const list = (items: string[], nested = false) => (
    <div className={nested ? "fly nested" : "fly"}>
      {items.map((name) => (
        <div key={name} className="node">
          <button
            {...click("item-" + slug(name), name)}
            aria-expanded={submenus[name] ? sub === name : undefined}
            className={sub === name ? "active" : ""}
            onClick={() =>
              submenus[name] ? setSub(sub === name ? "" : name) : choose(name)
            }
          >
            {name}
            {submenus[name] && <ChevronRight size={16} />}
          </button>
          {sub === name && list(submenus[name], true)}
        </div>
      ))}
    </div>
  );
  const font = (n: number) =>
    (document.documentElement.style.fontSize = n + "px");
  return (
    <header>
      <div className="utility width">
        <button className="brand" onClick={() => choose("Dashboard")}>
          <span className="mark">
            <Landmark size={31} />
          </span>
          <span>
            <strong>
              TaxEase <i>e-Filing</i>
            </strong>
            <small>Income Tax Practice Portal</small>
          </span>
        </button>
        <span className="demo">
          {import.meta.env.MODE === "simulation" ? "SIMULATOR" : "DEMO ONLY"}
        </span>
        <div className="spacer" />
        <div className="access">
          <button onClick={() => choose("Contact Us")}>
            <Phone size={15} />
            Call Us <ChevronDown size={14} />
          </button>
          <button onClick={() => choose("Language")}>
            <Languages size={17} />
            English
            <ChevronDown size={14} />
          </button>
          <div>
            <button onClick={() => font(14)}>A−</button>
            <button onClick={() => font(16)}>A</button>
            <button onClick={() => font(18)}>A+</button>
          </div>
          <button
            aria-label="Toggle contrast"
            onClick={() => document.body.classList.toggle("contrast")}
          >
            <Contrast size={18} />
          </button>
        </div>
        <button className="user" onClick={() => choose("My Profile")}>
          <span>
            <UserRound size={26} />
          </span>
          <div>
            AARAV MEHTA<small>Individual</small>
          </div>
          <ChevronDown size={15} />
        </button>
        <button
          className="hamb"
          aria-label="Toggle navigation"
          onClick={() => toggle(!mobile)}
        >
          <Menu />
        </button>
      </div>
      <nav>
        <div className={"width nav " + (mobile ? "open" : "")}>
          {navNames.map((n) => (
            <div key={n} className="navitem">
              <button
                {...click("nav-" + slug(n), n)}
                aria-expanded={menus[n] ? menu === n : undefined}
                className={menu === n || current === n ? "selected" : ""}
                onClick={() => {
                  setSub("");
                  menus[n] ? setMenu(menu === n ? "" : n) : choose(n);
                }}
              >
                {n}
                {menus[n] && <ChevronDown size={14} />}
              </button>
              {menu === n && list(menus[n])}
            </div>
          ))}
          <Clock />
        </div>
      </nav>
      <div className="noticebar">
        <div className="width">
          <Info size={15} />
          Practice environment · Fictional data only · No government submission
          <button
            onClick={() => {
              close();
              reset();
            }}
          >
            <RotateCcw size={13} />
            Reset demo
          </button>
        </div>
      </div>
    </header>
  );
}
const panels = [
  ["Recent Filed Returns", FileCheck2],
  ["Pending Actions", BellRing],
  ["Recent Forms Filed", ClipboardList],
  ["Tax Deposit", Landmark],
  ["Last 3 Years’ Returns", ChartNoAxesCombined],
  ["Grievances", MessagesSquare],
] as const;
const recent = [
  ["2025-26", "ITR-1", "03 Aug 2025", "Processed"],
  ["2024-25", "ITR-1", "12 Jul 2024", "Processed"],
  ["2023-24", "ITR-1", "21 Jun 2023", "Processed"],
];
export function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="tableWrap">
      <table>
        <thead>
          <tr>
            {head.map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((x, j) => (
                <td key={j}>{x}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function History({ filed }: { filed?: string }) {
  return (
    <Table
      head={["A.Y.", "Form", "Filed on", "Status"]}
      rows={
        filed
          ? [[filed, "ITR-1", "Practice only", "Demo completed"], ...recent]
          : recent
      }
    />
  );
}
export function Dashboard({
  open,
  draft,
  year,
  complete,
}: {
  open: Open;
  draft: boolean;
  year: string;
  complete: boolean;
}) {
  const [expanded, expand] = useState(-1);
  const action = complete
    ? "View Summary"
    : draft
      ? "Resume Filing"
      : "File Now";
  return (
    <div className="dashboard">
      <div className="left">
        <section className="profile box">
          <h2>Welcome, Aarav Mehta</h2>
          <div className="identity">
            <div>
              <b>AAAAA••••A</b>
              <p>+91 98XXXXXX20</p>
              <p>aa•••@example.invalid</p>
            </div>
            <div className="avatar">
              <UserRound size={37} />
            </div>
          </div>
          <div className="profileRows">
            {[
              "Contact Details",
              "Bank Account",
              "Link Aadhaar to PAN",
              "Secure Your Account",
            ].map((v, i) => (
              <div key={v}>
                <span>{v}</span>
                <button {...click("profile-" + i, v)} onClick={() => open(v)}>
                  {["Update", "Update", "Link", "e-Filing Vault"][i]}
                </button>
              </div>
            ))}
          </div>
        </section>
        <section className="box quick">
          {[
            "Income & Tax Estimator",
            "Tax Calendar",
            "Annual Information Statement",
            "View Form 26AS",
            "Know Your AO",
            "My Profile",
          ].map((n, i) => {
            const Icon = [
              Calculator,
              CalendarDays,
              FileSearch,
              FileText,
              Landmark,
              UserRound,
            ][i];
            return (
              <button
                key={n}
                {...click("quick-" + i, n)}
                onClick={() => open(n)}
              >
                {n}
                <Icon size={20} />
              </button>
            );
          })}
        </section>
      </div>
      <div className="right">
        <section className="box filebox">
          <div className="filingHead">
            <div>
              <h2
                {...fields(
                  "income-tax-return",
                  "Income Tax Return for assessment year " + year,
                )}
              >
                Income Tax Return for the year ended on 31-Mar-
                {year.slice(0, 4)}
              </h2>
              <p>
                Assessment Year <b>{year}</b>
                <span className="divider" />
                Form <b>ITR-1</b>
              </p>
            </div>
            <FileText size={36} />
          </div>
          <div className="fileAction">
            <div className="fileState">
              <span className={complete ? "green" : ""} />
              {complete
                ? "Practice return completed"
                : draft
                  ? "Draft saved for this session"
                  : "Return not filed"}
            </div>
            <button
              className="primary"
              {...click(
                "start-filing",
                action + " · Start filing income tax return",
              )}
              onClick={() => open("File Income Tax Return")}
            >
              {action}
              <ChevronRight size={17} />
            </button>
          </div>
        </section>
        <button
          className="box ais"
          {...click("ais-banner", "View Annual Information Statement")}
          onClick={() => open("AIS")}
        >
          <span>
            <BookOpen size={20} />
            Annual Information Statement (AIS)
          </span>
          <ChevronRight size={18} />
        </button>
        {panels.map(([name, Icon], i) => (
          <section className="box fold" key={name}>
            <button
              {...click(
                "panel-" + i,
                name +
                  (i === 1 ? " dashboard panel" : "") +
                  (expanded === i ? " expanded" : ""),
              )}
              aria-expanded={expanded === i}
              onClick={() => expand(expanded === i ? -1 : i)}
            >
              {expanded === i ? <ChevronDown /> : <ChevronRight />}
              {name}
              {i === 1 && <span className="count">2</span>}
              <Icon className="endIcon" />
            </button>
            {expanded === i && (
              <div className="panelbody">
                {i === 0 ? (
                  <History filed={complete ? year : undefined} />
                ) : i === 1 ? (
                  <>
                    <p>1 item for your action · 1 item for your information</p>
                    <button
                      {...click("work-list", "View Worklist")}
                      onClick={() => open("Worklist")}
                    >
                      View Worklist
                    </button>
                  </>
                ) : i === 2 ? (
                  <Table
                    head={["Form", "Year", "Status"]}
                    rows={[
                      ["Form 10E", "2025-26", "Submitted"],
                      ["Form 15G", "2024-25", "Submitted"],
                    ]}
                  />
                ) : i === 3 ? (
                  <Table
                    head={["A.Y.", "TDS", "Advance Tax", "Self Assessment Tax"]}
                    rows={[
                      ["2026-27", "₹12,000", "₹0", "₹0"],
                      ["2025-26", "₹9,500", "₹0", "₹0"],
                    ]}
                  />
                ) : i === 4 ? (
                  <History />
                ) : (
                  <p>No open grievances in this practice account.</p>
                )}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
export const titles: Record<string, string> = {
  "How to file ITR-1":
    "Choose e-File, open Income Tax Returns and select File Income Tax Return. Choose the practice year and Online. Start New Filing, choose Individual and open ITR-1.",
  "Voice assistance":
    "Start voice assistance to ask Sahaay for directions. Enable Allow control to let the assistant operate approved fields. Pause stops page access. End closes the call.",
  "Frequently Asked Questions":
    "Where is my draft? Open File Income Tax Return and continue with the same assessment year. The demo keeps drafts only until you reload.",
  "Contact Us":
    "This is a training portal. Voice assistance is available from the microphone button. No telephone service is connected.",
  Language: "The practice portal is available in English.",
  "Income & Tax Estimator":
    "Sample income and tax figures are available under Return Summary. This practice portal does not calculate tax.",
  "Tax Calendar":
    "Practice timeline for A.Y. 2026-27 · Prepare records → Complete the return → Review → Confirm demo.",
  "Bank Account":
    "One simulated bank account is linked. Banking details cannot be changed in this demo.",
  "Contact Details": "Aarav Mehta · aa•••@example.invalid · +91 98XXXXXX20",
  "Secure Your Account":
    "Security settings are read-only in the practice environment.",
  "Link Aadhaar to PAN":
    "Identity linking is unavailable here. Never enter government identifiers in this demo.",
  "My Profile": "Aarav Mehta · Individual · Demo account · Fictional profile",
  "Know Your AO": "Simulated jurisdiction · Ward 01 · Practice office",
  "View Grievance Status":
    "There are no registered grievances in this account.",
  "e-Verify Return":
    "No pending demo returns for verification. This portal does not accept an OTP.",
  "Response to Outstanding Demand":
    "No outstanding demands in this practice account.",
  "Refund Reissue": "No failed refunds are available for reissue.",
  "e-Proceedings": "No active proceedings in this practice account.",
  "My Chartered Accountant":
    "No chartered accountant has been added to this sample profile.",
};
export function Service({
  title,
  open,
  filed,
}: {
  title: string;
  open: Open;
  filed?: string;
}) {
  const [tab, set] = useState(0);
  return (
    <>
      <h1>{title}</h1>
      <section className="box service">
        {title === "View Filed Returns" ? (
          <History filed={filed} />
        ) : title === "Worklist" ? (
          <>
            <div className="tabs">
              {["For Your Action", "For Your Information"].map((x, i) => (
                <button
                  {...click("tab-" + i, x + (i === tab ? " selected" : ""))}
                  key={x}
                  aria-pressed={i === tab}
                  className={i === tab ? "active" : ""}
                  onClick={() => set(i)}
                >
                  {x} (1)
                </button>
              ))}
            </div>
            <p>
              {tab === 0
                ? "Review your sample profile details."
                : "A sample acknowledgement is available for A.Y. 2025-26."}
            </p>
            <button
              className="link"
              {...click("view-work", "View details")}
              onClick={() => open(tab ? "View Filed Returns" : "My Profile")}
            >
              View details
            </button>
          </>
        ) : title.includes("Statement") ||
          title === "AIS" ||
          title.includes("26AS") ? (
          <Table
            head={["Information category", "Source", "Demo value"]}
            rows={[
              ["Salary", "Example employer", "₹6,00,000"],
              ["Interest", "Example bank", "₹12,000"],
              ["TDS", "Example employer", "₹12,000"],
            ]}
          />
        ) : title === "View Filed Forms" ? (
          <Table
            head={["Form", "Year", "Status"]}
            rows={[
              ["Form 10E", "2025-26", "Submitted"],
              ["Form 15G", "2024-25", "Submitted"],
            ]}
          />
        ) : (
          <p
            {...fields(
              "service-note",
              (titles[title] || "Read-only demonstration service").slice(
                0,
                138,
              ),
            )}
          >
            {titles[title] ||
              "This service is for reference only in the practice portal. No documents, payments or requests can be submitted."}
          </p>
        )}
      </section>
      <button
        className="secondary"
        {...click("back-dashboard", "Back to Dashboard")}
        onClick={() => open("Dashboard")}
      >
        <ChevronLeft size={17} />
        Back to Dashboard
      </button>
    </>
  );
}
