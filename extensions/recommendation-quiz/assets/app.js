(() => {
  "use strict";

  const state = {
    quizId: "",
    title: "",
    questions: [],
    step: 0,
    answers: {},
    results: [],
    responseId: "",
    mode: "inline",
    shopDomain: "",
    appUrl: "",
  };

  /* ─── Utilities ─── */
  const esc = (str) => {
    const d = document.createElement("div");
    d.appendChild(document.createTextNode(str ?? ""));
    return d.innerHTML;
  };

  const getContainer = () =>
    document.getElementById("product-recommendation-quiz-inline-root") ||
    document.getElementById("product-recommendation-quiz-root");

  const cartRoot = () =>
    (window.Shopify?.routes?.root ?? "/");

  /* ─── Network ─── */
  const request = async (url, opts = {}) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(url, { ...opts, signal: controller.signal });
      clearTimeout(timer);
      const ct = res.headers.get("content-type") || "";
      if (!res.ok || !ct.includes("application/json")) {
        throw new Error(`HTTP ${res.status}`);
      }
      return await res.json();
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  };

  const fetchData = async (opts = {}) => {
    const shop = encodeURIComponent(state.shopDomain);

    // If direct app URL is available, try it first (faster, no proxy overhead)
    if (state.appUrl) {
      try {
        return await request(`${state.appUrl}/api/data?shop=${shop}`, opts);
      } catch {
        // Fall through to App Proxy
      }
    }

    // Standard Shopify App Proxy path
    return request(`/apps/api?shop=${shop}`, opts);
  };

  /* ─── Init ─── */
  const init = () => {
    const el = getContainer();
    if (!el) return;

    state.mode = el.id.includes("inline") ? "inline" : "modal";
    state.shopDomain = el.getAttribute("data-shop") || window.Shopify?.shop || "";
    const rawUrl = el.getAttribute("data-app-url") || "";
    state.appUrl = rawUrl ? rawUrl.trim().replace(/\/+$/, "") : "";

    if (state.mode === "inline") {
      el.innerHTML =
        '<div class="quiz-card quiz--loading">' +
        '<div class="quiz-spinner"></div>' +
        '<p class="quiz-loading-text">Loading your quiz\u2026</p>' +
        '</div>';
    }

    fetchData()
      .then((data) => {
        if (data?.enabled && data.questions?.length) {
          Object.assign(state, {
            quizId: data.quizId,
            title: data.title,
            questions: data.questions,
            step: 0,
            answers: {},
          });
          if (state.mode === "inline") {
            el.innerHTML = '<div id="quiz-content" class="quiz-card"></div>';
            renderStep();
          } else {
            renderTrigger(el);
          }
        } else {
          renderNotice(el, "No Active Quiz", "Create and activate a quiz in your app dashboard to display it here.");
        }
      })
      .catch(() => {
        renderNotice(el, "Quiz Unavailable", "Unable to load the quiz right now. Please try again later.");
      });
  };

  /* ─── Notices ─── */
  const renderNotice = (el, title, msg) => {
    if (!el) return;
    el.innerHTML =
      '<div class="quiz-card quiz--notice">' +
      '<div class="quiz-notice-icon">' +
      '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>' +
      '</div>' +
      `<h3 class="quiz-notice-title">${esc(title)}</h3>` +
      `<p class="quiz-notice-text">${esc(msg)}</p>` +
      '</div>';
  };

  /* ─── Trigger (embed/modal mode) ─── */
  const renderTrigger = (el) => {
    el.innerHTML =
      `<button id="quiz-trigger" class="quiz-trigger-btn">` +
      `<span class="quiz-trigger-icon">\u2726</span>` +
      `<span>${esc(state.title || "Take Our Quiz")}</span>` +
      `</button>` +
      `<div id="quiz-overlay" class="quiz-overlay quiz--hidden">` +
      `<div class="quiz-modal">` +
      `<button id="quiz-close" class="quiz-close-btn" aria-label="Close">&times;</button>` +
      `<div id="quiz-content"></div>` +
      `</div></div>`;

    document.getElementById("quiz-trigger").addEventListener("click", () => {
      document.getElementById("quiz-overlay").classList.remove("quiz--hidden");
      document.body.style.overflow = "hidden";
      renderStep();
    });
    document.getElementById("quiz-close").addEventListener("click", () => {
      document.getElementById("quiz-overlay").classList.add("quiz--hidden");
      document.body.style.overflow = "";
    });
  };

  /* ─── Step Renderer ─── */
  const renderStep = () => {
    const box = document.getElementById("quiz-content");
    if (!box || state.step >= state.questions.length) return;

    const q = state.questions[state.step];
    const sel = state.answers[q.id] || "";
    const total = state.questions.length;
    const pct = ((state.step + 1) / total * 100).toFixed(0);
    const isLast = state.step === total - 1;

    const optionsHtml = q.answers.map((a) => {
      const selected = sel === a.id;
      return `<button class="quiz-option${selected ? " quiz-option--selected" : ""}" data-id="${esc(a.id)}">` +
        `<span class="quiz-radio"></span>` +
        `<span>${esc(a.text)}</span>` +
        `</button>`;
    }).join("");

    box.innerHTML =
      `<div class="quiz-step">` +
      `<div class="quiz-meta">` +
      `<span class="quiz-counter">Question ${state.step + 1} of ${total}</span>` +
      `<div class="quiz-progress-track"><div class="quiz-progress-fill" style="width:${pct}%"></div></div>` +
      `</div>` +
      `<h3 class="quiz-question">${esc(q.title)}</h3>` +
      `<div class="quiz-options">${optionsHtml}</div>` +
      `<div class="quiz-actions">` +
      (state.step > 0
        ? `<button id="quiz-back" class="quiz-btn quiz-btn--outline">\u2190 Back</button>`
        : `<span></span>`) +
      `<button id="quiz-next" class="quiz-btn quiz-btn--fill"${!sel ? " disabled" : ""}>` +
      (isLast ? "See My Results \u2192" : "Next \u2192") +
      `</button>` +
      `</div></div>`;

    // Event: option select
    box.querySelectorAll(".quiz-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.answers[q.id] = btn.getAttribute("data-id");
        renderStep();
      });
    });

    // Event: back
    document.getElementById("quiz-back")?.addEventListener("click", () => {
      state.step--;
      renderStep();
    });

    // Event: next / submit
    document.getElementById("quiz-next").addEventListener("click", () => {
      if (isLast) {
        submitAnswers();
      } else {
        state.step++;
        renderStep();
      }
    });
  };

  /* ─── Submit Answers ─── */
  const submitAnswers = async () => {
    const box = document.getElementById("quiz-content");
    if (!box) return;

    box.innerHTML =
      '<div class="quiz--loading">' +
      '<div class="quiz-spinner"></div>' +
      '<p class="quiz-loading-text">Analyzing your choices & curating recommendations\u2026</p>' +
      '</div>';

    const answerIds = Object.values(state.answers);

    try {
      const data = await fetchData({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quizId: state.quizId, answerIds }),
      });

      if (data?.success && data.recommendations?.length) {
        state.results = data.recommendations;
        state.responseId = data.responseId || "";
        renderResults();
      } else {
        renderResultMsg("No Exact Match Found", "We couldn\u2019t find products matching all your selected choices. Try adjusting your answers!");
      }
    } catch {
      renderResultMsg("Connection Issue", "We couldn\u2019t load your recommendations right now. Please try again.");
    }
  };

  const renderResultMsg = (title, msg) => {
    const box = document.getElementById("quiz-content");
    if (!box) return;
    box.innerHTML =
      `<div class="quiz-results">` +
      `<h3 class="quiz-results-title">${esc(title)}</h3>` +
      `<p class="quiz-results-sub">${esc(msg)}</p>` +
      `<button id="quiz-retry" class="quiz-btn quiz-btn--outline">\u21BB Retake Quiz</button>` +
      `</div>`;
    document.getElementById("quiz-retry").addEventListener("click", resetQuiz);
  };

  /* ─── Results ─── */
  const renderResults = () => {
    const box = document.getElementById("quiz-content");
    if (!box) return;

    // Guard: Only render products that have a valid purchasable variant ID
    const validResults = (state.results || []).filter((p) => {
      const vid = p.numericVariantId || p.variants?.[0]?.numericId;
      return Boolean(vid && !isNaN(Number(vid)) && p.availableForSale !== false);
    });

    if (validResults.length === 0) {
      renderResultMsg("No Exact Match Found", "We couldn\u2019t find available products matching your choices. Try adjusting your answers!");
      return;
    }

    const cardsHtml = validResults.map((p, i) => {
      const placeholderHtml = '<div class="quiz-prod-placeholder"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg></div>';

      const img = p.imageUrl
        ? `<img src="${esc(p.imageUrl)}" alt="${esc(p.imageAlt || p.title)}" class="quiz-prod-img" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><div class="quiz-prod-placeholder" style="display:none;"><svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg></div>`
        : placeholderHtml;

      let variantHtml = "";
      if (p.variants?.length > 1) {
        const opts = p.variants.map((v) =>
          `<option value="${esc(v.numericId)}" data-price="${esc(v.price)}">${esc(v.title)} \u2014 $${esc(v.price)}</option>`
        ).join("");
        variantHtml = `<select class="quiz-variant-sel" data-idx="${i}">${opts}</select>`;
      } else if (p.variantTitle && p.variantTitle !== "Default Title") {
        variantHtml = `<span class="quiz-variant-tag">${esc(p.variantTitle)}</span>`;
      }

      const vid = p.numericVariantId || (p.variants?.[0]?.numericId ?? "");

      return (
        `<div class="quiz-prod-card">` +
        `<a href="/products/${esc(p.handle)}" class="quiz-prod-link" target="_blank" rel="noopener">` +
        `<div class="quiz-prod-media">${img}</div>` +
        `</a>` +
        `<div class="quiz-prod-info">` +
        `<h4 class="quiz-prod-name">${esc(p.title)}</h4>` +
        variantHtml +
        `<p class="quiz-prod-price" id="qp-price-${i}">$${esc(p.price)}</p>` +
        `<button class="quiz-atc-btn" id="qp-atc-${i}" data-vid="${esc(vid)}">Add to Cart</button>` +
        `</div></div>`
      );
    }).join("");

    box.innerHTML =
      `<div class="quiz-results">` +
      `<div class="quiz-results-header">` +
      `<span class="quiz-results-badge">\u2726 Curated For You</span>` +
      `<h3 class="quiz-results-title">Your Personalized Picks</h3>` +
      `<p class="quiz-results-sub">Based on your answers, here are the products we recommend.</p>` +
      `</div>` +
      `<div class="quiz-grid">${cardsHtml}</div>` +
      `<button id="quiz-retry" class="quiz-btn quiz-btn--outline quiz-btn--center">\u21BB Retake Quiz</button>` +
      `</div>`;

    // Variant change
    box.querySelectorAll(".quiz-variant-sel").forEach((sel) => {
      sel.addEventListener("change", () => {
        const idx = sel.getAttribute("data-idx");
        const opt = sel.options[sel.selectedIndex];
        const btn = document.getElementById(`qp-atc-${idx}`);
        const price = document.getElementById(`qp-price-${idx}`);
        if (btn) btn.setAttribute("data-vid", opt.value);
        if (price) price.textContent = `$${opt.getAttribute("data-price")}`;
      });
    });

    // Add to Cart
    box.querySelectorAll(".quiz-atc-btn").forEach((btn) => {
      btn.addEventListener("click", () => addToCart(btn));
    });

    // Retake
    document.getElementById("quiz-retry").addEventListener("click", resetQuiz);
  };

  /* ─── Add to Cart ─── */
  const addToCart = async (btn) => {
    const vid = btn.getAttribute("data-vid");
    if (!vid || isNaN(Number(vid))) {
      btn.textContent = "Unavailable";
      setTimeout(() => { btn.textContent = "Add to Cart"; }, 2000);
      return;
    }

    const label = btn.textContent;
    btn.textContent = "Adding\u2026";
    btn.disabled = true;

    try {
      const res = await fetch(`${cartRoot()}cart/add.js`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [{
            id: Number(vid),
            quantity: 1,
            properties: {
              _source: "recommendation_quiz",
              _quiz_id: state.quizId,
            },
          }],
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const errMsg = errData?.description || errData?.message || "";
        throw new Error(errMsg || `HTTP ${res.status}`);
      }

      btn.textContent = "\u2713 Added!";
      btn.classList.add("quiz-atc--done");

      // Notify theme for cart counter update
      window.dispatchEvent(new CustomEvent("cart:refresh"));
      document.dispatchEvent(new CustomEvent("cart:updated"));

      setTimeout(() => {
        btn.textContent = label;
        btn.disabled = false;
        btn.classList.remove("quiz-atc--done");
      }, 2200);
    } catch (err) {
      console.warn("[Quiz Cart Error]:", err.message);
      btn.textContent = err.message.length < 40 ? err.message : "Error \u2014 Try Again";
      setTimeout(() => { btn.textContent = label; btn.disabled = false; }, 2500);
    }
  };

  /* ─── Reset ─── */
  const resetQuiz = () => {
    state.step = 0;
    state.answers = {};
    state.results = [];
    renderStep();
  };

  /* ─── Boot ─── */
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
