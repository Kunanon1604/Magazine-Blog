/*
 * Signal Magazine — shared browser interactions
 * Vanilla JavaScript only; every module safely exits when its markup is absent.
 */
(function () {
  "use strict";

  const doc = document;
  const root = doc.documentElement;
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const $ = (selector, scope = doc) => scope.querySelector(selector);
  const $$ = (selector, scope = doc) => Array.from(scope.querySelectorAll(selector));

  const storage = {
    get(key, fallback = null) {
      try {
        const value = window.localStorage.getItem(key);
        return value === null ? fallback : value;
      } catch (_error) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, value);
        return true;
      } catch (_error) {
        return false;
      }
    },
  };

  const setHidden = (element, shouldHide) => {
    if (!element) return;
    element.hidden = shouldHide;
    element.classList.toggle("hidden", shouldHide);
    element.setAttribute("aria-hidden", String(shouldHide));
  };

  const normalize = (value) => String(value || "").trim().toLowerCase();

  function getFocusable(container) {
    if (!container) return [];
    return $$([
      "a[href]",
      "button:not([disabled])",
      "input:not([disabled])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      "[tabindex]:not([tabindex='-1'])",
    ].join(","), container).filter((element) => {
      return !element.hidden && element.getAttribute("aria-hidden") !== "true" && element.getClientRects().length > 0;
    });
  }

  function trapTabKey(event, container) {
    if (event.key !== "Tab") return;
    const focusable = getFocusable(container);
    if (!focusable.length) {
      event.preventDefault();
      container.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && doc.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && doc.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function initAnnouncement() {
    const bar = $("#announcement-bar");
    const dismissButton = $("#dismiss-announcement");
    if (!bar) return;

    if (storage.get("signal-announcement-dismissed") === "true") {
      setHidden(bar, true);
      return;
    }

    dismissButton?.addEventListener("click", () => {
      setHidden(bar, true);
      storage.set("signal-announcement-dismissed", "true");
    });
  }

  function initMobileMenu() {
    const button = $("#mobile-menu-button");
    const menu = $("#mobile-menu");
    if (!button || !menu) return;

    let previouslyFocused = null;

    const isOpen = () => button.getAttribute("aria-expanded") === "true";
    const openMenu = () => {
      previouslyFocused = doc.activeElement;
      button.setAttribute("aria-expanded", "true");
      setHidden(menu, false);
      menu.querySelector("a, button, input, [tabindex]:not([tabindex='-1'])")?.focus();
    };
    const closeMenu = ({ restoreFocus = true } = {}) => {
      button.setAttribute("aria-expanded", "false");
      setHidden(menu, true);
      if (restoreFocus && previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };

    button.setAttribute("aria-controls", menu.id);
    button.setAttribute("aria-expanded", "false");

    button.addEventListener("click", () => {
      if (isOpen()) closeMenu();
      else openMenu();
    });

    menu.addEventListener("click", (event) => {
      if (event.target.closest("a[href]")) closeMenu({ restoreFocus: false });
    });

    doc.addEventListener("keydown", (event) => {
      if (!isOpen()) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
      } else {
        trapTabKey(event, menu);
      }
    });

    doc.addEventListener("pointerdown", (event) => {
      if (isOpen() && !menu.contains(event.target) && !button.contains(event.target)) {
        closeMenu({ restoreFocus: false });
      }
    });

    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    const handleDesktop = (event) => {
      if (event.matches && isOpen()) closeMenu({ restoreFocus: false });
    };
    desktopQuery.addEventListener?.("change", handleDesktop);
  }

  function initTheme() {
    const toggles = $$('[data-theme-toggle]');
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const storedTheme = storage.get("signal-theme");
    let theme = storedTheme === "dark" || storedTheme === "light"
      ? storedTheme
      : (media.matches ? "dark" : "light");

    const updateThemeControls = () => {
      const isDark = theme === "dark";
      toggles.forEach((toggle) => {
        toggle.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} mode`);
        toggle.setAttribute("title", `Switch to ${isDark ? "light" : "dark"} mode`);
        toggle.setAttribute("aria-pressed", String(isDark));
      });

      $$('[data-theme-icon]').forEach((icon) => {
        icon.dataset.themeState = theme;
        const sun = $("[data-theme-sun]", icon);
        const moon = $("[data-theme-moon]", icon);
        if (sun || moon) {
          setHidden(sun, !isDark);
          setHidden(moon, isDark);
        } else if (!(icon instanceof SVGElement)) {
          icon.textContent = isDark ? "☀" : "☾";
        }
      });
    };

    const applyTheme = (nextTheme, persist = false) => {
      theme = nextTheme;
      root.classList.toggle("dark", theme === "dark");
      root.style.colorScheme = theme;
      if (persist) storage.set("signal-theme", theme);
      updateThemeControls();
      window.dispatchEvent(new CustomEvent("signal:themechange", { detail: { theme } }));
    };

    applyTheme(theme);
    toggles.forEach((toggle) => {
      toggle.addEventListener("click", () => applyTheme(theme === "dark" ? "light" : "dark", true));
    });

    const followSystemTheme = (event) => {
      if (!storage.get("signal-theme")) applyTheme(event.matches ? "dark" : "light");
    };
    media.addEventListener?.("change", followSystemTheme);

    window.addEventListener("storage", (event) => {
      if (event.key === "signal-theme" && (event.newValue === "dark" || event.newValue === "light")) {
        applyTheme(event.newValue);
      }
    });
  }

  function getArticleData(card, index) {
    const directLink = card.matches("a[href]") ? card : $("a[href]", card);
    const title = card.dataset.title || $("h2, h3, h4", card)?.textContent?.trim() || "Untitled article";
    return {
      card,
      index,
      title,
      category: card.dataset.category || "Article",
      excerpt: card.dataset.excerpt || $("p", card)?.textContent?.trim() || "",
      href: card.dataset.href || directLink?.getAttribute("href") || "#",
    };
  }

  function initSearchModal() {
    const modal = $("#search-modal");
    const openers = $$('[data-search-open]');
    if (!modal || !openers.length) return;

    const closeButtons = $$('[data-search-close]', modal);
    const input = $("#global-search-input", modal) || $("#global-search-input");
    const results = $("#global-search-results", modal) || $("#global-search-results");
    const articles = $$('[data-search-card]').map(getArticleData);
    let lastTrigger = null;
    let previousBodyOverflow = "";

    if (!modal.hasAttribute("role")) modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    if (!modal.hasAttribute("tabindex")) modal.setAttribute("tabindex", "-1");

    function renderResults(query = "") {
      if (!results) return;
      const term = normalize(query);
      const matches = articles.filter((article) => {
        const haystack = normalize(`${article.title} ${article.category} ${article.excerpt}`);
        return !term || haystack.includes(term);
      }).slice(0, 8);

      results.replaceChildren();
      results.setAttribute("aria-live", "polite");

      if (!articles.length) {
        const message = doc.createElement("p");
        message.className = "px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400";
        message.textContent = "No searchable articles are available on this page.";
        results.append(message);
        return;
      }

      if (!matches.length) {
        const message = doc.createElement("p");
        message.className = "px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400";
        message.textContent = `No articles found for “${query.trim()}”.`;
        results.append(message);
        return;
      }

      const status = doc.createElement("p");
      status.className = "px-4 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400";
      status.textContent = term ? `${matches.length} result${matches.length === 1 ? "" : "s"}` : "Suggested articles";
      results.append(status);

      matches.forEach((article) => {
        const link = doc.createElement("a");
        link.href = article.href;
        link.className = "group block rounded-xl px-4 py-3 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:hover:bg-slate-800";

        const category = doc.createElement("span");
        category.className = "text-xs font-semibold uppercase tracking-wide text-teal-600 dark:text-teal-400";
        category.textContent = article.category;

        const heading = doc.createElement("span");
        heading.className = "mt-1 block font-semibold text-slate-900 group-hover:text-teal-700 dark:text-white dark:group-hover:text-teal-300";
        heading.textContent = article.title;

        link.append(category, heading);
        if (article.excerpt) {
          const excerpt = doc.createElement("span");
          excerpt.className = "mt-1 block line-clamp-1 text-sm text-slate-500 dark:text-slate-400";
          excerpt.textContent = article.excerpt;
          link.append(excerpt);
        }
        results.append(link);
      });
    }

    const openModal = (trigger) => {
      lastTrigger = trigger;
      previousBodyOverflow = doc.body.style.overflow;
      doc.body.style.overflow = "hidden";
      setHidden(modal, false);
      modal.setAttribute("aria-hidden", "false");
      renderResults(input?.value || "");
      window.requestAnimationFrame(() => (input || modal).focus());
    };

    const closeModal = () => {
      if (modal.hidden) return;
      setHidden(modal, true);
      doc.body.style.overflow = previousBodyOverflow;
      if (lastTrigger instanceof HTMLElement) lastTrigger.focus();
    };

    openers.forEach((opener) => opener.addEventListener("click", () => openModal(opener)));
    closeButtons.forEach((button) => button.addEventListener("click", closeModal));
    input?.addEventListener("input", () => renderResults(input.value));

    modal.addEventListener("pointerdown", (event) => {
      if (event.target === modal || event.target.closest("[data-search-backdrop]")) closeModal();
    });

    modal.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
      } else {
        trapTabKey(event, modal);
      }
    });
  }

  function readBookmarks() {
    try {
      const parsed = JSON.parse(storage.get("signal-bookmarks", "[]"));
      if (Array.isArray(parsed)) return new Set(parsed.map(String));
      if (parsed && typeof parsed === "object") {
        return new Set(Object.keys(parsed).filter((key) => parsed[key]));
      }
    } catch (_error) {
      // A malformed saved value should not stop the rest of the site.
    }
    return new Set();
  }

  function initBookmarks() {
    const buttons = $$('[data-bookmark]');
    if (!buttons.length) return;
    let bookmarks = readBookmarks();

    const updateButton = (button) => {
      const id = String(button.dataset.articleId || window.location.pathname);
      const saved = bookmarks.has(id);
      const label = $("[data-bookmark-text], [data-bookmark-label]", button);
      const icon = $("[data-bookmark-icon]", button);
      if (label && !button.dataset.defaultLabel) button.dataset.defaultLabel = label.textContent.trim() || "Bookmark";

      button.setAttribute("aria-pressed", String(saved));
      button.setAttribute("aria-label", saved ? "Remove bookmark" : "Bookmark this article");
      button.dataset.bookmarked = String(saved);
      button.classList.toggle("is-bookmarked", saved);

      if (label) label.textContent = saved ? (button.dataset.savedLabel || "Saved") : (button.dataset.defaultLabel || "Bookmark");
      else if (!button.children.length) button.textContent = saved ? (button.dataset.savedLabel || "Saved") : (button.dataset.defaultLabel || "Bookmark");

      if (icon && !(icon instanceof SVGElement)) icon.textContent = saved ? "★" : "☆";
      if (icon instanceof SVGElement) {
        icon.setAttribute("fill", saved ? "currentColor" : "none");
      }
    };

    buttons.forEach((button) => {
      updateButton(button);
      button.addEventListener("click", () => {
        const id = String(button.dataset.articleId || window.location.pathname);
        if (bookmarks.has(id)) bookmarks.delete(id);
        else bookmarks.add(id);
        storage.set("signal-bookmarks", JSON.stringify(Array.from(bookmarks)));
        $$(`[data-bookmark][data-article-id="${escapeAttributeValue(id)}"]`).forEach(updateButton);
        if (!button.dataset.articleId) updateButton(button);
      });
    });

    window.addEventListener("storage", (event) => {
      if (event.key === "signal-bookmarks") {
        bookmarks = readBookmarks();
        buttons.forEach(updateButton);
      }
    });
  }

  function escapeAttributeValue(value) {
    return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  }

  function showFormMessage(message, text, type) {
    if (!message) return;
    message.textContent = text;
    message.hidden = false;
    message.classList.toggle("text-red-600", type === "error");
    message.classList.toggle("dark:text-red-400", type === "error");
    message.classList.toggle("text-emerald-600", type === "success");
    message.classList.toggle("dark:text-emerald-400", type === "success");
    message.setAttribute("role", type === "error" ? "alert" : "status");
  }

  function initNewsletterForms() {
    $$('[data-newsletter-form]').forEach((form) => {
      const email = $("input[type='email'], [data-newsletter-email]", form);
      const message = $("[data-form-message]", form);
      if (!email) return;

      const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value.trim());
      const clearError = () => {
        email.removeAttribute("aria-invalid");
        if (message?.getAttribute("role") === "alert") {
          message.textContent = "";
          message.hidden = true;
        }
      };

      email.addEventListener("input", clearError);
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (!isValidEmail(email.value)) {
          email.setAttribute("aria-invalid", "true");
          showFormMessage(message, "Enter a valid email address, such as name@example.com.", "error");
          email.focus();
          return;
        }

        email.removeAttribute("aria-invalid");
        showFormMessage(message, "You’re subscribed. Watch your inbox for the next edition!", "success");
        form.dataset.submitted = "true";
        form.reset();
      });
    });
  }

  function parseDate(value) {
    const timestamp = Date.parse(value || "");
    return Number.isNaN(timestamp) ? 0 : timestamp;
  }

  function initArticleFilters() {
    const grid = $("#articles-grid");
    if (!grid) return;
    const cards = $$('[data-article-card]', grid);
    if (!cards.length) return;

    const searchInput = $("#article-search");
    const categorySelect = $("#category-filter");
    const sortSelect = $("#sort-filter");
    const emptyState = $("#empty-state");
    const resultsCount = $("#results-count");
    const loadMore = $("#load-more");
    const quickFilters = $$('[data-category-filter]');
    const pageSize = 3;
    let visibleLimit = 6;

    const pageParams = new URLSearchParams(window.location.search);
    const requestedCategory = ({ "artificial intelligence": "ai", "web development": "development", "ux/ui": "design", "ux & design": "design", "digital tools": "tools" }[normalize(pageParams.get("category"))] || normalize(pageParams.get("category")));
    const requestedSort = normalize(pageParams.get("sort"));
    const requestedSearch = pageParams.get("q")?.trim() || "";

    if (categorySelect && requestedCategory && Array.from(categorySelect.options).some((option) => option.value === requestedCategory)) {
      categorySelect.value = requestedCategory;
    }
    if (sortSelect && requestedSort && Array.from(sortSelect.options).some((option) => option.value === requestedSort)) {
      sortSelect.value = requestedSort;
    }
    if (searchInput && requestedSearch) searchInput.value = requestedSearch;

    cards.forEach((card, index) => { card.dataset.originalIndex = String(index); });

    const categoriesFor = (card) => normalize(card.dataset.category)
      .split(/[,|]/)
      .map((category) => category.trim())
      .filter(Boolean);

    function activeCategory() {
      return normalize(categorySelect?.value || "all");
    }

    function updateQuickFilters(category) {
      quickFilters.forEach((button) => {
        const value = normalize(button.dataset.categoryFilter || button.dataset.category || button.value || button.textContent);
        const active = value === category || (category === "all" && (value === "all" || !value));
        button.setAttribute("aria-pressed", String(active));
        button.classList.toggle("is-active", active);
      });
    }

    function applyFilters({ resetLimit = false } = {}) {
      if (resetLimit) visibleLimit = 6;
      const term = normalize(searchInput?.value);
      const category = activeCategory();
      const sort = normalize(sortSelect?.value || "latest");

      const matches = cards.filter((card) => {
        const searchableText = normalize(`${card.dataset.title || ""} ${card.dataset.excerpt || ""} ${card.dataset.category || ""} ${card.textContent || ""}`);
        const matchesSearch = !term || searchableText.includes(term);
        const cardCategories = categoriesFor(card);
        const matchesCategory = !category || category === "all" || cardCategories.includes(category);
        return matchesSearch && matchesCategory;
      });

      matches.sort((a, b) => {
        if (sort === "popular" || sort === "popularity") {
          return (Number(b.dataset.popularity) || 0) - (Number(a.dataset.popularity) || 0);
        }
        if (sort === "oldest") {
          return parseDate(a.dataset.date) - parseDate(b.dataset.date);
        }
        const dateDifference = parseDate(b.dataset.date) - parseDate(a.dataset.date);
        return dateDifference || Number(a.dataset.originalIndex) - Number(b.dataset.originalIndex);
      });

      const matchedSet = new Set(matches);
      cards.filter((card) => !matchedSet.has(card)).forEach((card) => {
        card.hidden = true;
        card.classList.add("hidden");
      });

      matches.forEach((card, index) => {
        grid.appendChild(card);
        const shouldHide = index >= visibleLimit;
        card.hidden = shouldHide;
        card.classList.toggle("hidden", shouldHide);
      });

      const shown = Math.min(matches.length, visibleLimit);
      if (resultsCount) {
        resultsCount.textContent = matches.length
          ? `Showing ${shown} of ${matches.length} article${matches.length === 1 ? "" : "s"}`
          : "No articles found";
        resultsCount.setAttribute("aria-live", "polite");
      }

      setHidden(emptyState, matches.length !== 0);
      if (loadMore) {
        const remaining = Math.max(0, matches.length - shown);
        setHidden(loadMore, remaining === 0);
        loadMore.textContent = remaining ? `Load more (${remaining})` : "All articles loaded";
        loadMore.setAttribute("aria-label", remaining ? `Load up to ${Math.min(pageSize, remaining)} more articles` : "All matching articles are shown");
      }
      updateQuickFilters(category || "all");
    }

    searchInput?.addEventListener("input", () => applyFilters({ resetLimit: true }));
    categorySelect?.addEventListener("change", () => applyFilters({ resetLimit: true }));
    sortSelect?.addEventListener("change", () => applyFilters({ resetLimit: true }));

    quickFilters.forEach((button) => {
      button.addEventListener("click", () => {
        const category = button.dataset.categoryFilter || button.dataset.category || button.value || "all";
        if (categorySelect) categorySelect.value = category;
        else button.dataset.activeCategory = category;
        visibleLimit = 6;
        applyFilters();
      });
    });

    loadMore?.addEventListener("click", () => {
      visibleLimit += pageSize;
      applyFilters();
      const firstNewCard = cards.filter((card) => !card.hidden)[visibleLimit - pageSize];
      firstNewCard?.querySelector("a[href], button")?.focus({ preventScroll: true });
    });

    applyFilters();
  }

  function initScrollUI() {
    const header = $("#site-header");
    const backToTop = $("#back-to-top");
    const progress = $("#reading-progress");
    let ticking = false;

    const update = () => {
      const scrollY = window.scrollY || doc.documentElement.scrollTop;

      if (header) {
        const scrolled = scrollY > 12;
        header.classList.toggle("is-scrolled", scrolled);
        header.style.boxShadow = scrolled ? "0 10px 30px rgba(15, 23, 42, 0.09)" : "";
      }

      if (backToTop) {
        const visible = scrollY > 500;
        backToTop.classList.toggle("opacity-0", !visible);
        backToTop.classList.toggle("pointer-events-none", !visible);
        backToTop.classList.toggle("translate-y-3", !visible);
        backToTop.setAttribute("aria-hidden", String(!visible));
        backToTop.tabIndex = visible ? 0 : -1;
      }

      if (progress) {
        const maximum = Math.max(1, doc.documentElement.scrollHeight - window.innerHeight);
        const percentage = Math.min(100, Math.max(0, (scrollY / maximum) * 100));
        progress.style.width = `${percentage}%`;
        progress.setAttribute("role", "progressbar");
        progress.setAttribute("aria-label", "Reading progress");
        progress.setAttribute("aria-valuemin", "0");
        progress.setAttribute("aria-valuemax", "100");
        progress.setAttribute("aria-valuenow", String(Math.round(percentage)));
      }
      ticking = false;
    };

    const requestUpdate = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate, { passive: true });
    backToTop?.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion.matches ? "auto" : "smooth" });
    });
    update();
  }

  function initTableOfContents() {
    const toc = $("#table-of-contents");
    const headings = $$(".article-content h2[id]");
    if (!toc || !headings.length) return;
    const links = $$('a[href^="#"]', toc);
    const linkById = new Map();

    links.forEach((link) => {
      try {
        const id = decodeURIComponent(link.getAttribute("href").slice(1));
        if (id) linkById.set(id, link);
      } catch (_error) {
        // Ignore malformed fragment links.
      }
    });

    const setActive = (id) => {
      links.forEach((link) => {
        const active = link === linkById.get(id);
        link.classList.toggle("active", active);
        link.classList.toggle("text-teal-600", active);
        link.classList.toggle("dark:text-teal-400", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    };

    links.forEach((link) => {
      link.addEventListener("click", (event) => {
        let id;
        try { id = decodeURIComponent(link.getAttribute("href").slice(1)); } catch (_error) { return; }
        const heading = headings.find((item) => item.id === id);
        if (!heading) return;
        event.preventDefault();
        heading.scrollIntoView({ behavior: prefersReducedMotion.matches ? "auto" : "smooth", block: "start" });
        history.replaceState(null, "", `#${encodeURIComponent(id)}`);
        setActive(id);
      });
    });

    if ("IntersectionObserver" in window) {
      const visible = new Map();
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) visible.set(entry.target.id, entry.boundingClientRect.top);
          else visible.delete(entry.target.id);
        });

        if (visible.size) {
          const activeId = Array.from(visible.entries()).sort((a, b) => Math.abs(a[1]) - Math.abs(b[1]))[0][0];
          setActive(activeId);
        } else {
          const passed = headings.filter((heading) => heading.getBoundingClientRect().top <= window.innerHeight * 0.3);
          setActive((passed[passed.length - 1] || headings[0]).id);
        }
      }, { rootMargin: "-15% 0px -65% 0px", threshold: [0, 0.1, 1] });
      headings.forEach((heading) => observer.observe(heading));
    } else {
      const updateActive = () => {
        const passed = headings.filter((heading) => heading.getBoundingClientRect().top <= 180);
        setActive((passed[passed.length - 1] || headings[0]).id);
      };
      window.addEventListener("scroll", updateActive, { passive: true });
      updateActive();
    }

    const hash = window.location.hash.slice(1);
    let initialId = headings[0].id;
    try {
      const decodedHash = decodeURIComponent(hash);
      if (linkById.has(decodedHash)) initialId = decodedHash;
    } catch (_error) {
      // Keep the first section active.
    }
    setActive(initialId);
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }

    const textarea = doc.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    doc.body.append(textarea);
    textarea.select();
    const copied = doc.execCommand("copy");
    textarea.remove();
    if (!copied) throw new Error("Copy command was unavailable");
  }

  const feedbackTimers = new WeakMap();
  function showButtonFeedback(button, text) {
    const label = $("[data-copy-label], [data-share-label]", button);
    const target = label || button;
    if (!target.dataset.originalText) target.dataset.originalText = target.textContent.trim();
    target.textContent = text;
    button.setAttribute("aria-live", "polite");
    window.clearTimeout(feedbackTimers.get(button));
    feedbackTimers.set(button, window.setTimeout(() => {
      target.textContent = target.dataset.originalText || "Copy link";
      button.removeAttribute("aria-live");
    }, 1800));
  }

  function initSharing() {
    $$('[data-copy-link]').forEach((button) => {
      button.addEventListener("click", async () => {
        const url = button.dataset.url || window.location.href;
        try {
          await copyText(url);
          showButtonFeedback(button, "Copied!");
        } catch (_error) {
          showButtonFeedback(button, "Copy failed");
        }
      });
    });

    $$('[data-share]').forEach((button) => {
      button.addEventListener("click", async () => {
        const platform = normalize(button.dataset.share || button.dataset.platform);
        const url = button.dataset.url || window.location.href;
        const title = button.dataset.title || doc.querySelector('meta[property="og:title"]')?.content || doc.title;
        const encodedUrl = encodeURIComponent(url);
        const encodedTitle = encodeURIComponent(title);

        if (platform === "copy" || platform === "copy-link") {
          try {
            await copyText(url);
            showButtonFeedback(button, "Copied!");
          } catch (_error) {
            showButtonFeedback(button, "Copy failed");
          }
          return;
        }

        if ((platform === "native" || platform === "share") && navigator.share) {
          try { await navigator.share({ title, url }); } catch (error) {
            if (error?.name !== "AbortError") showButtonFeedback(button, "Share failed");
          }
          return;
        }

        const shareUrls = {
          facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
          linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
          twitter: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
          x: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`,
          bluesky: `https://bsky.app/intent/compose?text=${encodedTitle}%20${encodedUrl}`,
          whatsapp: `https://wa.me/?text=${encodedTitle}%20${encodedUrl}`,
          email: `mailto:?subject=${encodedTitle}&body=${encodedUrl}`,
        };
        const shareUrl = shareUrls[platform];
        if (!shareUrl) return;
        if (platform === "email") window.location.href = shareUrl;
        else window.open(shareUrl, "share-window", "noopener,noreferrer,width=720,height=560");
      });
    });
  }

  function initComments() {
    const form = $("#comment-form");
    if (!form) return;
    const list = $("#comments-list") || $("[data-comments-list]") || $("[data-comments-list]", form.closest("section") || doc);
    const message = $("[data-form-message]", form);

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      const nameInput = $("#comment-name, [name='name'], [name='author']", form);
      const bodyInput = $("#comment-message, [name='comment'], [name='message'], textarea", form);
      const name = nameInput?.value.trim() || "Reader";
      const body = bodyInput?.value.trim();
      if (!body) {
        bodyInput?.setAttribute("aria-invalid", "true");
        showFormMessage(message, "Write a comment before posting.", "error");
        bodyInput?.focus();
        return;
      }

      bodyInput.removeAttribute("aria-invalid");
      if (list) {
        const article = doc.createElement("article");
        article.className = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900";
        article.setAttribute("aria-label", `Comment by ${name}`);

        const header = doc.createElement("div");
        header.className = "flex items-center gap-3";
        const avatar = doc.createElement("span");
        avatar.className = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-teal-100 text-sm font-bold text-teal-700 dark:bg-teal-950 dark:text-teal-300";
        avatar.setAttribute("aria-hidden", "true");
        avatar.textContent = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

        const identity = doc.createElement("div");
        const author = doc.createElement("h3");
        author.className = "font-semibold text-slate-900 dark:text-white";
        author.textContent = name;
        const time = doc.createElement("time");
        time.className = "text-xs text-slate-500 dark:text-slate-400";
        time.dateTime = new Date().toISOString();
        time.textContent = "Just now";
        identity.append(author, time);
        header.append(avatar, identity);

        const paragraph = doc.createElement("p");
        paragraph.className = "mt-4 whitespace-pre-line leading-7 text-slate-600 dark:text-slate-300";
        paragraph.textContent = body;
        article.append(header, paragraph);
        if (/^(OL|UL)$/.test(list.tagName)) {
          const listItem = doc.createElement("li");
          listItem.className = "py-7 first:pt-0";
          listItem.append(article);
          list.prepend(listItem);
        } else {
          list.prepend(article);
        }
      }

      form.reset();
      showFormMessage(message, "Your comment has been added for this preview.", "success");
      list?.firstElementChild?.focus?.({ preventScroll: true });
    });
  }

  function init() {
    initTheme();
    initAnnouncement();
    initMobileMenu();
    initSearchModal();
    initBookmarks();
    initNewsletterForms();
    initArticleFilters();
    initScrollUI();
    initTableOfContents();
    initSharing();
    initComments();
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
