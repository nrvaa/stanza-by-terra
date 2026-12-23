/**
 * Links to other places that Stanza points to. Change a URL here and it changes
 * everywhere it is used (landing navbar, footer, download card, About dialog).
 * Old repo name still used inside the translated texts in scripts/i18n.ts.
 */

/** The Terra Media landing page. */
export const TERRA_MEDIA_URL = 'https://terramedia.vercel.app';
/** Donations from outside Indonesia. Set to '' to hide the Ko-fi buttons. */
export const KOFI_URL = 'https://ko-fi.com/varreladitya';
/** The source code (GitHub). */
export const GITHUB_URL = 'https://github.com/nrvaa/terra-script';
/**
 * The Mac app. Direct download of the .dmg attached to the newest GitHub release, so the file
 * must be uploaded to each release under exactly this name (scripts/copy-installer.mjs makes it).
 */
export const MAC_DMG_NAME = 'Stanza-mac-arm64.dmg';
/** For a Mac that says the app is "damaged": removes the download quarantine mark. Shown (with a Copy button) in the Get Stanza card. */
export const MAC_UNQUARANTINE_CMD = 'xattr -cr /Applications/Stanza.app';
export const MAC_DOWNLOAD_URL = `${GITHUB_URL}/releases/latest/download/${MAC_DMG_NAME}`;
