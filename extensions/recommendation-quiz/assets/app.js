(function () {
  let quizState = {
    quizId: "",
    title: "",
    questions: [],
    currentStep: 0,
    selectedAnswers: {},
    recommendations: [],
    responseId: "",
    mode: "inline",
  };

  function initQuiz() {
    const embedRoot = document.getElementById("product-recommendation-quiz-root");
    const inlineRoot = document.getElementById("product-recommendation-quiz-inline-root");

    const targetContainer = inlineRoot || embedRoot;
    if (!targetContainer) return;

    quizState.mode = inlineRoot ? "inline" : "modal";
    const shopDomain = targetContainer.getAttribute("data-shop") || window.Shopify?.shop || "";

    if (inlineRoot) {
      inlineRoot.innerHTML = `
        <div class="quiz-inline-card" style="text-align: center; padding: 40px;">
          <div class="quiz-spinner"></div>
          <p style="color: #64748b; font-weight: 600;">Loading Storefront Quiz...</p>
        </div>
      `;
    }

    const fetchUrl = `/apps/api/data?shop=${encodeURIComponent(shopDomain)}`;

    fetch(fetchUrl)
      .then((res) => {
        const contentType = res.headers.get("content-type") || "";
        if (!res.ok || !contentType.includes("application/json")) {
          throw new Error("Store password or auth required for App Proxy");
        }
        return res.json();
      })
      .then((data) => {
        if (data && data.enabled && data.questions && data.questions.length > 0) {
          quizState.quizId = data.quizId;
          quizState.title = data.title;
          quizState.questions = data.questions;
          quizState.currentStep = 0;
          quizState.selectedAnswers = {};

          if (quizState.mode === "inline" && inlineRoot) {
            renderInlineQuiz(inlineRoot);
          } else if (embedRoot) {
            renderWidgetTrigger(embedRoot);
          }
        } else {
          renderNoQuizMessage(inlineRoot || embedRoot);
        }
      })
      .catch((err) => {
        console.warn("Proxy fetch notice:", err.message);
        renderPasswordNotice(inlineRoot || embedRoot);
      });
  }

  function renderPasswordNotice(container) {
    if (!container) return;
    container.innerHTML = `
      <div class="quiz-inline-card" style="text-align: center; padding: 40px;">
        <h3 class="quiz-question-title">Unlock Storefront to View Quiz</h3>
        <p style="color: #64748b; font-size: 15px; max-width: 500px; margin: 0 auto 16px auto;">
          Your dev store is currently protected by a <strong>Shopify Store Password</strong>. Please enter your store password on the storefront or disable store password protection in <strong>Shopify Admin &rarr; Online Store &rarr; Preferences</strong> to view live quizzes.
        </p>
      </div>
    `;
  }

  function renderNoQuizMessage(container) {
    if (!container) return;
    container.innerHTML = `
      <div class="quiz-inline-card" style="text-align: center; padding: 40px;">
        <h3 class="quiz-question-title">No Active Quiz Configured</h3>
        <p style="color: #64748b; font-size: 15px;">
          Please ensure your quiz is set to <strong>Active on Storefront</strong> in your Shopify App Dashboard.
        </p>
      </div>
    `;
  }

  function renderInlineQuiz(container) {
    container.innerHTML = `<div id="quiz-inline-content" class="quiz-inline-card"></div>`;
    renderCurrentStep("quiz-inline-content");
  }

  function renderWidgetTrigger(container) {
    container.innerHTML = `
      <div id="quiz-launcher-btn" class="quiz-launcher-badge">
        <span class="quiz-badge-title">${escapeHtml(quizState.title || "Take Quiz")}</span>
      </div>
      <div id="quiz-modal-overlay" class="quiz-modal-overlay quiz-hidden">
        <div class="quiz-modal-card">
          <button id="quiz-modal-close" class="quiz-modal-close-btn">&times;</button>
          <div id="quiz-modal-content"></div>
        </div>
      </div>
    `;

    document.getElementById("quiz-launcher-btn")?.addEventListener("click", openQuizModal);
    document.getElementById("quiz-modal-close")?.addEventListener("click", closeQuizModal);
  }

  function openQuizModal() {
    const overlay = document.getElementById("quiz-modal-overlay");
    if (overlay) {
      overlay.classList.remove("quiz-hidden");
      renderCurrentStep("quiz-modal-content");
    }
  }

  function closeQuizModal() {
    const overlay = document.getElementById("quiz-modal-overlay");
    if (overlay) {
      overlay.classList.add("quiz-hidden");
    }
  }

  function renderCurrentStep(targetId) {
    const content = document.getElementById(targetId);
    if (!content) return;

    if (quizState.currentStep < quizState.questions.length) {
      const q = quizState.questions[quizState.currentStep];
      const selectedAnswerId = quizState.selectedAnswers[q.id];

      content.innerHTML = `
        <div class="quiz-step-container">
          <div class="quiz-header-meta">
            <span class="quiz-step-count">Question ${quizState.currentStep + 1} of ${quizState.questions.length}</span>
            <div class="quiz-progress-bar-wrap">
              <div class="quiz-progress-bar" style="width: ${((quizState.currentStep + 1) / quizState.questions.length) * 100}%"></div>
            </div>
          </div>

          <h3 class="quiz-question-title">${escapeHtml(q.title)}</h3>
          
          <div class="quiz-answers-list">
            ${q.answers
              .map(
                (a) => `
              <button class="quiz-answer-btn ${selectedAnswerId === a.id ? "selected" : ""}" data-answer-id="${a.id}">
                <span class="quiz-radio-circle"></span>
                <span class="quiz-answer-text">${escapeHtml(a.text)}</span>
              </button>
            `
              )
              .join("")}
          </div>

          <div class="quiz-nav-btns">
            ${
              quizState.currentStep > 0
                ? `<button id="quiz-prev-btn-${targetId}" class="quiz-btn-secondary">Back</button>`
                : `<span></span>`
            }
            <button id="quiz-next-btn-${targetId}" class="quiz-btn-primary" ${!selectedAnswerId ? "disabled" : ""}>
              ${quizState.currentStep === quizState.questions.length - 1 ? "See Matches" : "Next Question"}
            </button>
          </div>
        </div>
      `;

      content.querySelectorAll(".quiz-answer-btn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          const ansId = e.currentTarget.getAttribute("data-answer-id");
          quizState.selectedAnswers[q.id] = ansId;
          renderCurrentStep(targetId);
        });
      });

      document.getElementById(`quiz-prev-btn-${targetId}`)?.addEventListener("click", () => {
        quizState.currentStep -= 1;
        renderCurrentStep(targetId);
      });

      document.getElementById(`quiz-next-btn-${targetId}`)?.addEventListener("click", () => {
        if (quizState.currentStep === quizState.questions.length - 1) {
          submitQuizAnswers(targetId);
        } else {
          quizState.currentStep += 1;
          renderCurrentStep(targetId);
        }
      });
    }
  }

  function submitQuizAnswers(targetId) {
    const content = document.getElementById(targetId);
    if (content) {
      content.innerHTML = `
        <div class="quiz-loading-state">
          <div class="quiz-spinner"></div>
          <p class="quiz-loading-text">Fetching store product recommendations...</p>
        </div>
      `;
    }

    const answerIds = Object.values(quizState.selectedAnswers);
    const targetContainer = document.getElementById("product-recommendation-quiz-inline-root") || document.getElementById("product-recommendation-quiz-root");
    const shopDomain = targetContainer?.getAttribute("data-shop") || window.Shopify?.shop || "";

    fetch(`/apps/api/data?shop=${encodeURIComponent(shopDomain)}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        quizId: quizState.quizId,
        answerIds,
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Recommendation endpoint error");
        return res.json();
      })
      .then((data) => {
        if (data.success && data.recommendations && data.recommendations.length > 0) {
          quizState.recommendations = data.recommendations;
          quizState.responseId = data.responseId || "";
          renderResults(targetId);
        } else {
          if (content) {
            content.innerHTML = `
              <div class="quiz-results-container" style="text-align: center;">
                <h3 class="quiz-results-headline">No Matching Products Found</h3>
                <p class="quiz-results-subhead">No products in your store match the selected options. Please assign products to these options in your Quiz Builder.</p>
                <button id="quiz-retake-btn-${targetId}" class="quiz-btn-secondary quiz-retake-btn">Retake Quiz</button>
              </div>
            `;
            document.getElementById(`quiz-retake-btn-${targetId}`)?.addEventListener("click", () => {
              quizState.currentStep = 0;
              quizState.selectedAnswers = {};
              quizState.recommendations = [];
              renderCurrentStep(targetId);
            });
          }
        }
      })
      .catch((err) => {
        if (content) {
          content.innerHTML = `
            <div class="quiz-results-container" style="text-align: center;">
              <h3 class="quiz-results-headline">Error Loading Products</h3>
              <p class="quiz-results-subhead">Failed to connect to store recommendation engine.</p>
              <button id="quiz-retake-btn-${targetId}" class="quiz-btn-secondary quiz-retake-btn">Try Again</button>
            </div>
          `;
          document.getElementById(`quiz-retake-btn-${targetId}`)?.addEventListener("click", () => {
            quizState.currentStep = 0;
            quizState.selectedAnswers = {};
            quizState.recommendations = [];
            renderCurrentStep(targetId);
          });
        }
      });
  }

  function renderResults(targetId) {
    const content = document.getElementById(targetId);
    if (!content) return;

    content.innerHTML = `
      <div class="quiz-results-container">
        <h3 class="quiz-results-headline">Your Store Recommended Products</h3>
        <p class="quiz-results-subhead">Based on your choices, here are the matching products from our store:</p>

        <div class="quiz-products-grid">
          ${quizState.recommendations
            .map(
              (prod, pIdx) => `
            <div class="quiz-product-card" id="quiz-prod-card-${pIdx}">
              <div class="quiz-product-media">
                ${
                  prod.imageUrl
                    ? `<img src="${escapeHtml(prod.imageUrl)}" alt="${escapeHtml(prod.imageAlt)}" class="quiz-product-img" />`
                    : `<div class="quiz-product-img-placeholder">
                        <svg width="48" height="48" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"></path></svg>
                        <span>Store Product</span>
                       </div>`
                }
              </div>

              <div class="quiz-product-details">
                <h4 class="quiz-product-title">${escapeHtml(prod.title)}</h4>
                
                ${
                  prod.variants && prod.variants.length > 1
                    ? `
                    <div class="quiz-variant-selector-wrap">
                      <select class="quiz-variant-select" data-card-idx="${pIdx}">
                        ${prod.variants
                          .map(
                            (v) => `
                          <option value="${v.numericId}" data-price="${v.price}">
                            ${escapeHtml(v.title)} - $${escapeHtml(v.price)}
                          </option>
                        `
                          )
                          .join("")}
                      </select>
                    </div>
                  `
                    : prod.variantTitle && prod.variantTitle !== "Default Title"
                    ? `<span class="quiz-variant-badge">${escapeHtml(prod.variantTitle)}</span>`
                    : ""
                }

                <p class="quiz-product-price" id="quiz-price-${pIdx}">$${escapeHtml(prod.price)}</p>

                ${prod.score > 0 ? `<span class="quiz-match-badge">${prod.score} Match Point${prod.score > 1 ? "s" : ""}</span>` : ""}

                <button class="quiz-add-to-cart-btn" 
                  id="quiz-atc-btn-${pIdx}"
                  data-variant-id="${escapeHtml(prod.numericVariantId)}">
                  Add to Cart
                </button>
              </div>
            </div>
          `
            )
            .join("")}
        </div>

        <button id="quiz-retake-btn-${targetId}" class="quiz-btn-secondary quiz-retake-btn">Retake Quiz</button>
      </div>
    `;

    content.querySelectorAll(".quiz-variant-select").forEach((selectEl) => {
      selectEl.addEventListener("change", (e) => {
        const cardIdx = e.target.getAttribute("data-card-idx");
        const selectedOption = e.target.options[e.target.selectedIndex];
        const newNumericId = selectedOption.value;
        const newPrice = selectedOption.getAttribute("data-price");

        const atcBtn = document.getElementById(`quiz-atc-btn-${cardIdx}`);
        const priceEl = document.getElementById(`quiz-price-${cardIdx}`);

        if (atcBtn) atcBtn.setAttribute("data-variant-id", newNumericId);
        if (priceEl && newPrice) priceEl.innerText = `$${newPrice}`;
      });
    });

    content.querySelectorAll(".quiz-add-to-cart-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const variantId = e.currentTarget.getAttribute("data-variant-id");
        if (variantId) {
          addToCartWithAttribution(variantId, e.currentTarget);
        }
      });
    });

    document.getElementById(`quiz-retake-btn-${targetId}`)?.addEventListener("click", () => {
      quizState.currentStep = 0;
      quizState.selectedAnswers = {};
      quizState.recommendations = [];
      renderCurrentStep(targetId);
    });
  }

  function addToCartWithAttribution(numericVariantId, buttonEl) {
    const originalText = buttonEl.innerText;
    buttonEl.innerText = "Adding...";
    buttonEl.disabled = true;

    const cartPayload = {
      items: [
        {
          id: parseInt(numericVariantId, 10),
          quantity: 1,
          properties: {
            _source: "recommendation_quiz",
            _quiz_id: quizState.quizId,
          },
        },
      ],
      attributes: {
        __quiz_response_id: quizState.responseId,
        __quiz_id: quizState.quizId,
      },
    };

    fetch("/cart/add.js", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: JSON.stringify(cartPayload),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Cart addition failed");
        return res.json();
      })
      .then((data) => {
        buttonEl.innerText = "✓ Added!";
        buttonEl.classList.add("added");

        window.dispatchEvent(new CustomEvent("cart:refresh"));
        document.dispatchEvent(new CustomEvent("cart:updated"));

        setTimeout(() => {
          buttonEl.innerText = originalText;
          buttonEl.disabled = false;
          buttonEl.classList.remove("added");
        }, 2000);
      })
      .catch((err) => {
        console.error("Cart Add Error:", err);
        buttonEl.innerText = "Error";
        setTimeout(() => {
          buttonEl.innerText = originalText;
          buttonEl.disabled = false;
        }, 2000);
      });
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initQuiz);
  } else {
    initQuiz();
  }
})();
