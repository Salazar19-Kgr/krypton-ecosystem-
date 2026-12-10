import { getKeys } from "./crypto";
import { SCOPES, issuerOf, jsonNoStore } from "./flow";

export function discovery(request: Request): Response {
  const iss = issuerOf(request);
  return jsonNoStore(
    {
      issuer: iss,
      authorization_endpoint: `${iss}/oauth/authorize`,
      token_endpoint: `${iss}/oauth/token`,
      userinfo_endpoint: `${iss}/oauth/userinfo`,
      jwks_uri: `${iss}/.well-known/jwks.json`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code"],
      subject_types_supported: ["public"],
      id_token_signing_alg_values_supported: ["ES256"],
      scopes_supported: [...SCOPES],
      token_endpoint_auth_methods_supported: ["client_secret_post", "client_secret_basic", "none"],
      code_challenge_methods_supported: ["S256"],
      claims_supported: ["sub", "iss", "aud", "exp", "iat", "nonce", "email", "email_verified", "name", "picture"],
    },
    200,
    { "cache-control": "public, max-age=300" }
  );
}

export async function jwks(): Promise<Response> {
  try {
    const k = await getKeys();
    return jsonNoStore({ keys: [{ ...k.publicJwk, use: "sig", alg: "ES256" }] }, 200, { "cache-control": "public, max-age=300" });
  } catch {
    return jsonNoStore({ error: "server_error" }, 503);
  }
}
