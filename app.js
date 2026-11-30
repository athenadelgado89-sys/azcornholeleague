// Public AZCL website: directories, events calendar and submission forms.
(() => {
  const { sb, configured, $, esc, normUrl, safeHref, fileUrl, initials, parseDate, todayStr, fmtTime, uuid, toast, upload, VENDOR_CATS, FORMATS } = window.AZCL;

  const S = { open: new Set(), clubs: [], vendors: [], events: [], loaded: false, status: "loading", when: "upcoming", clubFilter: "", q: "", vq: "", vcat: "" };
  const clubById = id => S.clubs.find(c => c.id === id);
  $("#year").textContent = new Date().getFullYear();

  // Fill static dropdowns
  $("#vendor-cat-filter").innerHTML += VENDOR_CATS.map(c => `<option>${esc(c)}</option>`).join("");
  $("#vendor-category").innerHTML += VENDOR_CATS.map(c => `<option>${esc(c)}</option>`).join("");
  $("#ev-format").innerHTML += FORMATS.map(c => `<option>${esc(c)}</option>`).join("");
  $("#ev-date").min = todayStr();

  /* ---------- Routing ---------- */
  const VIEWS = ["home", "clubs", "vendors", "events", "players", "contact"];
  function route() {
    const h = location.hash.slice(1);
    document.querySelectorAll("dialog[open]").forEach(d => d.close());
    const clubMatch = h.match(/^club-([0-9a-f-]{36})$/i);
    const playerMatch = h.match(/^player-([0-9a-f-]{36})$/i);
    const eventMatch = h.match(/^event-([0-9a-f-]{36})$/i);
    S.pageEvent = eventMatch ? eventMatch[1] : null;
    const v = clubMatch ? "club" : playerMatch ? "player" : eventMatch ? "events" : VIEWS.includes(h) ? h : "home";
    S.pageClub = clubMatch ? clubMatch[1] : null;
    S.pagePlayer = playerMatch ? playerMatch[1] : null;
    document.querySelectorAll("[data-view]").forEach(s => (s.hidden = s.dataset.view !== v));
    const navKey = v === "club" ? "clubs" : v === "player" ? "players" : v;
    document.querySelectorAll("[data-nav]").forEach(a => (a.dataset.nav === navKey ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    window.scrollTo(0, 0);
    if (v === "club") renderClubPage(); else document.title = "Arizona Cornhole League";
    window.AZCL.track("view", eventMatch ? "event" : v, S.pageClub || S.pagePlayer || S.pageEvent || null);
    if (v === "players") loadPlayers().then(renderPlayers);
    if (v === "player") renderPlayerPage();
    if (S.pageEvent && S.loaded) focusEvent();
  }
  addEventListener("hashchange", route);

  /* ---------- Rendering ---------- */
  function statusNote() {
    if (S.status === "unconfigured") return `<div class="notice">The directory database isn't connected yet.</div>`;
    if (S.status === "error") return `<div class="notice">Listings couldn't load right now. Refresh the page to try again.</div>`;
    return "";
  }
  const logoHtml = (path, name) => path
    ? `<img class="club-logo" src="${esc(fileUrl(path))}" alt="${esc(name)} logo" data-i="${esc(initials(name))}" loading="lazy">`
    : `<span class="club-logo" aria-hidden="true">${esc(initials(name))}</span>`;
  const chip = (href, label, cls = "") => safeHref(href) ? `<a class="chip ${cls}" href="${esc(href)}" target="_blank" rel="noopener">${label}</a>` : "";
  const GLOBE = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
  const iconLink = (href, key, name) => {
    if (!safeHref(href)) return "";
    const ic = window.AZCL.ICONS[key];
    const svg = key === "website" ? GLOBE : `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="${ic.color}" d="${ic.path}"/></svg>`;
    const label = `${name} on ${key === "website" ? "the web" : ic.label}`;
    return `<a class="icon-link" href="${esc(href)}" target="_blank" rel="noopener" aria-label="${esc(label)}" title="${key === "website" ? "Website" : ic.label}">${svg}</a>`;
  };
  const socialIcons = (x) => ["website", "facebook", "instagram", "tiktok", "youtube"].map(k => iconLink(x[k], k, x.name)).join("");

  function renderClubs() {
    const q = S.q.trim().toLowerCase();
    const list = S.clubs.filter(c => !q || (c.name || "").toLowerCase().includes(q) || (c.city || "").toLowerCase().includes(q));
    const grid = $("#club-grid");
    if (!S.loaded && S.status === "loading") { grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><b>Loading clubs…</b></div>`; return; }
    if (!list.length) {
      grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><b>${q ? "No clubs match that search" : "No clubs listed yet"}</b>${q ? "Try a different club name or city." : "Use Add your club to submit the first listing."}</div>`;
      return;
    }
    grid.innerHTML = list.map(c => {
      const chips = chip(c.scoreholio, "Scoreholio", "sh") + socialIcons(c);
      return `<article class="club">
        <div class="club-top">${logoHtml(c.logo_path, c.name)}<div style="min-width:0"><h3>${esc(c.name)}</h3><div class="city">${esc(c.city)}, AZ</div></div></div>
        <div class="chips">${chips || `<span class="chip none">Links not added yet</span>`}</div>
        <div class="club-foot">
          <button class="linkbtn" type="button" data-edit-club="${esc(c.id)}">Update listing</button>
          <a class="btn btn-ghost btn-sm" href="#club-${esc(c.id)}">Club page →</a>
        </div>
      </article>`;
    }).join("");
  }

  function vendorBadges(id) {
    const B = window.AZCL_BADGES; const list = (S.vendorBadges || []).filter(a => a.vendor_id === id);
    if (!B || !list.length) return "";
    return `<div class="bdg-strip"><span class="eyebrow">Community impact</span>${list.slice(0, 8).map(a => {
      const d = B.byKey(a.badge_key); if (!d) return "";
      const c = a.club_id ? clubById(a.club_id) : null;
      const label = `${d.title}${B.when(a) ? " · " + B.when(a) : ""} · from ${c ? c.name : "the AZCL"}`;
      return `<img class="bdg-img" src="${esc(B.imgFor(d))}" alt="${esc(label)}" title="${esc(label)}" width="44" height="44" loading="lazy">`;
    }).join("")}</div>`;
  }
  function renderVendors() {
    const q = S.vq.trim().toLowerCase();
    const list = S.vendors.filter(v => (!S.vcat || v.category === S.vcat) && (!q || [v.name, v.blurb, v.city, v.category].some(x => (x || "").toLowerCase().includes(q))));
    const grid = $("#vendor-grid");
    if (!S.loaded && S.status === "loading") { grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><b>Loading vendors…</b></div>`; return; }
    if (!list.length) {
      grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><b>${q || S.vcat ? "No vendors match" : "No vendors listed yet"}</b>${q || S.vcat ? "Try a different search or category." : "Use Add your business to submit the first listing."}</div>`;
      return;
    }
    grid.innerHTML = list.map(v => {
      const chips = chip(v.shop, "Shop", "sh") + socialIcons(v);
      return `<article class="club">
        <div class="club-top">${logoHtml(v.logo_path, v.name)}<div style="min-width:0">${v.category ? `<span class="vtag">${esc(v.category)}</span>` : ""}<h3>${esc(v.name)}</h3>${v.city ? `<div class="city">${esc(v.city)}, AZ</div>` : ""}</div></div>
        ${v.blurb ? `<p class="blurb">${esc(v.blurb)}</p>` : ""}
        ${vendorBadges(v.id)}
        <div class="chips">${chips || `<span class="chip none">Links not added yet</span>`}</div>
        <div class="club-foot"><button class="linkbtn" type="button" data-edit-vendor="${esc(v.id)}">Update listing</button></div>
      </article>`;
    }).join("");
  }

  function renderClubOptions() {
    const opts = S.clubs.map(c => `<option value="${esc(c.id)}">${esc(c.name)} (${esc(c.city)})</option>`).join("");
    const sel = $("#ev-club"), cur = sel.value; sel.innerHTML = `<option value="">Select your club</option>` + opts; sel.value = cur;
    const f = $("#event-club-filter"); f.innerHTML = `<option value="">All clubs</option>` + opts; f.value = S.clubFilter;
    const hc = $("#host-club"), hv = hc.value; hc.innerHTML = `<option value="">Select your club</option>` + opts; hc.value = hv;
  }

  // When a club posts an event by hand that Scoreholio also imported, show only the imported copy.
  function visibleEvents() {
    const normTitle = t => (t || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const imported = S.events.filter(e => e.source === "scoreholio");
    const isDuplicate = m => m.source !== "scoreholio" && imported.some(i => i.club_id === m.club_id && i.event_date === m.event_date &&
      (normTitle(i.title) === normTitle(m.title) || (m.scoreholio && i.scoreholio && m.scoreholio.replace(/\/$/, "") === i.scoreholio.replace(/\/$/, ""))));
    return S.events.filter(e => !isDuplicate(e));
  }
  const evKey = e => e.event_date + (e.start_time || "");

  function eventCard(e) {
    const d = parseDate(e.event_date), club = clubById(e.club_id);
    const sh = safeHref(e.scoreholio);
    let flyer = "";
    if (e.flyer_path) {
      flyer = /pdf/i.test(e.flyer_type || e.flyer_path)
        ? `<a class="flyer-pdf" href="${esc(fileUrl(e.flyer_path))}" target="_blank" rel="noopener">View flyer<br>(PDF)</a>`
        : `<button type="button" class="flyer" data-flyer="${esc(e.flyer_path)}" data-cap="${esc(e.title)}" aria-label="View flyer for ${esc(e.title)}" style="background:url('${esc(fileUrl(e.flyer_path))}') center/cover var(--sunk)"></button>`;
    }
    const showReg = Number.isInteger(e.registered_teams) && (e.registered_teams > 0 || e.max_teams);
    return `<article class="event" id="event-${esc(e.id)}">
      <div class="date"><div class="m">${d ? d.toLocaleString("en-US", { month: "short" }) : ""}</div><div class="d">${d ? d.getDate() : "?"}</div><div class="w">${d ? d.toLocaleString("en-US", { weekday: "short" }) : ""}</div></div>
      <div style="min-width:0">
        <h3>${esc(e.title)}</h3>
        <div class="meta"><span><b>${club ? `<a href="#club-${esc(club.id)}" class="club-link">${esc(club.name)}</a>` : "AZ club"}</b></span>${e.start_time ? `<span>${fmtTime(e.start_time)}</span>` : ""}<span>${esc(e.location)}</span>${e.format ? `<span class="tag">${esc(e.format)}</span>` : ""}</div>
        ${(e.entry_fee || showReg) ? `<div class="meta">${e.entry_fee ? `<span>Entry <b>${esc(e.entry_fee)}</b></span>` : ""}${showReg ? `<span><b>${e.registered_teams}</b>${e.max_teams ? ` of ${e.max_teams}` : ""} registered</span>` : ""}</div>` : ""}
        <div class="event-actions">${sh ? `<a class="btn btn-primary btn-sm" href="${esc(sh)}" target="_blank" rel="noopener">Open in Scoreholio ↗</a>` : ""}<button type="button" class="btn btn-ghost btn-sm" data-cal="${esc(e.id)}">Add to calendar</button><button type="button" class="btn btn-ghost btn-sm" data-share="${esc(e.id)}">Share</button>${e.details ? `<button type="button" class="details-toggle" data-details="${esc(e.id)}" aria-expanded="${S.open.has(e.id)}" aria-controls="det-${esc(e.id)}">Details <span class="chev" aria-hidden="true">▾</span></button>` : ""}${e.source === "scoreholio" ? `<span class="via">Event info from Scoreholio</span>` : ""}</div>
        ${e.details ? `<p class="details" id="det-${esc(e.id)}" ${S.open.has(e.id) ? "" : "hidden"}>${esc(e.details)}</p>` : ""}
      </div>
      <div class="flyer-col">${flyer}</div>
    </article>`;
  }

  function renderEvents() {
    const box = $("#event-list"), today = todayStr();
    if (!S.loaded && S.status === "loading") { box.innerHTML = `<div class="empty"><b>Loading events…</b></div>`; return; }
    let list = visibleEvents().filter(e => (S.when === "upcoming" ? e.event_date >= today : e.event_date < today));
    if (S.clubFilter) list = list.filter(e => e.club_id === S.clubFilter);
    list.sort((a, b) => (S.when === "upcoming" ? evKey(a).localeCompare(evKey(b)) : evKey(b).localeCompare(evKey(a))));
    if (!list.length) {
      box.innerHTML = `<div class="empty"><b>${S.when === "upcoming" ? "No upcoming events posted yet" : "No past events"}</b>${S.when === "upcoming" ? `Club organizers can add one with <button class="linkbtn" type="button" data-open="event">Post Event Here</button>.` : "Events move here after their date."}</div>`;
      return;
    }
    box.innerHTML = list.map(eventCard).join("");
  }

  /* ---------- Players ---------- */
  let playersPromise = null;
  function loadPlayers(force) {
    if (!sb) return Promise.resolve([]);
    if (!playersPromise || force) playersPromise = sb.from("players").select("*").eq("hidden", false).order("display_name")
      .then(r => { S.players = r.error ? [] : r.data; S.playersReady = !r.error; return S.players; });
    return playersPromise;
  }
  const playerPhoto = (p, cls = "club-logo") => p.photo_path
    ? `<img class="${cls}" src="${esc(fileUrl(p.photo_path))}" alt="${esc(p.display_name)}" data-i="${esc(initials(p.display_name))}" loading="lazy">`
    : `<span class="${cls}" aria-hidden="true">${esc(initials(p.display_name))}</span>`;
  function renderPlayers() {
    const grid = $("#player-grid"); if (!grid) return;
    if (!S.players) { grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><b>Loading players…</b></div>`; return; }
    if (!S.playersReady) { grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><b>Player profiles are coming soon</b>Check back shortly.</div>`; return; }
    const q = (S.pq || "").trim().toLowerCase();
    const list = S.players.filter(p => { const c = clubById(p.home_club_id); return !q || [p.display_name, p.city, c && c.name].some(x => (x || "").toLowerCase().includes(q)); });
    if (!list.length) { grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><b>${q ? "No players match that search" : "No player profiles yet"}</b>${q ? "Try a different name, city or club." : `Be the first: <a href="player.html">create your profile</a>.`}</div>`; return; }
    grid.innerHTML = list.map(p => {
      const c = clubById(p.home_club_id);
      return `<article class="club">
        <div class="club-top">${playerPhoto(p)}<div style="min-width:0"><h3>${esc(p.display_name)}</h3><div class="city">${[p.city ? esc(p.city) + ", AZ" : "", c ? esc(c.name) : ""].filter(Boolean).join(" · ")}</div></div></div>
        ${p.about ? `<p class="blurb">${esc(p.about.length > 120 ? p.about.slice(0, 117) + "…" : p.about)}</p>` : ""}
        <div class="club-foot"><span class="chips">${socialIcons({ ...p, name: p.display_name })}</span><a class="btn btn-ghost btn-sm" href="#player-${esc(p.id)}">Profile →</a></div>
      </article>`;
    }).join("");
  }
  const normName = n => (n || "").toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
  const ordinal = n => n + (["th", "st", "nd", "rd"][(n % 100 - 20) % 10] || ["th", "st", "nd", "rd"][n % 100] || "th");
  /* ---------- AZ Player Passport ---------- */
  const B = window.AZCL_BADGES;
  // 2027 events played, from the AZCL Scoreholio seasons (best count per season, added across seasons)
  function events2027(stats) {
    const per = {};
    (stats || []).filter(r => /2027/.test(r.season_name || "")).forEach(r => { const k = r.season_id || r.season_name; per[k] = Math.max(per[k] || 0, Number(r.played) || 0); });
    return Object.values(per).reduce((a, b) => a + b, 0);
  }
  function fromHtml(a) {
    const c = a.club_id ? clubById(a.club_id) : null;
    return c ? `<span class="bdg-from">${B.clubBadge(c, fileUrl, { size: 24 })}From ${esc(c.name)}</span>` : `<span class="bdg-from"><img src="assets/mark.png" alt="" width="24" height="20">From the AZCL</span>`;
  }
  function passportHtml(awards, stats) {
    if (!B) return "";
    const ev = events2027(stats);
    const got = new Set(); // club collector unlocks arrive with the 2027 season data
    const clubs = S.clubs.slice().sort((a, b) => a.name.localeCompare(b.name));
    const next = B.MILESTONES.find(m => ev < m.n);
    const rec = awards.filter(a => B.CLUB_PLAYER.some(d => d.key === a.badge_key));
    const leg = awards.filter(a => B.LEGACY.some(d => d.key === a.badge_key));
    return `
      <div class="bdg-sub" style="margin-top:0"><h3>Club collector</h3><span>${got.size} of ${clubs.length} clubs · unlocks the first time you play an event at that club in 2027</span></div>
      <div class="bdg-grid">${clubs.map(c => `<div class="bdg">${B.clubBadge(c, fileUrl, { locked: !got.has(c.id) })}<b>${esc(c.name)}</b><span class="bdg-tag${got.has(c.id) ? " on" : ""}">${got.has(c.id) ? "Collected" : "Locked"}</span></div>`).join("")}</div>
      <div class="bdg-sub"><h3>2027 milestones</h3><span>${ev} event${ev === 1 ? "" : "s"} played in 2027${next ? ` · ${next.n - ev} to ${next.n === 1 ? "your first event" : next.n + " events"}` : ""}</span></div>
      <div class="bdg-bar" role="img" aria-label="${ev} of 100 events"><i style="width:${Math.min(100, ev)}%"></i></div>
      <div class="bdg-grid">${B.MILESTONES.map(m => { const on = ev >= m.n; return `<div class="bdg">${B.img(B.IMG + m.img + ".png", m.title + (on ? " badge, earned" : " badge, locked"), 96, on ? "" : "locked")}<b>${esc(m.title)}</b><span class="bdg-tag${on ? " on" : ""}">${on ? "Earned" : (m.n - ev) + " to go"}</span></div>`; }).join("")}</div>
      ${rec.length ? `<div class="bdg-sub"><h3>Club recognition</h3><span>Given by club directors</span></div>
      <div class="bdg-rec">${rec.map(a => { const d = B.byKey(a.badge_key); return `<div class="bdg-card">${B.img(B.imgFor(d), d.title, 72)}<div><b>${esc(d.title)}</b><small>${esc(B.when(a))}</small>${fromHtml(a)}${a.note ? `<small>${esc(a.note)}</small>` : ""}</div></div>`; }).join("")}</div>` : ""}
      ${leg.length ? `<div class="bdg-sub"><h3>Legacy honors</h3><span>Added by the AZCL</span></div>
      <div class="bdg-grid">${leg.map(a => { const d = B.byKey(a.badge_key); return `<div class="bdg">${B.img(B.imgFor(d, a.year), d.title + (a.year ? " " + a.year : ""), 110)}<b>${esc(d.title)}</b>${a.year ? `<span class="bdg-tag on">${d.key === "hall-of-fame" ? "Inducted " : ""}${esc(a.year)}</span>` : ""}</div>`; }).join("")}</div>` : ""}
      <p class="bdg-note"><a href="passport.html">How the AZ Player Passport works →</a></p>`;
  }
  async function renderPlayerPage() {
    const box = $("#player-page"); const id = S.pagePlayer; if (!id) return;
    box.innerHTML = `<div class="empty"><b>Loading player…</b></div>`;
    await loadPlayers();
    const p = (S.players || []).find(x => x.id === id);
    if (!p) { box.innerHTML = `<div class="empty"><b>Player not found</b><a href="#players">Browse all players</a></div>`; return; }
    document.title = `${p.display_name} · Arizona Cornhole League`;
    const [ph, sp, rs, st, bw] = await Promise.all([
      sb.from("player_photos").select("path,caption").eq("player_id", id).order("created_at", { ascending: false }),
      sb.from("player_sponsors").select("name,url,logo_path").eq("player_id", id).order("created_at"),
      sb.from("player_results").select("event_name,event_date,finish,division,partner").eq("player_id", id).order("event_date", { ascending: false }),
      p.scoreholio_player_id
        ? sb.from("season_player_stats").select("*").eq("scoreholio_player_id", p.scoreholio_player_id)
        : sb.from("season_player_stats").select("*").ilike("player_name", p.display_name),
      sb.from("badge_awards").select("*").eq("player_id", id).order("year", { ascending: false })
    ]);
    if (S.pagePlayer !== id) return;
    const photos = ph.data || [], sponsors = sp.data || [], results = rs.data || [];
    // Season stats: use the linked Scoreholio player, or a single exact name match
    let stats = (st.data || []);
    if (!p.scoreholio_player_id) {
      const ids = [...new Set(stats.filter(r => normName(r.player_name) === normName(p.display_name)).map(r => r.scoreholio_player_id))];
      stats = ids.length === 1 ? stats.filter(r => r.scoreholio_player_id === ids[0]) : [];
    }
    const overall = stats.filter(r => /^all$/i.test(r.division) || /overall/i.test(r.division));
    const statRows = overall.length ? overall : stats;
    const club = clubById(p.home_club_id);
    const section = (title, html) => `<section class="cp-sec"><h2>${title}</h2>${html}</section>`;
    box.innerHTML = `
      <a class="back-link" href="#players">← All players</a>
      <header class="cp-head">
        ${playerPhoto(p, "cp-logo pl-photo")}
        <div class="cp-id">
          <span class="eyebrow">Arizona player</span>
          <h1>${esc(p.display_name)}</h1>
          <div class="city">${[p.city ? esc(p.city) + ", AZ" : "", club ? `Home club: <a class="club-link" href="#club-${esc(club.id)}">${esc(club.name)}</a>` : ""].filter(Boolean).join(" · ")}</div>
          <div class="chips">${safeHref(p.scoreholio_url) ? `<a class="chip sh" href="${esc(p.scoreholio_url)}" target="_blank" rel="noopener">My Scoreholio ↗</a>` : ""}${socialIcons({ ...p, name: p.display_name })}</div>
        </div>
      </header>
      ${statRows.length ? `<div class="pl-stats">${statRows.slice(0, 1).map(r => `
        <div class="pl-stat"><b>${r.played ?? 0}</b><span>Events played</span></div>
        <div class="pl-stat"><b>${r.rank ? "#" + r.rank : "–"}</b><span>Season rank</span></div>
        <div class="pl-stat"><b>${r.points != null ? Number(r.points).toLocaleString() : "–"}</b><span>Points</span></div>
        <div class="pl-stat"><b>${r.first ?? 0}</b><span>Wins</span></div>
        <div class="pl-stat"><b>${r.podium ?? 0}</b><span>Podiums</span></div>
        <div class="pl-stat"><b>${r.best ? ordinal(r.best) : "–"}</b><span>Best finish</span></div>`).join("")}
        <p class="via pl-stats-src">${esc(statRows[0].season_name || "AZCL season")} standings from Scoreholio</p></div>` : ""}
      <div class="cp-grid">
        <div class="cp-main">
          ${p.about ? section("About me", `<p class="cp-about">${esc(p.about)}</p>`) : ""}
          ${section("AZ Player Passport", passportHtml(bw.error ? [] : (bw.data || []), stats))}
          ${photos.length ? section("Podium photos", `<div class="cp-photos">${photos.map(x => `<button type="button" class="cp-photo" data-flyer="${esc(x.path)}" data-cap="${esc(x.caption || p.display_name)}" aria-label="View photo${x.caption ? ": " + esc(x.caption) : ""}"><img src="${esc(fileUrl(x.path))}" alt="${esc(x.caption || "")}" loading="lazy"></button>`).join("")}</div>`) : ""}
          ${section("Results", results.length ? `<div class="table-wrap"><table class="results"><thead><tr><th>Date</th><th>Event</th><th>Finish</th><th>Division</th></tr></thead><tbody>${results.map((r, i) => `<tr${i >= 15 ? ' class="more-row" hidden' : ""}><td>${esc(window.AZCL.fmtDate(r.event_date))}</td><td>${esc(r.event_name)}${r.partner ? `<div class="muted" style="font-size:12px">with ${esc(r.partner)}</div>` : ""}</td><td><b>${esc(r.finish)}</b></td><td>${esc(r.division || "")}</td></tr>`).join("")}</tbody></table></div>${results.length > 15 ? `<p><button class="btn btn-ghost btn-sm" type="button" data-more-results aria-expanded="false">Show all ${results.length} results</button></p>` : ""}<p class="via">Results added by the player.</p>` : `<p class="muted">No results added yet.</p>`)}
          ${club ? (() => {
            const today = todayStr();
            const up = visibleEvents().filter(e => e.club_id === club.id && e.event_date >= today).sort((a, b) => evKey(a).localeCompare(evKey(b)));
            return section(`Upcoming at ${esc(club.name)}`, up.length
              ? `<ul class="ev-compact">${up.slice(0, 15).map(e => { const d = parseDate(e.event_date); const sh = safeHref(e.scoreholio); return `<li><span class="evc-date"><b>${d ? d.toLocaleString("en-US", { month: "short" }) : ""} ${d ? d.getDate() : ""}</b>${d ? d.toLocaleString("en-US", { weekday: "short" }) : ""}</span><span class="evc-main"><b>${esc(e.title)}</b><span>${[e.start_time ? fmtTime(e.start_time) : "", e.location].filter(Boolean).map(esc).join(" · ")}</span></span>${sh ? `<a class="btn btn-ghost btn-sm" href="${esc(sh)}" target="_blank" rel="noopener">Scoreholio ↗</a>` : ""}</li>`; }).join("")}</ul>${up.length > 15 ? `<p><a class="linkbtn" href="#club-${esc(club.id)}">See all ${up.length} events at ${esc(club.name)} →</a></p>` : ""}`
              : `<p class="muted">No upcoming events posted for ${esc(club.name)} yet.</p>`);
          })() : ""}
        </div>
        <aside class="cp-side">
          ${sponsors.length ? `<section class="cp-card"><span class="eyebrow">Sponsored by</span><div class="sponsors">${sponsors.map(x => {
            const inner = x.logo_path ? `<img src="${esc(fileUrl(x.logo_path))}" alt="${esc(x.name)}">` : `<b>${esc(x.name)}</b>`;
            return safeHref(x.url) ? `<a class="sponsor" href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.name)}">${inner}</a>` : `<span class="sponsor" title="${esc(x.name)}">${inner}</span>`;
          }).join("")}</div></section>` : ""}
          <p class="muted cp-manage"><a href="player.html">Is this you? Edit your profile</a></p>
        </aside>
      </div>`;
  }

  /* ---------- Club page ---------- */
  const extrasCache = {};
  async function loadClubExtras(id) {
    if (extrasCache[id]) return extrasCache[id];
    const [p, sp] = await Promise.all([
      sb.from("club_photos").select("id,path,caption").eq("club_id", id).order("created_at", { ascending: false }),
      sb.from("club_sponsors").select("id,name,logo_path,url").eq("club_id", id).order("created_at")
    ]);
    return (extrasCache[id] = { photos: p.error ? [] : p.data, sponsors: sp.error ? [] : sp.data });
  }
  async function renderClubPage() {
    const box = $("#club-page");
    if (!S.pageClub) return;
    if (!S.loaded) { box.innerHTML = `<div class="empty"><b>Loading club…</b></div>`; return; }
    const c = clubById(S.pageClub);
    if (!c) { box.innerHTML = `<div class="empty"><b>Club not found</b><a href="#clubs">Browse all clubs</a></div>`; return; }
    document.title = `${c.name} · Arizona Cornhole League`;
    const id = c.id;
    const ex = sb ? await loadClubExtras(id) : { photos: [], sponsors: [] };
    if (S.pageClub !== id) return; // navigated away while loading
    const today = todayStr();
    const upcoming = visibleEvents().filter(e => e.club_id === id && e.event_date >= today).sort((a, b) => evKey(a).localeCompare(evKey(b)));
    const types = c.event_types || [];
    const booking = c.booking_enabled && c.booking_email;
    const mail = booking ? `mailto:${encodeURIComponent(c.booking_email).replace(/%40/g, "@")}?subject=${encodeURIComponent("Booking inquiry for " + c.name + " (via azcornholeleague.com)")}` : "";
    const hasPotw = !!c.potw_name;
    const empty = !c.about && !types.length && !ex.photos.length && !ex.sponsors.length && !hasPotw;
    const section = (title, html) => `<section class="cp-sec"><h2>${title}</h2>${html}</section>`;
    box.innerHTML = `
      <a class="back-link" href="#clubs">← All clubs</a>
      <header class="cp-head">
        ${c.logo_path ? `<img class="cp-logo" src="${esc(fileUrl(c.logo_path))}" alt="${esc(c.name)} logo">` : `<span class="cp-logo">${esc(initials(c.name))}</span>`}
        <div class="cp-id">
          <span class="eyebrow">AZ cornhole club</span>
          <h1>${esc(c.name)}</h1>
          <div class="city">${esc(c.city)}, AZ</div>
          <div class="chips">${chip(c.scoreholio, "Scoreholio", "sh")}${socialIcons(c)}</div>
        </div>
        ${booking ? `<div class="cp-book">
          <a class="btn btn-primary" href="${esc(mail)}">Book us</a>
          <span>or email <b class="sel">${esc(c.booking_email)}</b></span>
        </div>` : ""}
      </header>
      ${types.length ? `<div class="cp-types" aria-label="Events we run">${types.map(t => `<span class="type-chip">${esc(t)}</span>`).join("")}</div>` : ""}
      ${empty ? `<div class="notice">${esc(c.name)} hasn't set up its club page yet. Run this club? <a href="manage.html?club=${esc(id)}">Sign in to add your About Us, photos and more</a>.</div>` : ""}
      <div class="cp-grid">
        <div class="cp-main">
          ${c.about ? section("About us", `<p class="cp-about">${esc(c.about)}</p>`) : ""}
          ${ex.photos.length ? section("Photos", `<div class="cp-photos">${ex.photos.map(ph => `<button type="button" class="cp-photo" data-flyer="${esc(ph.path)}" data-cap="${esc(ph.caption || c.name)}" aria-label="View photo${ph.caption ? ": " + esc(ph.caption) : ""}"><img src="${esc(fileUrl(ph.path))}" alt="${esc(ph.caption || "")}" loading="lazy"></button>`).join("")}</div>`) : ""}
          ${section("Upcoming events", upcoming.length ? `<div class="events">${upcoming.slice(0, 8).map(eventCard).join("")}</div>${upcoming.length > 8 ? `<p><button class="linkbtn" type="button" data-club-events="${esc(id)}">See all ${upcoming.length} events →</button></p>` : ""}` : `<p class="muted">No upcoming events posted yet.</p>`)}
        </div>
        <aside class="cp-side">
          ${hasPotw ? `<section class="cp-card potw">
            <span class="eyebrow">Player of the week</span>
            ${c.potw_photo_path ? `<img class="potw-photo" src="${esc(fileUrl(c.potw_photo_path))}" alt="${esc(c.potw_name)}">` : ""}
            <h3>${esc(c.potw_name)}</h3>
            ${c.potw_blurb ? `<p>${esc(c.potw_blurb)}</p>` : ""}
          </section>` : ""}
          ${ex.sponsors.length ? `<section class="cp-card">
            <span class="eyebrow">Club sponsors</span>
            <div class="sponsors">${ex.sponsors.map(sp => {
              const inner = sp.logo_path ? `<img src="${esc(fileUrl(sp.logo_path))}" alt="${esc(sp.name)}">` : `<b>${esc(sp.name)}</b>`;
              return safeHref(sp.url) ? `<a class="sponsor" href="${esc(sp.url)}" target="_blank" rel="noopener" title="${esc(sp.name)}">${inner}</a>` : `<span class="sponsor" title="${esc(sp.name)}">${inner}</span>`;
            }).join("")}</div>
          </section>` : ""}
          <p class="muted cp-manage"><a href="manage.html?club=${esc(id)}">Manage this club page</a></p>
        </aside>
      </div>`;
  }

  function renderStats() {
    const t = todayStr();
    $("#stat-clubs").textContent = S.loaded ? S.clubs.length : "–";
    $("#stat-vendors").textContent = S.loaded ? S.vendors.length : "–";
    $("#stat-events").textContent = S.loaded ? S.events.filter(e => e.event_date >= t).length : "–";
  }
  // Scrolling strip of club logos on the home page (only clubs that have uploaded a logo)
  let tickerKey = "";
  function renderTicker() {
    const box = $("#club-ticker"), track = $("#ticker-track"); if (!box) return;
    const withLogos = S.clubs.filter(c => c.logo_path);
    const key = withLogos.map(c => c.id + c.logo_path).join("|");
    if (key === tickerKey) return; tickerKey = key;
    if (withLogos.length < 3) { box.hidden = true; return; }
    const item = (c, dup) => `<a class="ticker-item" href="#club-${esc(c.id)}" title="${esc(c.name)}"${dup ? ' aria-hidden="true" tabindex="-1"' : ""}><img src="${esc(fileUrl(c.logo_path))}" alt="${dup ? "" : esc(c.name)}" loading="lazy"><span>${esc(c.name)}</span></a>`;
    // The list is repeated once so the loop scrolls without a gap
    track.innerHTML = withLogos.map(c => item(c, false)).join("") + withLogos.map(c => item(c, true)).join("");
    track.style.setProperty("--ticker-duration", Math.max(20, withLogos.length * 4) + "s");
    box.hidden = false;
  }

  // Live countdowns on event cards: <div data-countdown="ISO time">
  let countdownTimer = null;
  function tickCountdowns() {
    const now = Date.now();
    document.querySelectorAll("[data-countdown]").forEach(el => {
      let ms = new Date(el.dataset.countdown).getTime() - now;
      if (!(ms > 0)) { el.innerHTML = `<span class="cd-live">It's event weekend!</span>`; el.removeAttribute("data-countdown"); return; }
      const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, sec = Math.floor(ms / 1e3) % 60;
      el.querySelectorAll("[data-u]").forEach(c => (c.textContent = { d, h, m, s: sec }[c.dataset.u]));
    });
  }
  function startCountdowns() {
    tickCountdowns();
    if (!countdownTimer && document.querySelector("[data-countdown]")) countdownTimer = setInterval(tickCountdowns, 1000);
  }

  function render() {
    document.querySelectorAll(".db-note").forEach(n => (n.innerHTML = statusNote()));
    renderStats(); renderClubs(); renderVendors(); renderClubOptions(); renderEvents(); renderTicker();
    if (S.pageClub) renderClubPage();
    if (S.pagePlayer) renderPlayerPage();
    if (S.players) renderPlayers();
    if (S.pageEvent && S.loaded) focusEvent();
  }
  // Shared event links (#event-<id>): show the event in the list, open its details and highlight it
  function focusEvent() {
    const id = S.pageEvent, ev = S.events.find(x => x.id === id);
    if (!ev) return;
    S.pageEvent = null; S.clubFilter = ""; S.when = ev.event_date >= todayStr() ? "upcoming" : "past"; syncSeg();
    if (ev.details) S.open.add(id);
    renderClubOptions(); renderEvents();
    const el = document.getElementById("event-" + id);
    if (el) { el.scrollIntoView({ block: "center" }); el.classList.add("event-hl"); setTimeout(() => el.classList.remove("event-hl"), 2500); }
  }

  /* ---------- Loading ---------- */
  // Newer columns come from the Scoreholio import; fall back if that database step hasn't been run.
  const EV_BASE = "id,club_id,title,event_date,start_time,format,location,scoreholio,details,flyer_path,flyer_type";
  async function loadEvents() {
    const r = await sb.from("events").select(EV_BASE + ",source,entry_fee,registered_teams,max_teams").eq("status", "approved").order("event_date");
    return r.error ? sb.from("events").select(EV_BASE).eq("status", "approved").order("event_date") : r;
  }
  const CLUB_BASE = "id,name,city,logo_path,website,facebook,instagram,tiktok,youtube,scoreholio";
  async function loadClubs() {
    const r = await sb.from("clubs").select(CLUB_BASE + ",about,event_types,booking_enabled,booking_email,potw_name,potw_blurb,potw_photo_path").eq("status", "approved").order("name");
    return r.error ? sb.from("clubs").select(CLUB_BASE).eq("status", "approved").order("name") : r;
  }
  /* ---------- Season 1: State Region Events (from the admin page) ---------- */
  // Logos can be uploaded files (storage paths) or files that ship with the site (assets/…)
  const imgSrc = p => /^(https?:\/\/|assets\/)/.test(p || "") ? p : fileUrl(p);
  function sponsorGroups(list) {
    const { SPONSOR_ROLES } = window.AZCL;
    return SPONSOR_ROLES.map(role => {
      const items = list.filter(x => x.role === role);
      if (!items.length) return "";
      const label = items.length > 1 ? (role === "Sponsor" ? "Sponsors" : role.endsWith("sponsor") ? role + "s" : role + "s") : role;
      return `<div><dt>${esc(label)}</dt><dd><ul class="sre-vendors">${items.map(x => {
        const inner = `${x.logo_path ? `<img class="sre-sp-logo" src="${esc(imgSrc(x.logo_path))}" alt="" loading="lazy">` : ""}<span>${esc(x.name)}</span>`;
        return `<li>${safeHref(x.url) ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${inner}</a>` : inner}</li>`;
      }).join("")}</ul></dd></div>`;
    }).join("");
  }
  function renderSeason(events, sponsors) {
    const box = $("#sre"); if (!box || !events.length) return;
    const champs = events.filter(e => e.kind === "championship"), regions = events.filter(e => e.kind !== "championship");
    const set = regions.filter(e => e.status === "set"), soon = regions.filter(e => e.status !== "set");
    const feature = e => {
      const sp = sponsors.filter(x => x.slot === e.slot);
      const where = [e.venue, e.city ? e.city + ", AZ" : ""].filter(Boolean).join(" · ");
      const logo = e.logo_path ? `<img src="${esc(imgSrc(e.logo_path))}" alt="${esc(e.title || "")}">` : `<span class="sre-logo-text">${esc(e.title || "")}</span>`;
      const hex = v => /^#[0-9a-f]{6}$/i.test(v || "") ? v : null;
      const vars = [["--sre-bg", e.theme_bg], ["--sre-ink", e.theme_text], ["--sre-accent", e.theme_accent], ["--sre-hl", e.theme_highlight]].filter(([, v]) => hex(v)).map(([k, v]) => `${k}:${v}`).join(";");
      // Two-tone title like the event's own branding: second half of the words in the accent color
      const words = (e.title || "To be announced").split(/\s+/), cut = Math.ceil(words.length / 2);
      const title = words.length > 1 && hex(e.theme_accent) ? `${esc(words.slice(0, cut).join(" "))} <span class="t2">${esc(words.slice(cut).join(" "))}</span>` : esc(words.join(" "));
      return `<article class="sre-feature${e.theme_font === "bebas" ? " font-bebas" : ""}"${vars ? ` style="${vars}"` : ""}>
        ${safeHref(e.details_url) ? `<a class="sre-logo" href="${esc(e.details_url)}" target="_blank" rel="noopener" aria-label="${esc(e.title)} event details">${logo}</a>` : `<div class="sre-logo">${logo}</div>`}
        <div class="sre-body">
          <span class="sre-num">${e.kind === "championship" ? "Season finale" : `State Region Event ${e.slot}`}</span>
          <h3>${title}</h3>
          ${(e.dates_text || where) ? `<p class="sre-when">${e.dates_text ? `<b>${esc(e.dates_text)}</b>` : ""}${where ? `<span>${esc(where)}</span>` : ""}</p>` : ""}
          ${e.starts_at && new Date(e.starts_at) > new Date() ? `<div class="sre-count" data-countdown="${esc(e.starts_at)}" role="timer" aria-label="Countdown to ${esc(e.title || "the event")}">
            ${[["d", "Days"], ["h", "Hours"], ["m", "Minutes"], ["s", "Seconds"]].map(([u, l]) => `<div><b data-u="${u}">–</b><span>${l}</span></div>`).join("")}
          </div>` : ""}
          ${e.blurb ? `<p class="sre-blurb">${esc(e.blurb)}</p>` : ""}
          <div class="sre-actions">
            ${safeHref(e.register_url) ? `<a class="btn btn-primary" href="${esc(e.register_url)}" target="_blank" rel="noopener">Register on Scoreholio ↗</a>` : ""}
            ${safeHref(e.details_url) ? `<a class="btn btn-ghost" href="${esc(e.details_url)}" target="_blank" rel="noopener">Event details ↗</a>` : ""}
          </div>
        </div>
        ${sp.length ? `<div class="sre-thanks"><span class="eyebrow">Thank you to our partners and sponsors</span><dl>${sponsorGroups(sp)}</dl></div>` : `<div></div>`}
      </article>`;
    };
    const hexv = v => /^#[0-9a-f]{6}$/i.test(v || "") ? v : null;
    const themeVars = e => [["--sre-bg", e.theme_bg], ["--sre-ink", e.theme_text], ["--sre-accent", e.theme_accent], ["--sre-hl", e.theme_highlight]].filter(([, v]) => hexv(v)).map(([k, v]) => `${k}:${v}`).join(";");
    const countdown = (e, cls = "") => e.starts_at && new Date(e.starts_at) > new Date() ? `<div class="sre-count${cls}" data-countdown="${esc(e.starts_at)}" role="timer" aria-label="Countdown to ${esc(e.title || "the event")}">
            ${[["d", "Days"], ["h", "Hours"], ["m", "Minutes"], ["s", "Seconds"]].map(([u, l]) => `<div><b data-u="${u}">–</b><span>${l}</span></div>`).join("")}
          </div>` : "";
    // An event counts as finished 3 days after it starts (region events run Friday to Sunday)
    const done = e => e.starts_at && Date.now() > new Date(e.starts_at).getTime() + 3 * 864e5;
    // Small card for confirmed events that aren't the next one up
    const mini = e => {
      const where = [e.venue, e.city ? e.city + ", AZ" : ""].filter(Boolean).join(" · ");
      const vars = themeVars(e), fin = done(e);
      const logo = e.logo_path ? `<img src="${esc(imgSrc(e.logo_path))}" alt="${esc(e.title || "")}" loading="lazy">` : "";
      return `<article class="sre-mini${fin ? " is-done" : ""}"${vars ? ` style="${vars}"` : ""}>
        ${logo ? (safeHref(e.details_url) ? `<a class="sre-mini-logo" href="${esc(e.details_url)}" target="_blank" rel="noopener" aria-label="${esc(e.title)} event details">${logo}</a>` : `<div class="sre-mini-logo">${logo}</div>`) : ""}
        <div class="sre-mini-body">
          <span class="sre-num">State Region Event ${e.slot}${fin ? " · Complete" : ""}</span>
          <h3>${esc(e.title || "To be announced")}</h3>
          ${e.dates_text ? `<b class="sre-mini-date">${esc(e.dates_text)}</b>` : ""}
          ${where ? `<span class="sre-mini-where">${esc(where)}</span>` : ""}
          ${fin ? "" : countdown(e, " sre-count-sm")}
          ${(safeHref(e.register_url) && !fin) || safeHref(e.details_url) ? `<div class="sre-mini-links">
            ${safeHref(e.register_url) && !fin ? `<a href="${esc(e.register_url)}" target="_blank" rel="noopener">Register ↗</a>` : ""}
            ${safeHref(e.details_url) ? `<a href="${esc(e.details_url)}" target="_blank" rel="noopener">Details ↗</a>` : ""}
          </div>` : ""}
        </div>
      </article>`;
    };
    const soonCard = e => `<article class="sre-soon"><span class="sre-num">State Region Event ${e.slot}</span><b>${esc(e.dates_text || "Date TBA")}</b><span class="sre-soon-tag">Coming soon</span><button class="linkbtn" type="button" data-host="${e.slot}">Request to host →</button></article>`;
    const champCard = e => {
      const vars = themeVars(e);
      const t = e.title || "Arizona State Cornhole Championships";
      const img = e.logo_path ? `<img src="${esc(imgSrc(e.logo_path))}" alt="${esc(t)}">` : "";
      if (e.status !== "set") return `<article class="sre-champ"${vars ? ` style="${vars}"` : ""}>
        ${img ? (safeHref(e.details_url) ? `<a class="sre-champ-logo" href="${esc(e.details_url)}" target="_blank" rel="noopener">${img}</a>` : `<div class="sre-champ-logo">${img}</div>`) : ""}
        <div class="sre-champ-body">
          <span class="sre-num">Season finale</span>
          <h3>${esc(t)}</h3>
          <p><b>Coming soon</b>${e.dates_text ? ` · ${esc(e.dates_text)}` : ""}</p>
          ${e.blurb ? `<p class="sre-blurb">${esc(e.blurb)}</p>` : ""}
        </div>
      </article>`;
      // Confirmed: flyer (tap to enlarge), details, countdown and partners
      const sp = sponsors.filter(x => x.slot === e.slot);
      const where = [e.venue, e.city ? e.city + ", AZ" : ""].filter(Boolean).join(" · ");
      return `<article class="sre-champ is-set"${vars ? ` style="${vars}"` : ""}>
        ${img ? `<button type="button" class="sre-champ-logo sre-champ-flyer" data-flyer="${esc(e.logo_path)}" data-cap="${esc(t)}" aria-label="Enlarge the ${esc(t)} flyer">${img}</button>` : ""}
        <div class="sre-champ-body">
          <span class="sre-num">Season finale · Confirmed</span>
          <h3>${esc(t)}</h3>
          ${(e.dates_text || where) ? `<p class="sre-when">${e.dates_text ? `<b>${esc(e.dates_text)}</b>` : ""}${where ? `<span>${esc(where)}</span>` : ""}</p>` : ""}
          ${countdown(e)}
          ${e.blurb ? `<p class="sre-blurb">${esc(e.blurb)}</p>` : ""}
          ${safeHref(e.register_url) || safeHref(e.details_url) ? `<div class="sre-actions">
            ${safeHref(e.register_url) ? `<a class="btn btn-primary" href="${esc(e.register_url)}" target="_blank" rel="noopener">Register ↗</a>` : ""}
            ${safeHref(e.details_url) ? `<a class="btn btn-ghost" href="${esc(e.details_url)}" target="_blank" rel="noopener">Event details ↗</a>` : ""}
          </div>` : ""}
          ${sp.length ? `<div class="sre-thanks"><span class="eyebrow">Thank you to our partners</span><dl>${sponsorGroups(sp)}</dl></div>` : ""}
        </div>
      </article>`;
    };
    // The next confirmed region event gets the big card; once it's over, the next one moves up
    const big = set.find(e => !done(e));
    const small = regions.filter(e => e !== big);
    box.innerHTML = `<h2 id="sre-title" class="sr-only">Season 1 State Region Events</h2>
      ${big ? feature(big) : ""}
      ${small.length ? `<div class="sre-grid">${small.map(e => e.status === "set" ? mini(e) : soonCard(e)).join("")}</div>` : ""}
      ${champs.map(champCard).join("")}`;
    startCountdowns();
  }
  async function loadSeason() {
    const [ev, sp] = await Promise.all([
      sb.from("season_events").select("*").order("slot"),
      sb.from("season_sponsors").select("*").order("created_at")
    ]);
    if (!ev.error && !sp.error) renderSeason(ev.data, sp.data); // otherwise keep the built-in version
  }

  async function load() {
    if (!sb) { S.status = configured ? "error" : "unconfigured"; render(); return; }
    loadSeason().catch(() => {});
    try {
      const [c, v, e] = await Promise.all([
        loadClubs(),
        sb.from("vendors").select("id,name,category,city,blurb,logo_path,website,shop,facebook,instagram,tiktok,youtube").eq("status", "approved").order("name"),
        loadEvents()
      ]);
      if (c.error || v.error || e.error) throw c.error || v.error || e.error;
      S.clubs = c.data; S.vendors = v.data; S.events = e.data; S.loaded = true; S.status = "ready";
      sb.from("badge_awards").select("*").not("vendor_id", "is", null).order("created_at", { ascending: false })
        .then(r => { S.vendorBadges = r.error ? [] : r.data; if (S.vendorBadges.length) renderVendors(); });
    } catch (x) { console.error(x); S.status = "error"; }
    render();
  }

  /* ---------- Dialogs and clicks ---------- */
  const openDlg = id => { const d = document.getElementById(id); if (!d.open) d.showModal(); };
  const closeDlg = d => d && d.open && d.close();
  document.addEventListener("click", e => {
    const mr = e.target.closest("[data-more-results]");
    if (mr) {
      const open = mr.getAttribute("aria-expanded") !== "true";
      mr.closest(".cp-sec").querySelectorAll(".more-row").forEach(r => (r.hidden = !open));
      mr.setAttribute("aria-expanded", String(open));
      mr.textContent = open ? "Show fewer" : `Show all ${mr.closest(".cp-sec").querySelectorAll("tbody tr").length} results`;
      return;
    }
    const dt = e.target.closest("[data-details]");
    if (dt) {
      const id = dt.dataset.details, panel = document.getElementById("det-" + id), open = dt.getAttribute("aria-expanded") !== "true";
      dt.setAttribute("aria-expanded", String(open)); if (panel) panel.hidden = !open;
      open ? S.open.add(id) : S.open.delete(id);
      return;
    }
    const hb = e.target.closest("[data-host]");
    if (hb) { openHostForm(hb.dataset.host); return; }
    const t = e.target.closest("[data-open],[data-close],[data-edit-club],[data-edit-vendor],[data-club-events],[data-flyer],[data-when]");
    if (!t) return;
    if (t.dataset.open === "club") openClubForm(null);
    else if (t.dataset.open === "event") openEventForm();
    else if (t.dataset.open === "vendor") openVendorForm(null);
    else if (t.hasAttribute("data-close")) closeDlg(t.closest("dialog"));
    else if (t.dataset.editClub) openClubForm(t.dataset.editClub);
    else if (t.dataset.editVendor) openVendorForm(t.dataset.editVendor);
    else if (t.dataset.clubEvents) { S.clubFilter = t.dataset.clubEvents; S.when = "upcoming"; syncSeg(); location.hash = "events"; renderEvents(); renderClubOptions(); }
    else if (t.dataset.flyer) { $("#lb-img").src = imgSrc(t.dataset.flyer); $("#lb-img").alt = "Flyer for " + t.dataset.cap; $("#lb-cap").textContent = t.dataset.cap; openDlg("lightbox"); }
    else if (t.dataset.when) { S.when = t.dataset.when; syncSeg(); renderEvents(); }
  });
  function syncSeg() { document.querySelectorAll("[data-when]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.when === S.when))); }
  $("#player-search").addEventListener("input", e => { S.pq = e.target.value; renderPlayers(); });
  $("#club-search").addEventListener("input", e => { S.q = e.target.value; renderClubs(); });
  $("#vendor-search").addEventListener("input", e => { S.vq = e.target.value; renderVendors(); });
  $("#vendor-cat-filter").addEventListener("change", e => { S.vcat = e.target.value; renderVendors(); });
  $("#event-club-filter").addEventListener("change", e => { S.clubFilter = e.target.value; renderEvents(); });
  $("#ev-add-club").addEventListener("click", () => { closeDlg($("#dlg-event")); openClubForm(null); });
  document.addEventListener("error", e => {
    const img = e.target;
    if (img && img.tagName === "IMG" && img.classList.contains("club-logo") && img.dataset.i) {
      const s = document.createElement("span"); s.className = "club-logo"; s.textContent = img.dataset.i; img.replaceWith(s);
    }
  }, true);

  /* ---------- Shared submit helpers ---------- */
  const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  function readLinks(prefix, keys, err) {
    const out = {};
    for (const [k, label] of keys) {
      const u = normUrl($(`#${prefix}-${k}`).value);
      if (u === null) { err.textContent = `The ${label} link isn't a valid web address.`; return null; }
      out[k] = u || null;
    }
    return out;
  }
  function readContact(prefix, err) {
    const name = $(`#${prefix}-cname`).value.trim(), email = $(`#${prefix}-cemail`).value.trim();
    const phoneEl = $(`#${prefix}-cphone`), phone = phoneEl ? phoneEl.value.trim() : "";
    if (!name || !emailOk(email)) { err.textContent = "Add your name and a valid email so AZCL can reach you."; return null; }
    return { name, email, phone: phone || null };
  }
  async function saveContact(type, id, c) {
    const { error } = await sb.from("submission_contacts").insert({ item_type: type, item_id: id, ...c });
    if (error) console.warn("contact not saved", error);
  }
  const friendly = x => (x && x.message) ? x.message : "Something went wrong. Try again.";
  function notReady(err) { if (!sb) { err.textContent = "Submissions aren't open yet. Check back soon."; return true; } return false; }

  /* ---------- Club form ---------- */
  const CLUB_LINKS = [["scoreholio", "Scoreholio"], ["website", "website"], ["facebook", "Facebook"], ["instagram", "Instagram"], ["tiktok", "TikTok"], ["youtube", "YouTube"]];
  function openClubForm(id) {
    const c = id ? clubById(id) : null;
    $("#club-form").reset(); $("#club-err").textContent = "";
    $("#club-id").value = c ? c.id : "";
    $("#club-title").textContent = c ? "Update club listing" : "Add your club";
    $("#club-name").value = c ? c.name : ""; $("#club-city").value = c ? c.city : "";
    CLUB_LINKS.forEach(([k]) => ($(`#club-${k}`).value = c ? (c[k] || "") : ""));
    const cur = $("#club-logo-current");
    if (c && c.logo_path) { cur.hidden = false; cur.innerHTML = `<img src="${esc(fileUrl(c.logo_path))}" alt="">Current logo. Choose a file to replace it.`; } else { cur.hidden = true; cur.innerHTML = ""; }
    openDlg("dlg-club");
  }
  $("#club-form").addEventListener("submit", async e => {
    e.preventDefault();
    const err = $("#club-err"); err.textContent = "";
    if (notReady(err)) return;
    if ($("#club-hp").value) { closeDlg($("#dlg-club")); return; }
    const name = $("#club-name").value.trim(), city = $("#club-city").value.trim();
    if (!name || !city) { err.textContent = "Add your club name and city."; return; }
    const links = readLinks("club", CLUB_LINKS, err); if (!links) return;
    const contact = readContact("club", err); if (!contact) return;
    const replaces = $("#club-id").value || null, orig = replaces ? clubById(replaces) : null;
    const btn = $("#club-save"); btn.disabled = true; btn.textContent = "Submitting…";
    try {
      const file = $("#club-logo").files[0];
      const logo_path = file ? await upload("clubs", file) : (orig ? orig.logo_path : null);
      const id = uuid();
      const { error } = await sb.from("clubs").insert({ id, status: "pending", replaces, name, city, logo_path, ...links });
      if (error) throw error;
      await saveContact("club", id, contact);
      closeDlg($("#dlg-club"));
      toast(replaces ? "Thanks! Your update will show once AZCL approves it." : "Thanks! Your club will appear once AZCL approves it.");
    } catch (x) { err.textContent = "Couldn't submit: " + friendly(x); }
    finally { btn.disabled = false; btn.textContent = "Submit for review"; }
  });

  /* ---------- Vendor form ---------- */
  const VENDOR_LINKS = [["website", "website"], ["shop", "shop"], ["facebook", "Facebook"], ["instagram", "Instagram"], ["tiktok", "TikTok"], ["youtube", "YouTube"]];
  function openVendorForm(id) {
    const v = id ? S.vendors.find(x => x.id === id) : null;
    $("#vendor-form").reset(); $("#vendor-err").textContent = "";
    $("#vendor-id").value = v ? v.id : "";
    $("#vendor-title").textContent = v ? "Update vendor listing" : "Add your business";
    ["name", "category", "city", "blurb"].forEach(k => ($(`#vendor-${k}`).value = v ? (v[k] || "") : ""));
    VENDOR_LINKS.forEach(([k]) => ($(`#vendor-${k}`).value = v ? (v[k] || "") : ""));
    const cur = $("#vendor-logo-current");
    if (v && v.logo_path) { cur.hidden = false; cur.innerHTML = `<img src="${esc(fileUrl(v.logo_path))}" alt="">Current logo. Choose a file to replace it.`; } else { cur.hidden = true; cur.innerHTML = ""; }
    openDlg("dlg-vendor");
  }
  $("#vendor-form").addEventListener("submit", async e => {
    e.preventDefault();
    const err = $("#vendor-err"); err.textContent = "";
    if (notReady(err)) return;
    if ($("#vendor-hp").value) { closeDlg($("#dlg-vendor")); return; }
    const val = k => $(`#vendor-${k}`).value.trim();
    if (!val("name") || !val("category")) { err.textContent = "Add your business name and category."; return; }
    const links = readLinks("vendor", VENDOR_LINKS, err); if (!links) return;
    const contact = readContact("vendor", err); if (!contact) return;
    const replaces = $("#vendor-id").value || null, orig = replaces ? S.vendors.find(x => x.id === replaces) : null;
    const btn = $("#vendor-save"); btn.disabled = true; btn.textContent = "Submitting…";
    try {
      const file = $("#vendor-logo").files[0];
      const logo_path = file ? await upload("vendors", file) : (orig ? orig.logo_path : null);
      const id = uuid();
      const { error } = await sb.from("vendors").insert({ id, status: "pending", replaces, name: val("name"), category: val("category"), city: val("city") || null, blurb: val("blurb") || null, logo_path, ...links });
      if (error) throw error;
      await saveContact("vendor", id, contact);
      closeDlg($("#dlg-vendor"));
      toast(replaces ? "Thanks! Your update will show once AZCL approves it." : "Thanks! Your listing will appear once AZCL approves it.");
    } catch (x) { err.textContent = "Couldn't submit: " + friendly(x); }
    finally { btn.disabled = false; btn.textContent = "Submit for review"; }
  });

  /* ---------- Request to host a State Region Event ---------- */
  function openHostForm(slot) {
    $("#host-form").reset(); $("#host-err").textContent = "";
    $("#host-slot").value = slot;
    $("#host-title").textContent = `Request to host State Region Event ${slot}`;
    openDlg("dlg-host");
  }
  $("#host-club").addEventListener("change", e => { const c = clubById(e.target.value); if (c && !$("#host-city").value) $("#host-city").value = c.city; });
  $("#host-add-club").addEventListener("click", () => { closeDlg($("#dlg-host")); openClubForm(null); });
  $("#host-form").addEventListener("submit", async e => {
    e.preventDefault();
    const err = $("#host-err"); err.textContent = "";
    if (notReady(err)) return;
    if ($("#host-hp").value) { closeDlg($("#dlg-host")); return; }
    const v = k => $(`#host-${k}`).value.trim();
    const missing = [["club", "your club"], ["venue", "venue"], ["city", "city"], ["dates", "preferred dates"]].filter(([k]) => !v(k)).map(([, l]) => l);
    if (missing.length) { err.textContent = "Add " + missing.join(", ") + "."; return; }
    const contact = readContact("host", err); if (!contact) return;
    const btn = $("#host-save"); btn.disabled = true; btn.textContent = "Sending…";
    try {
      const boards = parseInt(v("boards"), 10);
      const { error } = await sb.from("host_requests").insert({
        slot: Number(v("slot")) || null, club_id: v("club"), venue: v("venue"), city: v("city"), preferred_dates: v("dates"),
        boards: Number.isFinite(boards) ? boards : null, notes: v("notes") || null,
        contact_name: contact.name, contact_email: contact.email, contact_phone: contact.phone
      });
      if (error) throw error;
      closeDlg($("#dlg-host"));
      toast("Thanks! AZCL will be in touch about hosting.");
    } catch (x) { err.textContent = "Couldn't send: " + friendly(x); }
    finally { btn.disabled = false; btn.textContent = "Send request"; }
  });

  /* ---------- Event form ---------- */
  function openEventForm() {
    $("#event-form").reset(); $("#ev-err").textContent = "";
    if (S.clubFilter) { $("#ev-club").value = S.clubFilter; const c = clubById(S.clubFilter); if (c) $("#ev-location").value = c.city + ", AZ"; }
    openDlg("dlg-event");
  }
  $("#ev-club").addEventListener("change", e => {
    const c = clubById(e.target.value), loc = $("#ev-location");
    if (c && !loc.value) loc.value = c.city + ", AZ";
  });
  $("#event-form").addEventListener("submit", async e => {
    e.preventDefault();
    const err = $("#ev-err"); err.textContent = "";
    if (notReady(err)) return;
    if ($("#ev-hp").value) { closeDlg($("#dlg-event")); return; }
    const v = k => $(`#ev-${k}`).value.trim();
    const missing = [["club", "hosting club"], ["name", "event name"], ["date", "date"], ["location", "location"], ["scoreholio", "Scoreholio link"]].filter(([k]) => !v(k)).map(([, l]) => l);
    if (missing.length) { err.textContent = "Add the " + missing.join(", ") + "."; return; }
    const sh = normUrl(v("scoreholio"));
    if (!sh) { err.textContent = "The Scoreholio link isn't a valid web address."; return; }
    const contact = readContact("ev", err); if (!contact) return;
    const btn = $("#ev-save"); btn.disabled = true; btn.textContent = "Submitting…";
    try {
      const file = $("#ev-flyer").files[0];
      const flyer_path = file ? await upload("events", file, true) : null;
      const id = uuid();
      const { error } = await sb.from("events").insert({
        id, status: "pending", club_id: v("club"), title: v("name"), event_date: v("date"), start_time: v("time") || null,
        format: v("format") || null, location: v("location"), scoreholio: sh, details: v("details") || null,
        flyer_path, flyer_type: file ? file.type : null
      });
      if (error) throw error;
      await saveContact("event", id, contact);
      closeDlg($("#dlg-event"));
      toast("Thanks! Your event will appear once AZCL approves it.");
    } catch (x) { err.textContent = "Couldn't submit: " + friendly(x); }
    finally { btn.disabled = false; btn.textContent = "Submit event"; }
  });

  /* ---------- Add to calendar and Share ---------- */
  const SITE = "https://azcornholeleague.com/";
  const eventUrl = e => `${SITE}#event-${e.id}`;
  const pad = n => String(n).padStart(2, "0");
  const utcStamp = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
  function eventTimes(e) {
    // Events are in Arizona time (UTC-7 all year). Without a start time, use an all-day entry.
    if (e.start_time) {
      const start = new Date(`${e.event_date}T${e.start_time.slice(0, 5)}:00-07:00`);
      return { allDay: false, start, end: new Date(start.getTime() + 4 * 36e5) };
    }
    const d = e.event_date.replace(/-/g, ""), next = new Date(`${e.event_date}T12:00:00Z`); next.setUTCDate(next.getUTCDate() + 1);
    return { allDay: true, startDate: d, endDate: next.toISOString().slice(0, 10).replace(/-/g, "") };
  }
  function eventText(e) {
    const club = clubById(e.club_id);
    return [club ? `Hosted by ${club.name}` : "", e.format ? `Format: ${e.format}` : "", e.entry_fee ? `Entry: ${e.entry_fee}` : "", e.scoreholio ? `Register: ${e.scoreholio}` : "", `More: ${eventUrl(e)}`, e.details ? "\n" + e.details : ""].filter(Boolean).join("\n");
  }
  function googleCalUrl(e) {
    const t = eventTimes(e);
    const dates = t.allDay ? `${t.startDate}/${t.endDate}` : `${utcStamp(t.start)}/${utcStamp(t.end)}`;
    const q = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates, details: eventText(e).slice(0, 1500), location: e.location || "", ctz: "America/Phoenix" });
    return "https://calendar.google.com/calendar/render?" + q.toString();
  }
  function icsFile(e) {
    const t = eventTimes(e);
    const escI = v => String(v || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Arizona Cornhole League//azcornholeleague.com//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
      `UID:${e.id}@azcornholeleague.com`, `DTSTAMP:${utcStamp(new Date())}`,
      t.allDay ? `DTSTART;VALUE=DATE:${t.startDate}` : `DTSTART:${utcStamp(t.start)}`,
      t.allDay ? `DTEND;VALUE=DATE:${t.endDate}` : `DTEND:${utcStamp(t.end)}`,
      `SUMMARY:${escI(e.title)}`, `LOCATION:${escI(e.location)}`, `DESCRIPTION:${escI(eventText(e))}`, `URL:${eventUrl(e)}`,
      "END:VEVENT", "END:VCALENDAR"];
    const fold = l => { const out = []; while (l.length > 74) { out.push(l.slice(0, 74)); l = " " + l.slice(74); } out.push(l); return out.join("\r\n"); };
    return new Blob([lines.map(fold).join("\r\n")], { type: "text/calendar;charset=utf-8" });
  }
  function openSheet(title, sub, html) {
    $("#sheet-title").textContent = title; $("#sheet-sub").textContent = sub; $("#sheet-body").innerHTML = html; openDlg("dlg-sheet");
  }
  function showCalendar(e) {
    const t = eventTimes(e);
    const when = `${window.AZCL.fmtDate(e.event_date)}${t.allDay ? "" : " · " + fmtTime(e.start_time)}`;
    openSheet("Add to calendar", `${e.title} · ${when}`, `
      <a class="sheet-opt" href="${esc(googleCalUrl(e))}" target="_blank" rel="noopener"><b>Google Calendar</b><span>Opens Google Calendar with the event filled in</span></a>
      <button type="button" class="sheet-opt" data-ics="${esc(e.id)}"><b>Apple Calendar or Outlook</b><span>Downloads a calendar file your phone or computer opens</span></button>
      ${t.allDay ? "" : `<p class="via" style="margin:0">Added for 4 hours starting at ${fmtTime(e.start_time)}. Adjust it in your calendar if needed.</p>`}`);
  }
  async function showShare(e) {
    const url = eventUrl(e), text = `${e.title} · ${window.AZCL.fmtDate(e.event_date)}${e.start_time ? " " + fmtTime(e.start_time) : ""} · ${e.location}`;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ title: e.title, text, url }); return; } catch (x) { if (x && x.name === "AbortError") return; }
    }
    openSheet("Share this event", e.title, `
      <div class="sheet-copy"><input id="share-url" value="${esc(url)}" readonly aria-label="Event link"><button type="button" class="btn btn-primary btn-sm" id="share-copy">Copy link</button></div>
      <a class="sheet-opt" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener"><b>Facebook</b><span>Post it to your timeline or a group</span></a>
      <a class="sheet-opt" href="sms:?&body=${encodeURIComponent(text + " " + url)}"><b>Text message</b><span>Send it from your phone</span></a>
      <a class="sheet-opt" href="mailto:?subject=${encodeURIComponent(e.title)}&body=${encodeURIComponent(text + "\n\n" + url)}"><b>Email</b><span>Opens your email app</span></a>`);
    $("#share-copy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(url); toast("Link copied."); }
      catch { const i = $("#share-url"); i.focus(); i.select(); toast("Press Copy to copy the link."); }
    });
  }
  // Count clicks out to Scoreholio (registrations and brackets) for the Traffic tab
  document.addEventListener("click", e => {
    const a = e.target.closest('a[href*="scoreholio.com"]');
    if (a) window.AZCL.track("action", "scoreholio", (a.closest("[id^='event-']") || {}).id || null);
  }, true);
  document.addEventListener("click", e => {
    const c = e.target.closest("[data-cal]"), sh = e.target.closest("[data-share]"), ics = e.target.closest("[data-ics]");
    if (c) window.AZCL.track("action", "calendar", c.dataset.cal);
    if (sh) window.AZCL.track("action", "share", sh.dataset.share);
    if (!c && !sh && !ics) return;
    const id = (c || sh || ics).dataset.cal || (c || sh || ics).dataset.share || (c || sh || ics).dataset.ics;
    const ev = S.events.find(x => x.id === id); if (!ev) return;
    if (c) showCalendar(ev);
    else if (sh) showShare(ev);
    else {
      const a = document.createElement("a"); a.href = URL.createObjectURL(icsFile(ev));
      a.download = (ev.title || "event").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) + ".ics";
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      closeDlg($("#dlg-sheet"));
    }
  });

  /* ---------- AZCL socials and contact form ---------- */
  const AZCL_SOCIALS = { facebook: "https://www.facebook.com/ArizonaCornholeLeague", instagram: "https://www.instagram.com/arizonacornholeleague/", name: "Arizona Cornhole League" };
  document.querySelectorAll("[data-azcl-socials]").forEach(el => (el.innerHTML = socialIcons(AZCL_SOCIALS)));
  const ORG_LABELS = { "Add my club to the directory": "Club name", "Become a sponsor": "Business name", "Hire a director": "Event or organization", "Find a league": "", "Other": "Club or business" };
  $("#ct-topic").addEventListener("change", e => {
    const l = ORG_LABELS[e.target.value]; $("#ct-org-wrap").hidden = l === ""; if (l) $("#ct-org-label").textContent = l;
  });
  $("#contact-form").addEventListener("submit", async e => {
    e.preventDefault();
    const err = $("#ct-err"), btn = $("#ct-send"); err.textContent = ""; $("#ct-done").hidden = true;
    if ($("#ct-hp").value) return;
    const v = k => $("#ct-" + k).value.trim();
    if (!v("topic")) { err.textContent = "Choose a topic."; return; }
    if (!v("name") || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email"))) { err.textContent = "Add your name and a valid email so we can reply."; return; }
    if (!v("message")) { err.textContent = "Add a message."; return; }
    if (!sb) { err.textContent = `The form isn't available right now. Email arizonacornholeleague@gmail.com instead.`; return; }
    btn.disabled = true; btn.textContent = "Sending…";
    try {
      const { error } = await sb.from("contact_messages").insert({ topic: v("topic"), name: v("name"), email: v("email"), phone: v("phone") || null, city: v("city") || null, organization: $("#ct-org-wrap").hidden ? null : (v("org") || null), message: v("message") });
      if (error) throw error;
      $("#contact-form").reset(); $("#ct-org-wrap").hidden = false; $("#ct-done").hidden = false;
      toast("Message sent. Thank you!");
      window.AZCL.track("action", "contact", v("topic") || null);
    } catch (x) { err.textContent = "Couldn't send. Please email arizonacornholeleague@gmail.com instead."; }
    finally { btn.disabled = false; btn.textContent = "Send message"; }
  });

  /* ---------- Get the app (installable web app) ---------- */
  (() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    const btns = () => document.querySelectorAll("[data-get-app]");
    if (standalone) { btns().forEach(b => b.remove()); return; }
    btns().forEach(b => (b.hidden = false));
    const ua = navigator.userAgent;
    const platform = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "ios" : /Android/i.test(ua) ? "android" : "desktop";
    let deferred = null;
    addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("#app-install").hidden = false; });
    addEventListener("appinstalled", () => {
      window.AZCL.track("action", "install", null); btns().forEach(b => b.remove()); closeDlg($("#dlg-app")); toast("AZCL is installed. Look for it on your home screen."); });
    function showSteps(all) {
      document.querySelectorAll("#dlg-app [data-platform]").forEach(sec => (sec.hidden = !all && sec.dataset.platform !== platform));
      const more = $("#app-more"); if (more) more.hidden = all;
    }
    const steps = $("#dlg-app .app-steps");
    steps.querySelector(".form-foot").insertAdjacentHTML("beforebegin", `<button type="button" class="linkbtn" id="app-more" style="justify-self:start">Show steps for other devices</button>`);
    $("#app-more").addEventListener("click", () => showSteps(true));
    document.addEventListener("click", e => {
      if (!e.target.closest("[data-get-app]")) return;
      showSteps(false); openDlg("dlg-app");
    });
    $("#app-install").addEventListener("click", async () => {
      if (!deferred) return;
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null; $("#app-install").hidden = true;
      if (outcome === "accepted") closeDlg($("#dlg-app"));
    });
  })();

  route(); render(); load(); startCountdowns();
})();
