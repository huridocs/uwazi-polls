const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const I18N = require("../../lib/poll-i18n.js");

describe("PollI18n.localeFromPath", () => {
  it("reads the first path segment when it looks like a locale", () => {
    assert.equal(I18N.localeFromPath("/es/page/abc/poll-player"), "es");
    assert.equal(I18N.localeFromPath("/fr/page/x/poll-hub"), "fr");
    assert.equal(I18N.localeFromPath("/ru/library"), "ru");
  });

  it("returns empty when the first segment is not a locale code", () => {
    assert.equal(I18N.localeFromPath("/page/abc/poll-player"), "");
    assert.equal(I18N.localeFromPath("/"), "");
    assert.equal(I18N.localeFromPath(""), "");
  });
});

describe("PollI18n.resolveLocale", () => {
  it("uses path locale when it is installed", () => {
    assert.equal(
      I18N.resolveLocale({
        pathLocale: "fr",
        installedLocales: ["en", "es", "fr"],
        defaultLocale: "en",
      }),
      "fr",
    );
  });

  it("falls back to default when path locale is not installed", () => {
    assert.equal(
      I18N.resolveLocale({
        pathLocale: "ru",
        installedLocales: ["en", "es"],
        defaultLocale: "es",
      }),
      "es",
    );
  });

  it("keeps an installed default even without a UI dictionary (t() falls back to en)", () => {
    assert.equal(
      I18N.resolveLocale({
        pathLocale: "ru",
        installedLocales: ["de"],
        defaultLocale: "de",
      }),
      "de",
    );
    assert.equal(I18N.t("de", "next"), "Next");
  });

  it("uses path locale when installed list is empty (unknown install state)", () => {
    assert.equal(
      I18N.resolveLocale({
        pathLocale: "es",
        installedLocales: [],
        defaultLocale: "en",
      }),
      "es",
    );
  });
});

describe("PollI18n.t", () => {
  it("returns the locale string when present", () => {
    assert.equal(I18N.t("es", "next"), "Siguiente");
  });

  it("falls back to en when locale has no translation", () => {
    assert.equal(I18N.t("de", "next"), "Next");
  });

  it("falls back to key when missing everywhere", () => {
    assert.equal(I18N.t("en", "missing_key_xyz"), "missing_key_xyz");
  });

  it("interpolates {vars}", () => {
    assert.match(I18N.t("en", "toc_summary", { answered: 2, total: 5 }), /2/);
    assert.match(I18N.t("en", "toc_summary", { answered: 2, total: 5 }), /5/);
  });

  it("uses singular/plural helpers for required finish block", () => {
    assert.match(I18N.t("en", "finish_blocked_one"), /1 required question/);
    assert.match(
      I18N.t("en", "finish_blocked_many", { count: 3 }),
      /3 required questions/,
    );
  });
});
