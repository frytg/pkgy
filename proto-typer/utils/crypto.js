// load packages
import { getNow, parseISO } from '@frytg/dates'
import logger from '@frytg/logger'
import jws from 'jws'

const JWT_ALGORITHM = 'HS512'

/** Sign a JSON payload as an HS512 JWS token. */
export const jwtSign = (payload, secret) => {
	// sign user payload (JSON) with secret (IV)
	return jws.sign({
		header: { alg: JWT_ALGORITHM },
		payload,
		secret,
		encoding: 'utf8',
	})
}

/** Verify a JWS token and return the payload, or `null` if invalid or expired. */
export const jwtVerify = (payload, secret) => {
	try {
		// decode JWS token (not verifying)
		const decoded = jws.decode(payload)
		if (!decoded?.payload) return null

		// verify user payload (JSON) with secret
		// this will throw an error if the token is invalid
		const verified = jws.verify(payload, JWT_ALGORITHM, secret)
		decoded.payload = JSON.parse(decoded.payload)

		// verify expiry date
		if (!verified || !decoded.payload.expIso || parseISO(decoded.payload.expIso) < getNow()) return null

		// return user (this is considered an ok)
		return decoded.payload
	} catch (error) {
		logger.log({
			level: 'notice',
			message: 'JWT verification failed',
			source: 'crypto.jwtVerify',
			error,
			data: { payload, JWT_ALGORITHM },
		})
		return null
	}
}
