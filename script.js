const root = new URL("./", document.baseURI);
const zone = "America/New_York";
const $ = (selector) => document.querySelector(selector);
function el(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}
function link(url, label) {
  const safe = OnPurposeEvents.safeURL(url);
  if (!safe) return document.createTextNode("");
  return Object.assign(el("a", label), { href: safe, target: "_blank", rel: "noopener" });
}
async function getFeed(name) {
  const res = await fetch(new URL("data/" + name + ".json", root), {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw Error(name);
  return res.json();
}
async function study() {
  const s = OnPurposeStudies.activeStudy(await getFeed("studies"));
  const target = $("#study");
  target.replaceChildren();
  if (s)
    target.append(
      el("h3", s.title),
      el("p", s.description),
      link(s.material_url, "Read the study guide ↗"),
    );
}
function displayDate(e) {
  const allDay = !!e.start.date;
  const opts = { timeZone: allDay ? "UTC" : zone };
  const start = new Date(e.start.date || e.start.dateTime);
  const end = new Date(+new Date(e.end.date || e.end.dateTime) - (allDay ? 86400000 : 0));

  const clock = new Intl.DateTimeFormat("en-US", {
    ...opts,
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
  const time = el("time");
  const weekday = new Intl.DateTimeFormat("en-US", { ...opts, weekday: "short" });
  const year = new Intl.DateTimeFormat("en-US", { ...opts, year: "numeric" });
  const dates = new Intl.DateTimeFormat("en-US", { ...opts, month: "short", day: "numeric" });
  const label =
    year.format(start) === year.format(end)
      ? dates.formatRange(start, end)
      : dates.format(start) + " – " + dates.format(end);
  time.append(
    el("strong", weekday.formatRange(start, end) + " · " + year.formatRange(start, end)),
    label,
  );
  time.dateTime = e.start.date || e.start.dateTime;
  if (!allDay) time.append(el("sub", clock.formatRange(start, end)));
  return time;
}
let nextDescription = 0;
const sizes = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const toggle = target.nextElementSibling;
    const limit = 3 * parseFloat(getComputedStyle(target).lineHeight);
    const long = target.scrollHeight > limit + 1;
    toggle.hidden = !long;
    target.classList.toggle("short", long && toggle.getAttribute("aria-expanded") === "false");
  }
});
function eventSchema(event, description, link) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.summary,
    startDate: event.start.dateTime || event.start.date,
    endDate: event.end.dateTime || event.end.date,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    description: description || event.summary,
    url: link || event.htmlLink,
    organizer: {
      "@type": "Organization",
      name: "On Purpose Young Adults",
      url: "https://onpurposeya.com",
    },
  };
  if (event.location) {
    const place = OnPurposeEvents.locationDetails(event.location);
    schema.location = { "@type": "Place", name: place.label, address: place.address };
  }
  return schema;
}
function eventRow(e, schemas) {
  const row = el("div"),
    info = el("div");
  row.className = "event";
  info.append(el("b", e.summary));
  if (e.location) info.append(el("address", e.location));
  const body = new DOMParser().parseFromString(
    (e.description || "").replace(/<\/?(?:p|div|br|li)\b[^>]*>/gi, "\n"),
    "text/html",
  ).body;
  const urls = new Set();
  for (const a of body.querySelectorAll("a[href]")) {
    const href = OnPurposeEvents.safeURL(a.getAttribute("href"));
    if (href) urls.add(href);
  }
  const plain = body.textContent
    .replace(/https?:\/\/[^\s<>]+/gi, (value) => {
      const url = OnPurposeEvents.safeURL(value.replace(/[.,;!]$/, ""));
      if (url) urls.add(url);
      return "";
    })
    .replace(/\s+/g, " ")
    .trim();
  if (plain) {
    const description = el("p", plain),
      toggle = el("button", "Read more");
    description.id = "description-" + ++nextDescription;
    toggle.className = "more";
    toggle.hidden = true;
    toggle.setAttribute("aria-controls", description.id);
    toggle.setAttribute("aria-expanded", "false");
    toggle.onclick = () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "Read less" : "Read more";
      description.classList.toggle("short", !open);
    };
    info.append(description, toggle);
  }
  const registration = [...urls].find(OnPurposeEvents.isRegistrationURL);
  const destination = registration || [...urls][0] || e.htmlLink;
  if (destination) info.append(link(destination, registration ? "RSVP ↗" : "More info ↗"));
  row.append(displayDate(e), info);
  schemas.push(eventSchema(e, plain, destination));
  return row;
}
async function calendar() {
  const { items } = await getFeed("events");
  if (!Array.isArray(items)) throw Error("events");
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(new Date());
  const schemas = [];
  const rows = items
    .filter(
      (e) =>
        e.status !== "cancelled" &&
        e.start &&
        e.end &&
        (e.end.date ? e.end.date > today : Date.parse(e.end.dateTime) > Date.now()),
    )
    .sort(
      (a, b) =>
        Date.parse(a.start.date || a.start.dateTime) - Date.parse(b.start.date || b.start.dateTime),
    )
    .flatMap((e) => {
      try {
        return [eventRow(e, schemas)];
      } catch {
        return [];
      }
    });
  const metadata = $("#event-schema") || el("script");
  metadata.type = "application/ld+json";
  metadata.id = "event-schema";
  metadata.textContent = JSON.stringify(schemas);
  document.head.append(metadata);
  sizes.disconnect();
  $("#schedule").replaceChildren(
    ...(rows.length ? rows : [el("p", "No upcoming events are listed right now.")]),
  );
  document.querySelectorAll(".event p").forEach((node) => sizes.observe(node));
}
// Tags affect only the two header prints. Keep the full feed in the gallery.
function headerPhotos(posts) {
  const skip = /(?:^|[^\p{L}\p{M}\p{N}_])#(?:flyer|announcement|noheader)(?![\p{L}\p{M}\p{N}_])/iu;
  return posts.filter((post) => !skip.test(post.caption)).slice(0, 2);
}
let current = 0;
async function instagram() {
  const { data } = await getFeed("instagram");
  const posts = [];
  for (const p of data) {
    try {
      const url = new URL(p.permalink),
        src = new URL(p.thumbnail_url?.startsWith("images/") ? p.thumbnail_url : p.media_url, root);
      if (
        !["www.instagram.com", "instagram.com"].includes(url.hostname) ||
        url.protocol !== "https:" ||
        src.origin !== root.origin ||
        !src.pathname.startsWith("/images/instagram/")
      )
        continue;
      posts.push({
        url: url.href,
        src: src.href,
        caption: (p.caption || "").trim(),
        date: new Date((p.timestamp || "").replace(/([+-]\d\d)(\d\d)$/, "$1:$2")),
      });
    } catch {
      continue;
    }
  }
  if (!posts.length) throw Error("instagram");
  posts.sort((a, b) => b.date - a.date);
  const grid = $("#posts"),
    feature = el("div"),
    controls = $(".albumtools");
  feature.className = "feature";
  function photo(p) {
    const image = new Image();
    image.alt = p.caption.split("\n")[0] || "Instagram photo";
    image.src = p.src;
    return image;
  }
  function show(i) {
    current = (i + posts.length) % posts.length;
    const p = posts[current],
      copy = el("div"),
      a = link(p.url);
    a.append(photo(p));
    if (!isNaN(p.date))
      copy.append(el("time", p.date.toLocaleDateString("en-US", { timeZone: zone, dateStyle: "long" })));
    copy.append(el("p", p.caption), link(p.url, "Open on Instagram ↗"));
    feature.replaceChildren(a, copy);
    controls.querySelector(".position").textContent = current + 1 + " of " + posts.length;
  }
  const covers = headerPhotos(posts).map((p) => {
    const a = link(p.url),
      img = photo(p);
    img.onerror = () => a.remove();
    a.append(img);
    return a;
  });
  $(".prints").replaceChildren(...covers);
  grid.replaceChildren(feature);
  controls.hidden = posts.length < 2;
  controls
    .querySelectorAll("button")
    .forEach((b, i) => (b.onclick = () => show(current + (i ? 1 : -1))));
  show(current);
}
function refresh() {
  calendar().catch(() => {
    if (!$("#schedule .event"))
      $("#schedule").textContent = "View upcoming dates in Google Calendar above.";
  });
  study().catch(() => {});
  instagram().catch(() => {
    if (!$("#posts a")) $("#posts").textContent = "Visit @onpurpose.ya above to see our latest photos.";
  });
}
refresh();
setInterval(refresh, 3600000);
