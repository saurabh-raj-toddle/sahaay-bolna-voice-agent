import { reasons, type Journey } from "../../packages/shared/journey.ts";

// Only a validated screen name and fixed phrases can reach the voice greeting.
// In particular, never read the serialized journey or the visitor's inputs.
export function screenIntro(journey?: Journey) {
  if (!journey) return "How can I help with your return?";
  const { screen, selections } = journey;
  switch (screen) {
    case "Filing preferences":
      return "You're on step one, filing preferences. How can I help?";
    case "Income Tax Return":
      return "You're on the page for starting or resuming a return. How can I help?";
    case "Reason for filing":
      if (!selections.filing_reason)
        return "You're on the filing reason page. What's the main reason you're filing this return?";
      if (selections.filing_reason === reasons[1] && !selections.condition)
        return "You're on the filing reason page. What event prompted that requirement?";
      return "You're on the filing reason page. Would you like help reviewing your selection?";
    case "Choose ITR Form":
      return "You're on the return form selection page. How can I help?";
    case "Select Status":
      return "You're on the taxpayer status page. How can I help?";
    case "Review return":
      return "You're reviewing your return. Which part would you like help with?";
    case "Practice complete":
      return "You’ve reached the last screen. No return was submitted.";
    default:
      return "You're on " + screen + ". How can I help here?";
  }
}
