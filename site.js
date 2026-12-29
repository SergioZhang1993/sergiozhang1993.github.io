(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const html = document.documentElement;
  const nav = $("#site-nav");
  const menu = $("#menu");
  const theme = $("#theme");
  const systemTheme = matchMedia("(prefers-color-scheme: dark)");
  const normalize = text => text.toLowerCase().replace(/[-–—·.,:()\s]+/g, " ").trim();
  const matches = (str, query) => normalize(query).split(" ").every(word => str.includes(word));

  // Keep the visitor's choice, or follow the operating system.
  function applyTheme(mode) {
    html.dataset.theme = mode || (systemTheme.matches ? "dark" : "light");
    const next = html.dataset.theme === "dark" ? "light" : "dark";
    theme.title = "Switch to " + next + " mode";
    theme.setAttribute("aria-label", theme.title);
  }
  function followSystem() {
    let saved;
    try { saved = localStorage.getItem("color-mode"); } catch {}
    applyTheme(saved);
  }
  followSystem();
  systemTheme.addEventListener("change", followSystem);
  theme.addEventListener("click", () => {
    applyTheme(html.dataset.theme === "dark" ? "light" : "dark");
    try { localStorage.setItem("color-mode", html.dataset.theme); } catch {}
  });

  function toggleNav(open) {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", String(open));
  }
  menu.addEventListener("click", () => toggleNav(!nav.classList.contains("open")));
  document.addEventListener("click", event => {
    if (!menu.contains(event.target)) toggleNav(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && nav.classList.contains("open")) {
      toggleNav(false);
      menu.focus();
    }
  });
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $("kbd").textContent = "⌘ K";
  $(".tools").hidden = false;
  html.classList.add("enhanced");

  // Use the paper links on the research page to index each paper by topic.
  const filter = $("#filter");
  async function readPage(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(path);
    return new DOMParser().parseFromString(await response.text(), "text/html");
  }
  async function indexTopics() {
    const byLink = new Map(papers.map(entry => [entry.href, entry]));
    const research = $(".direction") ? document : await readPage("research.html");
    for (const section of $$(".direction", research)) {
      const topic = $("h2", section).textContent;
      for (const link of $$(".topic-papers a", section)) {
        const entry = byLink.get(link.getAttribute("href"));
        if (entry) entry.keywords += " " + normalize(topic);
      }
    }
  }
  const paperData = doc => $$(".paper", doc).map(paper => ({
    paper,
    title: $("h3", paper).textContent,
    note: $(".journal", paper).textContent,
    keywords: normalize(paper.textContent),
    href: "publications.html#" + paper.id
  }));
  let papers = filter ? paperData(document) : [];
  function filterPapers() {
    let count = 0;
    for (const entry of papers) {
      entry.paper.hidden = !matches(entry.keywords, filter.value);
      if (!entry.paper.hidden) count++;
    }
    for (const group of $$(".year")) group.hidden = !$(".paper:not([hidden])", group);
    $("#count").textContent = count + " of " + papers.length;
    $("#no-papers").hidden = !!count;
  }
  if (filter) {
    $(".filter").hidden = false;
    filter.value = new URLSearchParams(location.search).get("q") || "";
    filter.addEventListener("input", filterPapers);
    filterPapers();
    for (const pre of $$(".paper pre")) {
      const button = document.createElement("button");
      button.className = "copy";
      button.type = "button";
      button.textContent = "Copy";
      button.addEventListener("click", async () => {
        const code = $("code", pre);
        try {
          await navigator.clipboard.writeText(code.textContent);
          button.textContent = "Copied";
        } catch {
          const range = document.createRange();
          range.selectNodeContents(code);
          window.getSelection().removeAllRanges();
          window.getSelection().addRange(range);
          button.textContent = "Selected";
        }
        setTimeout(() => { button.textContent = "Copy"; }, 1800);
      });
      pre.append(button);
    }
  }

  const search = $("#search-dialog");
  const query = $("#query");
  const results = $("#results");
  const pages = [
    ["About", "index.html", "Jianhao Sergio Zhang 张健豪 Westlake University group contact email news"],
    ["Research", "research.html", "condensed matter theory quantum information"],
    ["Publications", "publications.html", "papers preprints arXiv Google Scholar"],
    ["Portfolio", "portfolio.html", "table tennis hiking photos"],
    ["Curriculum vitae", "cv.html", "CV PDF appointments education Tsinghua CUHK Penn State Boulder"],
    ["Mixed-state phases", "research.html#mixed-states", "open systems strong to weak symmetry breaking fidelity hydrodynamics average symmetries SPT holography"],
    ["Quantum error correction", "research.html#error-correction", "codes CSS LDPC noise decoding memory higher form toric code quantum double qudits"],
    ["Crystalline topology", "research.html#crystalline-phases", "topological phases interacting fermions superconductors insulators Majorana modes"],
    ["Subsystem symmetries and fractonic phases", "research.html#subsystem-symmetries", "symmetry higher order topology corner hinge"],
    ["Measurements and quantum catalysts", "research.html#measurements", "catalysis cluster states boundary phase transitions entanglement circuits"],
    ["High-temperature superconductivity in cuprates", "research.html#cuprates", "high Tc doped Mott insulator ARPES pseudogap Bi2212 spin excitations pair density wave t J model"]
  ].map(([title, href, tags]) => ({title, href, keywords: normalize(title + " " + tags)}));

  function showResults() {
    const term = query.value.trim();
    const entries = term ? [...pages, ...papers].filter(e => matches(e.keywords, term)) : pages.slice(0, 5);
    if (term && !papers.length) {
      entries.push({title: "Search the publication list", href: "publications.html?q=" + encodeURIComponent(term)});
    }
    results.replaceChildren();
    for (const entry of entries) {
      const a = document.createElement("a");
      a.href = entry.href;
      a.textContent = entry.title;
      if (entry.note) {
        const note = document.createElement("small");
        note.textContent = entry.note;
        a.append(note);
      }
      a.addEventListener("click", () => {
        if (filter && entry.paper) {
          filter.value = "";
          filterPapers();
        }
        search.close();
      });
      results.append(a);
    }
    if (!entries.length) {
      const empty = document.createElement("p");
      empty.textContent = "No results. Try a different name or topic.";
      results.append(empty);
    }
    results.scrollTop = 0;
    $("#search-status").textContent = entries.length + (entries.length === 1 ? " result" : " results");
  }
  async function loadIndex() {
    if (location.protocol === "file:") return;
    try {
      if (!papers.length) papers = paperData(await readPage("publications.html"));
      await indexTopics();
    } catch {
      // Keep direct page links and any available citations usable offline.
    }
    if (filter) filterPapers();
    if (search.open && query.value.trim()) showResults();
  }
  if (filter) loadIndex();
  function openSearch() {
    if ($("dialog[open]")) return;
    toggleNav(false);
    query.value = "";
    showResults();
    search.showModal();
    query.focus();
    if (!papers.length) loadIndex();
  }
  $("#open-search").addEventListener("click", openSearch);
  document.addEventListener("keydown", event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (search.open) search.close();
      else openSearch();
    }
  });
  query.addEventListener("input", showResults);
  search.addEventListener("keydown", event => {
    if (event.key === "Enter" && event.target === query) {
      $("a", results)?.click();
      return;
    }
    if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const choices = [query, ...$$("a", results)];
    const pos = choices.indexOf(document.activeElement);
    const delta = event.key === "ArrowUp" ? -1 : 1;
    choices[(pos + delta + choices.length) % choices.length].focus();
  });
  $("[data-close]", search).addEventListener("click", () => search.close());
  search.addEventListener("click", event => { if (event.target === search) search.close(); });

  // Images remain ordinary links when JavaScript is disabled.
  const zoom = $$(".zoom");
  if (zoom.length) {
    const viewer = document.createElement("dialog");
    viewer.id = "viewer";
    viewer.setAttribute("aria-label", "Enlarged image");
    const close = $("[data-close]", search).cloneNode(true);
    close.setAttribute("aria-label", "Close image");
    const image = new Image();
    viewer.append(close, image);
    viewer.addEventListener("click", () => viewer.close());
    document.body.append(viewer);
    for (const link of zoom) {
      link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        image.src = link.href;
        image.alt = $("img", link).alt;
        viewer.showModal();
      });
    }
  }
})();
