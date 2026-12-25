// Only trust the edge-assigned address when running on Vercel.
export const VERCEL_CLIENT_IP = 'x-vercel-forwarded-for'

export function authOptions(environment: NodeJS.ProcessEnv) {
	return {
		appName: environment.NODE_ENV === 'development' ? 'Shunger DEV' : 'Shunger',
		advanced: {
			database: { joins: true },
			ipAddress: {
				ipAddressHeaders: environment.VERCEL === '1' ? [VERCEL_CLIENT_IP] : [],
			},
		},
	}
}
