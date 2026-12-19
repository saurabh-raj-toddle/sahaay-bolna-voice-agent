import {
  years,
  modes,
  statuses,
  forms,
  reasons,
  conditions,
  jobs,
  pages,
  sectionNames,
} from "../../packages/shared/journey.ts";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ChevronRight,
  ChevronLeft,
  LockKeyhole,
  Info,
  AlertCircle,
} from "lucide-react";
import { Header, Dashboard, Service, click, fields } from "./portal";
import { init } from "../../packages/browser-sdk";
import "./style.css";
const test = import.meta.env.MODE === "simulation";
function Assistant() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sdk = init({ mount: ref.current!, test });
    window.addEventListener("taxease-reset", sdk.stop);
    return () => {
      window.removeEventListener("taxease-reset", sdk.stop);
      sdk.destroy();
    };
  }, []);
  return (
    <aside aria-label="Sahaay voice assistant">
      <div ref={ref} />
    </aside>
  );
}
const sections = [
  [
    "P Info",
    sectionNames[0],
    "Profile, contact details and bank account details",
  ],
  [
    "GTI",
    sectionNames[1],
    "Salary, house property and income from other sources",
  ],
  ["Ded", sectionNames[2], "Check your pre-filled deductions and exemptions"],
  ["TP", sectionNames[3], "TDS, TCS, advance tax and self assessment tax"],
  ["Tax", sectionNames[4], "Review the sample tax computation"],
];
const initial = {
  year: "2026-27",
  mode: "",
  status: "Individual",
  form: "",
  reason: "",
  condition: "",
  city: "",
  job: "Others",
  pay: "600000",
  other: "12000",
  house: "0",
  deductions: "0",
  tds: "12000",
  advance: "0",
};
type Field = keyof typeof initial;
const money = (n: number) => "₹" + n.toLocaleString("en-IN");
function App() {
  const [step, setStep] = useState(0),
    [service, setService] = useState(""),
    [data, set] = useState(initial),
    [draft, setDraft] = useState(0),
    [draftYear, setDraftYear] = useState(initial.year),
    [done, confirm] = useState<number[]>([]),
    [changed, markChanged] = useState<Partial<Record<Field, boolean>>>({}),
    [visitedPersonal, visitPersonal] = useState(false),
    [error, err] = useState(""),
    [showInfo, info] = useState(false),
    [declare, agree] = useState(false);
  const go = (n: number) => {
    setService("");
    err("");
    info(false);
    setStep(n);
    agree(false);
    if (n >= 3) setDraft(n);
    if (n === 8) visitPersonal(true);
    if (n === 0 && draft) set({ ...data, year: draftYear, mode: "Online" });
    window.scrollTo(0, 0);
  };
  const open = (n: string) => {
    if (n === "Dashboard") go(0);
    else if (n === "File Income Tax Return") go(draft === 14 ? 14 : 1);
    else {
      setService(n);
      err("");
      info(false);
      window.scrollTo(0, 0);
    }
  };
  const reset = () => {
    window.dispatchEvent(new Event("taxease-reset"));
    markChanged({});
    visitPersonal(false);
    setDraft(0);
    setDraftYear(initial.year);
    confirm([]);
    go(0);
    set(initial);
  };
  const update = (field: Field, value: string) => {
    err("");
    markChanged((prev) => ({ ...prev, [field]: true }));
    set({
      ...data,
      [field]: value,
      ...(field === "reason" && value !== reasons[1] ? { condition: "" } : {}),
    });
    if (step >= 8 && step <= 12)
      confirm(done.filter((n) => n !== step && n !== 12));
  };
  function input(field: Field, label: string, values?: readonly string[]) {
    const props = {
      ...fields(field, label),
      value: data[field],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        update(field, e.target.value),
    };
    return (
      <label className="input">
        {label} <em>*</em>
        {values ? (
          <select {...props}>
            {values.map((value) => (
              <option key={value} value={value} disabled={!value}>
                {value || "Select"}
              </option>
            ))}
          </select>
        ) : (
          <input
            {...props}
            data-agent-fill="true"
            type="text"
            autoComplete="off"
            placeholder={field === "city" ? "Enter fictional city" : "0"}
            maxLength={field === "city" ? 40 : 8}
            inputMode={field === "city" ? "text" : "numeric"}
          />
        )}
      </label>
    );
  }
  function choices(
    field: Field,
    name: string,
    options: readonly string[],
    style = "",
  ) {
    return (
      <fieldset className={"choices " + style}>
        <legend>
          {name} <em>*</em>
        </legend>
        {options.map((v, i) => (
          <button
            key={v}
            {...click(
              field + "-" + i,
              v + (data[field] === v ? " (selected)" : ""),
            )}
            aria-pressed={data[field] === v}
            onClick={() => update(field, v)}
          >
            <span className="radio" />
            {v}
            {field === "mode" && i === 0 ? " (Recommended)" : ""}
          </button>
        ))}
      </fieldset>
    );
  }
  const action = (
    label: string,
    fn: () => void,
    id = "continue",
    style = "primary",
  ) => (
    <button {...click(id, label)} className={style} onClick={fn}>
      {label}
      <ChevronRight size={16} />
    </button>
  );
  const back = (n: number) => (
    <button
      {...click("back", "Back")}
      className="secondary"
      onClick={() => go(n)}
    >
      <ChevronLeft size={16} />
      Back
    </button>
  );
  const notice = error && (
    <div className="error" role="alert" {...fields("validation", error)}>
      <AlertCircle size={19} />
      {error}
    </div>
  );
  const controls = (previous: number, label?: string, fn?: () => void) => (
    <>
      {notice}
      <div className="actions">
        {back(previous)}
        {label && fn && action(label, fn)}
      </div>
    </>
  );
  const hint = (text: string) => (
    <div className="hint">
      <Info size={18} />
      <div>{text}</div>
    </div>
  );
  const total = Number(data.pay) + Number(data.house) + Number(data.other);
  const paid = Number(data.tds) + Number(data.advance);
  const amounts = [
    "AAAAA••••A",
    money(total),
    money(+data.deductions),
    money(paid),
    "Demo only",
  ];
  function confirmSection() {
    if (step === 8 && !data.city.trim())
      return err("Enter a fictional city to continue.");
    const required: Field[] =
      step === 9
        ? ["pay", "other", "house"]
        : step === 10
          ? ["deductions"]
          : step === 11
            ? ["tds", "advance"]
            : [];
    if (required.some((k) => !/^\d{1,8}$/.test(data[k])))
      return err(
        "Enter a whole rupee amount of up to eight digits for each field.",
      );
    confirm([...new Set([...done, step])]);
    go(7);
  }
  const review = (
    <div className="summary">
      {[
        ["Assessment Year", data.year],
        ["Mode of Filing", data.mode],
        ["City", data.city],
        ["Status", data.status],
        ["Form", data.form],
        ["Reason", data.reason],
        ["Gross Total Income", money(total)],
        ["Total Deductions", money(+data.deductions)],
        ["Total Tax Paid", money(paid)],
      ].map(([k, v], i) => (
        <div
          key={k}
          {...([0, 1, 3, 4].includes(i)
            ? fields("review-" + i, k + " " + v)
            : { "data-agent-restricted": true })}
        >
          <span>{k}</span>
          <b>{v}</b>
        </div>
      ))}
    </div>
  );
  const newFiling = () => {
    markChanged({ year: changed.year });
    visitPersonal(false);
    setDraftYear(data.year);
    set({ ...initial, mode: data.mode, year: data.year });
    confirm([]);
    go(3);
  };
  const title = service || pages[step];
  // A different year in the preferences screen must not inherit the saved return.
  const sameReturn =
    draft > 0 && draftYear === data.year && data.mode === "Online";
  const hasYear = step > 0 || !!draft || changed.year;
  const journey = {
    screen: title,
    selections: {
      assessment_year: hasYear ? data.year : undefined,
      filing_mode: data.mode || undefined,
      taxpayer_status: sameReturn ? data.status : undefined,
      itr_form: (sameReturn && data.form) || undefined,
      filing_reason: (sameReturn && data.reason) || undefined,
      condition:
        (sameReturn && data.reason === reasons[1] && data.condition) ||
        undefined,
      employment: sameReturn && visitedPersonal ? data.job : undefined,
    },
    preselected: [
      hasYear && !changed.year && "assessment_year",
      sameReturn && !changed.status && "taxpayer_status",
      sameReturn && visitedPersonal && !changed.job && "employment",
    ].filter(Boolean),
    confirmed_sections: sameReturn ? done.map((n) => pages[n]) : [],
    draft:
      draft && draft < 14
        ? { assessment_year: draftYear, last_step: pages[draft] }
        : undefined,
    completed: draft === 14,
    awaiting_draft_discard: (!service && step === 2 && showInfo) || undefined,
  };
  return (
    <>
      <div data-agent-page={title} data-agent-journey={JSON.stringify(journey)}>
        <Header
          open={open}
          current={
            service === "Worklist"
              ? "Pending Actions"
              : service === "AIS"
                ? "AIS"
                : step || service
                  ? "e-File"
                  : "Dashboard"
          }
          reset={reset}
        />
        <main className="width">
          <div className="crumb">
            {step || service ? (
              <>
                <button
                  {...click("home", "Return to Dashboard")}
                  onClick={() => go(0)}
                >
                  Dashboard
                </button>
                <ChevronRight />
                {!service && (
                  <>
                    <span>e-File</span>
                    <ChevronRight />
                    <span>Income Tax Returns</span>
                    <ChevronRight />
                    {step > 1 && (
                      <>
                        <button
                          {...click("filing-home", "File Income Tax Return")}
                          onClick={() => go(1)}
                        >
                          File Income Tax Return
                        </button>
                        <ChevronRight />
                      </>
                    )}
                    {step > 7 && step < 14 && (
                      <>
                        <button
                          {...click("summary-home", "Go to Return Summary")}
                          onClick={() => go(7)}
                        >
                          Return Summary
                        </button>
                        <ChevronRight />
                      </>
                    )}
                  </>
                )}
                <span>
                  {step === 1 && !service ? "File Income Tax Return" : title}
                </span>
              </>
            ) : (
              <span>Dashboard</span>
            )}
          </div>
          {service ? (
            <Service
              key={service}
              title={service}
              open={open}
              filed={draft === 14 ? draftYear : undefined}
            />
          ) : (
            <>
              {step === 0 && (
                <Dashboard
                  open={open}
                  draft={draft > 0}
                  complete={draft === 14}
                  year={draft ? draftYear : data.year}
                />
              )}
              {step === 1 && (
                <>
                  <h1>Income Tax Return (ITR)</h1>
                  <div className="split">
                    <div>
                      <div className="mandatory">
                        <em>*</em> Indicates mandatory fields
                      </div>
                      <section className="box form">
                        {input("year", "Select Assessment year", years)}
                        {choices("mode", "Select Mode of Filing", modes)}
                        {hint(
                          "You can select the applicable ITR form in the next steps.",
                        )}
                      </section>
                      {controls(0, "Continue", () =>
                        !data.mode
                          ? err("Select a filing mode to continue.")
                          : data.mode === "Offline"
                            ? err(
                                "Offline upload is unavailable in this demo. Select Online to practice.",
                              )
                            : go(2),
                      )}
                    </div>
                    <div className="info">
                      <h3>Information</h3>
                      <p>
                        Offline filing requires a return prepared in the offline
                        utility. This practice portal supports the online ITR-1
                        route only.
                      </p>
                      <p>No file uploads or real tax information are needed.</p>
                    </div>
                  </div>
                </>
              )}
              {step === 2 && (
                <>
                  <h1>Income Tax Return</h1>
                  <p>
                    Resume a saved return or start a new one for the selected
                    assessment year.
                  </p>
                  {draft > 0 && draftYear === data.year && (
                    <section className="box group">
                      <h3>Saved draft pending submission</h3>
                      <div className="row">
                        <div>
                          ITR<b>{data.form || "Not selected"}</b>
                        </div>
                        <div>
                          Last saved step<b>{pages[draft]}</b>
                        </div>
                        <div>
                          A.Y.<b>{data.year}</b>
                        </div>
                        {action("Resume Filing", () => go(draft), "resume")}
                      </div>
                    </section>
                  )}
                  <section className="box group">
                    <h3>To file a fresh Income Tax Return</h3>
                    <div className="row">
                      <p>
                        Begin a new practice filing for A.Y. {data.year}.{" "}
                        {draft
                          ? "Starting again replaces your sample draft for A.Y. " +
                            draftYear +
                            "."
                          : ""}
                      </p>
                      {action(
                        "Start New Filing",
                        () => (draft ? info(true) : newFiling()),
                        "new-filing",
                      )}
                    </div>
                  </section>
                  {showInfo && (
                    <div className="box form">
                      Discard the current practice draft?{" "}
                      <button className="secondary" onClick={() => info(false)}>
                        Cancel
                      </button>{" "}
                      <button
                        data-agent-restricted
                        className="primary"
                        onClick={newFiling}
                      >
                        Discard draft
                      </button>
                    </div>
                  )}
                  {controls(1)}
                </>
              )}
              {step === 3 && (
                <>
                  <h1>Select your status to proceed</h1>
                  <p>
                    The status from the previous sample return is pre-selected.
                    Change it if needed.
                  </p>
                  {choices("status", "Select status", statuses, "tiles")}
                  {controls(2, "Proceed", () =>
                    data.status === "Individual"
                      ? go(4)
                      : err("Only the Individual practice case is available."),
                  )}
                </>
              )}
              {step === 4 && (
                <>
                  <h3>Income Tax Returns</h3>
                  <h1>Choose an ITR form to proceed</h1>
                  <div className="chooser">
                    <div>
                      <h3>Help me decide which ITR form to file</h3>
                      {action(
                        "Proceed",
                        () => info(!showInfo),
                        "help-form",
                        "secondary",
                      )}
                      {showInfo && (
                        <p
                          {...fields(
                            "form-help",
                            "ITR-1 is the only sample available",
                          )}
                        >
                          This exercise uses ITR-1. The demo cannot determine
                          your eligibility.
                        </p>
                      )}
                    </div>
                    <div>
                      <h3>I know which ITR form I need to file</h3>
                      {input("form", "Select ITR Form", ["", ...forms])}
                      <p>
                        This simulated case uses the ITR-1 (Sahaj) form. Other
                        forms are listed for navigation practice.
                      </p>
                      {action("Proceed with " + (data.form || "ITR"), () =>
                        data.form === "ITR-1"
                          ? go(5)
                          : err("Select ITR-1 for this practice case."),
                      )}
                    </div>
                  </div>
                  {controls(3)}
                </>
              )}
              {step === 5 && (
                <>
                  <h1>ITR-1 (Income Tax Return 1)</h1>
                  <p>Assessment Year {data.year} · Individual · Online</p>
                  <div className="path">
                    {[
                      "Validate pre-filled sections",
                      "Confirm return summary",
                      "Preview and verify",
                    ].map((v, i) => (
                      <div key={v}>
                        <b>{i + 1}</b>
                        {v}
                      </div>
                    ))}
                  </div>
                  {controls(4, "Let’s Get Started", () => go(6))}
                  <section className="box reference">
                    <div>
                      <h3>Documents to keep handy</h3>
                      <ul>
                        <li>Form 16</li>
                        <li>House rent receipts</li>
                        <li>Interest statements and investment records</li>
                      </ul>
                    </div>
                    <div>
                      <h3>Frequently Asked Questions</h3>
                      <details>
                        <summary>Can I change pre-filled details?</summary>Open
                        each section to check or edit the fictional values.
                      </details>
                      <details>
                        <summary>Will the portal submit my return?</summary>No.
                        The final confirmation completes the demo only.
                      </details>
                    </div>
                  </section>
                </>
              )}
              {step === 6 && (
                <>
                  <h1>
                    Please answer the following questions to proceed further
                  </h1>
                  <section className="box form">
                    {choices(
                      "reason",
                      "Why are you filing the income tax return?",
                      reasons,
                      "stack",
                    )}
                    {data.reason === reasons[1] &&
                      input(
                        "condition",
                        "Select the applicable sample condition",
                        ["", ...conditions],
                      )}
                  </section>
                  {controls(5, "Continue", () =>
                    !data.reason ||
                    (data.reason === reasons[1] && !data.condition)
                      ? err(
                          "Select a filing reason and any required condition.",
                        )
                      : go(7),
                  )}
                </>
              )}
              {step === 7 && (
                <>
                  <h1>Validate your pre-filled return</h1>
                  <p>
                    Review the details in each section and confirm the sample
                    values before proceeding.
                  </p>
                  <div className="sectionTitle">
                    <h2>Return Summary</h2>
                    <strong>{done.length} of 5 confirmed</strong>
                  </div>
                  <section className="box sections">
                    {sections.map(([code, name, details], i) => {
                      const reviewed = done.includes(8 + i);
                      return (
                        <button
                          key={code}
                          {...click(
                            "section-" + i,
                            name +
                              (reviewed
                                ? " confirmed"
                                : " pending confirmation"),
                          )}
                          onClick={() => go(8 + i)}
                        >
                          <span className="square">{code}</span>
                          <span>
                            {name} <small>(Mandatory)</small>
                            <small>{details}</small>
                          </span>
                          <span data-agent-restricted>
                            {amounts[i]}
                            <small className={reviewed ? "green" : ""}>
                              {reviewed
                                ? "Confirmed"
                                : "Provide your confirmation"}
                            </small>
                          </span>
                          <ChevronRight size={18} />
                        </button>
                      );
                    })}
                  </section>
                  {controls(6, "Proceed to Verification", () =>
                    done.length === 5
                      ? go(13)
                      : err("Confirm all five sections before verification."),
                  )}
                </>
              )}
              {step >= 8 && step <= 12 && (
                <>
                  <h1>{sections[step - 8][1]}</h1>
                  <p>{sections[step - 8][2]}</p>
                  <div className="mandatory">
                    <em>*</em> Indicates mandatory fields
                  </div>
                  {step === 8 && (
                    <>
                      <section className="box group">
                        <h3>Profile</h3>
                        <div className="row">
                          <div>
                            First Name<b>Aarav</b>
                          </div>
                          <div>
                            Last Name<b>Mehta</b>
                          </div>
                          <div>
                            PAN<b>AAAAA••••A</b>
                          </div>
                          <div>
                            Aadhaar Number<b>Not provided</b>
                          </div>
                        </div>
                      </section>
                      <section className="box form gridForm">
                        <h3>Contact Details</h3>
                        {input("city", "City")}
                        {input("job", "Nature of employment", jobs)}
                      </section>
                      <details className="box">
                        <summary>Bank Account Details</summary>
                        <p>
                          A fictional bank account is included. No account
                          numbers are collected.
                        </p>
                      </details>
                    </>
                  )}
                  {step === 9 && (
                    <section className="box form gridForm">
                      <h3>Income from salary and other sources</h3>
                      {input("pay", "Gross salary (₹)")}
                      {input("house", "House property income (₹)")}
                      {input("other", "Other income (₹)")}
                      {hint(
                        "Only use sample amounts. These fields do not calculate any tax due.",
                      )}
                    </section>
                  )}
                  {step === 10 && (
                    <section className="box form">
                      <h3>Deductions under Chapter VI-A</h3>
                      {input("deductions", "Total sample deductions (₹)")}
                      {hint(
                        "This practice entry does not determine eligibility for a deduction.",
                      )}
                    </section>
                  )}
                  {step === 11 && (
                    <section className="box form gridForm">
                      <h3>Taxes already paid</h3>
                      {input("tds", "Tax deducted at source (₹)")}
                      {input("advance", "Advance tax (₹)")}
                    </section>
                  )}
                  {step === 12 && (
                    <section className="box form">
                      <h3>Computation of tax</h3>
                      <div className="summary" data-agent-restricted>
                        <div>
                          Gross Total Income<b>{money(total)}</b>
                        </div>
                        <div>
                          Total Deductions<b>{money(+data.deductions)}</b>
                        </div>
                        <div>
                          Tax Paid<b>{money(paid)}</b>
                        </div>
                      </div>
                      {hint(
                        "No tax liability or refund is calculated in this simulation.",
                      )}
                    </section>
                  )}
                  {controls(7, "Confirm", confirmSection)}
                </>
              )}
              {(step === 13 || step === 14) && (
                <>
                  <h1>
                    {step === 13
                      ? "Preview and verify your return"
                      : "Practice return complete"}
                  </h1>
                  <section className="box form">
                    <h3>ITR-1 · A.Y. {data.year}</h3>
                    {review}
                    {step === 13 ? (
                      <>
                        <p
                          {...fields(
                            "manual-only",
                            "Only the visitor can complete the practice declaration and final confirmation.",
                          )}
                        >
                          <LockKeyhole size={15} /> Only you can complete this
                          step.
                        </p>
                        <label className="declaration" data-agent-restricted>
                          <input
                            type="checkbox"
                            checked={declare}
                            onChange={(e) => agree(e.target.checked)}
                          />{" "}
                          I have reviewed these fictional details for the demo.
                        </label>
                      </>
                    ) : (
                      <p>
                        No return was filed. This confirmation exists only in
                        this tab.
                      </p>
                    )}
                  </section>
                  {step === 13 ? (
                    <div className="actions">
                      {back(7)}
                      <button
                        data-agent-restricted
                        disabled={!declare}
                        className="primary"
                        onClick={() => go(14)}
                      >
                        Confirm demo return
                        <LockKeyhole size={16} />
                      </button>
                    </div>
                  ) : (
                    <button className="secondary" onClick={reset}>
                      Reset practice return
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </main>
        <footer>
          TaxEase · Independent simulation for training. This is not a
          government website.
        </footer>
      </div>
      <Assistant />
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
