// Optional extras, switched on at build time with a VITE_* variable (on
// Vercel: Settings → Environment Variables, then redeploy).

// Andor's photo ("Andor, a macskám sem érti a kérdést") after Syna turns
// down an off-topic question. Off unless VITE_SYNA_ANDOR=true.
export function synaAndorPhotoEnabled(): boolean {
  return import.meta.env.VITE_SYNA_ANDOR === "true";
}
