(function () {
  "use strict";

  const dialog = document.getElementById("pix-dialog");
  if (!dialog) return;

  const dialogName = document.getElementById("dialog-gift-name");
  const dialogAmount = document.getElementById("dialog-amount");
  const pixCode = document.getElementById("pix-code");
  const qrContainer = document.getElementById("pix-qrcode");
  const qrFallback = document.getElementById("qr-fallback");
  const feedback = document.getElementById("pix-feedback");
  const copyButton = document.getElementById("copy-pix");

  const formatCurrency = (value) => new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(value);

  function emvField(id, value) {
    const text = String(value);
    return id + String(text.length).padStart(2, "0") + text;
  }

  function crc16ccitt(payload) {
    let crc = 0xFFFF;
    for (let i = 0; i < payload.length; i += 1) {
      crc ^= payload.charCodeAt(i) << 8;
      for (let bit = 0; bit < 8; bit += 1) {
        crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
        crc &= 0xFFFF;
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
  }

  function normalizePixText(value, maxLength) {
    return String(value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9 ]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toUpperCase()
      .slice(0, maxLength);
  }

  function buildPixPayload(amount, reference) {
    const config = window.PIX_CONFIG;
    if (!config || !config.key) {
      throw new Error("A chave PIX não foi configurada.");
    }

    const key = String(config.key).trim();
    const receiver = normalizePixText(config.receiverName || "SYLVIANE OLIVEIRA", 25);
    const city = normalizePixText(config.city || "RIO DE JANEIRO", 15);
    const amountText = Number(amount).toFixed(2);
    const merchantAccount = emvField("00", "BR.GOV.BCB.PIX") + emvField("01", key);
    const additionalData = emvField("05", normalizePixText(reference || "DEBORAEPEDRO2027", 25));

    let payload = "";
    payload += emvField("00", "01");
    payload += emvField("26", merchantAccount);
    payload += emvField("52", "0000");
    payload += emvField("53", config.currency || "986");
    payload += emvField("54", amountText);
    payload += emvField("58", config.country || "BR");
    payload += emvField("59", receiver);
    payload += emvField("60", city);
    payload += emvField("62", additionalData);
    payload += "6304";
    payload += crc16ccitt(payload);
    return payload;
  }

  function renderQr(payload) {
    qrContainer.innerHTML = "";
    qrFallback.hidden = true;

    if (typeof window.QRCode !== "function") {
      qrFallback.hidden = false;
      return;
    }

    try {
      new window.QRCode(qrContainer, {
        text: payload,
        width: 220,
        height: 220,
        colorDark: "#174e68",
        colorLight: "#ffffff",
        correctLevel: window.QRCode.CorrectLevel.M
      });
    } catch (error) {
      qrFallback.hidden = false;
    }
  }

  function openPixDialog(name, amount, reference) {
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 10000) {
      window.alert("Informe um valor entre R$ 1,00 e R$ 10.000,00.");
      return;
    }

    try {
      const payload = buildPixPayload(numericAmount, reference);
      dialogName.textContent = name;
      dialogAmount.textContent = formatCurrency(numericAmount);
      pixCode.value = payload;
      feedback.textContent = "";
      renderQr(payload);
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    } catch (error) {
      window.alert(error.message || "Não foi possível gerar o PIX.");
    }
  }

  document.querySelectorAll(".gift-select").forEach((button) => {
    button.addEventListener("click", () => {
      openPixDialog(
        button.dataset.name,
        button.dataset.amount,
        button.dataset.ref
      );
    });
  });

  const customForm = document.getElementById("custom-pix-form");
  if (customForm) {
    customForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const amount = document.getElementById("custom-amount").value;
      openPixDialog("Contribuição livre", amount, "CONTRIBUICAOLIVRE");
    });
  }

  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(pixCode.value);
      feedback.textContent = "Código PIX copiado! Obrigada pelo carinho. ♡";
    } catch (error) {
      pixCode.focus();
      pixCode.select();
      const copied = document.execCommand("copy");
      feedback.textContent = copied
        ? "Código PIX copiado! Obrigada pelo carinho. ♡"
        : "Selecione e copie o código PIX acima.";
    }
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && dialog.open) dialog.close();
  });
})();
