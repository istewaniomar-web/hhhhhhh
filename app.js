/* عدّل الإعدادات هنا أو استدعِ GameTemplate.configure(...) من نظام الموقع. */
(() => {
  const storageKey = "game-template-config-v1";
  const maxImageBytes = 2 * 1024 * 1024;
  const defaults = {
    logo: "",
    logoHref: "/",
    games: Array.from({ length: 8 }, () => ({ image: "", href: "#", title: "لعبة أخرى" })),
    ads: Array.from({ length: 4 }, () => ({ image: "", href: "", alt: "إعلان" }))
  };
  const config = structuredClone(defaults);
  const status = document.querySelector(".template-status");

  if (new URLSearchParams(location.search).has("design")) {
    document.body.classList.add("design-mode");
  }

  function announce(message) {
    status.textContent = message;
  }

  function normalizeEntries(value, fallback, key) {
    if (value === undefined) return structuredClone(fallback);
    if (!Array.isArray(value)) throw new TypeError(`${key} must be an array`);
    return value.map((entry, index) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        throw new TypeError(`${key}[${index}] must be an object`);
      }
      return { ...fallback[index % fallback.length], ...entry };
    });
  }

  function applyConfig(next) {
    if (!next || typeof next !== "object" || Array.isArray(next)) {
      throw new TypeError("Game template configuration must be an object");
    }
    const updated = {
      ...config,
      ...next,
      games: normalizeEntries(next.games, config.games, "games"),
      ads: normalizeEntries(next.ads, config.ads, "ads")
    };
    for (const key of ["logo", "logoHref"]) {
      if (typeof updated[key] !== "string") throw new TypeError(`${key} must be a string`);
    }
    Object.assign(config, updated);
  }

  if (window.GAME_TEMPLATE_CONFIG) {
    try {
      applyConfig(window.GAME_TEMPLATE_CONFIG);
    } catch (error) {
      console.error("Invalid GAME_TEMPLATE_CONFIG", error);
      announce("إعدادات القالب غير صالحة؛ يتم استخدام الإعدادات الافتراضية.");
    }
  }

  function saveConfig() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(config));
      announce("تم حفظ التغييرات على هذا الجهاز.");
    } catch (error) {
      console.error("Could not save game template settings", error);
      announce("تعذّر حفظ التغييرات. قد تكون مساحة تخزين المتصفح ممتلئة.");
    }
  }

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) applyConfig(JSON.parse(saved));
  } catch (error) {
    console.error("Could not load saved game template settings", error);
    announce("تعذّر تحميل الإعدادات المحفوظة؛ يتم عرض الإعدادات الافتراضية.");
  }
  window.GAME_TEMPLATE_CONFIG = config;

  function safeHref(value, fallback = "#") {
    if (typeof value !== "string" || !value.trim()) return fallback;
    try {
      const url = new URL(value, location.href);
      return ["http:", "https:"].includes(url.protocol) ? value : fallback;
    } catch {
      return fallback;
    }
  }

  function setLogoImages() {
    document.querySelectorAll("[data-logo]").forEach(img => {
      if (config.logo) {
        img.src = config.logo;
        img.hidden = false;
      } else {
        img.removeAttribute("src");
        img.hidden = true;
      }
    });
    document.querySelectorAll("[data-logo-link]").forEach(link => {
      link.href = safeHref(config.logoHref, "/");
    });
  }

  function renderGames() {
    document.querySelectorAll("[data-game-list]").forEach(list => {
      const items = config.games.slice(0, 8)
        .map((game, index) => ({ game, index }))
        .filter(({ game }) => game.image || document.body.classList.contains("design-mode"));
      list.replaceChildren(...items.map(({ game, index }) => {
        const wrap = document.createElement("div");
        wrap.className = "slot-wrap";
        const link = document.createElement("a");
        link.className = "game-link";
        link.href = safeHref(game.href);
        link.setAttribute("aria-label", game.title || "لعبة أخرى");
        const img = document.createElement("img");
        img.alt = game.title || "لعبة أخرى";
        if (game.image) img.src = game.image;
        else img.alt = "";
        link.append(img);
        wrap.append(link);

        const label = document.createElement("label");
        label.className = "upload-control design-only";
        label.append("اختيار صورة");
        const input = document.createElement("input");
        input.className = "upload-input";
        input.type = "file";
        input.accept = "image/*";
        input.dataset.upload = `game:${index}`;
        input.setAttribute("aria-label", `اختيار صورة ${game.title || "اللعبة"}`);
        label.append(input);
        wrap.append(label);
        return wrap;
      }));
    });
  }

  function renderAds() {
    document.querySelectorAll("[data-ad-list], [data-mobile-ad-list]").forEach(list => {
      list.replaceChildren(...config.ads.map((ad, index) => {
        const wrap = document.createElement("div");
        wrap.className = "slot-wrap";
        const slot = document.createElement("div");
        slot.className = "ad-slot";
        if (ad.image) {
          const link = document.createElement("a");
          link.className = "ad-link";
          link.href = safeHref(ad.href);
          link.setAttribute("aria-label", ad.alt || "إعلان");
          const img = document.createElement("img");
          img.src = ad.image;
          img.alt = ad.alt || "إعلان";
          link.append(img);
          slot.append(link);
        }
        wrap.append(slot);

        const label = document.createElement("label");
        label.className = "upload-control design-only";
        label.append("اختيار إعلان");
        const input = document.createElement("input");
        input.className = "upload-input";
        input.type = "file";
        input.accept = "image/*";
        input.dataset.upload = `ad:${index}`;
        input.setAttribute("aria-label", `اختيار صورة الإعلان ${index + 1}`);
        label.append(input);
        wrap.append(label);
        return wrap;
      }));
    });
  }

  function render() {
    setLogoImages();
    renderGames();
    renderAds();
  }

  function upload(key, file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      announce("الرجاء اختيار ملف صورة صالح.");
      return;
    }
    if (file.size > maxImageBytes) {
      announce("حجم الصورة يتجاوز الحد المسموح به (2 ميغابايت).");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => announce("تعذّرت قراءة الصورة. حاول اختيارها مرة أخرى.");
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        announce("تعذّرت قراءة الصورة. حاول اختيارها مرة أخرى.");
        return;
      }
      if (key === "logo") config.logo = reader.result;
      else {
        const [kind, indexText] = key.split(":");
        const index = Number(indexText);
        if (!Number.isInteger(index) || index < 0 || !config[kind]?.[index]) {
          announce("لم يتم العثور على خانة الصورة المحددة.");
          return;
        }
        config[kind][index].image = reader.result;
      }
      saveConfig();
      render();
    };
    reader.readAsDataURL(file);
  }

  document.addEventListener("change", event => {
    const input = event.target.closest("[data-upload]");
    if (input) upload(input.dataset.upload, input.files?.[0]);
  });

  window.GameTemplate = {
    configure(next) {
      applyConfig(next);
      window.GAME_TEMPLATE_CONFIG = config;
      saveConfig();
      render();
    },
    render
  };

  render();
})();
