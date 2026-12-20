function popupResponse(origin, result, status = 'error') {
  const nonce = crypto.randomUUID();
  const message = `authorization:github:${status}:${JSON.stringify(result)}`;
  const safeMessage = JSON.stringify(message).replaceAll('<', '\\u003c');
  const safeOrigin = JSON.stringify(origin);
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
    <title>Website editor sign-in</title><p>Returning to the website editor…</p>
    <script nonce="${nonce}">
      const origin = ${safeOrigin};
      if (window.opener) {
        window.addEventListener('message', (event) => {
          if (event.origin === origin && event.source === window.opener && event.data === 'authorizing:github') {
            window.opener.postMessage(${safeMessage}, origin);
          }
        });
        window.opener.postMessage('authorizing:github', origin);
      }
    </script></html>`, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'`,
      'Set-Cookie': 'cms_oauth_state=; Path=/oauth; HttpOnly; Secure; SameSite=Lax; Max-Age=0',
    },
  });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const stateCookie = request.headers.get('Cookie')?.match(/(?:^|;\s*)cms_oauth_state=([^;]+)/)?.[1];
  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');
  if (!stateCookie || state !== stateCookie || !code) {
    return popupResponse(url.origin, { message: 'Sign-in was cancelled or expired. Please try again.' });
  }

  try {
    const response = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        redirect_uri: `${url.origin}/oauth/callback`,
        code,
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.access_token) {
      return popupResponse(url.origin, { message: 'GitHub could not complete sign-in. Please try again.' });
    }
    return popupResponse(url.origin, { token: data.access_token, provider: 'github' }, 'success');
  } catch {
    return popupResponse(url.origin, { message: 'GitHub was temporarily unavailable. Please try again.' });
  }
}
