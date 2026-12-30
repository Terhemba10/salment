// Light is the default for everyone; dark only when the visitor picks it here.
export const THEME_KEY = "salment:theme";
export type Theme = "light" | "dark";

/** Runs in <head> before anything is painted, so a dark page never flashes white. */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;
