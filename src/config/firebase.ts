/**
 * Firebase & Google Sign-In configuration for RDK Portal Mobile.
 *
 * 1. Register an Android app in Firebase Console (`rdk-software-portal`) with:
 *    - Package name: com.rdksoftware.portal
 *    - Debug SHA-1:  5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25
 * 2. Download `google-services.json` into `android/app/google-services.json`.
 * 3. In Firebase Console → Authentication → Sign-in method → Google → expand
 *    "Web SDK configuration" and copy the **Web client ID** below.
 */
export const GOOGLE_WEB_CLIENT_ID =
  "19943922507-ng6ofp73hllcp684bvn3cegf4d2n4qso.apps.googleusercontent.com";

export function isGoogleWebClientConfigured(): boolean {
  return (
    Boolean(GOOGLE_WEB_CLIENT_ID) &&
    !GOOGLE_WEB_CLIENT_ID.startsWith("PASTE_") &&
    GOOGLE_WEB_CLIENT_ID.endsWith(".apps.googleusercontent.com")
  );
}
