/* =====================================================================
   YOUR VIDEOS. Edit only this file to add, remove or reorder work.
   No build step needed: save, upload, done.

   Each video:
     title   big text on the card
     note    one short line under it
     type    "edit" | "motion" | "colour" | "design"   (used by the filter)
     shape   "tall" (9:16) | "wide" (16:9)
     poster  image shown on the card (leave out to get a drawn graphic)
     drive   Google Drive file id  -> plays in the Drive player, inside the site
     video   path to your own file -> plays directly on the site

   LATER, to host a video on the site itself, put the file in
   assets/videos/ and add a "video" line. It wins over "drive":
     video: "assets/videos/colour-grading.mp4",
   Keep each file under 100 MB (GitHub's limit); 1080p H.264 MP4 is best.
   ===================================================================== */

window.DRIVE_FOLDER = "https://drive.google.com/drive/folders/1Obxfg-nqPS6zwcynbLM6gUnk5LnUWbpV";

window.WORKS = [
  {
    title: "Colour grading",
    note: "Graded in DaVinci Resolve",
    type: "colour", shape: "wide",
    poster: "assets/posters/3.webp",
    drive: "1Uf23L49cbYmVemkrXIir95esA8awE6Bd"
  },
  {
    title: "Portfolio reel",
    note: "Short-form, SaaS and documentary style",
    type: "motion", shape: "tall",
    poster: "assets/posters/portfolio.webp",
    video: "assets/videos/portfolio.mp4"
  },
  {
    title: "Before and after",
    note: "Raw shot against the final frame",
    type: "colour", shape: "tall",
    poster: "assets/posters/2.webp",
    drive: "1LsM9W62YGS1LQ1CE1EOy7SLbfuHaHt44"
  },
  {
    title: "Paid motion graphics",
    note: "Commissioned by a client",
    type: "motion", shape: "tall",
    drive: "1b2rowjdYtFByPz9mslpsF11JdL6k2hKZ"
  },
  {
    title: "Night edit",
    note: "Cut in DaVinci Resolve",
    type: "edit", shape: "wide",
    poster: "assets/posters/8.webp",
    drive: "1RCk9V6BGEHEg93O5pOgOSKWEKOJ_BgIj"
  },
  {
    title: "Shot and edited",
    note: "My own footage, start to finish",
    type: "edit", shape: "tall",
    poster: "assets/posters/10.webp",
    drive: "1grrm6q8n3SXtup9VDXYjrwddDX0g27W5"
  },
  {
    title: "Motion graphics",
    note: "Animated type in DaVinci Resolve",
    type: "motion", shape: "wide",
    drive: "1p-xrFaFFTL1YZ5zc7N9WjdNOicb11A-v"
  },
  {
    title: "Travel edit",
    note: "Titles that sit behind the subject",
    type: "edit", shape: "wide",
    poster: "assets/posters/9.webp",
    drive: "1a3zFQwADUxNyJ8hRnlJtroOmRQeW8pkW"
  },
  {
    title: "Poster design one",
    note: "Design process, screen to finish",
    type: "design", shape: "tall",
    poster: "assets/posters/5.webp",
    drive: "1iZJvfb5VujE7HQUoHFH9N4VRjZ9gSo6M"
  },
  {
    title: "Resolve edit",
    note: "Cut in DaVinci Resolve",
    type: "edit", shape: "wide",
    drive: "1j3ulmCcw1wpTLN38S7jI0ZWMJi60WckP"
  },
  {
    title: "Poster design two",
    note: "Design process, screen to finish",
    type: "design", shape: "tall",
    poster: "assets/posters/6.webp",
    drive: "1Pc6H8YyLf7XVzbu95Fip9ml6mK257sdg"
  },
  {
    title: "Practice cut",
    note: "Trying ideas in DaVinci Resolve",
    type: "edit", shape: "wide",
    drive: "1-TgTQ4qH_pfPvR8fsZM4IfkYm8806dzD"
  }
];
