// ShulLeague settings.
//
// These are the "Publish to web" CSV links for each tab of the league's
// Google Sheet. If you ever re-publish a tab and get a new link, paste it here.
// The app never reads phone numbers or emails, so never publish a tab that has them.

window.SHULLEAGUE_CONFIG = {
  sheets: {
    teams:    "https://docs.google.com/spreadsheets/d/e/2PACX-1vR1G7qaxR8HGAAZ12z72g0irz5M10X_3Sy1UMrgEIW-zuAlKL2tFK3gU7jN6vGH4FU-J9FjgTNZIQiV/pub?gid=920792491&single=true&output=csv",
    schedule: "https://docs.google.com/spreadsheets/d/e/2PACX-1vR1G7qaxR8HGAAZ12z72g0irz5M10X_3Sy1UMrgEIW-zuAlKL2tFK3gU7jN6vGH4FU-J9FjgTNZIQiV/pub?gid=1277959058&single=true&output=csv",
    settings: "https://docs.google.com/spreadsheets/d/e/2PACX-1vR1G7qaxR8HGAAZ12z72g0irz5M10X_3Sy1UMrgEIW-zuAlKL2tFK3gU7jN6vGH4FU-J9FjgTNZIQiV/pub?gid=499093&single=true&output=csv",

    // Player stats, one row per player per game (Leaders page).
    stats:    "https://docs.google.com/spreadsheets/d/e/2PACX-1vR1G7qaxR8HGAAZ12z72g0irz5M10X_3Sy1UMrgEIW-zuAlKL2tFK3gU7jN6vGH4FU-J9FjgTNZIQiV/pub?gid=1187080453&single=true&output=csv",

    // Not used yet. For team pages later.
    rosters:  "https://docs.google.com/spreadsheets/d/e/2PACX-1vR1G7qaxR8HGAAZ12z72g0irz5M10X_3Sy1UMrgEIW-zuAlKL2tFK3gU7jN6vGH4FU-J9FjgTNZIQiV/pub?gid=2113114618&single=true&output=csv"
  },

  // Team logos, by team code. A shul's teams share its logo and get a small number, taken from the code (ST2 -> 2).
  // A team that isn't listed here shows a colored circle with its code.
  logos: {
    BE:   "logos/beth-el.png",
    CSH:  "logos/chabad-short-hills.png",
    OSH:  "logos/oheb-shalom.png",
    PAS:  "logos/passaic.png",
    ST1:  "logos/suburban-torah.png",
    ST2:  "logos/suburban-torah.png",
    ST3:  "logos/suburban-torah.png",
    TBA:  "logos/bnai-abraham.png",
    TBJ:  "logos/bnai-jeshurun.png",
    TSTI: "logos/sharey-tefilo.png",
    WO1:  "logos/aabjd.png",
    WO2:  "logos/aabjd.png"
  }
};
