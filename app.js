(() => {
  "use strict";
  const BLOG_URL = "https://get2logics.blogspot.com";
  const FEED_URL = BLOG_URL + "/feeds/posts/default";
  const PAGE_SIZE = 5;
  const app = document.getElementById("app");
  const grid = document.getElementById("postGrid");
  const status = document.getElementById("statusMessage");
  const searchInput = document.getElementById("searchInput");
  const categorySelect = document.getElementById("categorySelect");
  const pagination = document.getElementById("pagination");
  const resultCount = document.getElementById("resultCount");
  const postView = document.getElementById("postView");
  const postContent = document.getElementById("postContent");
  const installButton = document.getElementById("installButton");
  let allPosts = [];
  let currentPage = 1;
  let deferredInstallPrompt = null;

  document.getElementById("year").textContent = new Date().getFullYear();
  document.getElementById("backButton").addEventListener("click", () => {
    location.hash = "home";
  });
  searchInput.addEventListener("input", () => { currentPage = 1; renderList(); });
  categorySelect.addEventListener("change", () => { currentPage = 1; renderList(); });

  function plainText(html) {
    const doc = new DOMParser().parseFromString(html || "", "text/html");
    return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  }
  function safeContent(html) {
    const doc = new DOMParser().parseFromString(html || "", "text/html");
    doc.querySelectorAll("script,object,embed,form,button,input,meta,link").forEach(el => el.remove());
    doc.querySelectorAll("*").forEach(el => {
      [...el.attributes].forEach(attr => {
        const name = attr.name.toLowerCase();
        const value = attr.value.trim().toLowerCase();
        if (name.startsWith("on") || ((name === "href" || name === "src") && value.startsWith("javascript:"))) el.removeAttribute(attr.name);
      });
      if (el.tagName === "IFRAME") {
        const src = el.getAttribute("src") || "";
        if (!/^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com|www\.youtube-nocookie\.com|player\.vimeo\.com)\//i.test(src)) el.remove();
        else { el.setAttribute("loading", "lazy"); el.setAttribute("referrerpolicy", "strict-origin-when-cross-origin"); }
      }
    });
    return doc.body.innerHTML;
  }
  function entryToPost(entry) {
    const links = entry.link || [];
    const alternate = links.find(link => link.rel === "alternate" && link.href);
    const labels = (entry.category || []).map(item => item.term).filter(Boolean);
    return {
      id: entry.id?.$t || alternate?.href || entry.title?.$t,
      title: entry.title?.$t || "Untitled article",
      url: alternate?.href || "#",
      published: entry.published?.$t || entry.updated?.$t || "",
      updated: entry.updated?.$t || "",
      labels,
      content: entry.content?.$t || entry.summary?.$t || "",
      author: entry.author?.[0]?.name?.$t || "Get2Logics"
    };
  }
  function jsonp(url) {
    return new Promise((resolve, reject) => {
      const callbackName = "get2logicsFeed_" + Math.random().toString(36).slice(2);
      const script = document.createElement("script");
      const timeout = setTimeout(() => finish(new Error("Feed request timed out")), 12000);
      function finish(error, data) {
        clearTimeout(timeout);
        delete window[callbackName];
        script.remove();
        error ? reject(error) : resolve(data);
      }
      window[callbackName] = data => finish(null, data);
      script.onerror = () => finish(new Error("Could not load Blogger feed"));
      script.src = url + (url.includes("?") ? "&" : "?") + "alt=json-in-script&callback=" + callbackName;
      document.head.appendChild(script);
    });
  }
  async function fetchFeedPage(startIndex) {
    const url = FEED_URL + "?alt=json&max-results=" + PAGE_SIZE + "&start-index=" + startIndex;
    try {
      const response = await fetch(url, {mode:"cors", cache:"no-store"});
      if (!response.ok) throw new Error("Blogger returned HTTP " + response.status);
      return await response.json();
    } catch (_) {
      return await jsonp(FEED_URL + "?max-results=" + PAGE_SIZE + "&start-index=" + startIndex);
    }
  }
  async function loadPosts() {
    status.hidden = false;
    status.classList.remove("error");
    status.textContent = "Loading articles…";
    try {
      const first = await fetchFeedPage(1);
      const feed = first.feed || {};
      const total = Number(feed.openSearch$totalResults?.$t || 0);
      let entries = feed.entry || [];
      for (let start = entries.length + 1; start <= total; start += PAGE_SIZE) {
        const page = await fetchFeedPage(start);
        entries = entries.concat(page.feed?.entry || []);
      }
      allPosts = entries.map(entryToPost).sort((a,b) => new Date(b.published) - new Date(a.published));
      populateCategories();
      renderList();
      if (!allPosts.length) status.textContent = "No published articles were found on the Blogger site.";
    } catch (error) {
      console.error("Get2Logics feed error:", error);
      status.classList.add("error");
      status.textContent = "We couldn’t load the articles right now. Please check your connection and try again.";
      const retry = document.createElement("button");
      retry.className = "button";
      retry.textContent = "Try again";
      retry.addEventListener("click", loadPosts);
      status.append(" ", retry);
    }
  }
  function populateCategories() {
    const categories = [...new Set(allPosts.flatMap(post => post.labels))].sort((a,b) => a.localeCompare(b));
    categorySelect.innerHTML = '<option value="">All categories</option>';
    categories.forEach(category => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      categorySelect.appendChild(option);
    });
  }
  function filteredPosts() {
    const query = searchInput.value.trim().toLowerCase();
    const category = categorySelect.value;
    return allPosts.filter(post => {
      const matchesCategory = !category || post.labels.includes(category);
      const haystack = [post.title, post.content, post.labels.join(" ")].join(" ").toLowerCase();
      return matchesCategory && (!query || haystack.includes(query));
    });
  }
  function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(undefined,{day:"numeric",month:"short",year:"numeric"}).format(date);
  }
  function makeCard(post) {
    const card = document.createElement("article");
    card.className = "post-card";
    const category = document.createElement("span");
    category.className = "category";
    category.textContent = post.labels[0] || "Personal development";
    const heading = document.createElement("h3");
    const titleButton = document.createElement("button");
    titleButton.type = "button";
    titleButton.textContent = post.title;
    titleButton.addEventListener("click", () => openPost(post.id));
    heading.appendChild(titleButton);
    const excerpt = document.createElement("p");
    const text = plainText(post.content);
    excerpt.textContent = text.length > 150 ? text.slice(0,147).trimEnd() + "…" : text;
    const meta = document.createElement("div");
    meta.className = "card-meta";
    const date = document.createElement("time");
    date.textContent = formatDate(post.published);
    const read = document.createElement("button");
    read.className = "read-link";
    read.type = "button";
    read.textContent = "Read article →";
    read.addEventListener("click", () => openPost(post.id));
    meta.append(date, read);
    card.append(category, heading, excerpt, meta);
    return card;
  }
  function renderPagination(totalPages) {
    pagination.replaceChildren();
    if (totalPages <= 1) return;
    const addButton = (label, page, disabled, current) => {
      const button = document.createElement("button");
      button.className = "page-button";
      button.type = "button";
      button.textContent = label;
      button.disabled = !!disabled;
      if (current) button.setAttribute("aria-current","page");
      button.addEventListener("click", () => {
        currentPage = page;
        renderList();
        document.querySelector(".content-section").scrollIntoView({behavior:"smooth",block:"start"});
      });
      pagination.appendChild(button);
    };
    addButton("←", currentPage - 1, currentPage === 1, false);
    for (let page = 1; page <= totalPages; page++) addButton(String(page), page, false, page === currentPage);
    addButton("→", currentPage + 1, currentPage === totalPages, false);
  }
  function renderList() {
    const posts = filteredPosts();
    const totalPages = Math.max(1, Math.ceil(posts.length / PAGE_SIZE));
    currentPage = Math.min(currentPage, totalPages);
    const start = (currentPage - 1) * PAGE_SIZE;
    grid.replaceChildren(...posts.slice(start, start + PAGE_SIZE).map(makeCard));
    resultCount.textContent = posts.length + (posts.length === 1 ? " article" : " articles");
    status.hidden = posts.length > 0;
    if (!posts.length) status.textContent = allPosts.length ? "No articles match your search or category." : "No articles to display.";
    renderPagination(totalPages);
  }
  function openPost(id) {
    const post = allPosts.find(item => item.id === id);
    if (!post) return;
    location.hash = "post=" + encodeURIComponent(id);
  }
  function renderRoute() {
    const match = location.hash.match(/^#post=(.*)$/);
    if (!match) {
      postView.hidden = true;
      document.querySelector(".hero").hidden = false;
      document.querySelector(".content-section").hidden = false;
      return;
    }
    let id;
    try { id = decodeURIComponent(match[1]); } catch (_) { id = match[1]; }
    const post = allPosts.find(item => item.id === id);
    if (!post) return;
    document.querySelector(".hero").hidden = true;
    document.querySelector(".content-section").hidden = true;
    postView.hidden = false;
    postContent.replaceChildren();
    const category = document.createElement("p");
    category.className = "eyebrow";
    category.textContent = post.labels.join(" · ") || "PERSONAL DEVELOPMENT";
    const title = document.createElement("h1");
    title.textContent = post.title;
    const meta = document.createElement("div");
    meta.className = "post-meta";
    meta.textContent = [formatDate(post.published), "By " + post.author].filter(Boolean).join(" · ");
    const body = document.createElement("div");
    body.className = "post-body";
    body.innerHTML = safeContent(post.content);
    postContent.append(category, title, meta, body);
    window.scrollTo({top:0,behavior:"smooth"});
  }
  window.addEventListener("hashchange", renderRoute);
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredInstallPrompt = event;
    installButton.hidden = false;
  });
  installButton.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installButton.hidden = true;
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    installButton.hidden = true;
  });
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Service worker registration failed:", error)));
  }
  loadPosts().then(renderRoute);
})();