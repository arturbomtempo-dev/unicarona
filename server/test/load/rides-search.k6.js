import { check } from 'k6';
import http from 'k6/http';
import exec from 'k6/execution';

const tokens = __ENV.TOKENS.split(',');

export const options = {
    scenarios: {
        ride_search: {
            executor: 'constant-vus',
            vus: Number(__ENV.VUS || tokens.length),
            duration: __ENV.DURATION || '60s',
        },
    },
    thresholds: {
        http_req_duration: ['avg<3000'],
        http_req_failed: ['rate==0'],
        checks: ['rate==1'],
    },
    summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export default function () {
    const token = tokens[(exec.vu.idInTest - 1) % tokens.length];
    const response = http.get(`${__ENV.BASE_URL}/api/rides/search?${__ENV.SEARCH_QUERY}`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    check(response, {
        'status is 200': (r) => r.status === 200,
        'returns rides': (r) => r.json().length > 0,
    });
}
