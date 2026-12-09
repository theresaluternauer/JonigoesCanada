
/* =========================================
   SPENDENFORTSCHRITT
   ========================================= */

const ziel = 6500;
const gesammelt = 6620;

// Beträge im Schweizer Format darstellen
function chf(value) {
  return "CHF " + new Intl.NumberFormat("de-CH").format(value);
}

document.addEventListener("DOMContentLoaded", () => {
  // Vorschau der Ziel-Feier: Seite mit ?feier am Ende der Adresse öffnen.
  const vorschau = new URLSearchParams(location.search).has("feier");
  const betrag = vorschau ? Math.max(gesammelt, Math.round(ziel * 1.04)) : gesammelt;

  // Prozent dürfen über 100 gehen, der Balken selbst nicht.
  const prozent = ziel > 0 ? Math.max(0, Math.round((betrag / ziel) * 100)) : 0;
  const zielErreicht = ziel > 0 && betrag >= ziel;

  const raised = document.getElementById("amount-raised");
  const goal = document.getElementById("amount-goal");
  const percent = document.getElementById("progress-percent");
  const fill = document.getElementById("progress-fill");

  if (raised) raised.textContent = chf(betrag);
  if (goal) goal.textContent = chf(ziel);
  if (percent) percent.textContent = prozent + "%";

  if (fill) {
    fill.style.width = Math.min(100, prozent) + "%";
  }

  if (zielErreicht) feiereZiel(prozent);
});

/* =========================================
   ZIEL ERREICHT
   ========================================= */

function feiereZiel(prozent) {
  document.querySelector(".progress-card")?.classList.add("goal-reached");

  const banner = document.getElementById("goal-banner");
  if (banner) banner.hidden = false;

  const status = document.getElementById("progress-status");
  if (status) {
    status.innerHTML = "<strong>" + prozent + "%</strong> – Ziel erreicht! 🏆";
  }

  // Kein Konfetti für Personen, die reduzierte Bewegung eingestellt haben.
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    setTimeout(starteKonfetti, 600);
  }
}

function starteKonfetti() {
  const canvas = document.createElement("canvas");
  canvas.className = "confetti-canvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const resize = () => {
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  addEventListener("resize", resize);

  const farben = ["#1769ff", "#00a8ff", "#ef3340", "#f7f9fc", "#f5c542"];
  const anzahl = Math.min(160, Math.round(innerWidth / 6));
  const teile = Array.from({ length: anzahl }, () => ({
    x: Math.random() * innerWidth,
    y: -20 - Math.random() * innerHeight * 0.6,
    vx: (Math.random() - 0.5) * 2.4,
    vy: 2 + Math.random() * 3,
    w: 6 + Math.random() * 6,
    h: 8 + Math.random() * 8,
    drehung: Math.random() * Math.PI,
    drehtempo: (Math.random() - 0.5) * 0.25,
    farbe: farben[Math.floor(Math.random() * farben.length)],
    emoji: Math.random() < 0.08 ? (Math.random() < 0.5 ? "🏒" : "🏆") : null
  }));

  const dauer = 4500;
  const start = performance.now();

  function frame(jetzt) {
    const vergangen = jetzt - start;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    // Gegen Ende sanft ausblenden
    ctx.globalAlpha = vergangen > dauer - 1000 ? Math.max(0, (dauer - vergangen) / 1000) : 1;

    for (const t of teile) {
      t.x += t.vx + Math.sin((jetzt / 400) + t.h) * 0.6;
      t.y += t.vy;
      t.drehung += t.drehtempo;

      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.drehung);
      if (t.emoji) {
        ctx.font = "22px sans-serif";
        ctx.fillText(t.emoji, -11, 8);
      } else {
        ctx.fillStyle = t.farbe;
        ctx.fillRect(-t.w / 2, -t.h / 2, t.w, t.h);
      }
      ctx.restore();
    }

    if (vergangen < dauer) {
      requestAnimationFrame(frame);
    } else {
      removeEventListener("resize", resize);
      canvas.remove();
    }
  }
  requestAnimationFrame(frame);
}


/* =========================================
   GOOGLE SHEET
   ========================================= */

const FORM_ENDPOINT =
  "https://script.google.com/macros/s/AKfycbzTsNjAb7TTSK7SxAeqT44BfcaWVZDBbc-eA-F5aHfeLnHY6bnLGwCbP9LQZauzraSBqQ/exec";


/* =========================================
   SPENDENFORMULAR
   ========================================= */
// Akzeptiert z. B. 300, 300.-, CHF 300, 300 CHF und 300,50.
function parseSpendenbetrag(eingabe) {
  let wert = String(eingabe).trim().toLowerCase();
  wert = wert.replace(/^chf\s*/, "").replace(/\s*chf$/, "").trim();
  wert = wert.replace(/\.-$/, "").replace(/,/g, ".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(wert)) return null;
  const betrag = Number(wert);
  return Number.isFinite(betrag) && betrag >= 1 ? betrag : null;
}

function updateDonationForm() {
  const method = document.querySelector('input[name="payment_method"]:checked')?.value;
  document.getElementById("twint-info").hidden = method !== "TWINT";
  document.getElementById("bank-info").hidden = method !== "Banküberweisung";
  const gift = document.querySelector('input[name="wants_gift"]:checked')?.value === "yes";
  document.getElementById("gift-fields").hidden = !gift;
  const address = document.getElementById("support-address");
  address.required = gift;
  if (!gift) address.value = "";
}

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("reward-form");
  if (!form) return;
  const note = document.getElementById("form-note");
  const confirmation = document.getElementById("bank-confirmation");
  const button = form.querySelector('button[type="submit"]');
  const betragFeld = document.getElementById("support-amount");
  betragFeld.addEventListener("input", () => betragFeld.setCustomValidity(""));


  form.querySelectorAll('input[name="payment_method"], input[name="wants_gift"]').forEach(input => {
    input.addEventListener("change", updateDonationForm);
  });
  updateDonationForm();

  document.getElementById("copy-iban")?.addEventListener("click", async (event) => {
    try {
      await navigator.clipboard.writeText(document.getElementById("iban-value").textContent.trim());
      event.currentTarget.textContent = "Kopiert ✓";
    } catch (error) {
      event.currentTarget.textContent = "Bitte IBAN manuell kopieren";
    }
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const betrag = parseSpendenbetrag(betragFeld.value);
    betragFeld.setCustomValidity(betrag === null
      ? "Bitte einen gültigen Betrag eingeben, z. B. 50, 50.- oder 50 CHF."
      : "");
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    // Für Google Sheets immer den bereinigten numerischen Wert übermitteln.
    data.set("amount", String(betrag));
    
   const method = data.get("payment_method");
   
   data.set(
     "reward",
     data.get("wants_gift") === "yes"
       ? "Dankeschön gewünscht"
       : "Kein Dankeschön"
   );
   
   data.set(
     "publish_name",
     data.get("publish_choice") === "yes" ? "true" : "false"
   );
   
   // Postadresse übermitteln
   const addressField = form.querySelector('[name="address"]');
   
   data.set(
     "address",
     data.get("wants_gift") === "yes"
       ? (addressField?.value || "").trim()
       : ""
   );
   
   data.set("payment_status", "Offen");


    
button.disabled = true;
button.textContent = "Wird übermittelt …";
note.textContent = "Einen Moment …";
confirmation.hidden = true;

try {
  await fetch(FORM_ENDPOINT, {
    method: "POST",
    body: data,
    mode: "no-cors"
  });

  if (method === "TWINT") {
    note.textContent =
      "Angaben übermittelt, vielen Dank! Du hörst von uns, sobald die TWINT-Anfrage erfolgt ist.";
  } else if (method === "Banküberweisung") {
    note.textContent =
      "Angaben übermittelt, die Zahlungsangaben werden dir auch via E-Mail gesendet.";
    confirmation.hidden = false;
  }

  note.className = "submit-status success";
  button.textContent = "Übermittelt";

  // Angaben bleiben sichtbar.

} catch (error) {
  console.error(error);
  note.textContent =
    "Die Übermittlung konnte nicht bestätigt werden. Bitte versuche es erneut.";
  note.className = "submit-status error";
  button.disabled = false;
  button.textContent = "Unterstützen";
}

  });
});
