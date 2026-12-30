/** A key pressed in a window that lies over the page belongs to the window. */
export const isWindowOpen = () => document.querySelector('dialog[open], [role=dialog]') !== null
