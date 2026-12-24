export const GAME_SYSTEM =
  "You write small browser games. Reply with ONE complete HTML document and nothing else. " +
  "All CSS and JavaScript inline, no external files or network requests. Draw on a canvas that fills the window. " +
  "Support keyboard and touch. Show the score, the controls and a way to restart.";

export function extractHtml(reply: string): string {
  const fenced = /```(?:html)?\s*([\s\S]*?)```/i.exec(reply);
  const text = (fenced ? fenced[1] : reply).trim();
  const start = text.search(/<!doctype html|<html/i);
  if (start < 0) throw new Error("The model did not return a web page. Try again or pick another model.");
  return text.slice(start);
}
