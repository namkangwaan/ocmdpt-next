import http from "k6/http";
import { check, group, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

const BASE_URL = (__ENV.BASE_URL || "http://127.0.0.1:8091").replace(/\/+$/, "");
const PROFILE = (__ENV.K6_PROFILE || "smoke").toLowerCase();

const PROFILES = {
  smoke: [
    { duration: "10s", target: 5 },
    { duration: "20s", target: 5 },
    { duration: "5s", target: 0 },
  ],
  load: [
    { duration: "20s", target: 15 },
    { duration: "1m", target: 30 },
    { duration: "30s", target: 50 },
    { duration: "20s", target: 0 },
  ],
  stress: [
    { duration: "20s", target: 30 },
    { duration: "40s", target: 60 },
    { duration: "40s", target: 100 },
    { duration: "20s", target: 0 },
  ],
};

export const options = {
  stages: PROFILES[PROFILE] || PROFILES.smoke,
  thresholds: {
    "http_req_failed{expected_response:true}": ["rate<0.01"],
    http_req_duration: ["p(95)<500", "p(99)<1200"],
    scorecard_duration: ["p(95)<500"],
  },
};

const healthDuration = new Trend("health_duration", true);
const scorecardDuration = new Trend("scorecard_duration", true);
const surveyDuration = new Trend("survey_duration", true);
const authOrdersDuration = new Trend("auth_orders_duration", true);
const rateLimitedRate = new Rate("rate_limited_rate");

export function setup() {
  const username = (__ENV.K6_USERNAME || "").trim();
  const password = __ENV.K6_PASSWORD || "";
  if (!username || !password) {
    return { cookieHeader: "" };
  }

  const res = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ username, password }),
    {
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      tags: { endpoint: "auth_login" },
    },
  );

  const ok = check(res, {
    "setup login status 200": (r) => r.status === 200,
  });
  if (!ok) {
    return { cookieHeader: "" };
  }

  const accessCookies = res.cookies?.access_token;
  const tokenValue = Array.isArray(accessCookies) && accessCookies.length > 0
    ? accessCookies[0].value
    : "";

  return {
    cookieHeader: tokenValue ? `access_token=${tokenValue}` : "",
  };
}

export default function (data) {
  group("Public Health & Open Data", () => {
    const healthRes = http.get(`${BASE_URL}/health`, {
      tags: { endpoint: "health" },
    });
    healthDuration.add(healthRes.timings.duration);
    rateLimitedRate.add(healthRes.status === 429);
    check(healthRes, {
      "health status 200": (r) => r.status === 200,
    });

    const scorecardRes = http.get(`${BASE_URL}/api/public/scorecard`, {
      tags: { endpoint: "public_scorecard" },
    });
    scorecardDuration.add(scorecardRes.timings.duration);
    rateLimitedRate.add(scorecardRes.status === 429);
    check(scorecardRes, {
      "scorecard status 200 or 429": (r) => r.status === 200 || r.status === 429,
    });

    const surveyRes = http.get(`${BASE_URL}/api/public/reports/monthly-survey`, {
      tags: { endpoint: "public_monthly_survey" },
    });
    surveyDuration.add(surveyRes.timings.duration);
    rateLimitedRate.add(surveyRes.status === 429);
    check(surveyRes, {
      "monthly-survey status 200 or 429": (r) => r.status === 200 || r.status === 429,
    });
  });

  if (data && data.cookieHeader) {
    group("Authenticated Orders & Summary", () => {
      const params = {
        headers: { Cookie: data.cookieHeader },
        tags: { endpoint: "orders_list" },
      };

      const ordersRes = http.get(`${BASE_URL}/api/orders?page=1&pageSize=20`, params);
      authOrdersDuration.add(ordersRes.timings.duration);
      rateLimitedRate.add(ordersRes.status === 429);
      check(ordersRes, {
        "orders status 200 or 429": (r) => r.status === 200 || r.status === 429,
      });

      const summaryRes = http.get(`${BASE_URL}/api/reports/summary`, {
        headers: { Cookie: data.cookieHeader },
        tags: { endpoint: "reports_summary" },
      });
      authOrdersDuration.add(summaryRes.timings.duration);
      rateLimitedRate.add(summaryRes.status === 429);
      check(summaryRes, {
        "summary status 200 or 429": (r) => r.status === 200 || r.status === 429,
      });
    });
  }

  sleep(0.5);
}
