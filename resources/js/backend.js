// The one place the browser talks to the backend API.
//
// The address comes from RIVA_API_URL (config/riva.php). While it is empty the
// site runs on its sample data and the simulated logins, orders and favourites
// in the other modules. When it is set, the page gets this site's /backend/api/v1
// address: the requests go through this site to the backend, which has no
// address of its own (see BackendProxyController).

import { data, store } from './lib';

export class ApiError extends Error {
    constructor(status, body) {
        super(body?.error?.message || `The server answered ${status}.`);
        this.status = status;
        this.code = body?.error?.code || 'unknown';
        this.details = body?.error?.details || {};
    }
}

export function apiUrl() {
    return data().api || '';
}

export function connected() {
    return apiUrl() !== '';
}

/**
 * Calls the API and returns its "data" (with { whole: true }: the whole answer, "meta" too).
 * Throws ApiError for any error answer.
 */
export async function request(method, path, body, { whole = false } = {}) {
    const headers = { Accept: 'application/json' };
    const token = store.get('token');
    if (token) headers.Authorization = 'Bearer ' + token;
    const options = { method, headers };
    if (body instanceof FormData) {
        options.body = body;
    } else if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
    }

    let response;
    try {
        response = await fetch(`${apiUrl()}/${path.replace(/^\//, '')}`, options);
    } catch {
        throw new ApiError(0, { error: { code: 'offline', message: 'The server could not be reached. Check your connection and try again.' } });
    }
    const json = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
        // The login ended (logged out elsewhere, or the token expired): forget it
        if (response.status === 401 && token) {
            store.remove('token');
            store.remove('user');
            // Those hearts were the account's: the next person to log in here must not get them
            store.remove('favourites');
        }
        throw new ApiError(response.status, json);
    }
    return whole ? json : (json?.data ?? json);
}

/** First message of a 422 answer, for showing under a form. */
export function firstDetail(error) {
    const first = Object.values(error.details || {})[0];
    return Array.isArray(first) ? first[0] : error.message;
}

// The backend calls customers "user" (and has a "guest" role); the site calls them "customer".
const FROM_API = { admin: 'admin', salesman: 'salesman', user: 'customer', guest: 'customer' };
const TO_API = { admin: 'admin', salesman: 'salesman', customer: 'user' };

export function roleFromApi(role) {
    return FROM_API[role] || 'customer';
}

export function roleToApi(role) {
    return TO_API[role] || role;
}

export function userFromApi(user) {
    return { ...user, last_name: user.last_name || '', phone: user.phone || '', role: roleFromApi(user.role) };
}
