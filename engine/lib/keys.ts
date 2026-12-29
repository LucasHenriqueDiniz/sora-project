/** The key goes into a field, so it is not an order to the game. */
export const isTyping = (event: KeyboardEvent) => /^(input|textarea)$/i.test((event.target as HTMLElement | null)?.tagName ?? "");

/** Otherwise the next space bar would press the same button again instead of turning the page. */
export const letGo = () => (globalThis.document?.activeElement as HTMLElement | null | undefined)?.blur?.();
