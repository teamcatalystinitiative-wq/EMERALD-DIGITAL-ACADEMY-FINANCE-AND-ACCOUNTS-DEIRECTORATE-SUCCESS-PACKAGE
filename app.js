
(() => {
  const config = window.APP_CONFIG;
  const banks = window.QUESTION_BANK;
  const storage = config.storageKeys;
  const gradients = 10;
  const screens = ["gateScreen", "dashboardScreen", "trainingSetupScreen", "instructionsScreen", "sessionScreen", "reviewScreen"];
  const labels = { psr: "PSR", fr: "FR", mixed: "Mixed Core", cadre: "Finance & Accounts" };
  const accessState = readJson(storage.access, { authorized: false, role: null, timestamp: null });
  let reviewState = readJson(storage.latestReview, null);
  let currentSession = null;
  let trainingSelection = { subject: "psr", order: "random", count: 10 };

  const el = {
    passwordInput: $("#passwordInput"),
    continueButton: $("#continueButton"),
    gateMessage: $("#gateMessage"),
    resumeRow: $("#resumeRow"),
    trainingCountGrid: $("#trainingCountGrid"),
    startTrainingButton: $("#startTrainingButton"),
    continueTrainingButton: $("#continueTrainingButton"),
    retryWrongButton: $("#retryWrongButton"),
    retryFlaggedButton: $("#retryFlaggedButton"),
    backToDashboardFromTraining: $("#backToDashboardFromTraining"),
    backToDashboardFromInstructions: $("#backToDashboardFromInstructions"),
    startMockButton: $("#startMockButton"),
    questionCard: $("#questionCard"),
    questionSubjectBadge: $("#questionSubjectBadge"),
    questionTopicBadge: $("#questionTopicBadge"),
    questionText: $("#questionText"),
    optionsList: $("#optionsList"),
    feedbackPanel: $("#feedbackPanel"),
    paletteGrid: $("#paletteGrid"),
    prevButton: $("#prevButton"),
    nextButton: $("#nextButton"),
    flagButton: $("#flagButton"),
    submitSessionButton: $("#submitSessionButton"),
    sessionModeLabel: $("#sessionModeLabel"),
    sessionProgressText: $("#sessionProgressText"),
    timerPill: $("#timerPill"),
    summaryGrid: $("#summaryGrid"),
    breakdownGrid: $("#breakdownGrid"),
    strengthAreas: $("#strengthAreas"),
    weakAreas: $("#weakAreas"),
    reviewSummaryText: $("#reviewSummaryText"),
    reviewList: $("#reviewList"),
    reviewModeLabel: $("#reviewModeLabel"),
    retakeButton: $("#retakeButton"),
    reviewToDashboardButton: $("#reviewToDashboardButton")
  };

  init();

  function init() {
    applyGlobalText();
    renderTrainingCounts();
    bindStaticEvents();
    renderResumeRow();

    if (accessState.authorized) {
      showScreen("dashboardScreen");
    } else {
      showScreen("gateScreen");
    }
  }

  function applyGlobalText() {
    text("brandName", config.brandName);
    text("partnerName", config.partnerName);
    text("creatorName", config.creatorName);
    ["globalBuildDate", "gateBuildDate", "dashboardBuildDate", "trainingBuildDate", "instructionBuildDate", "reviewBuildDate"].forEach(id => {
      text(id, `Build Date: ${config.buildDate}`);
    });
    ["globalCadreLabel", "gateCadreLabel", "reviewCadreLabel"].forEach(id => {
      text(id, config.cadreLabel);
    });
    text("dashboardAccessBadge", "Access Active");
    text("countPsr", `${banks.psr.length} Questions`);
    text("countFr", `${banks.fr.length} Questions`);
    text("countMixed", `${banks.mixed.length} Questions`);
    text("countCadre", `${banks.cadre.length} Questions`);
  }

  function bindStaticEvents() {
    el.continueButton.addEventListener("click", handleAccess);
    el.passwordInput.addEventListener("keydown", event => {
      if (event.key === "Enter") handleAccess();
    });

    $all("[data-open]").forEach(btn => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.open;
        if (target === "training") showScreen("trainingSetupScreen");
        if (target === "mock") showScreen("instructionsScreen");
        if (target === "review") openLatestReview();
      });
    });

    $all(".track-card").forEach(btn => {
      btn.addEventListener("click", () => {
        trainingSelection.subject = btn.dataset.subject;
        $all(".track-card").forEach(node => node.classList.remove("active"));
        btn.classList.add("active");
        refreshTrainingButtons();
      });
    });

    $all(".seg-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        trainingSelection.order = btn.dataset.order;
        $all(".seg-btn").forEach(node => node.classList.remove("active"));
        btn.classList.add("active");
      });
    });

    el.startTrainingButton.addEventListener("click", () => startTrainingSession("fresh"));
    el.continueTrainingButton.addEventListener("click", continueTrainingSession);
    el.retryWrongButton.addEventListener("click", () => startTrainingSession("wrong"));
    el.retryFlaggedButton.addEventListener("click", () => startTrainingSession("flagged"));
    el.backToDashboardFromTraining.addEventListener("click", () => showScreen("dashboardScreen"));
    el.backToDashboardFromInstructions.addEventListener("click", () => showScreen("dashboardScreen"));
    el.startMockButton.addEventListener("click", startMockSession);

    el.prevButton.addEventListener("click", () => moveQuestion(-1));
    el.nextButton.addEventListener("click", () => moveQuestion(1));
    el.flagButton.addEventListener("click", toggleFlag);
    el.submitSessionButton.addEventListener("click", () => submitSession(false));
    el.retakeButton.addEventListener("click", handleRetake);
    el.reviewToDashboardButton.addEventListener("click", () => showScreen("dashboardScreen"));

    refreshTrainingButtons();
  }

  function handleAccess() {
    const password = el.passwordInput.value.trim();
    const now = new Date();
    const start = new Date(config.access.subscriberStartDate);
    const end = new Date(config.access.subscriberEndDate);
    let role = null;

    if (password && password === config.access.adminPassword) {
      role = "admin";
    } else if (password && password === config.access.subscriberPassword && now >= start && now <= end) {
      role = "subscriber";
    }

    if (!role) {
      el.gateMessage.textContent = "Access not available. Check the password and try again.";
      return;
    }

    writeJson(storage.access, { authorized: true, role, timestamp: Date.now() });
    el.passwordInput.value = "";
    showScreen("dashboardScreen");
  }

  function renderTrainingCounts() {
    el.trainingCountGrid.innerHTML = "";
    config.trainingCounts.forEach(value => {
      const button = document.createElement("button");
      button.className = `count-chip${value === trainingSelection.count ? " active" : ""}`;
      button.textContent = value === "all" ? "All available" : value;
      button.addEventListener("click", () => {
        trainingSelection.count = value;
        renderTrainingCounts();
      });
      el.trainingCountGrid.appendChild(button);
    });
  }

  function refreshTrainingButtons() {
    const stats = readJson(storage.trainingStats, {});
    const subjectStats = stats[trainingSelection.subject] || {};
    const active = readJson(storage.activeTraining, null);
    el.continueTrainingButton.disabled = !(active && active.subjectKey === trainingSelection.subject);
    el.retryWrongButton.disabled = !((subjectStats.incorrectIds || []).length);
    el.retryFlaggedButton.disabled = !((subjectStats.flaggedIds || []).length);
  }

  function startTrainingSession(mode) {
    const source = getBank(trainingSelection.subject);
    const stats = readJson(storage.trainingStats, {});
    const subjectStats = stats[trainingSelection.subject] || {};
    let selected = [];
    if (mode === "wrong") {
      const wrongIds = new Set(subjectStats.incorrectIds || []);
      selected = source.filter(question => wrongIds.has(question.id));
    } else if (mode === "flagged") {
      const flaggedIds = new Set(subjectStats.flaggedIds || []);
      selected = source.filter(question => flaggedIds.has(question.id));
    } else {
      selected = [...source];
      if (trainingSelection.order === "random") shuffle(selected);
    }

    if (mode !== "wrong" && mode !== "flagged" && trainingSelection.order === "sequential") {
      selected = [...source];
    }

    if (mode === "wrong" || mode === "flagged") {
      if (!selected.length) return;
      if (trainingSelection.order === "random") shuffle(selected);
    }

    const count = trainingSelection.count === "all" ? selected.length : Math.min(Number(trainingSelection.count), selected.length);
    const questions = selected.slice(0, count).map(cloneAndShuffleQuestion);
    currentSession = {
      id: cryptoRandom(),
      mode: "training",
      subjectKey: trainingSelection.subject,
      title: `${labels[trainingSelection.subject]} Training`,
      questions,
      currentIndex: 0,
      answers: {},
      flags: {},
      submitted: false,
      trainingOrder: trainingSelection.order,
      feedbackShown: false
    };
    writeJson(storage.activeTraining, currentSession);
    openSession();
  }

  function continueTrainingSession() {
    const active = readJson(storage.activeTraining, null);
    if (!active || active.submitted) return;
    currentSession = active;
    openSession();
  }

  function startMockSession() {
    const history = readJson(storage.mockHistory, defaultMockHistory());
    const selected = {
      psr: uniqueDraw("psr", config.mockComposition.psr, history),
      fr: uniqueDraw("fr", config.mockComposition.fr, history),
      mixed: uniqueDraw("mixed", config.mockComposition.mixed, history),
      cadre: uniqueDraw("cadre", config.mockComposition.cadre, history)
    };
    const reservedIds = {
      psr: selected.psr.map(question => question.id),
      fr: selected.fr.map(question => question.id),
      mixed: selected.mixed.map(question => question.id),
      cadre: selected.cadre.map(question => question.id)
    };
    const merged = [...selected.psr, ...selected.fr, ...selected.mixed, ...selected.cadre]
      .map(cloneAndShuffleQuestion);
    shuffle(merged);

    currentSession = {
      id: cryptoRandom(),
      mode: "mock",
      title: "Mock Examination",
      questions: merged,
      currentIndex: 0,
      answers: {},
      flags: {},
      submitted: false,
      startedAt: Date.now(),
      expiresAt: Date.now() + config.examDurationMinutes * 60 * 1000,
      reservedIds,
      feedbackShown: false
    };

    history.lastReservedIds = reservedIds;
    writeJson(storage.mockHistory, history);
    writeJson(storage.activeMock, currentSession);
    openSession();
    startTimer();
  }

  function uniqueDraw(subjectKey, count, history) {
    const bank = getBank(subjectKey);
    const usedSet = new Set(history.used[subjectKey] || []);
    const lastSet = new Set((history.lastReservedIds && history.lastReservedIds[subjectKey]) || []);
    const unseen = bank.filter(question => !usedSet.has(question.id));
    if (unseen.length >= count) return sample(unseen, count);

    const selected = [...unseen];
    const selectedIds = new Set(selected.map(question => question.id));
    let remaining = count - selected.length;

    let pool = bank.filter(question => !selectedIds.has(question.id) && !lastSet.has(question.id));
    shuffle(pool);
    selected.push(...pool.slice(0, remaining));
    remaining = count - selected.length;

    if (remaining > 0) {
      pool = bank.filter(question => !selectedIds.has(question.id) && !selected.some(item => item.id === question.id));
      shuffle(pool);
      selected.push(...pool.slice(0, remaining));
    }
    return selected.slice(0, count);
  }

  function openSession() {
    showScreen("sessionScreen");
    renderSession();
    if (currentSession.mode === "mock") {
      startTimer();
    } else {
      stopTimer();
      el.timerPill.textContent = "Training";
      el.timerPill.classList.remove("low");
    }
  }

  function renderSession() {
    if (!currentSession) return;
    const question = currentSession.questions[currentSession.currentIndex];
    const gradientIndex = currentSession.currentIndex % gradients;
    el.questionCard.className = `question-card glass-panel gradient-${gradientIndex}`;
    el.sessionModeLabel.textContent = currentSession.mode === "mock" ? "Mock Exam Mode" : currentSession.title;
    el.sessionProgressText.textContent = `Question ${currentSession.currentIndex + 1} of ${currentSession.questions.length}`;
    el.questionSubjectBadge.textContent = question.subject;
    el.questionTopicBadge.textContent = question.topic || (currentSession.mode === "mock" ? "Timed Assessment" : "Training Practice");
    el.questionText.textContent = question.question;
    el.flagButton.textContent = currentSession.flags[question.id] ? "Unflag" : "Flag";
    el.optionsList.innerHTML = "";

    question.options.forEach((option, index) => {
      const button = document.createElement("button");
      button.className = "option-btn";
      const selected = currentSession.answers[question.id];
      if (selected === index) button.classList.add("selected");
      if (currentSession.mode === "training" && currentSession.feedbackShown) {
        if (index === question.answer) button.classList.add("correct");
        if (selected === index && selected !== question.answer) button.classList.add("incorrect");
      }
      button.innerHTML = `<span class="option-label">${String.fromCharCode(65 + index)}.</span>${escapeHtml(option)}`;
      button.addEventListener("click", () => selectOption(index));
      el.optionsList.appendChild(button);
    });

    renderFeedback();
    renderPalette();
    syncSessionStorage();
  }

  function renderFeedback() {
    if (currentSession.mode !== "training") {
      el.feedbackPanel.classList.remove("active");
      el.feedbackPanel.innerHTML = "";
      return;
    }
    const question = currentSession.questions[currentSession.currentIndex];
    const selected = currentSession.answers[question.id];
    if (selected === undefined || !currentSession.feedbackShown) {
      el.feedbackPanel.classList.remove("active");
      el.feedbackPanel.innerHTML = "";
      return;
    }
    const correct = selected === question.answer;
    const reference = question.reference ? `<div class="feedback-text"><strong>Reference:</strong> ${escapeHtml(question.reference)}</div>` : "";
    el.feedbackPanel.innerHTML = `
      <div class="feedback-title">${correct ? "Correct" : "Incorrect"}</div>
      <div class="feedback-text">${escapeHtml(question.explanation || "No explanation provided.")}</div>
      ${reference}
    `;
    el.feedbackPanel.classList.add("active");
  }

  function renderPalette() {
    el.paletteGrid.innerHTML = "";
    currentSession.questions.forEach((question, index) => {
      const button = document.createElement("button");
      button.className = "palette-btn";
      const hasAnswer = currentSession.answers[question.id] !== undefined;
      const flagged = Boolean(currentSession.flags[question.id]);
      if (index === currentSession.currentIndex) {
        button.classList.add("current");
      } else if (hasAnswer) {
        button.classList.add("answered");
      } else if (flagged) {
        button.classList.add("flagged");
      } else {
        button.classList.add("unanswered");
      }
      if (flagged && hasAnswer && index !== currentSession.currentIndex) {
        button.classList.remove("answered");
        button.classList.add("flagged");
      }
      button.textContent = index + 1;
      button.addEventListener("click", () => {
        currentSession.currentIndex = index;
        currentSession.feedbackShown = true;
        renderSession();
      });
      el.paletteGrid.appendChild(button);
    });
  }

  function selectOption(index) {
    const question = currentSession.questions[currentSession.currentIndex];
    currentSession.answers[question.id] = index;
    if (currentSession.mode === "training") {
      currentSession.feedbackShown = true;
      updateTrainingStats(question);
    }
    renderSession();
  }

  function updateTrainingStats(question) {
    const stats = readJson(storage.trainingStats, {});
    const subjectStats = stats[currentSession.subjectKey] || { incorrectIds: [], flaggedIds: [] };
    const selected = currentSession.answers[question.id];
    if (selected !== question.answer) {
      addUnique(subjectStats.incorrectIds, question.id);
    } else {
      removeValue(subjectStats.incorrectIds, question.id);
    }
    subjectStats.flaggedIds = Object.keys(currentSession.flags).filter(id => currentSession.flags[id]);
    stats[currentSession.subjectKey] = subjectStats;
    writeJson(storage.trainingStats, stats);
  }

  function moveQuestion(step) {
    const nextIndex = clamp(currentSession.currentIndex + step, 0, currentSession.questions.length - 1);
    if (nextIndex === currentSession.currentIndex) return;
    currentSession.currentIndex = nextIndex;
    currentSession.feedbackShown = currentSession.mode === "training";
    renderSession();
  }

  function toggleFlag() {
    const question = currentSession.questions[currentSession.currentIndex];
    currentSession.flags[question.id] = !currentSession.flags[question.id];
    if (!currentSession.flags[question.id]) delete currentSession.flags[question.id];
    if (currentSession.mode === "training") {
      updateTrainingStats(question);
    }
    renderSession();
  }

  let timerHandle = null;

  function startTimer() {
    stopTimer();
    if (!currentSession || currentSession.mode !== "mock") return;
    updateTimer();
    timerHandle = window.setInterval(updateTimer, 1000);
  }

  function stopTimer() {
    if (timerHandle) {
      window.clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function updateTimer() {
    if (!currentSession || currentSession.mode !== "mock") return;
    const remaining = Math.max(0, currentSession.expiresAt - Date.now());
    el.timerPill.textContent = formatDuration(remaining);
    el.timerPill.classList.toggle("low", remaining <= 5 * 60 * 1000);
    syncSessionStorage();
    if (remaining === 0) submitSession(true);
  }

  function submitSession(autoSubmitted) {
    if (!currentSession || currentSession.submitted) return;
    currentSession.submitted = true;
    stopTimer();

    if (currentSession.mode === "mock") {
      const history = readJson(storage.mockHistory, defaultMockHistory());
      ["psr", "fr", "mixed", "cadre"].forEach(key => {
        history.used[key] = uniqueMerge(history.used[key] || [], currentSession.reservedIds[key] || []);
      });
      history.attemptCount = (history.attemptCount || 0) + 1;
      history.lastAttemptIds = currentSession.questions.map(question => question.id);
      writeJson(storage.mockHistory, history);
      localStorage.removeItem(storage.activeMock);
    } else {
      localStorage.removeItem(storage.activeTraining);
    }

    reviewState = buildReview(currentSession, autoSubmitted);
    writeJson(storage.latestReview, reviewState);
    renderReview(reviewState);
    showScreen("reviewScreen");
    currentSession = null;
    renderResumeRow();
    refreshTrainingButtons();
  }

  function buildReview(session, autoSubmitted) {
    const questions = session.questions;
    const answers = session.answers;
    const subjectTotals = {};
    let correct = 0;
    let incorrect = 0;
    let unanswered = 0;

    questions.forEach(question => {
      const key = normalizeSubject(question.subject);
      subjectTotals[key] = subjectTotals[key] || { label: question.subject, total: 0, correct: 0 };
      subjectTotals[key].total += 1;
      const selected = answers[question.id];
      if (selected === undefined) {
        unanswered += 1;
      } else if (selected === question.answer) {
        correct += 1;
        subjectTotals[key].correct += 1;
      } else {
        incorrect += 1;
      }
    });

    const total = questions.length;
    const percentage = total ? Math.round((correct / total) * 100) : 0;
    const ranked = Object.values(subjectTotals).sort((a, b) => (b.correct / b.total) - (a.correct / a.total));
    const strengths = ranked.filter(item => item.total && item.correct / item.total >= 0.6).map(item => item.label);
    const weaknesses = ranked.filter(item => item.total && item.correct / item.total < 0.5).map(item => item.label);

    return {
      id: session.id,
      mode: session.mode,
      title: session.title,
      total,
      correct,
      incorrect,
      unanswered,
      percentage,
      autoSubmitted,
      submittedAt: Date.now(),
      subjectTotals,
      strengths,
      weaknesses,
      questions: questions.map(question => ({
        id: question.id,
        subject: question.subject,
        question: question.question,
        options: question.options,
        selected: answers[question.id],
        answer: question.answer,
        explanation: question.explanation,
        reference: question.reference || ""
      }))
    };
  }

  function renderReview(review) {
    el.reviewModeLabel.textContent = review.mode === "mock" ? "Performance Review" : "Training Review";
    el.reviewSummaryText.textContent = review.autoSubmitted
      ? "Your session was auto-submitted at 00:00."
      : "Your session has been submitted successfully.";
    el.summaryGrid.innerHTML = [
      summaryCard("Score", `${review.correct}/${review.total}`),
      summaryCard("Percentage", `${review.percentage}%`),
      summaryCard("Correct", review.correct),
      summaryCard("Incorrect", review.incorrect),
      summaryCard("Unanswered", review.unanswered)
    ].join("");

    el.breakdownGrid.innerHTML = Object.values(review.subjectTotals).map(item => {
      const pct = item.total ? Math.round((item.correct / item.total) * 100) : 0;
      return `
        <div class="breakdown-card">
          <div class="summary-label">${escapeHtml(item.label)}</div>
          <div class="summary-value">${item.correct}/${item.total}</div>
          <div class="detail-text">${pct}%</div>
        </div>
      `;
    }).join("");

    el.strengthAreas.textContent = review.strengths.length ? review.strengths.join(", ") : "Not enough high-performance data yet.";
    el.weakAreas.textContent = review.weaknesses.length ? review.weaknesses.join(", ") : "No clear weak area identified yet.";

    el.reviewList.innerHTML = review.questions.map((question, index) => {
      const selectedText = question.selected === undefined ? "No answer selected" : `${letter(question.selected)}. ${escapeHtml(question.options[question.selected])}`;
      const correctText = `${letter(question.answer)}. ${escapeHtml(question.options[question.answer])}`;
      const good = question.selected === question.answer;
      const reference = question.reference ? `<div class="review-row"><strong>Reference:</strong> ${escapeHtml(question.reference)}</div>` : "";
      return `
        <article class="review-card">
          <div class="review-question">${index + 1}. ${escapeHtml(question.question)}</div>
          <div class="review-row"><strong>Subject:</strong> ${escapeHtml(question.subject)}</div>
          <div class="review-row ${good ? "review-answer-good" : "review-answer-bad"}"><strong>Your Answer:</strong> ${selectedText}</div>
          <div class="review-row review-answer-good"><strong>Correct Answer:</strong> ${correctText}</div>
          <div class="review-row"><strong>Explanation:</strong> ${escapeHtml(question.explanation || "No explanation provided.")}</div>
          ${reference}
        </article>
      `;
    }).join("");

    el.retakeButton.textContent = review.mode === "mock" ? "Retake / Restart" : "Restart Training";
    reviewState = review;
  }

  function openLatestReview() {
    reviewState = readJson(storage.latestReview, null);
    if (!reviewState) {
      alert("No completed session to review yet.");
      return;
    }
    renderReview(reviewState);
    showScreen("reviewScreen");
  }

  function handleRetake() {
    if (!reviewState) return;
    if (reviewState.mode === "mock") {
      startMockSession();
      return;
    }
    showScreen("trainingSetupScreen");
  }

  function renderResumeRow() {
    const activeMock = readJson(storage.activeMock, null);
    const activeTraining = readJson(storage.activeTraining, null);
    el.resumeRow.innerHTML = "";

    if (activeMock && !activeMock.submitted && activeMock.expiresAt > Date.now()) {
      const button = document.createElement("button");
      button.className = "btn btn-secondary";
      button.textContent = "Resume Active Mock";
      button.addEventListener("click", () => {
        currentSession = activeMock;
        openSession();
      });
      el.resumeRow.appendChild(button);
    } else {
      localStorage.removeItem(storage.activeMock);
    }

    if (activeTraining && !activeTraining.submitted) {
      const button = document.createElement("button");
      button.className = "btn btn-secondary";
      button.textContent = `Resume ${labels[activeTraining.subjectKey] || "Training"}`;
      button.addEventListener("click", () => {
        currentSession = activeTraining;
        openSession();
      });
      el.resumeRow.appendChild(button);
    }
  }

  function syncSessionStorage() {
    if (!currentSession) return;
    if (currentSession.mode === "mock") {
      writeJson(storage.activeMock, currentSession);
    } else {
      writeJson(storage.activeTraining, currentSession);
    }
  }

  function showScreen(id) {
    screens.forEach(screenId => {
      const node = document.getElementById(screenId);
      if (!node) return;
      node.classList.toggle("active", screenId === id);
    });
    if (id !== "sessionScreen") stopTimer();
    renderResumeRow();
    refreshTrainingButtons();
  }

  function getBank(key) {
    return banks[key].map(question => ({ ...question }));
  }

  function cloneAndShuffleQuestion(question) {
    const clone = JSON.parse(JSON.stringify(question));
    const pairs = clone.options.map((text, index) => ({ text, originalIndex: index }));
    shuffle(pairs);
    clone.options = pairs.map(pair => pair.text);
    clone.answer = pairs.findIndex(pair => pair.originalIndex === question.answer);
    return clone;
  }

  function summaryCard(label, value) {
    return `
      <div class="summary-card">
        <div class="summary-label">${label}</div>
        <div class="summary-value">${value}</div>
      </div>
    `;
  }

  function defaultMockHistory() {
    return { used: { psr: [], fr: [], mixed: [], cadre: [] }, lastReservedIds: {}, attemptCount: 0 };
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function $(selector) {
    return document.querySelector(selector);
  }

  function $all(selector) {
    return Array.from(document.querySelectorAll(selector));
  }

  function text(id, value) {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  }

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function sample(list, count) {
    const clone = [...list];
    shuffle(clone);
    return clone.slice(0, count);
  }

  function addUnique(list, value) {
    if (!list.includes(value)) list.push(value);
  }

  function removeValue(list, value) {
    const index = list.indexOf(value);
    if (index >= 0) list.splice(index, 1);
  }

  function uniqueMerge(left, right) {
    return Array.from(new Set([...(left || []), ...(right || [])]));
  }

  function normalizeSubject(subject) {
    const value = String(subject || "").toLowerCase();
    if (value.includes("public")) return "psr";
    if (value === "psr") return "psr";
    if (value.includes("financial")) return "fr";
    if (value.includes("mixed")) return "mixed";
    if (value.includes("procurement")) return "cadre";
    return "other";
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function formatDuration(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
    const seconds = String(totalSeconds % 60).padStart(2, "0");
    return `${minutes}:${seconds}`;
  }

  function letter(index) {
    return String.fromCharCode(65 + index);
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function cryptoRandom() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }
})();
