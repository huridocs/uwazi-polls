/**
 * Poll player/hub UI strings (git dictionaries).
 * UMD: Node tests require() this file; seed:pages concatenates into player + hub.
 *
 * Locale resolution: installed URL locale → instance default → en
 * String resolution: locale dict → en → key
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof root === "object") {
    root.PollI18n = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DEFAULT_LOCALE = "en";
  var SUPPORTED = ["en", "es", "fr", "ru"];

  var DICTS = {
    en: {
      preview_banner:
        "Preview — editing is disabled. This is the same view as the respondent; changes are not saved.",
      preview_strong: "Preview",
      loading: "Loading…",
      my_polls: "My polls",
      contents: "Contents",
      back_to_question: "Back to question",
      toc_heading: "Contents & progress",
      toc_summary:
        "{answered} of {total} answerable questions completed ({pct}%)",
      progress_label:
        "Section {secNum}/{secTotal} · {answered}/{total} answered",
      toc_readonly:
        "Session accepted — answers are read-only. Print or download CSV anytime.",
      toc_filter_hint:
        "Showing filtered items — click pills again to adjust (none selected = all).",
      answered: "Answered",
      not_answered: "Not answered",
      instructions: "Instructions",
      current: "Current",
      required_question: "* Required question",
      optional_question: "Optional question",
      required_mark_title: "Required question",
      section_prefix: "Section {number} — {title}",
      question_in_section: "Question {number} in this section",
      guidance_note:
        "These are instructions for the section — no answer required.",
      section_instructions: "Section instructions",
      no_section_instructions: "No instructions for this section.",
      close: "Close",
      your_answer: "Your answer",
      additional_comments: "Additional comments (optional)",
      previous: "Previous",
      next: "Next",
      skip: "Skip",
      skip_title: "Leave unanswered and go to the next item",
      accept_finish: "Accept & finish",
      end_of_preview: "End of preview",
      end_of_review: "End of review",
      thank_you: "Thank you",
      thank_you_message: "Your answers for {title} have been accepted.",
      thank_you_hint:
        "If you need to change answers later, contact an administrator to reopen the session.",
      review_answers: "Review answers",
      print: "Print",
      download_csv: "Download CSV",
      popup_blocked: "Pop-up blocked. Allow pop-ups to print or save as PDF.",
      confirm: "Confirm",
      cancel: "Cancel",
      keep_editing: "Keep editing",
      finish_title: "Finish this session?",
      finish_body:
        "Once finished, you will not be able to change answers unless an administrator reopens the session.",
      finish_optional_one:
        "1 optional question is still unanswered. Finish anyway? ",
      finish_optional_many:
        "{count} optional questions are still unanswered. Finish anyway? ",
      required_missing_title: "Required questions missing",
      open_toc: "Open table of contents",
      finish_blocked_one:
        "1 required question is still unanswered. Open the table of contents to find them (marked as required), answer each one, then finish again.",
      finish_blocked_many:
        "{count} required questions are still unanswered. Open the table of contents to find them (marked as required), answer each one, then finish again.",
      validate_option: "Please select an option.",
      validate_text: "Please enter an answer.",
      validate_number: "Please enter a number.",
      validate_date: "Please select a date.",
      sorry_title: "We couldn't open this poll",
      sorry_empty_title: "This poll is empty",
      sorry_empty_message: "There are no questions to answer yet.",
      sorry_empty_hint:
        "Check back later, or ask your administrator if you expected content here.",
      sorry_hint:
        "If you were given a session link, confirm it is complete and still valid, or ask your administrator for a new one.",
      sorry_missing_message:
        "This link is missing a {bits}. Polls can only be opened from a session invite.",
      sorry_missing_hint:
        "Ask your administrator for a link from Poll admin → Sessions (it includes both poll and token).",
      sign_in_title: "Sign in to continue",
      sign_in_message: "You need to be logged in to answer this poll.",
      sign_in_hint:
        "Log in to this collection, then open your session link again.",
      loading_poll: "Loading poll…",
      session_not_found:
        "No session found for this poll and token. Ask an admin for a valid session link.",
      info_prefix: "Info",
      q_prefix: "Q{number}",
      // Hub
      hub_title: "Your polls",
      hub_intro:
        "Below are the polls assigned to you. Open one to continue answering. If you expected a poll that is missing, ask your administrator for a session link.",
      hub_sign_in: "Sign in to see the polls assigned to you.",
      hub_sign_in_hint: "Log in to this collection, then open this page again.",
      hub_empty: "No polls are assigned to you yet.",
      hub_empty_hint:
        "When an administrator assigns you a session, it will show up here.",
      hub_col_poll: "Poll",
      hub_col_status: "Status",
      hub_open: "Open",
      hub_unavailable: "Unavailable",
      hub_accepted: "accepted",
      hub_progress_title: "{answered} of {total} answered",
      poll_fallback_title: "Poll",
    },
    es: {
      preview_banner:
        "Vista previa — la edición está desactivada. Es la misma vista que el encuestado; los cambios no se guardan.",
      preview_strong: "Vista previa",
      loading: "Cargando…",
      my_polls: "Mis encuestas",
      contents: "Contenido",
      back_to_question: "Volver a la pregunta",
      toc_heading: "Contenido y progreso",
      toc_summary:
        "{answered} de {total} preguntas respondibles completadas ({pct}%)",
      progress_label:
        "Sección {secNum}/{secTotal} · {answered}/{total} respondidas",
      toc_readonly:
        "Sesión aceptada — las respuestas son de solo lectura. Imprima o descargue CSV cuando quiera.",
      toc_filter_hint:
        "Mostrando elementos filtrados — pulse las pastillas de nuevo para ajustar (ninguna = todas).",
      answered: "Respondidas",
      not_answered: "Sin responder",
      instructions: "Instrucciones",
      current: "Actual",
      required_question: "* Pregunta obligatoria",
      optional_question: "Pregunta opcional",
      required_mark_title: "Pregunta obligatoria",
      section_prefix: "Sección {number} — {title}",
      question_in_section: "Pregunta {number} en esta sección",
      guidance_note:
        "Estas son instrucciones de la sección — no hace falta responder.",
      section_instructions: "Instrucciones de la sección",
      no_section_instructions: "No hay instrucciones para esta sección.",
      close: "Cerrar",
      your_answer: "Su respuesta",
      additional_comments: "Comentarios adicionales (opcional)",
      previous: "Anterior",
      next: "Siguiente",
      skip: "Omitir",
      skip_title: "Dejar sin responder e ir al siguiente elemento",
      accept_finish: "Aceptar y finalizar",
      end_of_preview: "Fin de la vista previa",
      end_of_review: "Fin de la revisión",
      thank_you: "Gracias",
      thank_you_message: "Sus respuestas de {title} han sido aceptadas.",
      thank_you_hint:
        "Si necesita cambiar respuestas más tarde, pida a un administrador que reabra la sesión.",
      review_answers: "Revisar respuestas",
      print: "Imprimir",
      download_csv: "Descargar CSV",
      popup_blocked:
        "Ventana emergente bloqueada. Permita ventanas emergentes para imprimir o guardar como PDF.",
      confirm: "Confirmar",
      cancel: "Cancelar",
      keep_editing: "Seguir editando",
      finish_title: "¿Finalizar esta sesión?",
      finish_body:
        "Una vez finalizada, no podrá cambiar las respuestas a menos que un administrador reabra la sesión.",
      finish_optional_one:
        "Queda 1 pregunta opcional sin responder. ¿Finalizar de todos modos? ",
      finish_optional_many:
        "Quedan {count} preguntas opcionales sin responder. ¿Finalizar de todos modos? ",
      required_missing_title: "Faltan preguntas obligatorias",
      open_toc: "Abrir tabla de contenido",
      finish_blocked_one:
        "Queda 1 pregunta obligatoria sin responder. Abra la tabla de contenido para encontrarlas (marcadas como obligatorias), respóndalas y vuelva a finalizar.",
      finish_blocked_many:
        "Quedan {count} preguntas obligatorias sin responder. Abra la tabla de contenido para encontrarlas (marcadas como obligatorias), respóndalas y vuelva a finalizar.",
      validate_option: "Seleccione una opción.",
      validate_text: "Escriba una respuesta.",
      validate_number: "Introduzca un número.",
      validate_date: "Seleccione una fecha.",
      sorry_title: "No pudimos abrir esta encuesta",
      sorry_empty_title: "Esta encuesta está vacía",
      sorry_empty_message: "Todavía no hay preguntas para responder.",
      sorry_empty_hint:
        "Vuelva más tarde, o pregunte a su administrador si esperaba contenido aquí.",
      sorry_hint:
        "Si le dieron un enlace de sesión, compruebe que esté completo y vigente, o pida uno nuevo a su administrador.",
      sorry_missing_message:
        "A este enlace le falta {bits}. Las encuestas solo se abren desde una invitación de sesión.",
      sorry_missing_hint:
        "Pida a su administrador un enlace desde Poll admin → Sessions (incluye encuesta y token).",
      sign_in_title: "Inicie sesión para continuar",
      sign_in_message: "Debe iniciar sesión para responder esta encuesta.",
      sign_in_hint:
        "Inicie sesión en esta colección y vuelva a abrir el enlace de sesión.",
      loading_poll: "Cargando encuesta…",
      session_not_found:
        "No se encontró sesión para esta encuesta y token. Pida un enlace válido a un administrador.",
      info_prefix: "Info",
      q_prefix: "P{number}",
      hub_title: "Sus encuestas",
      hub_intro:
        "Aquí están las encuestas asignadas a usted. Abra una para seguir respondiendo. Si falta alguna que esperaba, pida a su administrador un enlace de sesión.",
      hub_sign_in: "Inicie sesión para ver las encuestas asignadas a usted.",
      hub_sign_in_hint:
        "Inicie sesión en esta colección y vuelva a abrir esta página.",
      hub_empty: "Todavía no tiene encuestas asignadas.",
      hub_empty_hint:
        "Cuando un administrador le asigne una sesión, aparecerá aquí.",
      hub_col_poll: "Encuesta",
      hub_col_status: "Estado",
      hub_open: "Abrir",
      hub_unavailable: "No disponible",
      hub_accepted: "aceptada",
      hub_progress_title: "{answered} de {total} respondidas",
      poll_fallback_title: "Encuesta",
    },
    fr: {
      preview_banner:
        "Aperçu — la modification est désactivée. Même vue que le répondant ; les changements ne sont pas enregistrés.",
      preview_strong: "Aperçu",
      loading: "Chargement…",
      my_polls: "Mes sondages",
      contents: "Sommaire",
      back_to_question: "Retour à la question",
      toc_heading: "Sommaire et progression",
      toc_summary:
        "{answered} sur {total} questions répondables terminées ({pct}%)",
      progress_label:
        "Section {secNum}/{secTotal} · {answered}/{total} répondues",
      toc_readonly:
        "Session acceptée — réponses en lecture seule. Imprimez ou téléchargez le CSV à tout moment.",
      toc_filter_hint:
        "Éléments filtrés — recliquez les pastilles pour ajuster (aucune = tout).",
      answered: "Répondues",
      not_answered: "Sans réponse",
      instructions: "Instructions",
      current: "Actuelle",
      required_question: "* Question obligatoire",
      optional_question: "Question facultative",
      required_mark_title: "Question obligatoire",
      section_prefix: "Section {number} — {title}",
      question_in_section: "Question {number} dans cette section",
      guidance_note:
        "Ce sont des instructions de section — aucune réponse requise.",
      section_instructions: "Instructions de la section",
      no_section_instructions: "Pas d’instructions pour cette section.",
      close: "Fermer",
      your_answer: "Votre réponse",
      additional_comments: "Commentaires supplémentaires (facultatif)",
      previous: "Précédent",
      next: "Suivant",
      skip: "Passer",
      skip_title: "Laisser sans réponse et passer à l’élément suivant",
      accept_finish: "Accepter et terminer",
      end_of_preview: "Fin de l’aperçu",
      end_of_review: "Fin de la révision",
      thank_you: "Merci",
      thank_you_message: "Vos réponses pour {title} ont été acceptées.",
      thank_you_hint:
        "Pour modifier des réponses plus tard, demandez à un administrateur de rouvrir la session.",
      review_answers: "Revoir les réponses",
      print: "Imprimer",
      download_csv: "Télécharger le CSV",
      popup_blocked:
        "Fenêtre bloquée. Autorisez les pop-ups pour imprimer ou enregistrer en PDF.",
      confirm: "Confirmer",
      cancel: "Annuler",
      keep_editing: "Continuer à modifier",
      finish_title: "Terminer cette session ?",
      finish_body:
        "Une fois terminée, vous ne pourrez plus modifier les réponses sauf si un administrateur rouvre la session.",
      finish_optional_one:
        "1 question facultative reste sans réponse. Terminer quand même ? ",
      finish_optional_many:
        "{count} questions facultatives restent sans réponse. Terminer quand même ? ",
      required_missing_title: "Questions obligatoires manquantes",
      open_toc: "Ouvrir le sommaire",
      finish_blocked_one:
        "1 question obligatoire reste sans réponse. Ouvrez le sommaire pour les trouver (marquées comme obligatoires), répondez, puis terminez à nouveau.",
      finish_blocked_many:
        "{count} questions obligatoires restent sans réponse. Ouvrez le sommaire pour les trouver (marquées comme obligatoires), répondez, puis terminez à nouveau.",
      validate_option: "Veuillez sélectionner une option.",
      validate_text: "Veuillez saisir une réponse.",
      validate_number: "Veuillez saisir un nombre.",
      validate_date: "Veuillez sélectionner une date.",
      sorry_title: "Impossible d’ouvrir ce sondage",
      sorry_empty_title: "Ce sondage est vide",
      sorry_empty_message: "Il n’y a pas encore de questions.",
      sorry_empty_hint:
        "Revenez plus tard, ou demandez à votre administrateur si vous attendiez du contenu ici.",
      sorry_hint:
        "Si l’on vous a donné un lien de session, vérifiez qu’il est complet et valide, ou demandez-en un nouveau.",
      sorry_missing_message:
        "Ce lien est incomplet ({bits}). Les sondages s’ouvrent uniquement via une invitation de session.",
      sorry_missing_hint:
        "Demandez un lien à votre administrateur (Poll admin → Sessions ; il contient le sondage et le jeton).",
      sign_in_title: "Connectez-vous pour continuer",
      sign_in_message: "Vous devez être connecté pour répondre à ce sondage.",
      sign_in_hint:
        "Connectez-vous à cette collection, puis rouvrez votre lien de session.",
      loading_poll: "Chargement du sondage…",
      session_not_found:
        "Aucune session pour ce sondage et ce jeton. Demandez un lien valide à un administrateur.",
      info_prefix: "Info",
      q_prefix: "Q{number}",
      hub_title: "Vos sondages",
      hub_intro:
        "Voici les sondages qui vous sont assignés. Ouvrez-en un pour continuer. S’il en manque un, demandez un lien de session à votre administrateur.",
      hub_sign_in:
        "Connectez-vous pour voir les sondages qui vous sont assignés.",
      hub_sign_in_hint:
        "Connectez-vous à cette collection, puis rouvrez cette page.",
      hub_empty: "Aucun sondage ne vous est encore assigné.",
      hub_empty_hint:
        "Lorsqu’un administrateur vous assignera une session, elle apparaîtra ici.",
      hub_col_poll: "Sondage",
      hub_col_status: "Statut",
      hub_open: "Ouvrir",
      hub_unavailable: "Indisponible",
      hub_accepted: "acceptée",
      hub_progress_title: "{answered} sur {total} répondues",
      poll_fallback_title: "Sondage",
    },
    ru: {
      preview_banner:
        "Предпросмотр — редактирование отключено. Тот же вид, что у респондента; изменения не сохраняются.",
      preview_strong: "Предпросмотр",
      loading: "Загрузка…",
      my_polls: "Мои опросы",
      contents: "Содержание",
      back_to_question: "К вопросу",
      toc_heading: "Содержание и прогресс",
      toc_summary:
        "{answered} из {total} вопросов с ответом выполнено ({pct}%)",
      progress_label:
        "Раздел {secNum}/{secTotal} · {answered}/{total} с ответом",
      toc_readonly:
        "Сессия принята — ответы только для чтения. Печать или CSV в любое время.",
      toc_filter_hint:
        "Показаны отфильтрованные пункты — нажмите метки снова (ничего не выбрано = все).",
      answered: "Отвечено",
      not_answered: "Без ответа",
      instructions: "Инструкции",
      current: "Текущий",
      required_question: "* Обязательный вопрос",
      optional_question: "Необязательный вопрос",
      required_mark_title: "Обязательный вопрос",
      section_prefix: "Раздел {number} — {title}",
      question_in_section: "Вопрос {number} в этом разделе",
      guidance_note: "Это инструкции к разделу — ответ не требуется.",
      section_instructions: "Инструкции раздела",
      no_section_instructions: "Нет инструкций для этого раздела.",
      close: "Закрыть",
      your_answer: "Ваш ответ",
      additional_comments: "Дополнительные комментарии (необязательно)",
      previous: "Назад",
      next: "Далее",
      skip: "Пропустить",
      skip_title: "Оставить без ответа и перейти дальше",
      accept_finish: "Принять и завершить",
      end_of_preview: "Конец предпросмотра",
      end_of_review: "Конец просмотра",
      thank_you: "Спасибо",
      thank_you_message: "Ваши ответы по «{title}» приняты.",
      thank_you_hint:
        "Чтобы изменить ответы позже, попросите администратора снова открыть сессию.",
      review_answers: "Просмотреть ответы",
      print: "Печать",
      download_csv: "Скачать CSV",
      popup_blocked:
        "Всплывающее окно заблокировано. Разрешите всплывающие окна для печати или PDF.",
      confirm: "Подтвердить",
      cancel: "Отмена",
      keep_editing: "Продолжить редактирование",
      finish_title: "Завершить эту сессию?",
      finish_body:
        "После завершения вы не сможете изменить ответы, пока администратор не откроет сессию снова.",
      finish_optional_one:
        "Остался 1 необязательный вопрос без ответа. Всё равно завершить? ",
      finish_optional_many:
        "Осталось необязательных вопросов без ответа: {count}. Всё равно завершить? ",
      required_missing_title: "Не хватает обязательных вопросов",
      open_toc: "Открыть содержание",
      finish_blocked_one:
        "Остался 1 обязательный вопрос без ответа. Откройте содержание (отмечены как обязательные), ответьте и завершите снова.",
      finish_blocked_many:
        "Осталось обязательных вопросов без ответа: {count}. Откройте содержание (отмечены как обязательные), ответьте и завершите снова.",
      validate_option: "Выберите вариант.",
      validate_text: "Введите ответ.",
      validate_number: "Введите число.",
      validate_date: "Выберите дату.",
      sorry_title: "Не удалось открыть этот опрос",
      sorry_empty_title: "Этот опрос пуст",
      sorry_empty_message: "Пока нет вопросов для ответа.",
      sorry_empty_hint:
        "Загляните позже или спросите администратора, если ожидали здесь содержимое.",
      sorry_hint:
        "Если вам дали ссылку на сессию, проверьте, что она полная и действительна, или попросите новую.",
      sorry_missing_message:
        "В ссылке не хватает: {bits}. Опросы открываются только по приглашению к сессии.",
      sorry_missing_hint:
        "Попросите у администратора ссылку из Poll admin → Sessions (там и опрос, и токен).",
      sign_in_title: "Войдите, чтобы продолжить",
      sign_in_message: "Чтобы ответить на опрос, нужно войти в систему.",
      sign_in_hint:
        "Войдите в эту коллекцию, затем снова откройте ссылку на сессию.",
      loading_poll: "Загрузка опроса…",
      session_not_found:
        "Сессия для этого опроса и токена не найдена. Попросите у администратора действительную ссылку.",
      info_prefix: "Инфо",
      q_prefix: "В{number}",
      hub_title: "Ваши опросы",
      hub_intro:
        "Ниже опросы, назначенные вам. Откройте один, чтобы продолжить. Если чего-то не хватает, попросите у администратора ссылку на сессию.",
      hub_sign_in: "Войдите, чтобы увидеть назначенные вам опросы.",
      hub_sign_in_hint:
        "Войдите в эту коллекцию, затем снова откройте эту страницу.",
      hub_empty: "Вам ещё не назначены опросы.",
      hub_empty_hint:
        "Когда администратор назначит сессию, она появится здесь.",
      hub_col_poll: "Опрос",
      hub_col_status: "Статус",
      hub_open: "Открыть",
      hub_unavailable: "Недоступно",
      hub_accepted: "принята",
      hub_progress_title: "{answered} из {total} с ответом",
      poll_fallback_title: "Опрос",
    },
  };

  function localeFromPath(pathname) {
    var path = String(pathname || "");
    var m = path.match(/^\/([a-z]{2}(?:-[a-z]{2})?)(?:\/|$)/i);
    if (!m) return "";
    return String(m[1]).toLowerCase();
  }

  function normalizeLocale(code) {
    var c = String(code || "")
      .trim()
      .toLowerCase();
    if (!c) return "";
    // Prefer base language for dictionaries (es-ES → es) when we only ship base keys.
    var base = c.split("-")[0];
    return base;
  }

  function listHas(list, locale) {
    var needle = normalizeLocale(locale);
    if (!needle) return false;
    for (var i = 0; i < list.length; i++) {
      if (normalizeLocale(list[i]) === needle) return true;
    }
    return false;
  }

  /**
   * @param {{ pathLocale?: string, installedLocales?: string[], defaultLocale?: string }} opts
   */
  function resolveLocale(opts) {
    opts = opts || {};
    var pathLocale = normalizeLocale(opts.pathLocale);
    var installed = Array.isArray(opts.installedLocales)
      ? opts.installedLocales
      : [];
    var defaultLocale = normalizeLocale(opts.defaultLocale) || DEFAULT_LOCALE;

    if (pathLocale) {
      if (!installed.length || listHas(installed, pathLocale)) {
        return pathLocale;
      }
    }

    if (
      defaultLocale &&
      (!installed.length || listHas(installed, defaultLocale))
    ) {
      return defaultLocale;
    }

    if (installed.length) {
      return normalizeLocale(installed[0]) || DEFAULT_LOCALE;
    }

    return DEFAULT_LOCALE;
  }

  function interpolate(str, vars) {
    if (!vars) return str;
    return String(str).replace(/\{(\w+)\}/g, function (_, key) {
      return vars[key] != null ? String(vars[key]) : "";
    });
  }

  function lookup(locale, key) {
    var loc = normalizeLocale(locale) || DEFAULT_LOCALE;
    var dict = DICTS[loc];
    if (
      dict &&
      Object.prototype.hasOwnProperty.call(dict, key) &&
      dict[key] !== ""
    ) {
      return dict[key];
    }
    var en = DICTS[DEFAULT_LOCALE];
    if (en && Object.prototype.hasOwnProperty.call(en, key) && en[key] !== "") {
      return en[key];
    }
    return key;
  }

  function t(locale, key, vars) {
    return interpolate(lookup(locale, key), vars);
  }

  function translator(locale) {
    return function (key, vars) {
      return t(locale, key, vars);
    };
  }

  return {
    DEFAULT_LOCALE: DEFAULT_LOCALE,
    SUPPORTED: SUPPORTED.slice(),
    DICTS: DICTS,
    localeFromPath: localeFromPath,
    normalizeLocale: normalizeLocale,
    resolveLocale: resolveLocale,
    t: t,
    translator: translator,
  };
});
