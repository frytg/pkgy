import { createHash, randomBytes } from 'node:crypto'

/** Generate a PKCE code verifier for OAuth. */
export const generateCodeVerifier = (): string => {
	return randomBytes(32).toString('base64url')
}

/** Derive the S256 PKCE code challenge from a verifier. */
export const generateCodeChallenge = (verifier: string): string => {
	return createHash('sha256').update(verifier).digest('base64url')
}
