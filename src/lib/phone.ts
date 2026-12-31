export const PHONE_ERROR = "A phone number can have only digits, spaces, +, - and brackets.";

/** "" when the number is acceptable (or left empty), else what is wrong with it. */
export const phoneError = (value: string) => (/^[0-9 \u00a0+\-()]*$/.test(value) ? "" : PHONE_ERROR);
