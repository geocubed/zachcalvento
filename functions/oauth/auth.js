export function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    return new Response('The website editor is waiting for GitHub sign-in to be configured.', { status: 503 });
  }

  const state = crypto.randomUUID();
  const authorization = new URL('https://github.com/login/oauth/authorize');
  authorization.search = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: `${origin}/oauth/callback`,
    scope: 'public_repo',
    state,
  });

  return new Response(null, {
    status: 302,
    headers: {
      Location: authorization.href,
      'Cache-Control': 'no-store',
      'Set-Cookie': `cms_oauth_state=${state}; Path=/oauth; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
    },
  });
}
