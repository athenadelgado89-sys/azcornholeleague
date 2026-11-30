// AZ Player Passport: the badge catalog and small render helpers shared by the site, club login and admin.
window.AZCL_BADGES = (() => {
  const IMG = "assets/badges/";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // 2027 milestones: counted from the AZCL Scoreholio seasons
  const MILESTONES = [
    { n: 1, img: "m-first-event-2027", title: "First event", text: "Play your first AZCL event of 2027." },
    { n: 10, img: "m-10-events-2027", title: "10 events", text: "Play 10 AZCL events in 2027." },
    { n: 20, img: "m-20-events-2027", title: "20 events", text: "Play 20 AZCL events in 2027." },
    { n: 30, img: "m-30-events-2027", title: "30 events", text: "Play 30 AZCL events in 2027." },
    { n: 40, img: "m-40-events-2027", title: "40 events", text: "Play 40 AZCL events in 2027." },
    { n: 50, img: "m-50-events-fpi", title: "50 events · FPI qualified", text: "Play 50 events and you're qualified for the Frequent Player Invitational: a $1,000 prize pool with no entry fee." },
    { n: 75, img: "m-75-events-2027", title: "75 events", text: "Play 75 AZCL events in 2027." },
    { n: 100, img: "m-100-events-2027", title: "100 events", text: "Play 100 AZCL events in 2027." }
  ];

  // Badges a club (or the AZCL admin) gives to players and vendors
  const CLUB_PLAYER = [
    { key: "pom", img: "d-player-of-the-month", title: "Player of the Month", text: "Each club picks one player a month from its events.", monthly: true },
    { key: "fundraising-legend", img: "d-fundraising-legend", title: "Fundraising Legend", text: "For leading or standing out at a club fundraiser." },
    { key: "helpful-hands", img: "d-helpful-hands", title: "Helpful Hands", text: "For helping the club: setup, scoring, teardown, and everything in between." }
  ];
  const VENDOR = [
    { key: "vom", img: "v-vendor-of-the-month", title: "Vendor of the Month", text: "Each club can pick one vendor a month.", monthly: true },
    { key: "event-sponsor", img: "v-event-sponsor", title: "Event Sponsor", text: "Sponsored a club event." },
    { key: "fundraiser-supporter", img: "v-fundraiser-supporter", title: "Fundraiser Supporter", text: "Backed a club fundraiser." },
    { key: "community-partner", img: "v-community-partner", title: "Community Partner", text: "Ongoing support of a club and its players." },
    { key: "azcl-partner", img: "v-azcl-partner", title: "AZCL Partner", text: "Official league partner. Given by the AZCL.", adminOnly: true }
  ];

  // Legacy honors: assigned by the AZCL admin, shown only when earned
  const LEGACY = [
    { key: "hall-of-fame", img: "h-hall-of-fame", title: "AZ Cornhole Hall of Fame", text: "Inducted into the AZ Cornhole Hall of Fame.", years: null },
    { key: "azscc", img: "h-azscc", title: "AZSCC Champion", text: "AZ State Cornhole Championships champion.", years: [2024, 2025, 2026] },
    { key: "copper-club", img: "h-copper-club", title: "Copper Club", text: "Top 32 in the season standings.", years: [2022, 2023, 2024, 2025, 2026, 2027] },
    { key: "fpi", img: "h-fpi", title: "Frequent Player Invitational", text: "Qualified for the Frequent Player Invitational.", years: [2022, 2023, 2024, 2025, 2026] },
    { key: "player-oty", img: "h-player", title: "Player of the Year", text: "Top player in the season standings.", years: [2022, 2023, 2024, 2025, 2026] },
    { key: "woman-oty", img: "h-woman", title: "Woman of the Year", text: "Top woman in the season standings.", years: [2022, 2023, 2024, 2025, 2026] },
    { key: "junior-oty", img: "h-junior", title: "Junior of the Year", text: "Top junior in the season standings.", years: [2022, 2023, 2024, 2025, 2026] },
    { key: "senior-oty", img: "h-senior", title: "Senior of the Year", text: "Top senior in the season standings.", years: [2022, 2023, 2024, 2025, 2026] },
    { key: "amateur-oty", img: "h-amateur", title: "Amateur of the Year", text: "Top amateur in the season standings.", years: [2022, 2023, 2024, 2025, 2026] }
  ];

  const ALL = [...CLUB_PLAYER, ...VENDOR, ...LEGACY];
  const byKey = k => ALL.find(b => b.key === k);
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  // The image for an award: legacy badges have a year-specific version when one exists
  function imgFor(def, year) {
    if (def.years && year && def.years.includes(Number(year))) return `${IMG}${def.img}-${year}.png`;
    return `${IMG}${def.img}.png`;
  }
  const img = (src, alt, size, cls = "") => `<img class="bdg-img ${cls}" src="${esc(src)}" alt="${esc(alt)}" width="${size}" height="${size}" loading="lazy">`;
  const when = a => a.month && a.year ? `${MONTHS[a.month - 1]} ${a.year}` : a.year ? String(a.year) : "";

  // Club Collector badge: the club's own logo in the blue AZCL ring
  function clubBadge(club, fileUrl, opts = {}) {
    const size = opts.size || 104;
    const ini = (club.name || "").split(/\s+/).filter(w => /^[a-z0-9]/i.test(w) && !/^(the|in|of)$/i.test(w)).map(w => w[0]).join("").slice(0, 3).toUpperCase();
    const inner = club.logo_path && fileUrl ? `<img src="${esc(fileUrl(club.logo_path))}" alt="" loading="lazy">` : `<span>${esc(ini)}</span>`;
    return `<span class="bdg-club${opts.locked ? " locked" : ""}" style="--s:${size}px" role="img" aria-label="${esc(club.name)} club badge${opts.locked ? ", locked" : ""}">${inner}</span>`;
  }

  return { IMG, MILESTONES, CLUB_PLAYER, VENDOR, LEGACY, ALL, byKey, MONTHS, imgFor, img, when, clubBadge, esc };
})();
