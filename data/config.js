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
  youtubeChannelUrl: "",
  youtubeChannelId: "",
  // Video IDs to hide (e.g. Shorts or teasers you don't want listed)
  youtubeExclude: [],

  contactEmail: "",          // e.g. "hello@kibbokid.com" (leave blank to hide)

  // Leave a url blank to hide that link.
  socials: [
    { label: "Instagram", url: "" },
    { label: "TikTok",    url: "" },
    { label: "Spotify",   url: "" }
  ]
};
