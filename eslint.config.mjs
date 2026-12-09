import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    "dist/**",
    ".vinext/**",
    ".wrangler/**",
    ".sites-runtime/**",
    "outputs/**",
    "work/**",
  ]),
  {
    rules: {
      // Corre em Cloudflare Workers sem otimizador de imagens do Next; as imagens já estão em WebP no tamanho real.
      "@next/next/no-img-element": "off",
      // As fontes vivem em public/fonts com preload no layout; não passam pelo bundler.
      "@next/next/no-css-tags": "off",
    },
  },
]);

export default eslintConfig;
