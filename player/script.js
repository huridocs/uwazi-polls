/* Poll player — ?poll=<sharedId> (defaults to GTI 2026)
 * Expects PollRequired + PollExport + PollI18n (lib/) when published via seed:pages.
 */
(function () {
  var PR = typeof PollRequired !== "undefined" ? PollRequired : null;
  var PE = typeof PollExport !== "undefined" ? PollExport : null;
  var I18N = typeof PollI18n !== "undefined" ? PollI18n : null;
  var NS = "[Poll] ";
  var CONFIG = {
    defaultPollId: "",
    templates: {
      Option: "",
      Poll: "",
      Section: "",
      Question: "",
      Session: "",
      Answer: "",
    },
    templateNames: {
      Option: NS + "Option",
      Poll: NS + "Poll",
      Section: NS + "Section",
      Question: NS + "Question",
      Session: NS + "Session",
      Answer: NS + "Answer",
    },
    thesaurusNames: {
      qType: NS + "Question type",
      yesNo: NS + "Yes No",
      sessionStatus: NS + "Session status",
    },
    qType: {
      choice: "",
      free_text: "",
      numeric: "",
      date: "",
      choice_and_text: "",
      instructions: "",
    },
    yesNo: {
      yes: "",
      no: "",
    },
    sessionStatus: {
      in_progress: "",
      accepted: "",
    },
  };

  var root = document.getElementById("poll-player");
  if (!root) return;
  var titleEl = document.getElementById("pp-title");
  var previewBannerEl = document.getElementById("pp-preview-banner");
  var cardEl = document.getElementById("pp-card") || root;

  var state = {
    pollId: null,
    poll: null,
    sectionsById: {},
    items: [], // ordered walk: { question, section }
    index: 0,
    user: null,
    session: null,
    token: null,
    /** Admin Open link: browse answers without writing. */
    preview: false,
    answersByQuestion: {},
    busy: false,
    done: false,
    /** After accept: thank-you until respondent opens TOC/review. */
    reviewMode: false,
    tocOpen: false,
    /** Multi-select TOC filters; empty/all-false = show everything. */
    tocFilters: { answered: false, pending: false, instructions: false },
    /** Active UI/content locale (Uwazi path + installed languages). */
    locale: "en",
  };

  function t(key, vars) {
    if (I18N) return I18N.t(state.locale, key, vars);
    return key;
  }

  function entityLanguage() {
    return state.locale || "en";
  }

  async function resolveActiveLocale() {
    var pathLocale = I18N ? I18N.localeFromPath(window.location.pathname) : "";
    var installed = [];
    var defaultLocale = "en";
    try {
      var settings = await api("GET", "/api/settings");
      var langs = (settings && settings.languages) || [];
      installed = langs
        .map(function (l) {
          return l && l.key;
        })
        .filter(Boolean);
      var def = langs.find(function (l) {
        return l && l.default;
      });
      if (def && def.key) defaultLocale = def.key;
    } catch (e) {
      /* keep defaults */
    }
    state.locale = I18N
      ? I18N.resolveLocale({
          pathLocale: pathLocale,
          installedLocales: installed,
          defaultLocale: defaultLocale,
        })
      : pathLocale || defaultLocale || "en";
    applyStaticChrome();
  }

  function applyStaticChrome() {
    if (previewBannerEl) {
      previewBannerEl.textContent = t("preview_banner");
    }
    var status = document.getElementById("pp-status");
    if (status) status.textContent = t("loading");
  }

  function isReadOnly() {
    return !!(state.preview || state.done);
  }

  function tocItemStatus(q) {
    if (questionType(q) === "instructions") return "instructions";
    if (state.answersByQuestion[q.sharedId]) return "answered";
    return "pending";
  }

  function tocFiltersActive() {
    var f = state.tocFilters;
    return !!(f.answered || f.pending || f.instructions);
  }

  function tocItemVisible(status) {
    if (!tocFiltersActive()) return true;
    return !!state.tocFilters[status];
  }

  function metaList(entity, name) {
    var m = entity && entity.metadata && entity.metadata[name];
    return Array.isArray(m) ? m : [];
  }

  function metaEntry(entity, name) {
    var m = metaList(entity, name);
    return m.length ? m[0] : null;
  }

  function metaVal(entity, name) {
    var entry = metaEntry(entity, name);
    return entry && entry.value !== undefined ? entry.value : undefined;
  }

  function metaLabel(entity, name) {
    var entry = metaEntry(entity, name);
    if (!entry) return undefined;
    return entry.label || entry.value;
  }

  function typeKeyFromId(id) {
    var map = CONFIG.qType;
    for (var k in map) if (map[k] === id) return k;
    var label = null;
    return label;
  }

  function questionType(q) {
    var entry = metaEntry(q, "poll_type");
    if (!entry) return null;
    if (entry.label) {
      var lab = String(entry.label).toLowerCase().replace(/\s+/g, "_");
      if (lab === "instructions") return "instructions";
      if (lab === "choice") return "choice";
      if (lab === "free_text" || lab === "free text") return "free_text";
      if (lab === "choice_and_text" || lab === "choice + other field")
        return "choice_and_text";
      if (lab === "numeric") return "numeric";
      if (lab === "date") return "date";
    }
    for (var k in CONFIG.qType) {
      if (CONFIG.qType[k] === entry.value) return k;
    }
    return null;
  }

  function isAnswerable(q) {
    var t = questionType(q);
    return t && t !== "instructions";
  }

  function questionIsRequired(q) {
    if (PR) return PR.isQuestionRequired(q, CONFIG.yesNo, questionType);
    if (!isAnswerable(q)) return false;
    var raw = metaVal(q, "poll_required");
    if (raw === undefined || raw === null || raw === "") return true;
    return raw !== CONFIG.yesNo.no;
  }

  function allowMultiple(q) {
    return metaVal(q, "poll_allow_multiple") === CONFIG.yesNo.yes;
  }

  function api(method, path, body) {
    var opts = {
      method: method,
      credentials: "same-origin",
      headers: {
        "X-Requested-With": "XMLHttpRequest",
        Accept: "application/json",
        "Content-Language": entityLanguage(),
      },
    };
    if (body !== undefined) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    return fetch(path, opts).then(function (res) {
      return res.text().then(function (text) {
        var data;
        try {
          data = text ? JSON.parse(text) : null;
        } catch (e) {
          data = text;
        }
        if (!res.ok) {
          var msg =
            (data && (data.error || data.prettyMessage || data.message)) ||
            res.statusText ||
            "Request failed";
          throw new Error(msg);
        }
        return data;
      });
    });
  }

  function nameEq(a, b) {
    return (
      String(a || "")
        .trim()
        .toLowerCase() ===
      String(b || "")
        .trim()
        .toLowerCase()
    );
  }

  function findByName(rows, name) {
    return (rows || []).find(function (row) {
      return nameEq(row.name, name);
    });
  }

  function findThesaurusValueByLabel(thesaurus, label) {
    var values = (thesaurus && thesaurus.values) || [];
    for (var i = 0; i < values.length; i++) {
      var v = values[i];
      if (nameEq(v.label, label)) return v;
      if (v.values) {
        for (var j = 0; j < v.values.length; j++) {
          if (nameEq(v.values[j].label, label)) return v.values[j];
        }
      }
    }
    return null;
  }

  async function resolveConfigFromInstance() {
    var tplData = await api("GET", "/api/templates");
    var templates = tplData.rows || [];
    Object.keys(CONFIG.templateNames).forEach(function (key) {
      var found = findByName(templates, CONFIG.templateNames[key]);
      if (found && found._id) CONFIG.templates[key] = found._id;
    });
    var missingTpl = Object.keys(CONFIG.templates).filter(function (k) {
      return !CONFIG.templates[k];
    });
    if (missingTpl.length) {
      throw new Error(
        "Missing poll templates: " +
          missingTpl
            .map(function (k) {
              return CONFIG.templateNames[k];
            })
            .join(", ") +
          ". Use Poll admin → Configuration to create them.",
      );
    }

    var thData = await api("GET", "/api/thesauris");
    var thesauri = thData.rows || thData || [];
    function syncValues(thName, target, labels) {
      var th = findByName(thesauri, thName);
      if (!th) throw new Error('Missing thesaurus "' + thName + '".');
      labels.forEach(function (label) {
        var val = findThesaurusValueByLabel(th, label);
        if (!val || !val.id) {
          throw new Error(
            'Missing thesaurus value "' + label + '" in "' + thName + '".',
          );
        }
        target[label] = val.id;
      });
    }
    syncValues(CONFIG.thesaurusNames.qType, CONFIG.qType, [
      "choice",
      "free_text",
      "numeric",
      "date",
      "choice_and_text",
      "instructions",
    ]);
    syncValues(CONFIG.thesaurusNames.yesNo, CONFIG.yesNo, ["yes", "no"]);
    syncValues(CONFIG.thesaurusNames.sessionStatus, CONFIG.sessionStatus, [
      "in_progress",
      "accepted",
    ]);
  }

  function getUser() {
    try {
      var u = window.store.getState().user;
      return u && u.toJS ? u.toJS() : u;
    } catch (e) {
      return null;
    }
  }

  function setPollTitle(title) {
    if (!titleEl) return;
    if (title) {
      titleEl.hidden = false;
      titleEl.textContent = title;
    } else {
      titleEl.hidden = true;
      titleEl.textContent = "";
    }
  }

  function setPreviewBanner(visible) {
    if (!previewBannerEl) return;
    previewBannerEl.hidden = !visible;
    root.classList.toggle("pp-is-preview", !!visible);
  }

  function renderShell(html) {
    cardEl.innerHTML = html;
  }

  function setBusy(busy) {
    state.busy = busy;
    var buttons = root.querySelectorAll("button");
    for (var i = 0; i < buttons.length; i++) buttons[i].disabled = busy;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function currentItem() {
    return state.items[state.index];
  }

  function shortQuestionLabel(q) {
    var text = metaVal(q, "poll_question_text") || q.title || "";
    var line =
      String(text)
        .split("\n")
        .map(function (s) {
          return s.trim();
        })
        .filter(Boolean)[0] || "Item";
    return line.length > 72 ? line.slice(0, 69) + "…" : line;
  }

  function sectionStats(sectionSharedId) {
    var total = 0;
    var answered = 0;
    state.items.forEach(function (item) {
      if (item.section.sharedId !== sectionSharedId) return;
      if (!isAnswerable(item.question)) return;
      total += 1;
      if (state.answersByQuestion[item.question.sharedId]) answered += 1;
    });
    return { total: total, answered: answered };
  }

  function overallAnswerStats() {
    var total = 0;
    var answered = 0;
    state.items.forEach(function (item) {
      if (!isAnswerable(item.question)) return;
      total += 1;
      if (state.answersByQuestion[item.question.sharedId]) answered += 1;
    });
    return { total: total, answered: answered };
  }

  function sessionStatusKey() {
    var id = metaVal(state.session, "poll_session_status");
    if (id === CONFIG.sessionStatus.accepted) return "accepted";
    if (id === CONFIG.sessionStatus.in_progress) return "in_progress";
    return id ? String(id) : "";
  }

  function answerToExportPayload(q, answerEntity) {
    if (!answerEntity) return null;
    var type = questionType(q);
    if (!type || type === "instructions") return null;
    var payload = {};
    if (type === "choice" || type === "choice_and_text") {
      var avail = Object.create(null);
      metaList(q, "poll_available_options").forEach(function (o) {
        if (o && o.value !== undefined) {
          avail[o.value] = o.label || String(o.value);
        }
      });
      payload.selectedLabels = metaList(answerEntity, "poll_selected_options")
        .map(function (o) {
          if (!o) return "";
          if (o.label) return String(o.label);
          return avail[o.value] || String(o.value || "");
        })
        .filter(Boolean);
      if (type === "choice_and_text") {
        payload.text = metaVal(answerEntity, "poll_text") || "";
      }
      if (!payload.selectedLabels.length && !payload.text) return null;
      return payload;
    }
    if (type === "free_text") {
      var text = metaVal(answerEntity, "poll_text");
      if (text === undefined || text === null || text === "") return null;
      return { text: String(text) };
    }
    if (type === "numeric") {
      var num = metaVal(answerEntity, "poll_numeric");
      if (num === undefined || num === null || num === "") return null;
      return { numeric: num };
    }
    if (type === "date") {
      var date = metaVal(answerEntity, "poll_date");
      if (date === undefined || date === null || date === "") return null;
      return { date: date };
    }
    return null;
  }

  function buildExportSnapshot() {
    var sess = state.session || {};
    return {
      poll: {
        title: (state.poll && state.poll.title) || "",
        sharedId: state.pollId || (state.poll && state.poll.sharedId) || "",
      },
      session: {
        sharedId: sess.sharedId || "",
        respondent:
          metaVal(sess, "poll_respondent") ||
          (state.user && state.user.username) ||
          sess.title ||
          "",
        status: sessionStatusKey(),
        token: metaVal(sess, "poll_token") || state.token || "",
      },
      items: (state.items || []).map(function (item) {
        var q = item.question;
        var sec = item.section;
        var type = questionType(q);
        return {
          sectionNumber: metaVal(sec, "poll_number"),
          sectionTitle: (sec && sec.title) || "",
          questionSharedId: q.sharedId,
          questionNumber: metaVal(q, "poll_number"),
          questionText: metaVal(q, "poll_question_text") || q.title || "",
          questionType: type,
          required: questionIsRequired(q),
          answer: answerToExportPayload(q, state.answersByQuestion[q.sharedId]),
        };
      }),
    };
  }

  function requireExport() {
    if (!PE) {
      throw new Error(
        "Export helpers missing (PollExport). Re-publish player via yarn seed:pages.",
      );
    }
    return PE;
  }

  function downloadTextFile(filename, text, mime) {
    var blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  function safeExportBasename() {
    var poll = String((state.poll && state.poll.title) || "poll")
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40);
    var who = String(
      metaVal(state.session, "poll_respondent") ||
        (state.session && state.session.title) ||
        "session",
    )
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 30);
    return (poll || "poll") + "-" + (who || "session");
  }

  function exportSessionCsv() {
    var exportApi = requireExport();
    var csv = exportApi.buildLongCsv(buildExportSnapshot());
    downloadTextFile(
      safeExportBasename() + "-answers.csv",
      csv,
      "text/csv;charset=utf-8",
    );
  }

  function exportSessionPrint() {
    var exportApi = requireExport();
    var html = exportApi.buildPrintHtml(buildExportSnapshot());
    var w = window.open("", "_blank");
    if (!w) {
      window.alert(t("popup_blocked"));
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(function () {
      try {
        w.print();
      } catch (e) {
        /* ignore */
      }
    }, 300);
  }

  function tocExportButtonsHtml() {
    return (
      '<div class="pp-toc-export">' +
      '<button type="button" class="pp-btn-secondary" id="pp-export-print">' +
      escapeHtml(t("print")) +
      "</button>" +
      '<button type="button" class="pp-btn-secondary" id="pp-export-csv">' +
      escapeHtml(t("download_csv")) +
      "</button>" +
      "</div>"
    );
  }

  function bindTocExportButtons() {
    var printBtn = document.getElementById("pp-export-print");
    if (printBtn) {
      printBtn.addEventListener("click", function () {
        try {
          exportSessionPrint();
        } catch (e) {
          window.alert(e.message || String(e));
        }
      });
    }
    var csvBtn = document.getElementById("pp-export-csv");
    if (csvBtn) {
      csvBtn.addEventListener("click", function () {
        try {
          exportSessionCsv();
        } catch (e) {
          window.alert(e.message || String(e));
        }
      });
    }
  }

  function enterReviewMode() {
    state.reviewMode = true;
    state.tocOpen = true;
    renderView();
  }

  function tocToggleButton() {
    var label = state.tocOpen ? t("back_to_question") : t("contents");
    var icon = state.tocOpen
      ? '<svg class="pp-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>'
      : '<svg class="pp-icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z"/></svg>';
    return (
      '<button type="button" class="pp-toc-toggle" id="pp-toc-toggle" title="' +
      label +
      '" aria-label="' +
      label +
      '">' +
      icon +
      "<span>" +
      label +
      "</span></button>"
    );
  }

  function sectionGuidanceItems(sectionSharedId) {
    var out = [];
    state.items.forEach(function (item) {
      if (item.section.sharedId !== sectionSharedId) return;
      if (questionType(item.question) !== "instructions") return;
      out.push(item.question);
    });
    return out;
  }

  function sectionGuidanceLinkHtml() {
    return (
      '<button type="button" class="pp-link pp-guidance-corner" id="pp-section-guidance">' +
      escapeHtml(t("section_instructions")) +
      "</button>"
    );
  }

  function closeGuidanceModal() {
    var el = document.getElementById("pp-guidance-backdrop");
    if (el && el.parentNode) el.parentNode.removeChild(el);
    root.classList.remove("pp-has-modal");
  }

  function openGuidanceModal() {
    closeGuidanceModal();
    var item = currentItem();
    if (!item) return;
    var section = item.section;
    var guidance = sectionGuidanceItems(section.sharedId);
    var title = t("section_prefix", {
      number: metaVal(section, "poll_number") || "",
      title: section.title || t("instructions"),
    });
    var html = "";
    html +=
      '<div class="pp-guidance-backdrop" id="pp-guidance-backdrop" role="presentation">';
    html +=
      '<div class="pp-guidance-modal" role="dialog" aria-modal="true" aria-labelledby="pp-guidance-title">';
    html += '<div class="pp-guidance-modal-head">';
    html += '<h2 id="pp-guidance-title">' + escapeHtml(title) + "</h2>";
    html +=
      '<button type="button" class="pp-btn" id="pp-guidance-close" aria-label="' +
      escapeHtml(t("close")) +
      '">' +
      escapeHtml(t("close")) +
      "</button>";
    html += "</div>";
    html += '<div class="pp-guidance-modal-body">';
    if (!guidance.length) {
      html +=
        '<p class="pp-muted">' +
        escapeHtml(t("no_section_instructions")) +
        "</p>";
    } else {
      guidance.forEach(function (q) {
        var qText = metaVal(q, "poll_question_text") || q.title || "";
        html +=
          '<div class="pp-instructions"><div class="pp-qtext">' +
          escapeHtml(qText) +
          "</div></div>";
      });
    }
    html += "</div></div></div>";

    var wrap = document.createElement("div");
    wrap.innerHTML = html;
    var backdrop = wrap.firstChild;
    root.classList.add("pp-has-modal");
    root.appendChild(backdrop);

    function close() {
      closeGuidanceModal();
    }
    document
      .getElementById("pp-guidance-close")
      .addEventListener("click", close);
    backdrop.addEventListener("click", function (ev) {
      if (ev.target === backdrop) close();
    });
  }

  function bindGuidanceLink() {
    var btn = document.getElementById("pp-section-guidance");
    if (!btn) return;
    btn.addEventListener("click", function () {
      openGuidanceModal();
    });
  }

  function closeAppModal() {
    var el = document.getElementById("pp-app-modal-backdrop");
    if (el && el.parentNode) el.parentNode.removeChild(el);
    // Keep has-modal if guidance still open
    if (!document.getElementById("pp-guidance-backdrop")) {
      root.classList.remove("pp-has-modal");
    }
  }

  /**
   * @param {{ title: string, message: string, confirmLabel?: string, cancelLabel?: string }} opts
   * @returns {Promise<boolean>}
   */
  function openConfirmModal(opts) {
    closeAppModal();
    return new Promise(function (resolve) {
      var html = "";
      html +=
        '<div class="pp-guidance-backdrop" id="pp-app-modal-backdrop" role="presentation">';
      html +=
        '<div class="pp-guidance-modal pp-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="pp-confirm-title">';
      html += '<div class="pp-guidance-modal-head">';
      html +=
        '<h2 id="pp-confirm-title">' +
        escapeHtml(opts.title || t("confirm")) +
        "</h2>";
      html += "</div>";
      html += '<div class="pp-guidance-modal-body">';
      html +=
        '<p class="pp-confirm-message">' +
        escapeHtml(opts.message || "") +
        "</p>";
      html += "</div>";
      html += '<div class="pp-confirm-actions">';
      html +=
        '<button type="button" class="pp-btn" id="pp-confirm-cancel">' +
        escapeHtml(opts.cancelLabel || t("cancel")) +
        "</button>";
      html +=
        '<button type="button" class="pp-btn pp-btn-primary" id="pp-confirm-ok">' +
        escapeHtml(opts.confirmLabel || t("confirm")) +
        "</button>";
      html += "</div></div></div>";

      var wrap = document.createElement("div");
      wrap.innerHTML = html;
      var backdrop = wrap.firstChild;
      root.classList.add("pp-has-modal");
      root.appendChild(backdrop);

      var settled = false;
      function finish(val) {
        if (settled) return;
        settled = true;
        closeAppModal();
        resolve(val);
      }
      document
        .getElementById("pp-confirm-cancel")
        .addEventListener("click", function () {
          finish(false);
        });
      document
        .getElementById("pp-confirm-ok")
        .addEventListener("click", function () {
          finish(true);
        });
      backdrop.addEventListener("click", function (ev) {
        if (ev.target === backdrop) finish(false);
      });
    });
  }

  function progressHtml() {
    var item = currentItem();
    var section = item.section;
    var secNum = metaVal(section, "poll_number") || "?";
    var secTotal = Object.keys(state.sectionsById).length;
    var stats = overallAnswerStats();
    var pct = stats.total
      ? Math.round((stats.answered / stats.total) * 100)
      : 0;
    return (
      '<div class="pp-toolbar">' +
      tocToggleButton() +
      '<div class="pp-progress">' +
      '<div class="pp-bar"><span style="width:' +
      pct +
      '%"></span></div>' +
      "<span>" +
      escapeHtml(
        t("progress_label", {
          secNum: secNum,
          secTotal: secTotal,
          answered: stats.answered,
          total: stats.total,
        }),
      ) +
      "</span>" +
      "</div></div>"
    );
  }

  function orderedSections() {
    return Object.keys(state.sectionsById)
      .map(function (id) {
        return state.sectionsById[id];
      })
      .sort(function (a, b) {
        return (
          (metaVal(a, "poll_number") || 0) - (metaVal(b, "poll_number") || 0)
        );
      });
  }

  function renderToc() {
    var statsAll = overallAnswerStats();
    var html = "";
    html +=
      '<div class="pp-toolbar">' +
      tocToggleButton() +
      tocExportButtonsHtml() +
      "</div>";
    html +=
      '<h2 class="pp-toc-heading">' + escapeHtml(t("toc_heading")) + "</h2>";
    if (state.done) {
      html +=
        '<p class="pp-muted pp-toc-readonly-note">' +
        escapeHtml(t("toc_readonly")) +
        "</p>";
    }
    html +=
      '<p class="pp-muted pp-toc-summary">' +
      escapeHtml(
        t("toc_summary", {
          answered: statsAll.answered,
          total: statsAll.total,
          pct: statsAll.total
            ? Math.round((statsAll.answered / statsAll.total) * 100)
            : 0,
        }),
      ) +
      "</p>";
    function filterPill(key, cls, label) {
      var on = state.tocFilters[key];
      return (
        '<button type="button" class="pp-toc-pill ' +
        cls +
        (on ? " pp-toc-filter-on" : "") +
        '" data-toc-filter="' +
        key +
        '" aria-pressed="' +
        (on ? "true" : "false") +
        '" title="Toggle filter">' +
        label +
        "</button>"
      );
    }
    html +=
      '<p class="pp-toc-legend">' +
      filterPill("answered", "pp-toc-answered", t("answered")) +
      filterPill("pending", "pp-toc-pending", t("not_answered")) +
      filterPill("instructions", "pp-toc-instructions", t("instructions")) +
      '<span class="pp-toc-pill pp-toc-current-mark" title="' +
      escapeHtml(t("current")) +
      '">' +
      escapeHtml(t("current")) +
      "</span>" +
      "</p>";
    if (tocFiltersActive()) {
      html +=
        '<p class="pp-muted pp-toc-filter-hint">' +
        escapeHtml(t("toc_filter_hint")) +
        "</p>";
    }

    orderedSections().forEach(function (section) {
      var st = sectionStats(section.sharedId);
      var pct = st.total ? Math.round((st.answered / st.total) * 100) : 0;
      var sectionItemsHtml = "";
      var visibleCount = 0;
      state.items.forEach(function (item, idx) {
        if (item.section.sharedId !== section.sharedId) return;
        var q = item.question;
        var status = tocItemStatus(q);
        if (!tocItemVisible(status)) return;
        visibleCount += 1;
        var type = questionType(q);
        var current = idx === state.index;
        var cls = "pp-toc-item";
        if (status === "instructions") cls += " pp-toc-instructions";
        else if (status === "answered") cls += " pp-toc-answered";
        else cls += " pp-toc-pending";
        if (current) cls += " pp-toc-current";
        var required = questionIsRequired(q);
        if (required) cls += " pp-toc-required";
        if (required && status === "pending") cls += " pp-toc-required-missing";
        var num = metaVal(q, "poll_number") || "";
        var prefix =
          type === "instructions"
            ? t("info_prefix")
            : t("q_prefix", { number: num });
        sectionItemsHtml +=
          '<li class="pp-toc-item-wrap"><button type="button" class="' +
          cls +
          '" data-index="' +
          idx +
          '"><span class="pp-toc-num">' +
          escapeHtml(prefix) +
          '</span><span class="pp-toc-label">' +
          escapeHtml(shortQuestionLabel(q)) +
          "</span>" +
          (required
            ? '<span class="pp-toc-req" title="' +
              escapeHtml(t("required_mark_title")) +
              '">*</span>'
            : "") +
          "</button></li>";
      });
      if (!visibleCount) return;
      html += '<section class="pp-toc-section">';
      html +=
        '<div class="pp-toc-section-head">' +
        '<button type="button" class="pp-toc-section-link" data-section="' +
        escapeHtml(section.sharedId) +
        '">' +
        escapeHtml(
          t("section_prefix", {
            number: metaVal(section, "poll_number") || "",
            title: section.title || "",
          }),
        ) +
        "</button>" +
        '<span class="pp-toc-section-stats">' +
        st.answered +
        "/" +
        st.total +
        "</span></div>";
      html +=
        '<div class="pp-toc-section-bar"><span style="width:' +
        pct +
        '%"></span></div>';
      html += '<ul class="pp-toc-list">' + sectionItemsHtml + "</ul></section>";
    });

    renderShell(html);
    bindTocChrome();
  }

  function bindTocChrome() {
    bindGuidanceLink();
    bindTocExportButtons();
    var toggle = document.getElementById("pp-toc-toggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        closeGuidanceModal();
        state.tocOpen = !state.tocOpen;
        if (state.tocOpen) {
          if (state.done) state.reviewMode = true;
          renderToc();
        } else {
          renderQuestion();
        }
      });
    }
    var filterBtns = cardEl.querySelectorAll("[data-toc-filter]");
    for (var f = 0; f < filterBtns.length; f++) {
      filterBtns[f].addEventListener("click", function (ev) {
        var key = ev.currentTarget.getAttribute("data-toc-filter");
        if (
          !key ||
          !Object.prototype.hasOwnProperty.call(state.tocFilters, key)
        )
          return;
        state.tocFilters[key] = !state.tocFilters[key];
        renderToc();
      });
    }
    var sectionLinks = cardEl.querySelectorAll(".pp-toc-section-link");
    for (var i = 0; i < sectionLinks.length; i++) {
      sectionLinks[i].addEventListener("click", function (ev) {
        var sid = ev.currentTarget.getAttribute("data-section");
        for (var j = 0; j < state.items.length; j++) {
          if (state.items[j].section.sharedId === sid) {
            state.index = j;
            state.tocOpen = false;
            if (state.done) state.reviewMode = true;
            renderQuestion();
            return;
          }
        }
      });
    }
    var items = cardEl.querySelectorAll(".pp-toc-item");
    for (var k = 0; k < items.length; k++) {
      items[k].addEventListener("click", function (ev) {
        var idx = Number(ev.currentTarget.getAttribute("data-index"));
        if (!Number.isNaN(idx)) {
          state.index = idx;
          state.tocOpen = false;
          if (state.done) state.reviewMode = true;
          renderQuestion();
        }
      });
    }
  }

  function renderView() {
    if (state.tocOpen) renderToc();
    else renderQuestion();
  }

  function optionInputs(q, existing) {
    var opts = metaList(q, "poll_available_options");
    var multi = allowMultiple(q);
    var selected = {};
    metaList(existing, "poll_selected_options").forEach(function (o) {
      if (o && o.value !== undefined) selected[o.value] = true;
    });
    var html = '<ul class="pp-options">';
    opts.forEach(function (o, idx) {
      var id = "pp-opt-" + idx;
      var inputType = multi ? "checkbox" : "radio";
      var checked = selected[o.value] ? " checked" : "";
      html +=
        '<li><label for="' +
        id +
        '"><input id="' +
        id +
        '" type="' +
        inputType +
        '" name="pp-option" value="' +
        o.value +
        '"' +
        checked +
        " /><span>" +
        escapeHtml(o.label || o.value) +
        "</span></label></li>";
    });
    html += "</ul>";
    return html;
  }

  /** Uwazi date metadata ↔ <input type="date"> (YYYY-MM-DD), stored as UTC midnight unix seconds. */
  function dateToInputValue(raw) {
    if (raw === undefined || raw === null || raw === "") return "";
    var n = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(n)) return "";
    if (n < 1e12) n = n * 1000;
    var d = new Date(n);
    if (Number.isNaN(d.getTime())) return "";
    var y = d.getUTCFullYear();
    var m = String(d.getUTCMonth() + 1);
    if (m.length < 2) m = "0" + m;
    var day = String(d.getUTCDate());
    if (day.length < 2) day = "0" + day;
    return y + "-" + m + "-" + day;
  }

  function inputValueToUnixSeconds(yyyyMmDd) {
    if (!yyyyMmDd) return null;
    var parts = String(yyyyMmDd).split("-");
    if (parts.length !== 3) return null;
    var y = Number(parts[0]);
    var mo = Number(parts[1]);
    var d = Number(parts[2]);
    if (!y || !mo || !d) return null;
    return Math.floor(Date.UTC(y, mo - 1, d) / 1000);
  }

  function readForm(q) {
    var type = questionType(q);
    var result = { options: [], text: "", numeric: null, date: null };
    if (type === "choice" || type === "choice_and_text") {
      var inputs = root.querySelectorAll('input[name="pp-option"]:checked');
      for (var i = 0; i < inputs.length; i++)
        result.options.push(inputs[i].value);
    }
    if (type === "free_text" || type === "choice_and_text") {
      var ta = root.querySelector("#pp-text");
      result.text = ta ? ta.value.trim() : "";
    }
    if (type === "numeric") {
      var num = root.querySelector("#pp-numeric");
      result.numeric = num && num.value !== "" ? Number(num.value) : null;
    }
    if (type === "date") {
      var dateEl = root.querySelector("#pp-date");
      result.date = dateEl ? inputValueToUnixSeconds(dateEl.value) : null;
    }
    return result;
  }

  function validate(q, form) {
    var type = questionType(q);
    if (type === "instructions") return null;
    if (type === "choice" || type === "choice_and_text") {
      if (!form.options.length) return t("validate_option");
    }
    if (type === "free_text" && !form.text) return t("validate_text");
    if (
      type === "numeric" &&
      (form.numeric === null || Number.isNaN(form.numeric))
    ) {
      return t("validate_number");
    }
    if (type === "date" && (form.date === null || form.date === undefined)) {
      return t("validate_date");
    }
    return null;
  }

  function renderQuestion() {
    if (state.done && !state.preview && !state.reviewMode) {
      renderShell(
        '<div class="pp-done">' +
          "<h2>" +
          escapeHtml(t("thank_you")) +
          "</h2>" +
          '<p class="pp-done-message">' +
          escapeHtml(
            t("thank_you_message", { title: state.poll.title || "" }),
          ) +
          "</p>" +
          '<p class="pp-done-hint">' +
          escapeHtml(t("thank_you_hint")) +
          "</p>" +
          '<div class="pp-done-actions">' +
          '<button type="button" class="primary" id="pp-review-answers">' +
          escapeHtml(t("review_answers")) +
          "</button>" +
          "</div>" +
          "</div>",
      );
      var reviewBtn = document.getElementById("pp-review-answers");
      if (reviewBtn) {
        reviewBtn.addEventListener("click", function () {
          enterReviewMode();
        });
      }
      return;
    }

    var item = currentItem();
    var q = item.question;
    var section = item.section;
    var type = questionType(q);
    var existing = state.answersByQuestion[q.sharedId];
    var qText = metaVal(q, "poll_question_text") || q.title;
    var html = "";
    html += sectionGuidanceLinkHtml();

    html +=
      '<p class="pp-section">' +
      escapeHtml(
        t("section_prefix", {
          number: metaVal(section, "poll_number") || "",
          title: section.title || "",
        }),
      ) +
      "</p>";
    html += progressHtml();

    if (type === "instructions") {
      html +=
        '<p class="pp-muted pp-guidance-note">' +
        escapeHtml(t("guidance_note")) +
        "</p>";
      html +=
        '<div class="pp-instructions"><div class="pp-qtext">' +
        escapeHtml(qText) +
        "</div></div>";
    } else {
      html +=
        '<p class="pp-qnum">' +
        escapeHtml(
          t("question_in_section", {
            number: metaVal(q, "poll_number") || "",
          }),
        ) +
        "</p>";
      html += '<p class="pp-qtext">' + escapeHtml(qText) + "</p>";
      if (questionIsRequired(q)) {
        html +=
          '<p class="pp-required-note">' +
          escapeHtml(t("required_question")) +
          "</p>";
      } else {
        html +=
          '<p class="pp-optional-note">' +
          escapeHtml(t("optional_question")) +
          "</p>";
      }

      if (type === "choice" || type === "choice_and_text") {
        html += optionInputs(q, existing);
      }
      if (type === "numeric") {
        var nval = metaVal(existing, "poll_numeric");
        if (nval === undefined) nval = "";
        html +=
          '<div class="pp-field"><label for="pp-numeric">' +
          escapeHtml(t("your_answer")) +
          "</label>" +
          '<input id="pp-numeric" type="number" value="' +
          escapeHtml(nval) +
          '" /></div>';
      }
      if (type === "date") {
        var dval = dateToInputValue(metaVal(existing, "poll_date"));
        html +=
          '<div class="pp-field"><label for="pp-date">' +
          escapeHtml(t("your_answer")) +
          "</label>" +
          '<input id="pp-date" type="date" value="' +
          escapeHtml(dval) +
          '" /></div>';
      }
      if (type === "free_text" || type === "choice_and_text") {
        var tval = metaVal(existing, "poll_text") || "";
        var prompt =
          metaVal(q, "poll_text_prompt") ||
          (type === "choice_and_text"
            ? t("additional_comments")
            : t("your_answer"));
        var requiredNote =
          type === "free_text"
            ? ""
            : ' <span class="pp-muted">(optional)</span>';
        html +=
          '<div class="pp-field"><label for="pp-text">' +
          escapeHtml(prompt) +
          requiredNote +
          "</label>" +
          '<textarea id="pp-text">' +
          escapeHtml(tval) +
          "</textarea></div>";
      }
    }

    html += '<p class="pp-error" id="pp-err" hidden></p>';
    html += '<div class="pp-actions">';
    html +=
      '<button type="button" id="pp-prev"' +
      (state.index === 0 ? " disabled" : "") +
      ">" +
      escapeHtml(t("previous")) +
      "</button>";
    var isLast = state.index === state.items.length - 1;
    var readOnly = isReadOnly();
    var canSkip = !readOnly && !isLast && isAnswerable(q);
    html += '<div class="pp-actions-end">';
    if (canSkip) {
      html +=
        '<button type="button" class="pp-skip" id="pp-skip" title="' +
        escapeHtml(t("skip_title")) +
        '">' +
        escapeHtml(t("skip")) +
        "</button>";
    }
    if (readOnly) {
      if (!isLast) {
        html +=
          '<button type="button" class="primary" id="pp-next">' +
          escapeHtml(t("next")) +
          "</button>";
      } else if (state.preview) {
        html +=
          '<span class="pp-muted pp-preview-end">' +
          escapeHtml(t("end_of_preview")) +
          "</span>";
      } else {
        html +=
          '<span class="pp-muted pp-preview-end">' +
          escapeHtml(t("end_of_review")) +
          "</span>";
      }
    } else if (isLast) {
      html +=
        '<button type="button" class="primary" id="pp-accept">' +
        escapeHtml(t("accept_finish")) +
        "</button>";
    } else {
      html +=
        '<button type="button" class="primary" id="pp-next">' +
        escapeHtml(t("next")) +
        "</button>";
    }
    html += "</div></div>";

    renderShell(html);

    if (readOnly) {
      var locks = root.querySelectorAll("input, textarea, select");
      for (var li = 0; li < locks.length; li++) {
        locks[li].disabled = true;
      }
    }

    var errEl = document.getElementById("pp-err");
    function showErr(msg) {
      if (!errEl) return;
      if (msg) {
        errEl.hidden = false;
        errEl.textContent = msg;
      } else {
        errEl.hidden = true;
        errEl.textContent = "";
      }
    }

    function formHasInput(form) {
      if (form.options && form.options.length) return true;
      if (form.text) return true;
      if (
        form.numeric !== null &&
        form.numeric !== undefined &&
        !Number.isNaN(form.numeric)
      ) {
        return true;
      }
      if (form.date !== null && form.date !== undefined) return true;
      return false;
    }

    var prev = document.getElementById("pp-prev");
    if (prev) {
      prev.addEventListener("click", function () {
        if (state.index > 0) {
          state.index -= 1;
          renderQuestion();
        }
      });
    }

    /** @param {{ allowEmpty?: boolean }} [opts] */
    async function saveCurrent(opts) {
      opts = opts || {};
      if (isReadOnly()) return true;
      if (!isAnswerable(q)) return true;
      var form = readForm(q);
      if (opts.allowEmpty && !formHasInput(form)) {
        showErr(null);
        return true;
      }
      var err = validate(q, form);
      if (err) {
        showErr(err);
        return false;
      }
      showErr(null);
      setBusy(true);
      try {
        await upsertAnswer(q, form);
        return true;
      } catch (e) {
        showErr(e.message || String(e));
        return false;
      } finally {
        setBusy(false);
      }
    }

    function unansweredCount() {
      var stats = overallAnswerStats();
      return stats.total - stats.answered;
    }

    var skip = document.getElementById("pp-skip");
    if (skip) {
      skip.addEventListener("click", function () {
        showErr(null);
        state.index += 1;
        renderQuestion();
      });
    }

    var next = document.getElementById("pp-next");
    if (next) {
      next.addEventListener("click", async function () {
        if (await saveCurrent()) {
          state.index += 1;
          renderQuestion();
        }
      });
    }

    var accept = document.getElementById("pp-accept");
    if (accept) {
      accept.addEventListener("click", async function () {
        // Save if they filled something; otherwise leave this question unanswered.
        if (!(await saveCurrent({ allowEmpty: true }))) return;
        var answerable = state.items
          .map(function (it) {
            return it.question;
          })
          .filter(isAnswerable);
        var missingRequired = PR
          ? PR.missingRequiredQuestions(
              answerable,
              state.answersByQuestion,
              CONFIG.yesNo,
              questionType,
            )
          : answerable.filter(function (qq) {
              return (
                questionIsRequired(qq) && !state.answersByQuestion[qq.sharedId]
              );
            });
        if (missingRequired.length) {
          var blockMsg =
            missingRequired.length === 1
              ? t("finish_blocked_one")
              : t("finish_blocked_many", { count: missingRequired.length });
          var goToc = await openConfirmModal({
            title: t("required_missing_title"),
            message: blockMsg,
            confirmLabel: t("open_toc"),
            cancelLabel: t("keep_editing"),
          });
          if (goToc) {
            state.tocOpen = true;
            renderView();
          }
          return;
        }
        var left = unansweredCount();
        var msg = t("finish_body");
        if (left > 0) {
          msg =
            (left === 1
              ? t("finish_optional_one")
              : t("finish_optional_many", { count: left })) + msg;
        }
        var ok = await openConfirmModal({
          title: t("finish_title"),
          message: msg,
          confirmLabel: t("accept_finish"),
          cancelLabel: t("keep_editing"),
        });
        if (!ok) return;
        setBusy(true);
        try {
          await acceptSession();
          state.done = true;
          renderQuestion();
        } catch (e) {
          showErr(e.message || String(e));
        } finally {
          setBusy(false);
        }
      });
    }

    bindTocChrome();
  }

  function buildAnswerMetadata(q, form) {
    var type = questionType(q);
    var metadata = {
      poll_session: [{ value: state.session.sharedId }],
      poll_question: [{ value: q.sharedId }],
    };
    if (
      (type === "choice" || type === "choice_and_text") &&
      form.options.length
    ) {
      metadata.poll_selected_options = form.options.map(function (v) {
        return { value: v };
      });
    }
    if ((type === "free_text" || type === "choice_and_text") && form.text) {
      metadata.poll_text = [{ value: form.text }];
    }
    if (type === "numeric" && form.numeric !== null) {
      metadata.poll_numeric = [{ value: form.numeric }];
    }
    if (type === "date" && form.date !== null && form.date !== undefined) {
      metadata.poll_date = [{ value: form.date }];
    }
    return metadata;
  }

  async function upsertAnswer(q, form) {
    var existing = state.answersByQuestion[q.sharedId];
    var metadata = buildAnswerMetadata(q, form);
    var title =
      "S" +
      (metaVal(currentItem().section, "poll_number") || "") +
      " Q" +
      (metaVal(q, "poll_number") || "");
    var payload = {
      title: title,
      template: CONFIG.templates.Answer,
      metadata: metadata,
      published: false,
      language: entityLanguage(),
    };
    if (existing) {
      payload._id = existing._id;
      payload.sharedId = existing.sharedId;
    }
    var saved = await api("POST", "/api/entities", payload);
    var entity = saved.entity || saved;
    state.answersByQuestion[q.sharedId] = entity;
    await persistSessionProgress();
    return entity;
  }

  function sessionProgressFields() {
    var stats = overallAnswerStats();
    return {
      poll_answered_count: [{ value: stats.answered }],
      poll_question_count: [{ value: stats.total }],
    };
  }

  function buildSessionMetadata(overrides) {
    var s = state.session;
    var metadata = {
      poll_poll: [{ value: state.pollId }],
      poll_session_status: [
        {
          value:
            metaVal(s, "poll_session_status") ||
            CONFIG.sessionStatus.in_progress,
        },
      ],
      poll_respondent: [
        {
          value:
            metaVal(s, "poll_respondent") ||
            (state.user && state.user.username) ||
            s.title ||
            "",
        },
      ],
    };
    var token = metaVal(s, "poll_token");
    if (token) metadata.poll_token = [{ value: token }];
    var acceptedAt = metaVal(s, "poll_accepted_at");
    if (acceptedAt !== undefined && acceptedAt !== null && acceptedAt !== "") {
      metadata.poll_accepted_at = [{ value: acceptedAt }];
    } else {
      metadata.poll_accepted_at = [];
    }
    var progress = sessionProgressFields();
    metadata.poll_answered_count = progress.poll_answered_count;
    metadata.poll_question_count = progress.poll_question_count;
    if (overrides) {
      Object.keys(overrides).forEach(function (key) {
        metadata[key] = overrides[key];
      });
    }
    return metadata;
  }

  async function persistSessionProgress() {
    if (state.preview || !state.session) return;
    var payload = {
      _id: state.session._id,
      sharedId: state.session.sharedId,
      title: state.session.title,
      template: CONFIG.templates.Session,
      published: false,
      language: entityLanguage(),
      metadata: buildSessionMetadata(),
    };
    var saved = await api("POST", "/api/entities", payload);
    state.session = saved.entity || saved;
  }

  async function acceptSession() {
    var metadata = buildSessionMetadata({
      poll_session_status: [{ value: CONFIG.sessionStatus.accepted }],
      poll_accepted_at: [{ value: Math.floor(Date.now() / 1000) }],
    });
    var payload = {
      _id: state.session._id,
      sharedId: state.session.sharedId,
      title: state.session.title,
      template: CONFIG.templates.Session,
      published: false,
      language: entityLanguage(),
      metadata: metadata,
    };
    var saved = await api("POST", "/api/entities", payload);
    state.session = saved.entity || saved;
  }

  async function loadEntity(sharedId) {
    var data = await api(
      "GET",
      "/api/entities?sharedId=" + encodeURIComponent(sharedId),
    );
    var rows = data.rows || (Array.isArray(data) ? data : [data]);
    return rows[0];
  }

  async function searchByTemplate(templateId) {
    var url =
      "/api/search?types=" +
      encodeURIComponent(JSON.stringify([templateId])) +
      "&includeUnpublished=true&limit=3000";
    var data = await api("GET", url);
    return data.rows || [];
  }

  async function loadSessionByToken(token) {
    var sessions = await searchByTemplate(CONFIG.templates.Session);
    var match = sessions.find(function (s) {
      return (
        metaVal(s, "poll_poll") === state.pollId &&
        String(metaVal(s, "poll_token") || "") === String(token)
      );
    });
    if (!match) {
      throw new Error(t("session_not_found"));
    }
    state.session = match;
    if (
      metaVal(state.session, "poll_session_status") ===
      CONFIG.sessionStatus.accepted
    ) {
      state.done = true;
    }
  }

  async function loadAnswers() {
    var answers = await searchByTemplate(CONFIG.templates.Answer);
    state.answersByQuestion = {};
    answers.forEach(function (a) {
      if (metaVal(a, "poll_session") === state.session.sharedId) {
        var qid = metaVal(a, "poll_question");
        if (qid) state.answersByQuestion[qid] = a;
      }
    });
  }

  function buildItems(sections, questions) {
    state.sectionsById = {};
    sections.forEach(function (s) {
      state.sectionsById[s.sharedId] = s;
    });

    var items = questions
      .filter(function (q) {
        return metaVal(q, "poll_poll") === state.pollId;
      })
      .map(function (q) {
        var sid = metaVal(q, "poll_section");
        return { question: q, section: state.sectionsById[sid] };
      })
      .filter(function (item) {
        return item.section;
      });

    items.sort(function (a, b) {
      var sn =
        (metaVal(a.section, "poll_number") || 0) -
        (metaVal(b.section, "poll_number") || 0);
      if (sn !== 0) return sn;
      return (
        (metaVal(a.question, "poll_number") || 0) -
        (metaVal(b.question, "poll_number") || 0)
      );
    });
    return items;
  }

  async function loadSiteName() {
    try {
      var settings = await api("GET", "/api/settings");
      var name = (settings && (settings.site_name || settings.siteName)) || "";
      return String(name || "").trim() || "Uwazi";
    } catch (e) {
      return "Uwazi";
    }
  }

  function renderSorryPage(opts) {
    opts = opts || {};
    var site = opts.siteName || "Uwazi";
    var title = opts.title || t("sorry_title");
    var message = opts.message || "";
    var hint = opts.hint || "";
    var html = "";
    html += '<div class="pp-sorry">';
    html += '<p class="pp-sorry-brand">' + escapeHtml(site) + "</p>";
    html += '<h2 class="pp-sorry-title">' + escapeHtml(title) + "</h2>";
    if (message) {
      html += '<p class="pp-sorry-message">' + escapeHtml(message) + "</p>";
    }
    if (hint) {
      html += '<p class="pp-sorry-hint">' + escapeHtml(hint) + "</p>";
    }
    html += "</div>";
    setPollTitle(null);
    renderShell(html);
  }

  async function init() {
    var params = new URLSearchParams(window.location.search);
    state.pollId = params.get("poll") || "";
    state.token = params.get("token") || "";
    state.preview = params.get("preview") === "1";
    setPreviewBanner(state.preview);
    await resolveActiveLocale();
    if (!state.pollId || !state.token) {
      var siteMissing = await loadSiteName();
      var missingBits = [];
      if (!state.pollId) missingBits.push("poll id");
      if (!state.token) missingBits.push("session token");
      renderSorryPage({
        siteName: siteMissing,
        title: t("sorry_title"),
        message: t("sorry_missing_message", {
          bits: missingBits.join(" / "),
        }),
        hint: t("sorry_missing_hint"),
      });
      return;
    }

    state.user = getUser();
    if (!state.user || !state.user._id) {
      var siteLogin = await loadSiteName();
      renderSorryPage({
        siteName: siteLogin,
        title: t("sign_in_title"),
        message: t("sign_in_message"),
        hint: t("sign_in_hint"),
      });
      return;
    }

    renderShell(
      '<p class="pp-muted">' + escapeHtml(t("loading_poll")) + "</p>",
    );

    try {
      await resolveConfigFromInstance();

      state.poll = await loadEntity(state.pollId);
      if (!state.poll) throw new Error("Poll not found.");
      setPollTitle(state.poll.title);

      var sections = (await searchByTemplate(CONFIG.templates.Section)).filter(
        function (s) {
          return metaVal(s, "poll_poll") === state.pollId;
        },
      );
      var questions = await searchByTemplate(CONFIG.templates.Question);
      state.items = buildItems(sections, questions);

      if (!state.items.length) {
        var siteEmpty = await loadSiteName();
        renderSorryPage({
          siteName: siteEmpty,
          title: t("sorry_empty_title"),
          message: t("sorry_empty_message"),
          hint: t("sorry_empty_hint"),
        });
        return;
      }

      await loadSessionByToken(state.token);
      await loadAnswers();

      if (!state.preview) {
        try {
          await persistSessionProgress();
        } catch (progressErr) {
          // Progress cache is best-effort; answering still works.
          console.warn("Could not update session progress", progressErr);
        }
      }

      if (!state.done || state.preview) {
        var resume = 0;
        for (var i = 0; i < state.items.length; i++) {
          var q = state.items[i].question;
          if (!isAnswerable(q)) continue;
          if (!state.answersByQuestion[q.sharedId]) {
            resume = i;
            break;
          }
          resume = i;
        }
        state.index = resume;
      }

      renderQuestion();
    } catch (e) {
      var siteErr = await loadSiteName();
      var msg = e.message || String(e);
      renderSorryPage({
        siteName: siteErr,
        title: t("sorry_title"),
        message: msg,
        hint: t("sorry_hint"),
      });
    }
  }

  init();
})();
