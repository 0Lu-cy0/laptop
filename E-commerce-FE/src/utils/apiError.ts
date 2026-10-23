// Shared API error-message extraction (error-fidelity rule):
// always surface the server's own message first; generic text is only a
// fallback when the response carries no message at all.
export function getApiErrorMessage(error: any, fallback: string): string {
	const msg = error?.response?.data?.message;
	if (typeof msg === "string" && msg.trim()) return msg.trim();
	return fallback;
}

export function logApiError(context: string, error: any): void {
	console.error(context, {
		status: error?.response?.status,
		url: error?.config?.url,
		data: error?.response?.data,
		error,
	});
}
