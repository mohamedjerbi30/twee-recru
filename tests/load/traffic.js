// Simulated HR users: they log in once, then browse the application through the gateway.
import http from 'k6/http';
import { check, group, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://gateway';
const USERS = Number(__ENV.USERS || 40);

export const options = {
  stages: [
    { duration: '20s', target: Math.ceil(USERS / 4) }, // normal traffic
    { duration: '20s', target: USERS }, // rise
    { duration: '100s', target: USERS }, // peak: the autoscaler reacts, pods can be deleted
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1000'],
  },
};

export function setup() {
  const res = http.post(
    `${BASE}/api/login`,
    JSON.stringify({ email: __ENV.EMAIL, password: __ENV.PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
  return { token: res.json('token') };
}

const PAGES = {
  recrutement: ['/api/v1/recruitment/candidates', '/api/v1/jobs', '/api/v1/recruitment/stats'],
  employes: ['/api/v1/employees', '/api/v1/employees/stats'],
  stages: ['/api/v1/internships'],
  formations: ['/api/v1/trainings'],
};

export default function ({ token }) {
  const names = Object.keys(PAGES);
  const page = names[Math.floor(Math.random() * names.length)];
  group(page, () => {
    for (const path of PAGES[page]) {
      const res = http.get(BASE + path, {
        headers: { Authorization: `Bearer ${token}` },
        tags: { name: path },
      });
      check(res, { 'status 200': (r) => r.status === 200 });
    }
  });
  sleep(Math.random() * 0.4 + 0.1);
}
