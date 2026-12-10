/* Off-screen field people never see. Bots fill in every field; Formspree drops anything with _gotcha set. */
export const HONEYPOT = (
  <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] w-px h-px opacity-0" />
);
