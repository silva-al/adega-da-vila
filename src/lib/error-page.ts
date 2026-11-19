export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="pt-BR" translate="no">
  <head>
    <meta charset="utf-8" />
    <meta name="google" content="notranslate" />
    <title>Não foi possível carregar esta página</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: #0e0b06; color: #f5f0e6; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; border-radius: 1.5rem; border: 1px solid #30281e; background: #19140e; }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: #b5aa99; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a { padding: 0.5rem 1rem; border-radius: 0.75rem; font: inherit; font-weight: 700; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #f59e0b; color: #111; }
      .secondary { background: #262018; color: #f5f0e6; border-color: #3d3428; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Não foi possível carregar esta página</h1>
      <p>Ocorreu um erro inesperado. Tente atualizar ou voltar para a página inicial.</p>
      <div class="actions">
        <a class="primary" href="">Tentar novamente</a>
        <a class="secondary" href="/">Voltar ao início</a>
      </div>
    </div>
  </body>
</html>`;
}
