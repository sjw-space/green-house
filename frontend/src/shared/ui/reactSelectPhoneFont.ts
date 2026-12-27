/**
 * react-select sizes its own text, so the phone rule for inputs in globals.css does not reach it.
 * Spread after `fontSize` in the input, placeholder and singleValue styles.
 */
export const phoneFontSize = { "@media (width < 64rem)": { fontSize: 16 } };
