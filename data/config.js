/* ==========================================================================
   kibbokid — site settings. Edit this file; everything else reads from it.
   (Read by the browser AND by scripts/sync.mjs.)
   ========================================================================== */
window.KIBBO_CONFIG = {
  bandName: "kibbokid",

  // Your Bandcamp address. The sync script reads every release from <this>/music
  bandcampUrl: "https://kibbokid.bandcamp.com",

  // YouTube: paste your channel URL, and your channel ID (starts with "UC…").
  // Find the ID at youtube.com/account_advanced. With it set, new uploads
  // appear on the Videos page automatically.
  youtubeChannelUrl: "https://www.youtube.com/@kibbokid",
  youtubeChannelId: "UCmi5nxS5Kgh4BjhPbEq_z4g",
  // Video IDs to hide (e.g. Shorts or teasers you don't want listed)
  youtubeExclude: [],

  contactEmail: "kibbokid@pm.me",          // e.g. "hello@kibbokid.com" (leave blank to hide)

  // Leave a url blank to hide that link.
  socials: [
    { label: "Instagram", url: "" },
    { label: "TikTok",    url: "" },
    { label: "Spotify",   url: "https://open.spotify.com/artist/6ZJs1vuKegAJ0Hbfk1DOYE?si=xb6bbMh6QV2Gb4svBMdQvg" }
  ]
};
