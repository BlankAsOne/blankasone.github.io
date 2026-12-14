/* Renders Hall of Feats cards from window.BLANK_HALL and opens proof screenshots. */
(function () {
  var REQUIRED = ["id", "game", "feat", "date", "time", "platform", "stats"];

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function filled(value) {
    return typeof value === "string" && value.trim().length > 0;
  }

  function safeSrc(src) {
    return typeof src === "string" &&
      /^assets\/[A-Za-z0-9._/-]+$/.test(src) &&
      src.indexOf("..") === -1;
  }

  function isComplete(feat) {
    if (!feat || typeof feat !== "object") return false;
    var i;
    for (i = 0; i < REQUIRED.length; i += 1) {
      if (!filled(feat[REQUIRED[i]])) return false;
    }
    if (!/^[A-Za-z0-9_-]+$/.test(feat.id)) return false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(feat.date)) return false;
    if (!Array.isArray(feat.proofs) || feat.proofs.length === 0) return false;
    for (i = 0; i < feat.proofs.length; i += 1) {
      var proof = feat.proofs[i];
      if (!proof || !safeSrc(proof.src) || !filled(proof.alt)) return false;
    }
    return true;
  }

  function formatWhen(date, time) {
    var text = date;
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (match) {
      var utc = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
      text = new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC"
      }).format(utc);
    }
    if (time) text += ", " + time;
    return text;
  }

  function addFact(list, label, node) {
    var pair = el("div");
    pair.append(el("dt", null, label));
    var value = el("dd");
    value.append(node);
    pair.append(value);
    list.append(pair);
  }

  function renderHall(mount, feats) {
    mount.replaceChildren();
    if (!feats.length) {
      mount.append(el("p", "empty", "No verified feats are on file yet."));
      return;
    }
    feats.forEach(function (feat, featIndex) {
      var article = el("article", "card");
      article.id = "feat-" + feat.id;

      var copy = el("div", "card-copy");
      var top = el("div", "card-top");
      var entry = el("p", "entry");
      entry.append(el("span", "lbl", "Entry"));
      entry.append(document.createTextNode(feat.id));
      top.append(entry);
      top.append(el("p", "verified", "Verified"));
      copy.append(top);

      var heading = el("h3", "game", feat.game);
      heading.id = "game-" + feat.id;
      article.setAttribute("aria-labelledby", heading.id);
      copy.append(heading);

      var featField = el("div", "field");
      featField.append(el("p", "lbl", "Feat"));
      featField.append(el("p", "feat-value", feat.feat));
      copy.append(featField);

      var facts = el("dl", "facts");
      var when = document.createElement("time");
      when.dateTime = feat.date;
      when.textContent = formatWhen(feat.date, feat.time);
      addFact(facts, "Date", when);
      addFact(facts, "Platform", document.createTextNode(feat.platform));
      addFact(facts, "Stats", document.createTextNode(feat.stats));
      copy.append(facts);

      var proofs = el("div", "proofs");
      proofs.append(el("p", "lbl", "Proof"));
      feat.proofs.forEach(function (proof, proofIndex) {
        var button = document.createElement("button");
        button.type = "button";
        button.className = "proof";
        button.setAttribute("aria-haspopup", "dialog");
        var image = document.createElement("img");
        image.src = proof.src;
        image.alt = proof.alt.trim();
        image.decoding = "async";
        if (featIndex === 0 && proofIndex === 0) image.loading = "eager";
        else image.loading = "lazy";
        if (typeof proof.width === "number") image.width = proof.width;
        if (typeof proof.height === "number") image.height = proof.height;
        button.append(image);
        button.append(el(
          "span",
          "proof-view",
          "View proof " + (proofIndex + 1) + " of " + feat.proofs.length
        ));
        button.addEventListener("click", function () {
          openLightbox(feat, proofIndex);
        });
        proofs.append(button);
      });

      article.append(copy, proofs);
      mount.append(article);
    });
  }

  var dialog;
  var img;
  var scrollBox;
  var zoomButton;
  var prevButton;
  var nextButton;
  var titleNode;
  var subNode;
  var captionNode;
  var countNode;
  var current = { proofs: [], index: 0, game: "", feat: "" };
  var fitted = true;

  function setFitted(next) {
    fitted = next;
    img.classList.toggle("is-actual", !fitted);
    zoomButton.textContent = fitted ? "Actual size" : "Fit screen";
    zoomButton.setAttribute("aria-pressed", fitted ? "false" : "true");
    scrollBox.scrollTop = 0;
    scrollBox.scrollLeft = 0;
  }

  function showSlide() {
    var proof = current.proofs[current.index];
    var total = current.proofs.length;
    var position = current.index + 1;
    img.src = proof.src;
    img.alt = proof.alt.trim();
    titleNode.textContent = current.game;
    subNode.textContent = current.feat;
    countNode.textContent = position + " of " + total;
    captionNode.textContent = current.game + ". " + current.feat + ". Proof " + position + " of " + total + ".";
    var single = total < 2;
    prevButton.hidden = single;
    nextButton.hidden = single;
    setFitted(true);
  }

  function step(delta) {
    var total = current.proofs.length;
    if (total < 2) return;
    current.index = (current.index + delta + total) % total;
    showSlide();
  }

  function openLightbox(feat, index) {
    current.proofs = feat.proofs;
    current.index = index;
    current.game = feat.game;
    current.feat = feat.feat;
    showSlide();
    if (typeof dialog.showModal === "function") dialog.showModal();
    else window.open(feat.proofs[index].src, "_blank", "noopener");
  }

  function setupLightbox() {
    dialog = document.getElementById("lightbox");
    img = document.getElementById("lightbox-img");
    scrollBox = document.getElementById("lightbox-scroll");
    zoomButton = document.getElementById("lightbox-zoom");
    prevButton = document.getElementById("lightbox-prev");
    nextButton = document.getElementById("lightbox-next");
    titleNode = document.getElementById("lightbox-title");
    subNode = document.getElementById("lightbox-sub");
    captionNode = document.getElementById("lightbox-caption");
    countNode = document.getElementById("lightbox-count");

    prevButton.addEventListener("click", function () { step(-1); });
    nextButton.addEventListener("click", function () { step(1); });
    zoomButton.addEventListener("click", function () { setFitted(!fitted); });
    document.getElementById("lightbox-close").addEventListener("click", function () {
      dialog.close();
    });
    img.addEventListener("click", function () { setFitted(!fitted); });
    img.addEventListener("load", function () {
      if (img.naturalWidth) img.style.setProperty("--actual", img.naturalWidth + "px");
    });
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("keydown", function (event) {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        step(1);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(-1);
      }
    });
  }

  function init() {
    var mount = document.getElementById("hall-list");
    var count = document.getElementById("feat-count");
    setupLightbox();

    var data = window.BLANK_HALL;
    if (!mount) return;
    if (!data || !Array.isArray(data.feats)) {
      mount.replaceChildren(el("p", "empty", "The Hall of Feats could not be loaded."));
      return;
    }

    var seen = Object.create(null);
    var complete = [];
    data.feats.forEach(function (feat) {
      if (!isComplete(feat) || seen[feat.id]) {
        if (window.console && console.warn) {
          console.warn("Skipping incomplete Hall of Feats entry", feat && feat.id ? feat.id : "");
        }
        return;
      }
      seen[feat.id] = true;
      complete.push(feat);
    });

    if (count) {
      count.textContent = complete.length === 1
        ? "1 verified feat."
        : complete.length + " verified feats.";
    }
    renderHall(mount, complete);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}());
