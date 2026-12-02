/* kibbokid — renders releases, videos, quotes and the player from /data/*.js */
(() => {
  const CFG = window.KIBBO_CONFIG || {};
  const RELEASES = window.KIBBO_DISCOGRAPHY || [];
  const VIDEOS = window.KIBBO_VIDEOS || [];
  const QUOTES = window.KIBBO_QUOTES || [];
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const year = (d) => (d ? d.slice(0, 4) : "");
  const LOGO = "assets/img/logo-white.png";

  // Catalogue numbers: oldest release = KK-001
  const ordered = [...RELEASES].sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
  const cat = (r) => "KK-" + String(ordered.indexOf(r) + 1).padStart(3, "0");
  const youtubeUrl = CFG.youtubeChannelUrl || (CFG.youtubeChannelId ? `https://www.youtube.com/channel/${CFG.youtubeChannelId}` : "");

  /* ---------- Shared links from config ---------- */
  const links = { bandcamp: CFG.bandcampUrl, youtube: youtubeUrl, email: CFG.contactEmail && `mailto:${CFG.contactEmail}` };
  $$("[data-link]").forEach((a) => {
    const url = links[a.dataset.link];
    url ? (a.href = url) : a.remove();
  });
  $$("[data-socials]").forEach((nav) => {
    (CFG.socials || []).filter((s) => s.url).forEach((s) => {
      nav.insertAdjacentHTML("beforeend", `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`);
    });
  });
  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ---------- Header + reveal ---------- */
  const header = $(".site-header");
  const onScroll = () => header?.classList.toggle("solid", scrollY > 40);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* ---------- VHS counter ---------- */
  const clock = $("[data-counter]");
  if (clock) {
    const t0 = performance.now();
    const tick = () => {
      const s = Math.floor((performance.now() - t0) / 1000);
      clock.textContent = [s / 3600, (s / 60) % 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, "0")).join(":");
    };
    tick(); setInterval(tick, 1000);
  }

  /* ---------- Templates ---------- */
  const art = (src, alt) => src
    ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy">`
    : `<div class="nocover"><img src="${LOGO}" alt=""></div>`;

  const releaseCard = (r, i) => `
    <button class="card reveal" type="button" data-release="${RELEASES.indexOf(r)}">
      <div class="card__art tinted">${art(r.cover, `${r.title} cover art`)}
        <div class="card__play"><span>▶ Listen</span></div></div>
      <div class="card__meta"><span class="cat">${cat(r)}</span><span>${esc(year(r.date) || (r.type === "track" ? "Single" : "Release"))}</span></div>
      <div class="card__title">${esc(r.title)}</div>
    </button>`;

  const thumb = (id) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;
  const videoCard = (v) => `
    <button class="card card--video reveal" type="button" data-video="${esc(v.id)}">
      <div class="card__art tinted">${art(thumb(v.id), v.title)}
        <div class="card__play"><span>▶ Play</span></div></div>
      <div class="card__meta"><span class="cat">Broadcast</span><span>${esc(year(v.date))}</span></div>
      <div class="card__title">${esc(v.title)}</div>
    </button>`;

  const bcEmbed = (r) => r.id
    ? `<iframe class="bc-embed" title="${esc(r.title)} — Bandcamp player" loading="lazy"
         src="https://bandcamp.com/EmbeddedPlayer/${r.type === "track" ? "track" : "album"}=${encodeURIComponent(r.id)}/size=large/bgcol=121410/linkcol=cf3a2c/tracklist=false/artwork=none/transparent=true/"
         seamless></iframe>`
    : "";

  const tracklist = (r) => r.tracks?.length
    ? `<ol class="tracklist">${r.tracks.map((t) => `<li><span>${esc(t.title)}</span><span>${esc(t.duration || "")}</span></li>`).join("")}</ol>`
    : "";

  const emptyState = (msg, href, label) => `<div class="empty">${msg}${href ? `<br><a class="btn" href="${esc(href)}" target="_blank" rel="noopener">${label} ↗</a>` : ""}</div>`;

  /* ---------- Player dialog ---------- */
  const dlg = $("#player");
  const openPlayer = (label, html) => {
    if (!dlg) return;
    $(".player__label", dlg).textContent = label;
    $(".player__body", dlg).innerHTML = html;
    dlg.showModal();
  };
  dlg?.addEventListener("close", () => ($(".player__body", dlg).innerHTML = "")); // stops audio/video
  dlg?.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  $(".player__close", dlg || document)?.addEventListener("click", () => dlg.close());

  const openRelease = (r) => openPlayer(`${cat(r)} · Now playing`, `
    <div class="release">
      <div class="tinted" style="aspect-ratio:1">${art(r.cover, `${r.title} cover art`)}</div>
      <div>
        <p class="meta">${esc([cat(r), r.type === "track" ? "Single" : "Album", year(r.date)].filter(Boolean).join(" · "))}</p>
        <h3>${esc(r.title)}</h3>
        ${tracklist(r)}
        <div class="btn-row"><a class="btn btn--red" href="${esc(r.url)}" target="_blank" rel="noopener">${r.id ? "Buy" : "Listen &amp; buy"} on Bandcamp ↗</a></div>
      </div>
    </div>
    ${r.id ? `<div style="margin-top:1.5rem">${bcEmbed(r)}</div>` : ""}`);

  const openVideo = (id) => {
    const v = VIDEOS.find((x) => x.id === id) || { id, title: "" };
    openPlayer("Broadcast · Now showing", `
      <iframe class="yt-embed" title="${esc(v.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen
        src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&modestbranding=1"></iframe>
      <h3 style="margin-top:1.25rem;font-size:1.6rem">${esc(v.title)}</h3>`);
  };

  document.addEventListener("click", (e) => {
    const r = e.target.closest("[data-release]");
    if (r) return openRelease(RELEASES[+r.dataset.release]);
    const v = e.target.closest("[data-video]");
    if (v) openVideo(v.dataset.video);
  });

  /* ---------- Page sections ---------- */
  const disco = $("#discography");
  if (disco) disco.innerHTML = RELEASES.length
    ? `<div class="grid">${RELEASES.map(releaseCard).join("")}</div>`
    : emptyState("The archive is still being recovered.", CFG.bandcampUrl, "Listen on Bandcamp");

  const vids = $("#videos");
  if (vids) vids.innerHTML = VIDEOS.length
    ? `<div class="grid">${VIDEOS.map(videoCard).join("")}</div>`
    : emptyState("No broadcasts on file yet.", youtubeUrl, "Watch on YouTube");

  const latest = $("#latest-release");
  if (latest) {
    const r = RELEASES[0];
    latest.innerHTML = r ? `
      <div class="feature">
        <button class="card" type="button" data-release="0" aria-label="Play ${esc(r.title)}">
          <div class="card__art tinted">${art(r.cover, `${r.title} cover art`)}<div class="card__play"><span>▶ Listen</span></div></div>
        </button>
        <div>
          <p class="eyebrow"><b>${cat(r)}</b> ${esc(year(r.date) || "Out now")}</p>
          <h3>${esc(r.title)}</h3>
          ${tracklist(r)}
          <div class="btn-row">
            <button class="btn btn--red" type="button" data-release="0">▶ Listen</button>
            <a class="btn" href="${esc(r.url)}" target="_blank" rel="noopener">Buy on Bandcamp ↗</a>
          </div>
        </div>
      </div>` : emptyState("Nothing released yet.", CFG.bandcampUrl, "Bandcamp");
  }

  const latestVid = $("#latest-video");
  if (latestVid) {
    const v = VIDEOS[0];
    if (v) latestVid.innerHTML = `
      <div class="feature">
        <div>
          <p class="eyebrow"><b>Latest broadcast</b> ${esc(year(v.date))}</p>
          <h3>${esc(v.title)}</h3>
          <div class="btn-row"><button class="btn btn--red" type="button" data-video="${esc(v.id)}">▶ Play</button>
          <a class="btn" href="videos.html">All videos</a></div>
        </div>
        ${videoCard(v)}
      </div>`;
    else latestVid.closest("section")?.remove();
  }

  const quotes = $("#quotes");
  if (quotes) {
    if (!QUOTES.length) quotes.closest("section")?.remove();
    else {
      const n = (i) => `${String(i + 1).padStart(2, "0")}/${String(QUOTES.length).padStart(2, "0")}`;
      const cite = (q) => (q.source ? `<cite>${esc(q.source)}</cite>` : "");
      quotes.innerHTML = QUOTES.slice(0, 3).map((q, i) => `
        <li class="quote reveal"><span class="quote__n">${n(i)}</span>
          <div><blockquote>${esc(q.text)}</blockquote>${cite(q)}</div></li>`).join("");
      const rest = QUOTES.slice(3);
      if (rest.length) quotes.insertAdjacentHTML("afterend", `<ul class="press">${rest.map((q, i) => `
        <li class="reveal"><span class="quote__n">${n(i + 3)}</span><blockquote>${esc(q.text)}</blockquote>${cite(q)}</li>`).join("")}</ul>`);
    }
  }

  /* ---------- Reveal on scroll (after rendering) ---------- */
  const io = "IntersectionObserver" in window && new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
  }, { rootMargin: "0px 0px -8% 0px" });
  $$(".reveal").forEach((el) => (io ? io.observe(el) : el.classList.add("in")));
})();
