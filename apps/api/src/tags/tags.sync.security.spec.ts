import { UnauthorizedException } from "@nestjs/common";
import { HmacAuthGuard } from "../products/sync/hmac-auth.guard";
import * as crypto from "crypto";

describe("HmacAuthGuard - Tags sync security (reutilizado)", () => {
  let guard: HmacAuthGuard;
  const secret = "test-secret";
  const originalSecret = process.env.HMAC_SYNC_SECRET;

  beforeEach(() => {
    guard = new HmacAuthGuard();
    process.env.HMAC_SYNC_SECRET = secret;
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.HMAC_SYNC_SECRET;
    } else {
      process.env.HMAC_SYNC_SECRET = originalSecret;
    }
  });

  const ctx = (headers: Record<string, string>, rawBody = "{}") =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ headers, rawBody }) }),
    }) as any;

  it("rechaza firma inválida", () => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    expect(() =>
      guard.canActivate(ctx({ "x-timestamp": timestamp, "x-hmac-signature": "sha256=bad" }, "{}")),
    ).toThrow(UnauthorizedException);
  });

  it("rechaza timestamp vencido (protección ventana replay)", () => {
    const timestamp = String(Math.floor(Date.now() / 1000) - 3600);
    const sig = crypto.createHmac("sha256", secret).update(`${timestamp}.{}`).digest("hex");
    expect(() =>
      guard.canActivate(ctx({ "x-timestamp": timestamp, "x-hmac-signature": `sha256=${sig}` }, "{}")),
    ).toThrow(UnauthorizedException);
  });

  it("acepta firma válida", () => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const rawBody = '{"payloadId":1,"name":"Tag","slug":"tag"}';
    const sig = crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
    expect(
      guard.canActivate(ctx({ "x-timestamp": timestamp, "x-hmac-signature": `sha256=${sig}` }, rawBody)),
    ).toBe(true);
  });

  it("rechaza cuando falta HMAC_SYNC_SECRET en el entorno (fail-fast seguro)", () => {
    delete process.env.HMAC_SYNC_SECRET;
    const timestamp = String(Math.floor(Date.now() / 1000));
    const rawBody = "{}";
    const sig = crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");

    expect(() =>
      guard.canActivate(ctx({ "x-timestamp": timestamp, "x-hmac-signature": `sha256=${sig}` }, rawBody)),
    ).toThrow(UnauthorizedException);
  });

  it("rechaza cuando faltan encabezados HMAC", () => {
    expect(() => guard.canActivate(ctx({}, "{}"))).toThrow(UnauthorizedException);
  });
});
