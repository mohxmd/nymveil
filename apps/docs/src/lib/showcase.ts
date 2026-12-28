export interface ShowcaseItem {
  /** File name in `components/showcase/examples`, and what the kit calls it. */
  name: string;
  description: string;
}

export interface ShowcaseSection {
  title: string;
  items: ShowcaseItem[];
}

export const showcaseSections: ShowcaseSection[] = [
  {
    title: "Theme",
    items: [
      {
        name: "colors",
        description:
          "Every component uses these names, so a project changes its look in one place.",
      },
    ],
  },
  {
    title: "Effects",
    items: [
      {
        name: "hatched",
        description: "Diagonal lines for footers and short notices, in any theme color.",
      },
      { name: "dotted", description: "Dots behind a chart, an icon, or a big number." },
      { name: "grid-lines", description: "Squares behind the top of a page. Fade the edges out." },
      { name: "corner-marks", description: "Marks the corners of one special box. Hover over it." },
      {
        name: "dot-loader",
        description: "Shows that an AI is thinking. For anything else, use a spinner.",
      },
    ],
  },
  {
    title: "Actions",
    items: [
      {
        name: "button",
        description: "One main action per view. Use loading while something is being saved.",
      },
      { name: "copy-button", description: "Copies an address, code, or key." },
      { name: "dropdown-menu", description: "Actions that don't need a button of their own." },
      { name: "segmented-control", description: "Switches between views, or picks one value." },
      { name: "tabs", description: "Switches between panels on the same page." },
      { name: "tooltip", description: "A short name for an icon button." },
    ],
  },
  {
    title: "Forms",
    items: [
      { name: "field", description: "Lines up a label, control, hint, and error." },
      { name: "label", description: "Names a control. Clicking it focuses the control." },
      { name: "input", description: "One line of text." },
      { name: "input-group", description: "An input with an icon, text, or button inside." },
      { name: "textarea", description: "Several lines of text. It grows while you type." },
      { name: "select", description: "Picks one option from a list, with the look of the kit." },
      {
        name: "native-select",
        description: "The browser's own select, for very long lists or pages without JavaScript.",
      },
      { name: "checkbox", description: "Picks any number of options." },
      { name: "radio-group", description: "Picks one option from a short list." },
      { name: "switch", description: "Turns a setting on or off right away." },
    ],
  },
  {
    title: "Content",
    items: [
      { name: "card", description: "A box with a header, content, and a footer for its button." },
      { name: "alert", description: "A message that stays on the page." },
      { name: "badge", description: "The status of one thing." },
      { name: "change-badge", description: "How much a number went up or down." },
      { name: "status-dot", description: "A colored dot beside text that says the same." },
      { name: "avatar", description: "A picture, or initials when there is none." },
      { name: "empty", description: "What to show when a list has nothing in it or didn't load." },
      { name: "collapsible", description: "Hides details until someone asks for them." },
      { name: "separator", description: "A thin line between two parts." },
      { name: "skeleton", description: "Holds the place of content that is loading." },
      { name: "spinner", description: "Shows that something is in progress." },
    ],
  },
  {
    title: "Overlays",
    items: [
      { name: "dialog", description: "A small task on top of the page." },
      { name: "alert-dialog", description: "Asks before something that can't be undone." },
      { name: "popover", description: "A small box beside the button that opens it." },
      { name: "sheet", description: "A panel from the side, for longer content." },
      { name: "command", description: "A search box with results to pick from." },
      { name: "sonner", description: "A short message that goes away by itself." },
    ],
  },
];

/** Components in the kit without an example, and why. */
export const notShown: ShowcaseItem[] = [
  { name: "form", description: "Connects fields to Superforms, so it only works in SvelteKit." },
  { name: "sidebar", description: "Lays out a whole page, so it doesn't fit in a small example." },
];

/** `alert-dialog` becomes `Alert dialog`. */
export function showcaseTitle(name: string): string {
  const words = name.replaceAll("-", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
