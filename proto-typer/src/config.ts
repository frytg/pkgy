// import packages
import { Buffer } from 'node:buffer'
import process from 'node:process'

// import other configs
import manifest from '../dist/manifest.json' with { type: 'json' }
import packageJson from '../package.json' with { type: 'json' }

const version = packageJson.version

export default {
	title: 'proto-typer',
	isLocal: process.env.IS_LOCAL === 'true',
	isDev: process.env.IS_LOCAL === 'true',
	useHmr: process.env.USE_HMR === 'true',
	staticHash: Buffer.from(version).toString('hex'),
	assets: manifest,
	version,
	stage: process.env.STAGE || 'local',
	port: Number.parseInt(process.env.PORT || '8080', 10),
}
