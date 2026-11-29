// PROTOTYPE: throwaway UI exploration for bund-finanzfluss
// Floating variant switcher: bottom-centre pill, arrows + label, URL param, keyboard.

(function () {
  "use strict";

  var KEYS = ["A", "B", "C"];
  var current = "A";
  var labelEl = null;

  function nameOf(key) {
    return window.Variants && window.Variants[key] ? window.Variants[key].name : "";
  }

  function labelText() {
    var name = nameOf(current);
    return name ? current + " (" + name + ")" : current;
  }

  function indexOfCurrent() {
    var i = KEYS.indexOf(current);
    return i === -1 ? 0 : i;
  }

  function go(key) {
    if (!window.Variants || !window.Variants[key]) return;
    current = key;
    if (labelEl) labelEl.textContent = labelText();
    try {
      var url = new URL(window.location.href);
      url.searchParams.set("variant", key);
      window.history.replaceState(null, "", url);
    } catch (err) {
      /* file:// or blocked history — the switcher still works */
    }
    window.dispatchEvent(new CustomEvent("prototype:variant", { detail: key }));
  }

  function step(delta) {
    var i = indexOfCurrent();
    var next = (i + delta + KEYS.length) % KEYS.length;
    go(KEYS[next]);
  }

  function isTypingTarget(target) {
    if (!target) return false;
    var tag = (target.tagName || "").toLowerCase();
    return (
      tag === "input" ||
      tag === "textarea" ||
      tag === "select" ||
      target.isContentEditable === true
    );
  }

  function mount(startKey) {
    current = KEYS.indexOf(startKey) === -1 ? "A" : startKey;

    var bar = document.createElement("div");
    bar.className = "proto-switcher";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Prototyp-Variante wechseln");
    bar.innerHTML =
      '<button class="proto-switcher__btn" type="button" aria-label="Vorherige Variante">&#8592;</button>' +
      '<span class="proto-switcher__label"></span>' +
      '<button class="proto-switcher__btn" type="button" aria-label="Nächste Variante">&#8594;</button>' +
      '<span class="proto-switcher__hint">&#8592; &#8594;</span>';

    var buttons = bar.querySelectorAll(".proto-switcher__btn");
    buttons[0].addEventListener("click", function () {
      step(-1);
    });
    buttons[1].addEventListener("click", function () {
      step(1);
    });

    labelEl = bar.querySelector(".proto-switcher__label");
    labelEl.textContent = labelText();
    document.body.appendChild(bar);

    window.addEventListener("keydown", function (event) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        step(1);
      }
    });

    return current;
  }

  window.PrototypeSwitcher = { mount: mount, go: go };
})();
