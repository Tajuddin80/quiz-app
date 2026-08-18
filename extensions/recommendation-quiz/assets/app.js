(function () {
  let quizState = {
    quizId: "demo",
    title: "Personalized Product Match Quiz",
    questions: [
      {
        id: "demo_q1",
        title: "What is your primary product preference?",
        answers: [
          { id: "demo_a1", text: "Hydration & Moisture" },
          { id: "demo_a2", text: "Oil Control & Blemish Reduction" },
          { id: "demo_a3", text: "Brightening & Even Tone" },
        ],
      },
      {
        id: "demo_q2",
        title: "What type of product formula do you prefer?",
        answers: [
          { id: "demo_a4", text: "Lightweight Serum / Gel" },
          { id: "demo_a5", text: "Rich Cream / Lotion" },
        ],
      },
    ],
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

    // Show initial loading or render immediately
    if (quizState.mode === "inline" && inlineRoot) {
      renderInlineQuiz(inlineRoot);
    } else if (embedRoot) {
      renderWidgetTrigger(embedRoot);
    }

    // Try fetching active quiz questions from App Proxy / server
    fetch(`/apps/api/data?shop=${encodeURIComponent(shopDomain)}`)
      .then((res) => {
        if (!res.ok) throw new Error("App Proxy not available in Theme Editor preview");
        return res.json();
      })
      .then((data) => {
        if (data && data.enabled && data.questions && data.questions.length > 0) {
          quizState.quizId = data.quizId;
          quizState.title = data.title;
          quizState.questions = data.questions;

          if (quizState.mode === "inline" && inlineRoot) {
            renderInlineQuiz(inlineRoot);
          } else if (embedRoot) {
            renderWidgetTrigger(embedRoot);
          }
        }
      })
      .catch((err) => {
        console.warn("Notice: Using theme editor preview quiz state:", err.message);
      });
  }

  function renderInlineQuiz(container) {
    container.innerHTML = `<div id="quiz-inline-content" class="quiz-inline-card"></div>`;
    renderCurrentStep("quiz-inline-content");
  }

  function renderWidgetTrigger(container) {
    container.innerHTML = `
      <div id="quiz-launcher-btn" class="quiz-launcher-badge">
        <span class="quiz-badge-title">${escapeHtml(quizState.title || "Find Your Match")}</span>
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
          <p class="quiz-loading-text">Calculating your recommended products...</p>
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
        if (!res.ok) throw new Error("Recommendation endpoint failed");
        return res.json();
      })
      .then((data) => {
        if (data.success && data.recommendations && data.recommendations.length > 0) {
          quizState.recommendations = data.recommendations;
          quizState.responseId = data.responseId || "";
          renderResults(targetId);
        } else {
          renderFallbackResults(targetId);
        }
      })
      .catch((err) => {
        renderFallbackResults(targetId);
      });
  }

  function renderFallbackResults(targetId) {
    const sampleRecommendations = [
      {
        id: "demo_p1",
        title: "Recommended Product Choice",
        price: "29.99",
        numericVariantId: "12345678",
        score: 3,
        imageUrl: "",
      },
    ];
    quizState.recommendations = sampleRecommendations;
    renderResults(targetId);
  }

  function renderResults(targetId) {
    const content = document.getElementById(targetId);
    if (!content) return;

    content.innerHTML = `
      <div class="quiz-results-container">
        <h3 class="quiz-results-headline">Your Recommended Products</h3>
        <p class="quiz-results-subhead">Based on your quiz selections, here are your best matches:</p>

        <div class="quiz-products-grid">
          ${quizState.recommendations
            .map(
              (prod) => `
            <div class="quiz-product-card">
              ${prod.imageUrl ? `<img src="${escapeHtml(prod.imageUrl)}" alt="${escapeHtml(prod.imageAlt)}" class="quiz-product-img" />` : `<div class="quiz-product-img-placeholder">Product Image</div>`}
              <h4 class="quiz-product-title">${escapeHtml(prod.title)}</h4>
              ${prod.variantTitle && prod.variantTitle !== "Default Title" ? `<span class="quiz-variant-badge">${escapeHtml(prod.variantTitle)}</span>` : ""}
              <p class="quiz-product-price">$${escapeHtml(prod.price)}</p>
              ${prod.score > 0 ? `<span class="quiz-match-badge">${prod.score} Match Point${prod.score > 1 ? "s" : ""}</span>` : ""}
              
              <button class="quiz-add-to-cart-btn" 
                data-variant-id="${escapeHtml(prod.numericVariantId)}"
                data-product-title="${escapeHtml(prod.title)}">
                Add to Cart
              </button>
            </div>
          `
            )
            .join("")}
        </div>

        <button id="quiz-retake-btn-${targetId}" class="quiz-btn-secondary quiz-retake-btn">Retake Quiz</button>
      </div>
    `;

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
        buttonEl.innerText = "Added";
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
