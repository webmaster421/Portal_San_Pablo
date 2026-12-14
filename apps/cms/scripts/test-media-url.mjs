import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const sourcePath = path.resolve(process.cwd(), "src/sync/media-url.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const transpiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
  fileName: "media-url.ts",
}).outputText;

const mod = { exports: {} };
vm.runInNewContext(transpiled, {
  module: mod,
  exports: mod.exports,
  require,
  process,
  console,
  URL,
});
const { getCmsPublicBaseUrl, resolveCmsMediaUrl } = mod.exports;

function withEnv(env, fn) {
  const prev = { ...process.env };
  for (const key of Object.keys(process.env)) {
    if (!(key in env)) delete process.env[key];
  }
  Object.assign(process.env, env);
  try {
    return fn();
  } finally {
    for (const key of Object.keys(process.env)) delete process.env[key];
    Object.assign(process.env, prev);
  }
}

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`OK - ${name}`);
  } catch (err) {
    console.error(`FAIL - ${name}`);
    throw err;
  }
}

test("desarrollo sin variables usa localhost por defecto", () => {
  withEnv({ NODE_ENV: "development" }, () => {
    assert.equal(getCmsPublicBaseUrl(), "http://localhost:3001");
    assert.equal(resolveCmsMediaUrl("/api/media/file/x.png"), "http://localhost:3001/api/media/file/x.png");
  });
});

test("desarrollo usa PORT cuando no hay URL pública", () => {
  withEnv({ NODE_ENV: "development", PORT: "3010" }, () => {
    assert.equal(getCmsPublicBaseUrl(), "http://localhost:3010");
  });
});

test("producción sin variables falla explícitamente", () => {
  withEnv({ NODE_ENV: "production" }, () => {
    assert.throws(() => getCmsPublicBaseUrl(), /Falta configuración de URL pública del CMS en producción/);
    assert.throws(() => resolveCmsMediaUrl("/api/media/file/x.png"), /CMS_PUBLIC_URL/);
  });
});

test("producción con CMS_PUBLIC_URL funciona", () => {
  withEnv({ NODE_ENV: "production", CMS_PUBLIC_URL: "https://cms.sanpablo.com/" }, () => {
    assert.equal(getCmsPublicBaseUrl(), "https://cms.sanpablo.com");
    assert.equal(resolveCmsMediaUrl("/api/media/file/x.png"), "https://cms.sanpablo.com/api/media/file/x.png");
  });
});

test("producción con PAYLOAD_PUBLIC_SERVER_URL funciona como segunda prioridad", () => {
  withEnv({ NODE_ENV: "production", PAYLOAD_PUBLIC_SERVER_URL: "https://cms-alt.sanpablo.com/base/" }, () => {
    assert.equal(getCmsPublicBaseUrl(), "https://cms-alt.sanpablo.com/base");
  });
});

test("CMS_PUBLIC_URL tiene prioridad sobre PAYLOAD_PUBLIC_SERVER_URL", () => {
  withEnv({
    NODE_ENV: "production",
    CMS_PUBLIC_URL: "https://cms.sanpablo.com",
    PAYLOAD_PUBLIC_SERVER_URL: "https://cms-alt.sanpablo.com",
  }, () => {
    assert.equal(getCmsPublicBaseUrl(), "https://cms.sanpablo.com");
  });
});

test("URL absoluta externa se conserva", () => {
  withEnv({ NODE_ENV: "production" }, () => {
    assert.equal(resolveCmsMediaUrl("https://cdn.example.com/img.png"), "https://cdn.example.com/img.png");
  });
});

test("URL relativa se resuelve correctamente", () => {
  withEnv({ NODE_ENV: "development", CMS_PUBLIC_URL: "http://localhost:3001" }, () => {
    assert.equal(resolveCmsMediaUrl("api/media/file/x.png"), "http://localhost:3001/api/media/file/x.png");
  });
});

test("URL configurada inválida falla explícitamente", () => {
  withEnv({ NODE_ENV: "production", CMS_PUBLIC_URL: "cms.sanpablo.com" }, () => {
    assert.throws(() => getCmsPublicBaseUrl(), /formato inválido/);
  });
});

test("URL configurada con protocolo no permitido falla explícitamente", () => {
  withEnv({ NODE_ENV: "production", CMS_PUBLIC_URL: "ftp://cms.sanpablo.com" }, () => {
    assert.throws(() => getCmsPublicBaseUrl(), /http o https/);
  });
});

test("valores nulos o vacíos retornan null", () => {
  withEnv({ NODE_ENV: "production" }, () => {
    assert.equal(resolveCmsMediaUrl(null), null);
    assert.equal(resolveCmsMediaUrl(undefined), null);
    assert.equal(resolveCmsMediaUrl(""), null);
    assert.equal(resolveCmsMediaUrl("   "), null);
  });
});

console.log(`\n${passed} pruebas pasaron.`);
