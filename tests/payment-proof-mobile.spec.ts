import { test, expect } from "@playwright/test";

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:3005";

// PNG válido 1x1 px para validar magic bytes sem depender de ficheiros externos
const VALID_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

test.describe("Checkout mobile e upload de comprovativo", () => {
  test.use({
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  });

  test("Fluxo completo em mobile (360px): criar pedido, enviar comprovativo e abrir /pedido/[ref]", async ({
    page,
    request,
  }) => {
    await page.goto(
      `${BASE_URL}/checkout?externalUrl=${encodeURIComponent("https://shein.com/teste-mobile")}&productName=${encodeURIComponent("Vestido Midi Teste")}`,
      { waitUntil: "networkidle" }
    );

    // Passo 1: Dados do cliente
    await page.getByPlaceholder("Ex: João Silva").fill("Maria Teste");
    await page.getByPlaceholder("923 456 789").fill("923456789");
    await page.getByRole("button", { name: /Continuar para entrega/i }).click();

    // Passo 2: Endereço
    await page.getByPlaceholder("Ex: Luanda").fill("Talatona");
    await page.getByRole("button", { name: /Ver opções de pagamento/i }).click();

    // Passo 3: Preço externo e registo
    await page.getByPlaceholder(/Ex: 18\.90/).fill("18.90");
    await page.getByRole("button", { name: /Registar pedido/i }).click();

    // Passo 4: Ecrã de sucesso e envio de comprovativo
    await expect(page.getByText("Pedido registado com sucesso!")).toBeVisible({ timeout: 20_000 });

    const refText = await page.locator("span.font-mono", { hasText: /^#SG-/ }).first().innerText();
    const orderRef = refText.replace("#", "").trim();

    // Sem overflow horizontal
    const overflowBefore = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflowBefore).toBeFalsy();

    // Verificar estilo corrigido: input não é pílula (border-radius <= 14px) e botão principal é azul brand
    const txInput = page.getByLabel(/Código da transação Multicaixa Express/i);
    const inputRadius = await txInput.evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
    expect(parseFloat(inputRadius)).toBeLessThanOrEqual(14);

    const submitBtn = page.getByRole("button", { name: "Enviar comprovativo" });
    const btnBg = await submitBtn.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(btnBg).toBe("rgb(37, 99, 235)");

    // Verificar que os ícones dentro do conteúdo principal não estão esmagados
    const footerIconsOk = await page.evaluate(() => {
      const svgs = Array.from(document.querySelectorAll("#main-content svg"));
      return svgs.every((svg) => {
        const rect = svg.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return true;
        return rect.width >= 12 && rect.height >= 12;
      });
    });
    expect(footerIconsOk).toBeTruthy();

    // Anexar imagem PNG válida
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "talao-express.png",
      mimeType: "image/png",
      buffer: VALID_PNG_BUFFER,
    });

    await expect(page.getByText("talao-express.png")).toBeVisible();
    await expect(page.getByRole("button", { name: "Trocar" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Remover" })).toBeVisible();

    await txInput.fill("9841203");
    await submitBtn.click();

    await expect(
      page.getByText(/Comprovativo enviado com sucesso/i)
    ).toBeVisible({ timeout: 20_000 });

    // Confirmar que o link "Ver ficheiro" serve a imagem guardada na base de dados
    const viewLink = page.getByRole("link", { name: /Ver ficheiro/i });
    await expect(viewLink).toBeVisible();
    const proofHref = await viewLink.getAttribute("href");
    expect(proofHref).toContain(`/api/orders/proof?ref=${orderRef}`);

    const fileRes = await request.get(`${BASE_URL}${proofHref}`);
    expect(fileRes.status()).toBe(200);
    expect(fileRes.headers()["content-type"]).toContain("image/png");

    // Captura visual pós-correção para auditoria
    await page.screenshot({
      path: "C:/Users/Pagora/.gemini/antigravity/brain/731a4b93-8cdd-4824-be6b-fb26b3a31e3d/after_proof_mobile.png",
      fullPage: true,
    });

    // Navegar para a página de acompanhamento do pedido
    await page.getByRole("link", { name: /Acompanhar estado do pedido/i }).click();
    await page.waitForURL(`**/pedido/${orderRef}`, { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: `#${orderRef}` })).toBeVisible();

    const overflowPedido = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflowPedido).toBeFalsy();

    // Validar rejeição de ficheiro inválido (magic bytes falsos) e pedido inexistente
    const badRes = await request.post(`${BASE_URL}/api/orders/proof`, {
      multipart: {
        reference: orderRef,
        file: {
          name: "fake.jpg",
          mimeType: "image/jpeg",
          buffer: Buffer.from("#!/bin/sh\necho hack"),
        },
      },
    });
    expect(badRes.status()).toBe(400);

    const notFoundRes = await request.post(`${BASE_URL}/api/orders/proof`, {
      multipart: {
        reference: "SG-000000",
        transactionCode: "123456",
      },
    });
    expect(notFoundRes.status()).toBe(404);
  });
});
