/* ==========================================================================
   Shared site chrome. Renders the header and footer into every page so the
   navigation lives in exactly one place, and enhances the textbook sidebar.
   To add a page to the menu, add one entry to SITE.nav. Do not hand-write
   header or footer markup in pages.
   ========================================================================== */

const SITE = {
  name: "English Website",
  nav: [
    { label: "Textbook", href: "index.html" },
    { label: "About", href: "about.html" },
    { label: "Our team", href: "teams.html" },
    { label: "Study", href: "study.html" },
    { label: "Settings", href: "settings.html" },
  ],
  footerLinks: [
    { label: "Style guide", href: "styleguide.html" },
    { label: "Add a chapter", href: "upload.html" },
  ],
};

// ?theme=dark or ?theme=light forces a theme, for checking both while building.
const forcedTheme = new URLSearchParams(location.search).get("theme");
if (forcedTheme === "dark" || forcedTheme === "light") {
  document.documentElement.dataset.theme = forcedTheme;
}

function currentFile() {
  const last = location.pathname.split("/").pop();
  return last === "" ? "index.html" : last;
}

function linkList(links, linkClass) {
  return links
    .map(({ label, href }) => {
      const current = href === currentFile() ? ' aria-current="page"' : "";
      const cls = linkClass ? ` class="${linkClass}"` : "";
      return `<li><a${cls} href="${href}"${current}>${label}</a></li>`;
    })
    .join("");
}

function renderHeader(header) {
  header.innerHTML = `
    <div class="container site-header__inner">
      <a class="site-header__brand" href="index.html">${SITE.name}</a>
      <button class="site-header__toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
      <nav class="site-nav" id="site-nav" aria-label="Main">
        <ul class="site-nav__list">${linkList(SITE.nav, "site-nav__link")}</ul>
      </nav>
    </div>`;

  const toggle = header.querySelector(".site-header__toggle");
  const nav = header.querySelector(".site-nav");
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Close" : "Menu";
    nav.toggleAttribute("data-open", open);
  });
}

function renderFooter(footer) {
  footer.innerHTML = `
    <div class="container site-footer__inner">
      <span class="site-footer__name">${SITE.name}</span>
      <ul class="site-footer__list">${linkList(SITE.footerLinks)}</ul>
      <span>&copy; ${new Date().getFullYear()}</span>
    </div>`;
}

document.querySelectorAll("[data-site-header]").forEach(renderHeader);
document.querySelectorAll("[data-site-footer]").forEach(renderFooter);

/* ---- Textbook sidebar (.book-nav) ------------------------------------------
   The sidebar's links are generated into chapter and practice pages by
   tools/textbook and work without JavaScript. This adds a show/hide button,
   quick switches for the reading tools, and remembers between pages which
   units and chapters the reader opened, whether the sidebar is hidden on wide
   screens, and how far it was scrolled. Phones start with it hidden. */

const BOOK_NAV_KEY = "english-website:book-nav";
const wideScreen = matchMedia("(min-width: 52rem)");

function loadBookNav() {
  try {
    return { groups: {}, hidden: false, ...JSON.parse(localStorage.getItem(BOOK_NAV_KEY)) };
  } catch (error) {
    return { groups: {}, hidden: false };
  }
}

function saveBookNav(state) {
  try {
    localStorage.setItem(BOOK_NAV_KEY, JSON.stringify(state));
  } catch (error) {
    // Storage blocked: the sidebar still works, it just won't remember.
  }
}

function enhanceBookNav(nav) {
  const state = loadBookNav();
  const body = nav.querySelector(".book-nav__body");
  const current = nav.querySelector('[aria-current="page"]');

  // Reopen what the reader left open; the current chapter is always open.
  nav.querySelectorAll("details[data-book-nav-group]").forEach((group) => {
    const saved = state.groups[group.dataset.bookNavGroup];
    if (typeof saved === "boolean") group.open = saved;
    if (current && group.contains(current)) group.open = true;
    group.addEventListener("toggle", () => {
      const latest = loadBookNav();
      latest.groups[group.dataset.bookNavGroup] = group.open;
      saveBookNav(latest);
    });
  });

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "button button--small button--secondary book-nav__toggle";
  toggle.setAttribute("aria-controls", body.id);
  nav.querySelector(".book-nav__bar").append(toggle);

  function show(open) {
    nav.toggleAttribute("data-collapsed", !open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Hide chapters" : "Show chapters";
  }

  toggle.addEventListener("click", () => {
    const open = nav.hasAttribute("data-collapsed");
    show(open);
    if (wideScreen.matches) {
      const latest = loadBookNav();
      latest.hidden = !open;
      saveBookNav(latest);
    }
  });

  const fit = () => show(wideScreen.matches && !loadBookNav().hidden);
  wideScreen.addEventListener("change", fit);
  fit();

  addReadingTools(nav);
  nav.setAttribute("data-enhanced", "");

  // Come back to the same scroll position, then make sure the current page shows.
  try {
    nav.scrollTop = Number(sessionStorage.getItem(BOOK_NAV_KEY)) || 0;
    addEventListener("pagehide", () => sessionStorage.setItem(BOOK_NAV_KEY, String(nav.scrollTop)));
  } catch (error) {
    // Storage blocked: start at the top.
  }
  if (current && wideScreen.matches) {
    const top = current.getBoundingClientRect().top - nav.getBoundingClientRect().top;
    if (top < 0 || top > nav.clientHeight - current.offsetHeight) nav.scrollTop += top - nav.clientHeight / 3;
  }
}

// On/off switches for the reading tools, right where they're used. They
// change the same settings as settings.html (through window.A11y, a11y.js).
function addReadingTools(nav) {
  const A11y = window.A11y;
  if (!A11y) return;
  const onChapter = A11y.textbookPage() === "chapter";
  const tools = [
    { name: "ruler", label: "Reading ruler" },
    A11y.speech.supported && { name: "speech", label: "Read-aloud button" },
    onChapter && { name: "notes", label: "Highlights and notes" },
  ].filter(Boolean);

  const box = document.createElement("div");
  box.className = "book-nav__tools";
  box.setAttribute("role", "group");
  box.setAttribute("aria-labelledby", "book-nav-tools-title");
  box.innerHTML = `
    <p class="book-nav__tools-title" id="book-nav-tools-title">Reading tools</p>
    ${tools.map(({ name, label }) => `<label class="checkbox"><input type="checkbox" data-reading-tool="${name}"> ${label}</label>`).join("")}
    <a href="settings.html">All reading settings</a>`;
  nav.append(box);

  const sync = () => {
    const prefs = A11y.get();
    box.querySelectorAll("[data-reading-tool]").forEach((input) => {
      input.checked = prefs[input.dataset.readingTool];
    });
  };
  box.addEventListener("change", (event) => {
    const name = event.target.dataset.readingTool;
    if (name) A11y.set({ [name]: event.target.checked });
  });
  document.addEventListener("a11y:change", sync);
  sync();
}

document.querySelectorAll(".book-nav").forEach(enhanceBookNav);
