# Trade Mind Frontend

Interface web em **React + Tailwind CSS + Recharts** do **Trade Mind**. Consome diretamente o snapshot JSON diário gerado pelo backend (`trademind-engine` via GitHub Actions) e publicado no **Cloudflare R2**, sem servidor REST ou chaves de API no navegador.

## Configuração

Copie `.env.example` para `.env.local` (ou configure na Vercel / Cloudflare Pages / Netlify):

```bash
REACT_APP_DATA_URL=https://pub-453bfae173b04936838e0468955c73f2.r2.dev/latest.json
```

Sem a variável definida, o frontend utiliza como fallback seguro o endpoint público do Cloudflare R2 (`https://pub-453bfae173b04936838e0468955c73f2.r2.dev/latest.json`).

## Comandos

```bash
npm install
npm start       # Desenvolvimento local (http://localhost:3000)
npm test        # Testes automatizados
npm run build   # Build de produção
```

## Deploy em Produção

1. Conecte este repositório no **Cloudflare Pages**, **Vercel** ou **Netlify**.
2. Build command: `npm run build` | Output directory: `build`.
3. Opcionalmente defina `REACT_APP_DATA_URL` (padrão já aponta para o R2).
4. Atualize a política de CORS do bucket `trademind-data` no Cloudflare R2 com o domínio final de produção (sem `/` no final).
5. Os headers de segurança (CSP com `connect-src` liberado para o R2, HSTS, `X-Frame-Options`, `nosniff`) já estão configurados em `public/_headers`.
